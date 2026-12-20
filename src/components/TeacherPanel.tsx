import React, { useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Download,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  Trophy,
  Presentation,
  ShieldCheck,
  Columns2,
} from 'lucide-react';
import {
  Challenge,
  ClassroomState,
  CommandType,
  DifficultyLevel,
  ErrorCategory,
  GridPoint,
  PollState,
  StudentRecord,
  TimerDuration,
} from '../types';
import {
  AWARD_TEMPLATES,
  CHALLENGES,
  DIFFICULTY_INFO,
  PRESET_POLLS,
} from '../data/challenges';
import {
  COMMAND_LABELS,
  ERROR_CATEGORY_LABELS,
  formatTime,
} from '../utils/engine';
import { exportResultsCSV, getPollTotals } from '../utils/storage';
import { RobotGrid } from './RobotGrid';
import { CompareModal } from './CompareModal';

type TeacherTab = 'control' | 'editor' | 'students' | 'poll' | 'analytics';

interface TeacherPanelProps {
  variant: 'sidebar' | 'page';
  classroom: ClassroomState;
  liveTimerRemaining: number;
  activeChallenge: Challenge;
  records: StudentRecord[];
  ownerCheck: { isOwner: boolean; available: boolean };
  teacherDemoEnabled: boolean;
  onEnableTeacherDemo: (enabled: boolean) => void;
  onClose?: () => void;
  onUpdateClassroom: (patch: Partial<ClassroomState>) => void;
  onSelectChallenge: (challengeId: string) => void;
  onUpdateCustomChallenge: (challenge: Challenge | null) => void;
  onStartActivity: () => void;
  onPauseActivity: () => void;
  onResumeActivity: () => void;
  onResetTimer: () => void;
  onChangeTimerDuration: (dur: TimerDuration) => void;
  onResolveHelp: (studentId: string) => void;
  onStartDemoClassroom: () => void;
  onClearResults: () => void;
  onAssignAward: (awardId: string, studentId: string) => void;
}

