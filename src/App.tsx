import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  StepForward,
  RotateCcw,
  Volume2,
  VolumeX,
  CheckCircle2,
  AlertTriangle,
  Trophy,
  Clock,
  LogOut,
  Hand,
} from 'lucide-react';
import {
  AppView,
  Challenge,
  ClassroomState,
  CommandBlock,
  DifficultyLevel,
  ExecutionResult,
  ExecutionStep,
  ReflectionEntry,
  ScoreBreakdown,
  StudentRecord,
  StudentSession,
  TimerDuration,
} from './types';
import {
  AWARD_TEMPLATES,
  CHALLENGES,
  DIFFICULTY_INFO,
  createDemoAwards,
  createDemoStudents,
} from './data/challenges';
import {
  calculateScore,
  countCommandBlocks,
  executeAlgorithm,
  formatTime,
  playSound,
} from './utils/engine';
import {
  STORAGE_KEYS,
  checkTeacherIsOwner,
  clearAllClassroomResults,
  clearStudentSession,
  computeLiveTimerRemaining,
  isApiramaInboxAvailable,
  loadClassroomState,
  loadSoundMuted,
  loadStudentRecords,
  loadStudentSession,
  loadTeacherDemoSession,
  saveClassroomState,
  saveSoundMuted,
  saveStudentRecords,
  saveStudentSession,
  saveTeacherDemoSession,
  submitToInbox,
  upsertStudentRecord,
} from './utils/storage';
import { Header } from './components/Header';
import { StudentOnboarding } from './components/StudentOnboarding';
import { RobotGrid } from './components/RobotGrid';
import { BlockBuilder } from './components/BlockBuilder';
import { AlgoMentorPanel } from './components/AlgoMentorPanel';
import { ReflectionModal } from './components/ReflectionModal';
import { DebugLabView } from './components/DebugLabView';
import { PredictionPollView } from './components/PredictionPollView';
import { TeacherPanel } from './components/TeacherPanel';

function parseHashView(): AppView {
  const hash = window.location.hash.replace('#', '');
  if (hash === 'debug' || hash === 'poll' || hash === 'teacher') return hash;
  return 'lab';
}