export const TeacherPanel: React.FC<TeacherPanelProps> = ({
  variant,
  classroom,
  liveTimerRemaining,
  activeChallenge,
  records,
  ownerCheck,
  teacherDemoEnabled,
  onEnableTeacherDemo,
  onClose,
  onUpdateClassroom,
  onSelectChallenge,
  onUpdateCustomChallenge,
  onStartActivity,
  onPauseActivity,
  onResumeActivity,
  onResetTimer,
  onChangeTimerDuration,
  onResolveHelp,
  onStartDemoClassroom,
  onClearResults,
  onAssignAward,
}) => {
  const [tab, setTab] = useState<TeacherTab>(variant === 'page' ? 'students' : 'control');
  const [editTool, setEditTool] = useState<'obstacle' | 'start' | 'goal'>('obstacle');
  const [confirmClear, setConfirmClear] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [modalStudents, setModalStudents] = useState<{ first: StudentRecord; second?: StudentRecord | null } | null>(null);
  const [customPollQuestion, setCustomPollQuestion] = useState('');

  const hasTeacherAccess = ownerCheck.isOwner || teacherDemoEnabled;
  const pendingHelp = records.filter((r) => r.helpRequested && !r.helpResolved);

  // Analytics calculations
  const activeCount = records.length;
  const completedCount = records.filter((r) => r.status === 'završio').length;
  const avgAttempts =
    activeCount > 0
      ? (records.reduce((s, r) => s + r.attempts, 0) / activeCount).toFixed(1)
      : '0';
  const timedRecords = records.filter((r) => r.bestTimeSec !== null);
  const avgTime =
    timedRecords.length > 0
      ? Math.round(
          timedRecords.reduce((s, r) => s + (r.bestTimeSec ?? 0), 0) /
            timedRecords.length
        )
      : 0;

  const errorCounts: Record<ErrorCategory, number> = {
    sudar: 0,
    rub: 0,
    nedovrseno: 0,
    prerani_stop: 0,
    petlja: 0,
    none: 0,
  };
  for (const r of records) {
    errorCounts[r.lastError] = (errorCounts[r.lastError] ?? 0) + 1;
  }

  const scoreBuckets = [
    { label: '0 bod.', count: records.filter((r) => r.score === 0).length },
    { label: '1–99', count: records.filter((r) => r.score >= 1 && r.score < 100).length },
    { label: '100–124', count: records.filter((r) => r.score >= 100 && r.score <= 124).length },
    { label: '125–150', count: records.filter((r) => r.score >= 125).length },
  ];
  const maxBucket = Math.max(1, ...scoreBuckets.map((b) => b.count));

  const sortedLeaderboard = [...records].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (a.bestTimeSec ?? 9999) - (b.bestTimeSec ?? 9999);
  });

  const handleGridEditClick = (point: GridPoint) => {
    const base: Challenge = classroom.customChallenge
      ? { ...classroom.customChallenge }
      : { ...activeChallenge, id: `custom_${activeChallenge.id}`, obstacles: [...activeChallenge.obstacles] };

    if (editTool === 'start') {
      if (point.x === base.goal.x && point.y === base.goal.y) return;
      base.start = point;
      base.obstacles = base.obstacles.filter((o) => o.x !== point.x || o.y !== point.y);
    } else if (editTool === 'goal') {
      if (point.x === base.start.x && point.y === base.start.y) return;
      base.goal = point;
      base.obstacles = base.obstacles.filter((o) => o.x !== point.x || o.y !== point.y);
    } else {
      if (
        (point.x === base.start.x && point.y === base.start.y) ||
        (point.x === base.goal.x && point.y === base.goal.y)
      ) {
        return;
      }
      const exists = base.obstacles.some((o) => o.x === point.x && o.y === point.y);
      base.obstacles = exists
        ? base.obstacles.filter((o) => o.x !== point.x || o.y !== point.y)
        : [...base.obstacles, point];
    }
    onUpdateCustomChallenge(base);
  };

  const handleToggleAvailableCmd = (cmd: CommandType) => {
    const base: Challenge = classroom.customChallenge
      ? { ...classroom.customChallenge }
      : { ...activeChallenge, id: `custom_${activeChallenge.id}`, availableCommands: [...activeChallenge.availableCommands] };

    const exists = base.availableCommands.includes(cmd);
    if (exists && base.availableCommands.length <= 2) return;
    base.availableCommands = exists
      ? base.availableCommands.filter((c) => c !== cmd)
      : [...base.availableCommands, cmd];
    onUpdateCustomChallenge(base);
  };

  const handleResizeGrid = (size: number) => {
    const base: Challenge = classroom.customChallenge
      ? { ...classroom.customChallenge }
      : { ...activeChallenge, id: `custom_${activeChallenge.id}`, obstacles: [...activeChallenge.obstacles] };

    base.rows = size;
    base.cols = size;
    base.start = {
      x: Math.min(size - 1, base.start.x),
      y: Math.min(size - 1, base.start.y),
    };
    base.goal = {
      x: Math.min(size - 1, base.goal.x),
      y: Math.min(size - 1, base.goal.y),
    };
    if (base.start.x === base.goal.x && base.start.y === base.goal.y) {
      base.goal = { x: size - 1, y: 0 };
    }
    base.obstacles = base.obstacles.filter(
      (o) =>
        o.x < size &&
        o.y < size &&
        !(o.x === base.start.x && o.y === base.start.y) &&
        !(o.x === base.goal.x && o.y === base.goal.y)
    );
    onUpdateCustomChallenge(base);
  };

  const handleToggleCompare = (studentId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(studentId)) return prev.filter((id) => id !== studentId);
      if (prev.length >= 2) return [prev[1], studentId];
      return [...prev, studentId];
    });
  };

  const handleLaunchPoll = (preset: PollState) => {
    const nextPoll: PollState = {
      ...preset,
      question: customPollQuestion.trim() || preset.question,
      isOpen: true,
      revealed: false,
      votes: {},
      demoVotes: classroom.demoMode
        ? { a: 2, b: 1, c: 1, d: 1 }
        : {},
      updatedAt: new Date().toISOString(),
    };
    onUpdateClassroom({ activePoll: nextPoll });
  };

  const containerClass =
    variant === 'sidebar'
      ? 'fixed inset-y-0 right-0 z-40 w-full max-w-[440px] bg-white border-l border-slate-200 shadow-2xl flex flex-col'
      : 'max-w-[1360px] mx-auto px-4 sm:px-6 py-5 sm:py-6 flex flex-col gap-5';

  const tabs: Array<{ id: TeacherTab; label: string }> = [
    { id: 'control', label: 'Kontrola' },
    { id: 'students', label: `Učenici (${records.length})` },
    { id: 'editor', label: 'Zadatak' },
    { id: 'poll', label: 'Prognoza' },
    { id: 'analytics', label: 'Analitika' },
  ];

  const accessGate = !hasTeacherAccess && (
    <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-start gap-2.5">
        <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <h3 className="text-sm font-bold text-amber-950">
            Učiteljski pristup nije automatski potvrđen
          </h3>
          <p className="text-xs text-amber-900 mt-1 leading-relaxed">
            {ownerCheck.available
              ? 'Sustav je provjerio vlasništvo putem Apirama isOwner() i ovaj preglednik nema učiteljske ovlasti.'
              : 'Ova sesija radi u lokalnom pregledničkom načinu bez poslužiteljske provjere vlasništva.'}{' '}
            Možeš uključiti jasno označeni lokalni Demo učiteljski način za isprobavanje svih kontrola bez davanja stvarnih administratorskih prava.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onEnableTeacherDemo(true)}
          className="px-4 py-2 min-h-[42px] rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs sm:text-sm font-semibold cursor-pointer"
        >
          Uključi Demo učiteljski način
        </button>
      </div>
    </div>
  );

  return (
    <div className={containerClass}>
      {/* Header */}
      <div
        className={
          variant === 'sidebar'
            ? 'px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0'
            : 'flex flex-col sm:flex-row sm:items-end justify-between gap-3'
        }
      >
        <div>
          <p className="text-xs font-semibold text-blue-700">
            {ownerCheck.isOwner
              ? 'Potvrđeni učiteljski pristup'
              : teacherDemoEnabled
                ? 'Demo učiteljski način (lokalno testiranje)'
                : 'Učiteljsko sučelje'}
            {classroom.demoMode ? ' · Uključeni demo učenici' : ''}
          </p>
          <h2
            className={
              variant === 'sidebar'
                ? 'text-lg font-bold text-slate-900'
                : 'text-2xl sm:text-3xl font-extrabold text-slate-900'
            }
          >
            Učiteljski panel
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {variant === 'page' && hasTeacherAccess && (
            <button
              type="button"
              onClick={onStartDemoClassroom}
              className="px-3.5 py-2 min-h-[40px] rounded-lg bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              Pokreni demo učionicu
            </button>
          )}
          {variant === 'sidebar' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Zatvori učiteljski panel"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Pending help request alert */}
      {hasTeacherAccess && pendingHelp.length > 0 && (
        <div
          className={
            variant === 'sidebar'
              ? 'mx-5 mt-3 rounded-lg bg-rose-50 border border-rose-200 p-3 flex flex-col gap-2'
              : 'rounded-xl bg-rose-50 border border-rose-200 p-4 flex flex-col gap-2'
          }
        >
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-rose-900">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>Pozivi u pomoć ({pendingHelp.length}):</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {pendingHelp.map((s) => (
              <div
                key={s.studentId}
                className="inline-flex items-center gap-2 bg-white border border-rose-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
              >
                <span className="font-semibold">
                  {s.name} ({s.grade}. r.)
                </span>
                <button
                  type="button"
                  onClick={() => onResolveHelp(s.studentId)}
                  className="text-teal-700 font-semibold hover:underline cursor-pointer"
                >
                  Označi riješeno
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div
        className={
          variant === 'sidebar'
            ? 'px-5 pt-3 border-b border-slate-200 flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0'
            : 'border-b border-slate-200 flex items-center gap-1 overflow-x-auto no-scrollbar'
        }
      >
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div
        className={
          variant === 'sidebar'
            ? 'flex-1 overflow-y-auto p-5 flex flex-col gap-5'
            : 'flex flex-col gap-5'
        }
      >
        {!hasTeacherAccess ? (
          accessGate
        ) : (
          <>
            {/* CONTROL TAB */}
            {tab === 'control' && (
              <div className="flex flex-col gap-5">
                <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Upravljanje aktivnošću
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Status:{' '}
                        <strong className="text-slate-800">
                          {classroom.activityStatus === 'running'
                            ? 'U tijeku'
                            : classroom.activityStatus === 'paused'
                              ? 'Pauzirano'
                              : classroom.activityStatus === 'waiting'
                                ? 'Čeka početak'
                                : 'Završeno'}
                        </strong>
                      </p>
                    </div>
                    <span className="font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
                      {formatTime(liveTimerRemaining)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={onStartActivity}
                      className="py-2.5 px-3 min-h-[44px] bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      <span>START</span>
                    </button>
                    <button
                      type="button"
                      onClick={onPauseActivity}
                      className="py-2.5 px-3 min-h-[44px] bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Pause className="w-4 h-4" />
                      <span>PAUZIRAJ</span>
                    </button>
                    <button
                      type="button"
                      onClick={onResumeActivity}
                      className="py-2.5 px-3 min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      <span>NASTAVI</span>
                    </button>
                    <button
                      type="button"
                      onClick={onResetTimer}
                      className="py-2.5 px-3 min-h-[44px] bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>RESET</span>
                    </button>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-slate-600 mb-2">
                      Trajanje odbrojavanja
                    </span>
                    <div className="grid grid-cols-4 gap-2">
                      {([60, 120, 180, 300] as TimerDuration[]).map((dur) => (
                        <button
                          key={dur}
                          type="button"
                          onClick={() => onChangeTimerDuration(dur)}
                          className={`py-2 min-h-[40px] rounded-lg border text-xs sm:text-sm font-mono font-semibold tabular-nums cursor-pointer ${
                            classroom.timerDuration === dur
                              ? 'bg-slate-900 border-slate-900 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {dur} s
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-slate-600 mb-2">
                      Način rada razreda
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onUpdateClassroom({ mode: 'competitive' })}
                        className={`py-2.5 px-3 min-h-[42px] rounded-lg border text-xs sm:text-sm font-semibold cursor-pointer ${
                          classroom.mode === 'competitive'
                            ? 'bg-blue-50 border-blue-500 text-blue-800'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        Natjecateljski
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateClassroom({ mode: 'collaborative' })}
                        className={`py-2.5 px-3 min-h-[42px] rounded-lg border text-xs sm:text-sm font-semibold cursor-pointer ${
                          classroom.mode === 'collaborative'
                            ? 'bg-teal-50 border-teal-500 text-teal-800'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        Suradnički
                      </button>
                    </div>
                  </div>
                </section>

                <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-3">
                  <h3 className="text-base font-bold text-slate-900">
                    Odaberi aktivni zadatak
                  </h3>
                  <select
                    aria-label="Aktivni zadatak"
                    value={classroom.activeChallengeId}
                    onChange={(e) => onSelectChallenge(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-lg border border-slate-300 bg-white text-sm text-slate-900 cursor-pointer"
                  >
                    {CHALLENGES.map((c) => (
                      <option key={c.id} value={c.id}>
                        Razina {c.level} ({DIFFICULTY_INFO[c.level].title}) – {c.title}
                      </option>
                    ))}
                  </select>

                  <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={onStartDemoClassroom}
                      className="flex-1 py-2.5 px-4 min-h-[42px] rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                    >
                      Pokreni demo učionicu (5 učenika)
                    </button>
                    {teacherDemoEnabled && !ownerCheck.isOwner && (
                      <button
                        type="button"
                        onClick={() => onEnableTeacherDemo(false)}
                        className="py-2.5 px-3 min-h-[42px] rounded-lg border border-slate-200 bg-white text-slate-600 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        Izađi iz demo načina
                      </button>
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* CHALLENGE EDITOR TAB */}
            {tab === 'editor' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div
                  className={`${
                    variant === 'page' ? 'lg:col-span-6' : 'col-span-1'
                  } bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-4`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      Interaktivna mreža
                    </h3>
                    {classroom.customChallenge && (
                      <button
                        type="button"
                        onClick={() => onUpdateCustomChallenge(null)}
                        className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                      >
                        Vrati zadani raspored
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'obstacle', label: 'Prepreka' },
                        { id: 'start', label: 'Start' },
                        { id: 'goal', label: 'Cilj' },
                      ] as const
                    ).map((tool) => (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => setEditTool(tool.id)}
                        className={`py-2 px-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                          editTool === tool.id
                            ? 'bg-slate-900 border-slate-900 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        {tool.label}
                      </button>
                    ))}
                  </div>

                  <RobotGrid
                    rows={activeChallenge.rows}
                    cols={activeChallenge.cols}
                    start={activeChallenge.start}
                    goal={activeChallenge.goal}
                    obstacles={activeChallenge.obstacles}
                    robotPosition={activeChallenge.start}
                    robotDirection={activeChallenge.startDirection}
                    onCellClick={handleGridEditClick}
                    editHint="Dodirni polje na mreži za postavljanje ili uklanjanje odabranog elementa."
                    compact={variant === 'sidebar'}
                  />
                </div>

                <div
                  className={`${
                    variant === 'page' ? 'lg:col-span-6' : 'col-span-1'
                  } bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-4`}
                >
                  <h3 className="text-base font-bold text-slate-900">
                    Postavke izazova uživo
                  </h3>

                  <div>
                    <span className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Veličina mreže ({activeChallenge.cols}×{activeChallenge.rows})
                    </span>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[4, 5, 6, 7, 8].map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => handleResizeGrid(sz)}
                          className={`py-2 rounded-lg border text-xs font-mono font-semibold cursor-pointer ${
                            activeChallenge.cols === sz
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        >
                          {sz}×{sz}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="edit-level"
                        className="block text-xs font-semibold text-slate-600 mb-1"
                      >
                        Razina težine
                      </label>
                      <select
                        id="edit-level"
                        value={activeChallenge.level}
                        onChange={(e) => {
                          const nextLvl = Number(e.target.value) as DifficultyLevel;
                          const base = classroom.customChallenge
                            ? { ...classroom.customChallenge }
                            : { ...activeChallenge, id: `custom_${activeChallenge.id}` };
                          base.level = nextLvl;
                          onUpdateCustomChallenge(base);
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                      >
                        <option value={1}>1 – Početnik</option>
                        <option value={2}>2 – Istraživač</option>
                        <option value={3}>3 – Ekspert</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="edit-maxsteps"
                        className="block text-xs font-semibold text-slate-600 mb-1"
                      >
                        Najviše koraka
                      </label>
                      <input
                        id="edit-maxsteps"
                        type="number"
                        min={4}
                        max={60}
                        value={activeChallenge.maxSteps}
                        onChange={(e) => {
                          const val = Math.max(4, Math.min(60, Number(e.target.value) || 12));
                          const base = classroom.customChallenge
                            ? { ...classroom.customChallenge }
                            : { ...activeChallenge, id: `custom_${activeChallenge.id}` };
                          base.maxSteps = val;
                          onUpdateCustomChallenge(base);
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-slate-600 mb-2">
                      Dopuštene naredbe
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {(['forward', 'left', 'right', 'repeat', 'if', 'stop'] as CommandType[]).map(
                        (cmd) => {
                          const checked = activeChallenge.availableCommands.includes(cmd);
                          return (
                            <label
                              key={cmd}
                              className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                                checked
                                  ? 'bg-blue-50 border-blue-200 text-blue-900'
                                  : 'bg-slate-50 border-slate-200 text-slate-500'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleAvailableCmd(cmd)}
                                className="accent-blue-600"
                              />
                              <span>{COMMAND_LABELS[cmd]}</span>
                            </label>
                          );
                        }
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STUDENTS & LEADERBOARD TAB */}
            {tab === 'students' && (
              <div className="flex flex-col gap-4">
                {compareIds.length === 2 && (
                  <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs sm:text-sm font-semibold text-blue-900">
                      Odabrana 2 učenika za usporedbu na projektoru.
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const first = records.find((r) => r.studentId === compareIds[0]);
                          const second = records.find((r) => r.studentId === compareIds[1]);
                          if (first) setModalStudents({ first, second });
                        }}
                        className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Columns2 className="w-4 h-4" />
                        <span>Usporedi rješenja</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCompareIds([])}
                        className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        Poništi
                      </button>
                    </div>
                  </div>
                )}

                {records.length === 0 ? (
                  <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
                    <p className="text-sm font-semibold text-slate-800 mb-1">
                      Nema aktivnih učenika u evidenciji
                    </p>
                    <p className="text-xs text-slate-500 mb-4">
                      Kad učenici pokrenu algoritam ili kliknu pomoć, pojavit će se ovdje. Možeš pokrenuti i demo podatke.
                    </p>
                    <button
                      type="button"
                      onClick={onStartDemoClassroom}
                      className="px-4 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                    >
                      Pokreni demo učionicu
                    </button>
                  </div>
                ) : (
                  <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[680px]">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-4">Usporedi</th>
                          <th className="py-3 px-4">Učenik</th>
                          <th className="py-3 px-3">Razred</th>
                          <th className="py-3 px-3">Status</th>
                          <th className="py-3 px-3 text-right">Pokušaji</th>
                          <th className="py-3 px-3 text-right">Koraci</th>
                          <th className="py-3 px-3 text-right">Vrijeme</th>
                          <th className="py-3 px-3 text-right">Bodovi</th>
                          <th className="py-3 px-4 text-right">Projektor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {sortedLeaderboard.map((s) => {
                          const isChecked = compareIds.includes(s.studentId);
                          return (
                            <tr key={s.studentId} className="hover:bg-slate-50/70">
                              <td className="py-3 px-4">
                                <input
                                  type="checkbox"
                                  aria-label={`Označi ${s.name} za usporedbu`}
                                  checked={isChecked}
                                  onChange={() => handleToggleCompare(s.studentId)}
                                  className="w-4 h-4 accent-blue-600 cursor-pointer"
                                />
                              </td>
                              <td className="py-3 px-4 font-semibold text-slate-900">
                                {s.name}
                                {s.isDemo && (
                                  <span className="ml-1.5 text-[11px] font-normal text-purple-700">
                                    simulirano
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-slate-600 tabular-nums">
                                {s.grade}. r.
                              </td>
                              <td className="py-3 px-3">
                                {s.helpRequested && !s.helpResolved ? (
                                  <button
                                    type="button"
                                    onClick={() => onResolveHelp(s.studentId)}
                                    className="text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
                                  >
                                    Traži pomoć (riješi)
                                  </button>
                                ) : s.status === 'završio' ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Završio
                                  </span>
                                ) : (
                                  <span className="text-xs text-slate-600">Rješava</span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                                {s.attempts}
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                                {s.executedSteps}
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                                {s.bestTimeSec !== null ? `${s.bestTimeSec} s` : '—'}
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-slate-900">
                                {classroom.mode === 'collaborative' ? '—' : s.score}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => setModalStudents({ first: s, second: null })}
                                  className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Presentation className="w-3.5 h-3.5" />
                                  <span>Prikaži</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {classroom.mode === 'collaborative' && (
                  <p className="text-xs text-teal-800">
                    U suradničkom načinu rada pojedinačni bodovi su skriveni na ljestvici kako bi se potaknula razredna suradnja.
                  </p>
                )}
              </div>
            )}

            {/* POLL CONTROL TAB */}
            {tab === 'poll' && (
              <div className="flex flex-col gap-4">
                <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-3">
                  <h3 className="text-base font-bold text-slate-900">
                    Pošalji anketu predviđanja
                  </h3>
                  <input
                    type="text"
                    value={customPollQuestion}
                    onChange={(e) => setCustomPollQuestion(e.target.value)}
                    placeholder="Prilagođeno pitanje (neobavezno)..."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {PRESET_POLLS.map((p, idx) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleLaunchPoll(p)}
                        className="p-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-left text-xs font-semibold text-slate-800 cursor-pointer"
                      >
                        Anketa {idx + 1}: {p.question}
                      </button>
                    ))}
                  </div>
                </section>

                {classroom.activePoll && (
                  <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900">
                        Aktivna anketa: {classroom.activePoll.question}
                      </h4>
                      <span className="text-xs font-semibold text-slate-500">
                        {classroom.activePoll.revealed
                          ? 'Odgovor objavljen'
                          : classroom.activePoll.isOpen
                            ? 'Glasanje otvoreno'
                            : 'Glasanje zatvoreno'}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2">
                      {classroom.activePoll.options.map((opt) => {
                        const totals = getPollTotals(classroom.activePoll!);
                        const votes = totals[opt.id] ?? 0;
                        const total = Object.values(totals).reduce((a, b) => a + b, 0);
                        const pct = total > 0 ? Math.round((votes / total) * 100) : 0;
                        return (
                          <div key={opt.id} className="flex flex-col gap-1">
                            <div className="flex justify-between text-xs text-slate-700">
                              <span>
                                <strong>{opt.id}.</strong> {opt.label}
                                {classroom.activePoll!.correctOptionId === opt.id && (
                                  <span className="ml-1.5 text-teal-700 font-semibold">(točan)</span>
                                )}
                              </span>
                              <span className="font-mono tabular-nums">
                                {votes} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full bg-blue-600 rounded-full transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateClassroom({
                            activePoll: {
                              ...classroom.activePoll!,
                              isOpen: false,
                            },
                          })
                        }
                        className="px-4 py-2 min-h-[40px] rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        Zatvori glasanje
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateClassroom({
                            activePoll: {
                              ...classroom.activePoll!,
                              isOpen: false,
                              revealed: true,
                            },
                          })
                        }
                        className="px-4 py-2 min-h-[40px] rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        Objavi točan odgovor
                      </button>
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* ANALYTICS & AWARDS TAB */}
            {tab === 'analytics' && (
              <div className="flex flex-col gap-5">
                {/* KPI strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="bg-white rounded-xl border border-slate-200 p-4">
                    <p className="text-xs text-slate-500">Aktivni učenici</p>
                    <p className="text-2xl font-extrabold font-mono text-slate-900 tabular-nums mt-1">
                      {activeCount}
                    </p>
                  </div>
                  <div className="bg-white rounded-xl border border-slate-200 p-4">
                    <p className="text-xs text-slate-500">Završeni izazovi</p>
                    <p className="text-2xl font-extrabold font-mono text-teal-700 tabular-nums mt-1">
                      {completedCount}
                    </p>
                  </div>
                  <div className="bg-white rounded-xl border border-slate-200 p-4">
                    <p className="text-xs text-slate-500">Prosječno pokušaja</p>
                    <p className="text-2xl font-extrabold font-mono text-blue-700 tabular-nums mt-1">
                      {avgAttempts}
                    </p>
                  </div>
                  <div className="bg-white rounded-xl border border-slate-200 p-4">
                    <p className="text-xs text-slate-500">Prosječno vrijeme</p>
                    <p className="text-2xl font-extrabold font-mono text-purple-700 tabular-nums mt-1">
                      {avgTime > 0 ? `${avgTime} s` : '—'}
                    </p>
                  </div>
                </div>

                {/* Charts */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
                    <h3 className="text-sm font-bold text-slate-900 mb-4">
                      Raspodjela bodova
                    </h3>
                    <div className="grid grid-cols-4 gap-3 items-end h-36">
                      {scoreBuckets.map((b) => (
                        <div key={b.label} className="flex flex-col items-center gap-1.5 h-full justify-end">
                          <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums">
                            {b.count}
                          </span>
                          <div
                            className="w-full rounded-t-md bg-blue-600 transition-all"
                            style={{
                              height: `${Math.max(6, Math.round((b.count / maxBucket) * 100))}%`,
                            }}
                          />
                          <span className="text-[11px] text-slate-500 text-center">
                            {b.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
                    <h3 className="text-sm font-bold text-slate-900 mb-4">
                      Najčešće pogreške
                    </h3>
                    <div className="flex flex-col gap-2.5">
                      {(['sudar', 'rub', 'nedovrseno', 'prerani_stop', 'petlja'] as ErrorCategory[]).map(
                        (cat) => {
                          const cnt = errorCounts[cat] ?? 0;
                          const pct =
                            activeCount > 0 ? Math.round((cnt / activeCount) * 100) : 0;
                          return (
                            <div key={cat} className="flex flex-col gap-1">
                              <div className="flex justify-between text-xs text-slate-700">
                                <span>{ERROR_CATEGORY_LABELS[cat]}</span>
                                <span className="font-mono tabular-nums">{cnt}</span>
                              </div>
                              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className="h-full bg-purple-600 rounded-full"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        }
                      )}
                    </div>
                  </div>
                </div>

                {/* Teacher-assigned awards */}
                <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-600" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Priznanja razreda (dodjeljuje učitelj)
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {AWARD_TEMPLATES.map((tpl) => {
                      const assigned = classroom.awards.find((a) => a.id === tpl.id);
                      return (
                        <div
                          key={tpl.id}
                          className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex flex-col gap-2"
                        >
                          <div>
                            <p className="text-sm font-bold text-slate-900">{tpl.title}</p>
                            <p className="text-xs text-slate-600">{tpl.description}</p>
                          </div>
                          <select
                            aria-label={`Dodijeli priznanje ${tpl.title}`}
                            value={assigned?.studentId ?? ''}
                            onChange={(e) => {
                              if (e.target.value) onAssignAward(tpl.id, e.target.value);
                            }}
                            className="px-2.5 py-2 rounded-md border border-slate-300 bg-white text-xs text-slate-900 cursor-pointer"
                          >
                            <option value="">Odaberi učenika...</option>
                            {records.map((r) => (
                              <option key={r.studentId} value={r.studentId}>
                                {r.name} ({r.grade}. r.)
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Export & Delete */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    disabled={records.length === 0}
                    onClick={() => exportResultsCSV(records)}
                    className="px-4 py-2.5 min-h-[44px] rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-40 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Preuzmi CSV rezultate</span>
                  </button>

                  {!confirmClear ? (
                    <button
                      type="button"
                      disabled={records.length === 0}
                      onClick={() => setConfirmClear(true)}
                      className="px-4 py-2.5 min-h-[44px] rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Obriši rezultate</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-rose-700">
                        Sigurno obrisati sve rezultate?
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onClearResults();
                          setConfirmClear(false);
                        }}
                        className="px-3 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Da, obriši
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        Odustani
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {modalStudents && (
        <CompareModal
          first={modalStudents.first}
          second={modalStudents.second}
          onClose={() => setModalStudents(null)}
        />
      )}
    </div>
  );
};