export default function App() {
  const [student, setStudent] = useState<StudentSession | null>(() => loadStudentSession());
  const [activeView, setActiveView] = useState<AppView>(() => parseHashView());
  const [teacherSidebarOpen, setTeacherSidebarOpen] = useState(false);

  const [classroom, setClassroom] = useState<ClassroomState>(() => loadClassroomState());
  const [records, setRecords] = useState<StudentRecord[]>(() => loadStudentRecords());
  const [liveTimer, setLiveTimer] = useState<number>(() =>
    computeLiveTimerRemaining(loadClassroomState())
  );

  const [ownerCheck, setOwnerCheck] = useState<{ isOwner: boolean; available: boolean }>({
    isOwner: false,
    available: false,
  });
  const [teacherDemoEnabled, setTeacherDemoEnabled] = useState<boolean>(() =>
    loadTeacherDemoSession()
  );

  const [muted, setMuted] = useState<boolean>(() => loadSoundMuted());

  // Algorithm Lab execution state
  const [blocks, setBlocks] = useState<CommandBlock[]>([]);
  const [execResult, setExecResult] = useState<ExecutionResult | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [challengeStartedAt, setChallengeStartedAt] = useState<number>(() => Date.now());
  const [lastScore, setLastScore] = useState<ScoreBreakdown | null>(null);
  const [showReflection, setShowReflection] = useState(false);
  const [helpSentBanner, setHelpSentBanner] = useState(false);
  const [selectedLevelFilter, setSelectedLevelFilter] = useState<DifficultyLevel>(1);

  const playTimerRef = useRef<number | null>(null);

  const isApiramaSync = isApiramaInboxAvailable();

  // Check teacher ownership via Apirama inbox on mount
  useEffect(() => {
    let mounted = true;
    checkTeacherIsOwner().then((res) => {
      if (mounted) setOwnerCheck(res);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Hash navigation listener
  useEffect(() => {
    const onHash = () => setActiveView(parseHashView());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const handleSelectView = (view: AppView) => {
    setActiveView(view);
    window.location.hash = view;
  };

  // Cross-tab localStorage sync listener
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.CLASSROOM && e.newValue) {
        try {
          const next = JSON.parse(e.newValue) as ClassroomState;
          setClassroom(next);
          setLiveTimer(computeLiveTimerRemaining(next));
        } catch {
          // Ignore malformed event
        }
      }
      if (e.key === STORAGE_KEYS.RECORDS) {
        setRecords(loadStudentRecords());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Live countdown ticker
  useEffect(() => {
    setLiveTimer(computeLiveTimerRemaining(classroom));
    if (classroom.activityStatus !== 'running') return;
    const id = window.setInterval(() => {
      const rem = computeLiveTimerRemaining(classroom);
      setLiveTimer(rem);
    }, 500);
    return () => window.clearInterval(id);
  }, [classroom.activityStatus, classroom.timerRemaining, classroom.timerUpdatedAt]);

  // Active challenge (custom override takes priority if set)
  const activeChallenge: Challenge = useMemo(() => {
    if (classroom.customChallenge) return classroom.customChallenge;
    return (
      CHALLENGES.find((c) => c.id === classroom.activeChallengeId) ?? CHALLENGES[0]
    );
  }, [classroom.customChallenge, classroom.activeChallengeId]);

  useEffect(() => {
    setSelectedLevelFilter(activeChallenge.level);
  }, [activeChallenge.level]);

  // Clear execution when switching challenge
  const prevChallengeIdRef = useRef<string>(activeChallenge.id);
  useEffect(() => {
    if (prevChallengeIdRef.current !== activeChallenge.id) {
      prevChallengeIdRef.current = activeChallenge.id;
      if (playTimerRef.current !== null) window.clearTimeout(playTimerRef.current);
      setBlocks([]);
      setExecResult(null);
      setStepIdx(0);
      setIsPlaying(false);
      setIsPaused(false);
      setAttempts(0);
      setLastScore(null);
      setChallengeStartedAt(Date.now());
      setHelpSentBanner(false);
    }
  }, [activeChallenge.id]);

  // Persist classroom helper
  const updateClassroom = useCallback((patch: Partial<ClassroomState>) => {
    setClassroom((prev) => {
      const next: ClassroomState = {
        ...prev,
        ...patch,
        updatedAt: Date.now(),
      };
      saveClassroomState(next);
      return next;
    });
  }, []);

  // Record helper for current student
  const syncMyRecord = useCallback(
    (partial: Partial<StudentRecord>) => {
      if (!student) return;
      const existing = loadStudentRecords().find((r) => r.studentId === student.id);
      const nextRecord: StudentRecord = {
        studentId: student.id,
        name: student.name,
        grade: student.grade,
        status: existing?.status ?? 'aktivan',
        currentChallengeId: activeChallenge.id,
        currentChallengeTitle: activeChallenge.title,
        difficulty: activeChallenge.level,
        attempts: existing?.attempts ?? 0,
        executedSteps: existing?.executedSteps ?? 0,
        commandCount: existing?.commandCount ?? countCommandBlocks(blocks),
        score: existing?.score ?? 0,
        bestTimeSec: existing?.bestTimeSec ?? null,
        completedChallenges: existing?.completedChallenges ?? [],
        debugCompleted: existing?.debugCompleted ?? [],
        helpRequested: existing?.helpRequested ?? false,
        helpResolved: existing?.helpResolved ?? false,
        helpRequestedAt: existing?.helpRequestedAt ?? null,
        lastAlgorithm: existing?.lastAlgorithm ?? blocks,
        lastError: existing?.lastError ?? 'none',
        isDemo: false,
        updatedAt: new Date().toISOString(),
        reflections: existing?.reflections ?? [],
        ...partial,
      };
      const updatedList = upsertStudentRecord(nextRecord);
      setRecords(updatedList);
      submitToInbox('classroom_progress', {
        studentId: nextRecord.studentId,
        grade: nextRecord.grade,
        challengeId: nextRecord.currentChallengeId,
        score: nextRecord.score,
        attempts: nextRecord.attempts,
        status: nextRecord.status,
      });
    },
    [student, activeChallenge, blocks]
  );

  // Playback loop for Lab
  const finishExecution = useCallback(
    (res: ExecutionResult, nextAttempts: number) => {
      const elapsedSec = Math.max(1, Math.round((Date.now() - challengeStartedAt) / 1000));
      const isSuccess = res.finalOutcome === 'success';
      const breakdown = calculateScore(
        isSuccess,
        res.commandCount,
        activeChallenge.optimalBlocks,
        elapsedSec,
        classroom.timerDuration
      );
      setLastScore(breakdown);

      if (student) {
        const prevRec = loadStudentRecords().find((r) => r.studentId === student.id);
        const completedSet = new Set(prevRec?.completedChallenges ?? []);
        if (isSuccess) completedSet.add(activeChallenge.id);

        const bestScore = Math.max(prevRec?.score ?? 0, breakdown.totalPoints);
        const bestTime = isSuccess
          ? prevRec?.bestTimeSec !== null && prevRec?.bestTimeSec !== undefined
            ? Math.min(prevRec.bestTimeSec, elapsedSec)
            : elapsedSec
          : prevRec?.bestTimeSec ?? null;

        syncMyRecord({
          status: isSuccess ? 'završio' : 'rješava',
          attempts: nextAttempts,
          executedSteps: res.executedSteps,
          commandCount: res.commandCount,
          score: bestScore,
          bestTimeSec: bestTime,
          completedChallenges: Array.from(completedSet),
          lastAlgorithm: blocks,
          lastError: res.errorCategory,
        });
      }

      if (isSuccess) {
        window.setTimeout(() => setShowReflection(true), 450);
      }
    },
    [activeChallenge, blocks, challengeStartedAt, classroom.timerDuration, student, syncMyRecord]
  );

  useEffect(() => {
    if (!isPlaying || isPaused || !execResult) return;
    if (stepIdx >= execResult.steps.length - 1) {
      setIsPlaying(false);
      finishExecution(execResult, attempts);
      return;
    }
    playTimerRef.current = window.setTimeout(() => {
      const nextIdx = stepIdx + 1;
      setStepIdx(nextIdx);
      const s = execResult.steps[nextIdx];
      if (s?.soundEvent) playSound(s.soundEvent, muted);
    }, 390);
    return () => {
      if (playTimerRef.current !== null) window.clearTimeout(playTimerRef.current);
    };
  }, [isPlaying, isPaused, stepIdx, execResult, muted, attempts, finishExecution]);

  const currentStep: ExecutionStep = execResult?.steps[stepIdx] ?? {
    stepIndex: 0,
    x: activeChallenge.start.x,
    y: activeChallenge.start.y,
    direction: activeChallenge.startDirection,
    activeBlockIds: [],
    executedSteps: 0,
    trail: [{ ...activeChallenge.start }],
    message: 'Sastavi naredbe i klikni "Pokreni" ili "Korak po korak".',
    outcome: 'running',
    errorCategory: 'none',
  };

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      saveSoundMuted(next);
      return next;
    });
  };

  const handleJoinStudent = (session: StudentSession) => {
    saveStudentSession(session);
    setStudent(session);
    setChallengeStartedAt(Date.now());
    const rec: StudentRecord = {
      studentId: session.id,
      name: session.name,
      grade: session.grade,
      status: 'aktivan',
      currentChallengeId: activeChallenge.id,
      currentChallengeTitle: activeChallenge.title,
      difficulty: activeChallenge.level,
      attempts: 0,
      executedSteps: 0,
      commandCount: 0,
      score: 0,
      bestTimeSec: null,
      completedChallenges: [],
      debugCompleted: [],
      helpRequested: false,
      helpResolved: false,
      helpRequestedAt: null,
      lastAlgorithm: [],
      lastError: 'none',
      isDemo: false,
      updatedAt: new Date().toISOString(),
      reflections: [],
    };
    const nextList = upsertStudentRecord(rec);
    setRecords(nextList);
  };

  const handleStartDemoClassroom = () => {
    const demoList = createDemoStudents();
    const existingReal = loadStudentRecords().filter((r) => !r.isDemo);
    const merged = [...existingReal, ...demoList];
    saveStudentRecords(merged);
    setRecords(merged);

    const demoAwards = createDemoAwards();
    updateClassroom({
      demoMode: true,
      activityStatus: 'running',
      timerUpdatedAt: Date.now(),
      timerRemaining: classroom.timerDuration,
      awards: demoAwards,
      activePoll: classroom.activePoll
        ? {
            ...classroom.activePoll,
            demoVotes: { a: 3, b: 1, c: 1, d: 0 },
          }
        : null,
    });

    saveTeacherDemoSession(true);
    setTeacherDemoEnabled(true);

    if (!student) {
      const guestSession: StudentSession = {
        id: 'guest_demo_viewer',
        name: 'Gost (Pregled učionice)',
        grade: 6,
        joinedAt: new Date().toISOString(),
      };
      saveStudentSession(guestSession);
      setStudent(guestSession);
    }

    handleSelectView('teacher');
  };

  const handleOpenTeacherModeFromStart = () => {
    saveTeacherDemoSession(true);
    setTeacherDemoEnabled(true);
    const guestSession: StudentSession = {
      id: `teacher_${Date.now().toString(36)}`,
      name: 'Učitelj (Demo prikaz)',
      grade: 8,
      joinedAt: new Date().toISOString(),
    };
    saveStudentSession(guestSession);
    setStudent(guestSession);
    handleSelectView('teacher');
  };

  const handleLogoutStudent = () => {
    clearStudentSession();
    setStudent(null);
    setTeacherSidebarOpen(false);
  };

  const handleRunLab = () => {
    if (playTimerRef.current !== null) window.clearTimeout(playTimerRef.current);
    const res = executeAlgorithm(blocks, activeChallenge);
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    setExecResult(res);
    setStepIdx(0);
    setIsPlaying(true);
    setIsPaused(false);
    setLastScore(null);
    playSound('click', muted);
  };

  const handleStepLab = () => {
    if (playTimerRef.current !== null) window.clearTimeout(playTimerRef.current);
    if (!execResult) {
      const res = executeAlgorithm(blocks, activeChallenge);
      const nextAttempts = attempts + 1;
      setAttempts(nextAttempts);
      setExecResult(res);
      const targetIdx = res.steps.length > 1 ? 1 : 0;
      setStepIdx(targetIdx);
      setIsPlaying(false);
      setIsPaused(true);
      const s = res.steps[targetIdx];
      if (s?.soundEvent) playSound(s.soundEvent, muted);
      if (targetIdx === res.steps.length - 1) {
        finishExecution(res, nextAttempts);
      }
      return;
    }
    if (stepIdx < execResult.steps.length - 1) {
      const nextIdx = stepIdx + 1;
      setStepIdx(nextIdx);
      setIsPlaying(false);
      setIsPaused(true);
      const s = execResult.steps[nextIdx];
      if (s?.soundEvent) playSound(s.soundEvent, muted);
      if (nextIdx === execResult.steps.length - 1) {
        finishExecution(execResult, attempts);
      }
    }
  };

  const handleResetLab = () => {
    if (playTimerRef.current !== null) window.clearTimeout(playTimerRef.current);
    setExecResult(null);
    setStepIdx(0);
    setIsPlaying(false);
    setIsPaused(false);
  };

  const handleHelpRequest = () => {
    if (!student) return;
    setHelpSentBanner(true);
    syncMyRecord({
      status: 'treba_pomoć',
      helpRequested: true,
      helpResolved: false,
      helpRequestedAt: new Date().toISOString(),
    });
    submitToInbox('help_request', {
      studentId: student.id,
      name: student.name,
      grade: student.grade,
      challengeTitle: activeChallenge.title,
      requestedAt: new Date().toISOString(),
    });
    playSound('click', muted);
  };

  const handleResolveHelp = (studentId: string) => {
    const next = loadStudentRecords().map((r) =>
      r.studentId === studentId
        ? {
            ...r,
            helpRequested: false,
            helpResolved: true,
            status: r.score > 0 ? ('završio' as const) : ('rješava' as const),
          }
        : r
    );
    saveStudentRecords(next);
    setRecords(next);
  };

  const handleSaveReflection = (entry: ReflectionEntry) => {
    if (!student) return;
    const prev = loadStudentRecords().find((r) => r.studentId === student.id);
    const updatedReflections = [...(prev?.reflections ?? []), entry];
    syncMyRecord({ reflections: updatedReflections });
    submitToInbox('student_reflection', {
      studentId: student.id,
      grade: student.grade,
      ...entry,
    });
    setShowReflection(false);
  };

  const handleNextChallenge = () => {
    const idx = CHALLENGES.findIndex((c) => c.id === activeChallenge.id);
    const next = CHALLENGES[(idx + 1) % CHALLENGES.length];
    updateClassroom({ activeChallengeId: next.id, customChallenge: null });
    setShowReflection(false);
  };

  const handleDebugSolved = useCallback(
    (debugId: string) => {
      if (!student) return;
      const prev = loadStudentRecords().find((r) => r.studentId === student.id);
      const setIds = new Set(prev?.debugCompleted ?? []);
      if (setIds.has(debugId)) return;
      setIds.add(debugId);
      syncMyRecord({ debugCompleted: Array.from(setIds) });
    },
    [student, syncMyRecord]
  );

  const handleVotePoll = (optionId: string) => {
    if (!student || !classroom.activePoll || !classroom.activePoll.isOpen || classroom.activePoll.revealed) {
      return;
    }
    const nextPoll = {
      ...classroom.activePoll,
      votes: {
        ...(classroom.activePoll.votes ?? {}),
        [student.id]: optionId,
      },
      updatedAt: new Date().toISOString(),
    };
    updateClassroom({ activePoll: nextPoll });
    submitToInbox('poll_vote', {
      pollId: nextPoll.id,
      studentId: student.id,
      optionId,
    });
  };

  const handleAssignAward = (awardId: string, targetStudentId: string) => {
    const tpl = AWARD_TEMPLATES.find((t) => t.id === awardId);
    const target = records.find((r) => r.studentId === targetStudentId);
    if (!tpl || !target) return;
    const filtered = classroom.awards.filter((a) => a.id !== awardId);
    const nextAwards = [
      ...filtered,
      {
        id: tpl.id,
        title: tpl.title,
        description: tpl.description,
        studentId: target.studentId,
        studentName: target.name,
        assignedAt: new Date().toISOString(),
      },
    ];
    updateClassroom({ awards: nextAwards });
  };

  const myRecord = student
    ? records.find((r) => r.studentId === student.id)
    : undefined;

  const isTeacher = ownerCheck.isOwner || teacherDemoEnabled;
  const studentWaiting =
    !isTeacher &&
    activeView === 'lab' &&
    classroom.activityStatus === 'waiting';

  const levelChallenges = CHALLENGES.filter((c) => c.level === selectedLevelFilter);

  const leaderboard = useMemo(
    () =>
      [...records]
        .filter((r) => r.score > 0 || r.status === 'završio')
        .sort((a, b) => b.score - a.score)
        .slice(0, 5),
    [records]
  );

  // If no student session yet, show onboarding screen
  if (!student) {
    return (
      <StudentOnboarding
        onJoin={handleJoinStudent}
        onStartDemoClassroom={handleStartDemoClassroom}
        onOpenTeacherMode={handleOpenTeacherModeFromStart}
        isApiramaSync={isApiramaSync}
      />
    );
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#F6F8FC] text-slate-900">
      <Header
        activeView={activeView}
        onSelectView={handleSelectView}
        onToggleTeacherSidebar={() => setTeacherSidebarOpen((v) => !v)}
        teacherSidebarOpen={teacherSidebarOpen}
      />

      {/* Quiet classroom context bar */}
      <div className="bg-white border-b border-slate-200/80">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span>
              Učenik: <strong className="text-slate-900">{student.name}</strong> ({student.grade}. r.)
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isApiramaSync
                ? 'Povezana učionica'
                : 'Lokalni način preglednika'}
              {classroom.demoMode ? ' (demo podaci uključeni)' : ''}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Bodovi: <strong className="font-mono text-slate-900 tabular-nums">{myRecord?.score ?? 0}</strong>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-900 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-blue-600" />
              {formatTime(liveTimer)}
            </span>
            <button
              type="button"
              onClick={handleLogoutStudent}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              title="Promijeni učenika"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Odjava</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1">
        {activeView === 'lab' && (
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-5 sm:py-6 flex flex-col gap-5">
            {/* Waiting state banner for students if teacher hasn't started */}
            {studentWaiting && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-5 text-center">
                <h2 className="text-lg font-bold text-amber-950 mb-1">
                  Čekamo početak aktivnosti
                </h2>
                <p className="text-sm text-amber-900 max-w-lg mx-auto">
                  Učitelj će uskoro pokrenuti zadatak. Možeš u međuvremenu pogledati mrežu ili otvoriti "Lovce na bugove".
                </p>
              </div>
            )}

            {/* Top challenge row: title + level tabs */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-blue-700 mb-1">
                  Razina {activeChallenge.level} – {DIFFICULTY_INFO[activeChallenge.level].title} · {activeChallenge.gradeLabel}
                  {classroom.customChallenge ? ' · Prilagođeni zadatak učitelja' : ''}
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  {activeChallenge.title}
                </h1>
                <p className="text-sm text-slate-600 mt-1 max-w-2xl">
                  {activeChallenge.description} <strong>Cilj:</strong> {activeChallenge.goalText}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleHelpRequest}
                  className="px-3.5 py-2 min-h-[42px] rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Hand className="w-4 h-4" />
                  <span>🙋 Zapeo/la sam!</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="px-3 py-2 min-h-[42px] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  <span className="hidden sm:inline">{muted ? 'Bez zvuka' : 'Zvuk'}</span>
                </button>
              </div>
            </div>

            {helpSentBanner && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-2.5 flex items-center justify-between gap-2 text-xs sm:text-sm text-rose-900">
                <span>
                  Poziv u pomoć je poslan učitelju. Dok čekaš, možeš pitati AlgoMentora ispod za mali trag!
                </span>
                <button
                  type="button"
                  onClick={() => setHelpSentBanner(false)}
                  className="font-semibold underline shrink-0 cursor-pointer"
                >
                  U redu
                </button>
              </div>
            )}

            {/* Difficulty & Challenge Selector */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-xl border border-slate-200 p-3">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
                {([1, 2, 3] as DifficultyLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSelectedLevelFilter(lvl)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      selectedLevelFilter === lvl
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lvl}. {DIFFICULTY_INFO[lvl].title}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {levelChallenges.map((c) => {
                  const active = activeChallenge.id === c.id;
                  const solved = myRecord?.completedChallenges.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        updateClassroom({ activeChallengeId: c.id, customChallenge: null })
                      }
                      className={`px-3 py-1.5 min-h-[36px] rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        active
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : solved
                            ? 'bg-teal-50 border-teal-200 text-teal-800 hover:bg-teal-100'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {solved && <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>{c.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Desktop 2-column Sandbox / Mobile natural vertical order */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left: Robot Simulation & Playback Controls */}
              <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-4">
                <RobotGrid
                  rows={activeChallenge.rows}
                  cols={activeChallenge.cols}
                  start={activeChallenge.start}
                  goal={activeChallenge.goal}
                  obstacles={activeChallenge.obstacles}
                  robotPosition={{ x: currentStep.x, y: currentStep.y }}
                  robotDirection={currentStep.direction}
                  trail={currentStep.trail}
                  outcome={currentStep.outcome}
                />

                <div className="flex flex-wrap items-center gap-2">
                  {isPlaying && !isPaused ? (
                    <button
                      type="button"
                      onClick={() => setIsPaused(true)}
                      className="flex-1 min-w-[120px] py-3 px-4 min-h-[46px] bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Pause className="w-4 h-4" />
                      <span>Pauziraj</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={studentWaiting}
                      onClick={isPaused && execResult ? () => setIsPaused(false) : handleRunLab}
                      className="flex-1 min-w-[120px] py-3 px-4 min-h-[46px] bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
                    >
                      <Play className="w-4 h-4" />
                      <span>{isPaused && execResult ? 'Nastavi' : 'Pokreni'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={studentWaiting}
                    onClick={handleStepLab}
                    className="py-3 px-4 min-h-[46px] bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-sm font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                  >
                    <StepForward className="w-4 h-4" />
                    <span>Korak</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResetLab}
                    className="py-3 px-4 min-h-[46px] bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-sm font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              {/* Right: Touch-friendly Block Builder */}
              <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
                <BlockBuilder
                  blocks={blocks}
                  availableCommands={activeChallenge.availableCommands}
                  activeBlockIds={currentStep.activeBlockIds}
                  optimalBlocks={activeChallenge.optimalBlocks}
                  maxSteps={activeChallenge.maxSteps}
                  executedSteps={currentStep.executedSteps}
                  disabled={studentWaiting || (isPlaying && !isPaused)}
                  onChange={(next) => {
                    setBlocks(next);
                    if (execResult) {
                      setExecResult(null);
                      setStepIdx(0);
                    }
                  }}
                />
              </div>
            </div>

            {/* Bottom: Feedback, Transparent Scoring & AlgoMentor */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 flex flex-col gap-4">
                {/* Feedback Box */}
                <section
                  aria-live="polite"
                  className={`rounded-xl border p-4 sm:p-5 ${
                    currentStep.outcome === 'success'
                      ? 'bg-teal-50 border-teal-200 text-teal-950'
                      : currentStep.outcome === 'collision' ||
                          currentStep.outcome === 'out_of_bounds' ||
                          currentStep.outcome === 'incomplete' ||
                          currentStep.outcome === 'stopped_early' ||
                          currentStep.outcome === 'max_steps'
                        ? 'bg-rose-50 border-rose-200 text-rose-950'
                        : 'bg-white border-slate-200 text-slate-800'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {currentStep.outcome === 'success' ? (
                      <CheckCircle2 className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
                    ) : currentStep.outcome !== 'running' ? (
                      <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    ) : null}
                    <div className="flex-1">
                      <p className="text-sm font-semibold">{currentStep.message}</p>
                      <p className="text-xs opacity-80 mt-1 font-mono tabular-nums">
                        Pokušaji: {attempts} · Izvršeni koraci: {currentStep.executedSteps} · Naredbe: {countCommandBlocks(blocks)}
                      </p>
                      {lastScore && lastScore.totalPoints > 0 && (
                        <div className="mt-2.5 pt-2.5 border-t border-teal-200/80 text-xs sm:text-sm font-medium text-teal-900">
                          <strong>Osvojeno {lastScore.totalPoints} / 150 bodova:</strong>{' '}
                          {lastScore.explanation}
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                <AlgoMentorPanel
                  challenge={activeChallenge}
                  blocks={blocks}
                  lastResult={execResult}
                  grade={student.grade}
                />
              </div>

              {/* Classroom Leaderboard & Awards summary */}
              <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-amber-600" />
                    <span>
                      {classroom.mode === 'competitive'
                        ? 'Ljestvica uspješnosti'
                        : 'Suradnički pregled razreda'}
                    </span>
                  </h3>
                  <span className="text-xs text-slate-500">
                    {classroom.demoMode ? 'Uključuje demo podatke' : 'Lokalna sesija'}
                  </span>
                </div>

                {leaderboard.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">
                    Riješi svoj prvi izazov i tvoj će se rezultat pojaviti ovdje!
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {leaderboard.map((r, idx) => (
                      <div
                        key={r.studentId}
                        className="py-2 flex items-center justify-between gap-2 text-sm"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-5 font-mono text-xs font-bold text-slate-400 tabular-nums">
                            {idx + 1}.
                          </span>
                          <span className="font-semibold text-slate-900 truncate">
                            {r.name}
                          </span>
                          <span className="text-xs text-slate-500 shrink-0">
                            {r.grade}. r.
                          </span>
                        </div>
                        <span className="font-mono text-xs font-bold text-blue-700 tabular-nums shrink-0">
                          {classroom.mode === 'competitive'
                            ? `${r.score} bod.`
                            : `${r.completedChallenges.length} zad.`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {classroom.awards.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 flex flex-col gap-1.5">
                    <p className="text-xs font-semibold text-slate-500">
                      Dodijeljena priznanja
                    </p>
                    {classroom.awards.map((a) => (
                      <div key={a.id} className="text-xs text-slate-700">
                        <strong className="text-slate-900">{a.title}:</strong> {a.studentName}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeView === 'debug' && (
          <DebugLabView
            muted={muted}
            onToggleMute={handleToggleMute}
            completedIds={myRecord?.debugCompleted ?? []}
            onDebugSolved={handleDebugSolved}
          />
        )}

        {activeView === 'poll' && (
          <PredictionPollView
            poll={classroom.activePoll}
            studentId={student.id}
            onVote={handleVotePoll}
            demoMode={classroom.demoMode}
          />
        )}

        {activeView === 'teacher' && (
          <TeacherPanel
            variant="page"
            classroom={classroom}
            liveTimerRemaining={liveTimer}
            activeChallenge={activeChallenge}
            records={records}
            ownerCheck={ownerCheck}
            teacherDemoEnabled={teacherDemoEnabled}
            onEnableTeacherDemo={(enabled) => {
              saveTeacherDemoSession(enabled);
              setTeacherDemoEnabled(enabled);
            }}
            onUpdateClassroom={updateClassroom}
            onSelectChallenge={(challengeId) =>
              updateClassroom({ activeChallengeId: challengeId, customChallenge: null })
            }
            onUpdateCustomChallenge={(customChallenge) =>
              updateClassroom({ customChallenge })
            }
            onStartActivity={() =>
              updateClassroom({
                activityStatus: 'running',
                timerRemaining:
                  classroom.activityStatus === 'ended'
                    ? classroom.timerDuration
                    : liveTimer || classroom.timerDuration,
                timerUpdatedAt: Date.now(),
              })
            }
            onPauseActivity={() =>
              updateClassroom({
                activityStatus: 'paused',
                timerRemaining: liveTimer,
                timerUpdatedAt: Date.now(),
              })
            }
            onResumeActivity={() =>
              updateClassroom({
                activityStatus: 'running',
                timerRemaining: liveTimer,
                timerUpdatedAt: Date.now(),
              })
            }
            onResetTimer={() =>
              updateClassroom({
                activityStatus: 'waiting',
                timerRemaining: classroom.timerDuration,
                timerUpdatedAt: Date.now(),
              })
            }
            onChangeTimerDuration={(dur: TimerDuration) =>
              updateClassroom({
                timerDuration: dur,
                timerRemaining: dur,
                timerUpdatedAt: Date.now(),
              })
            }
            onResolveHelp={handleResolveHelp}
            onStartDemoClassroom={handleStartDemoClassroom}
            onClearResults={() => {
              clearAllClassroomResults();
              setRecords([]);
              updateClassroom({ awards: [], demoMode: false });
            }}
            onAssignAward={handleAssignAward}
          />
        )}
      </main>

      {/* Collapsible Teacher Sidebar Overlay */}
      {teacherSidebarOpen && (
        <>
          <div
            className="fixed inset-0 z-30 bg-slate-900/30 backdrop-blur-[1px]"
            onClick={() => setTeacherSidebarOpen(false)}
            aria-hidden="true"
          />
          <TeacherPanel
            variant="sidebar"
            classroom={classroom}
            liveTimerRemaining={liveTimer}
            activeChallenge={activeChallenge}
            records={records}
            ownerCheck={ownerCheck}
            teacherDemoEnabled={teacherDemoEnabled}
            onEnableTeacherDemo={(enabled) => {
              saveTeacherDemoSession(enabled);
              setTeacherDemoEnabled(enabled);
            }}
            onClose={() => setTeacherSidebarOpen(false)}
            onUpdateClassroom={updateClassroom}
            onSelectChallenge={(challengeId) =>
              updateClassroom({ activeChallengeId: challengeId, customChallenge: null })
            }
            onUpdateCustomChallenge={(customChallenge) =>
              updateClassroom({ customChallenge })
            }
            onStartActivity={() =>
              updateClassroom({
                activityStatus: 'running',
                timerRemaining: liveTimer || classroom.timerDuration,
                timerUpdatedAt: Date.now(),
              })
            }
            onPauseActivity={() =>
              updateClassroom({
                activityStatus: 'paused',
                timerRemaining: liveTimer,
                timerUpdatedAt: Date.now(),
              })
            }
            onResumeActivity={() =>
              updateClassroom({
                activityStatus: 'running',
                timerRemaining: liveTimer,
                timerUpdatedAt: Date.now(),
              })
            }
            onResetTimer={() =>
              updateClassroom({
                activityStatus: 'waiting',
                timerRemaining: classroom.timerDuration,
                timerUpdatedAt: Date.now(),
              })
            }
            onChangeTimerDuration={(dur: TimerDuration) =>
              updateClassroom({
                timerDuration: dur,
                timerRemaining: dur,
                timerUpdatedAt: Date.now(),
              })
            }
            onResolveHelp={handleResolveHelp}
            onStartDemoClassroom={handleStartDemoClassroom}
            onClearResults={() => {
              clearAllClassroomResults();
              setRecords([]);
              updateClassroom({ awards: [], demoMode: false });
            }}
            onAssignAward={handleAssignAward}
          />
        </>
      )}

      {/* Post-challenge Reflection Modal */}
      {showReflection && lastScore && (
        <ReflectionModal
          challengeId={activeChallenge.id}
          challengeTitle={activeChallenge.title}
          score={lastScore.totalPoints}
          scoreExplanation={lastScore.explanation}
          onSave={handleSaveReflection}
          onClose={() => setShowReflection(false)}
          onNextChallenge={handleNextChallenge}
        />
      )}

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>Algoritamski izazov – Pametna učionica uživo</span>
          <span>
            {isApiramaSync
              ? 'Način rada: povezana učionica'
              : 'Lokalni način rada · Podaci se spremaju u preglednik'}
          </span>
        </div>
      </footer>
    </div>
  );
}
