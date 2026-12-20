import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  StepForward,
  RotateCcw,
  Pause,
  CheckCircle2,
  AlertTriangle,
  Volume2,
  VolumeX,
  Lightbulb,
} from 'lucide-react';
import { CommandBlock, DebugChallenge, ExecutionResult, ExecutionStep } from '../types';
import { DEBUG_CHALLENGES } from '../data/challenges';
import { cloneBlocks, executeAlgorithm, playSound } from '../utils/engine';
import { RobotGrid } from './RobotGrid';
import { BlockBuilder } from './BlockBuilder';

interface DebugLabViewProps {
  muted: boolean;
  onToggleMute: () => void;
  completedIds: string[];
  onDebugSolved: (challengeId: string) => void;
}

export const DebugLabView: React.FC<DebugLabViewProps> = ({
  muted,
  onToggleMute,
  completedIds,
  onDebugSolved,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const challenge: DebugChallenge = DEBUG_CHALLENGES[selectedIdx];

  const [blocks, setBlocks] = useState<CommandBlock[]>(() =>
    cloneBlocks(challenge.buggyProgram)
  );
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [hasObservedBug, setHasObservedBug] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    clearTimer();
    setBlocks(cloneBlocks(challenge.buggyProgram));
    setResult(null);
    setStepIdx(0);
    setIsPlaying(false);
    setIsPaused(false);
    setHasObservedBug(false);
    setShowHint(false);
  }, [challenge.id]);

  useEffect(() => {
    return () => clearTimer();
  }, []);

  const currentStep: ExecutionStep = result?.steps[stepIdx] ?? {
    stepIndex: 0,
    x: challenge.start.x,
    y: challenge.start.y,
    direction: challenge.startDirection,
    activeBlockIds: [],
    executedSteps: 0,
    trail: [{ ...challenge.start }],
    message: '1. korak: prvo pokreni zadani program i promotri gdje nastaje pogreška.',
    outcome: 'running',
    errorCategory: 'none',
  };

  useEffect(() => {
    if (!isPlaying || isPaused || !result) return;
    if (stepIdx >= result.steps.length - 1) {
      setIsPlaying(false);
      if (result.finalOutcome === 'success') {
        onDebugSolved(challenge.id);
      } else {
        setHasObservedBug(true);
      }
      return;
    }
    timerRef.current = window.setTimeout(() => {
      const nextIdx = stepIdx + 1;
      setStepIdx(nextIdx);
      const nextStep = result.steps[nextIdx];
      if (nextStep?.soundEvent) {
        playSound(nextStep.soundEvent, muted);
      }
    }, 420);
    return () => clearTimer();
  }, [isPlaying, isPaused, stepIdx, result, muted, challenge.id, onDebugSolved]);

  const handleRun = () => {
    clearTimer();
    const res = executeAlgorithm(blocks, challenge);
    setResult(res);
    setStepIdx(0);
    setIsPlaying(true);
    setIsPaused(false);
    playSound('click', muted);
  };

  const handleStep = () => {
    clearTimer();
    if (!result) {
      const res = executeAlgorithm(blocks, challenge);
      setResult(res);
      setStepIdx(res.steps.length > 1 ? 1 : 0);
      setIsPlaying(false);
      setIsPaused(true);
      const s = res.steps[res.steps.length > 1 ? 1 : 0];
      if (s?.soundEvent) playSound(s.soundEvent, muted);
      if (res.steps.length <= 2) {
        if (res.finalOutcome === 'success') onDebugSolved(challenge.id);
        else setHasObservedBug(true);
      }
      return;
    }
    if (stepIdx < result.steps.length - 1) {
      const nextIdx = stepIdx + 1;
      setStepIdx(nextIdx);
      setIsPlaying(false);
      setIsPaused(true);
      const s = result.steps[nextIdx];
      if (s?.soundEvent) playSound(s.soundEvent, muted);
      if (nextIdx === result.steps.length - 1) {
        if (result.finalOutcome === 'success') onDebugSolved(challenge.id);
        else setHasObservedBug(true);
      }
    }
  };

  const handleReset = (restoreBuggy = false) => {
    clearTimer();
    setResult(null);
    setStepIdx(0);
    setIsPlaying(false);
    setIsPaused(false);
    if (restoreBuggy) {
      setBlocks(cloneBlocks(challenge.buggyProgram));
    }
  };

  const isSolvedNow =
    result && stepIdx === result.steps.length - 1 && result.finalOutcome === 'success';
  const isAlreadyCompleted = completedIds.includes(challenge.id);

  const workflowSteps = [
    { label: '1. Pokreni', done: result !== null },
    { label: '2. Promotri', done: hasObservedBug || isSolvedNow },
    { label: '3. Pronađi', done: hasObservedBug || showHint || isSolvedNow },
    { label: '4. Ispravi', done: isSolvedNow },
    { label: '5. Testiraj', done: isSolvedNow },
  ];

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-5 sm:py-6 flex flex-col gap-5">
      {/* Header & challenge selector */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-purple-700 mb-1">
            Laboratorij za ispravljanje pogrešaka · Riješeno {completedIds.length}/{DEBUG_CHALLENGES.length}
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Lovci na bugove
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Svaki zadatak sadrži program s namjernom pogreškom. Pronađi uzrok, izmijeni blokove i ponovno testiraj robota.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          className="self-start sm:self-auto px-3 py-2 min-h-[40px] rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          <span>{muted ? 'Zvuk isključen' : 'Zvuk uključen'}</span>
        </button>
      </div>

      {/* Challenge tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {DEBUG_CHALLENGES.map((item, idx) => {
          const active = idx === selectedIdx;
          const solved = completedIds.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`px-3.5 py-2 min-h-[42px] rounded-lg border text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-purple-700 border-purple-700 text-white'
                  : solved
                    ? 'bg-teal-50 border-teal-200 text-teal-800 hover:bg-teal-100'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {solved && <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>{item.bugTypeLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Guided 5-step strip */}
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {workflowSteps.map((s) => (
          <div
            key={s.label}
            className={`px-2 py-2 rounded-lg text-center text-[11px] sm:text-xs font-semibold border transition-colors ${
              s.done
                ? 'bg-teal-50 border-teal-200 text-teal-800'
                : 'bg-white border-slate-200 text-slate-500'
            }`}
          >
            {s.label}
          </div>
        ))}
      </div>

      {/* Main split workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-4">
          <div>
            <p className="text-xs text-slate-500 mb-1">
              {challenge.gradeLabel} · Vrsta greške: {challenge.bugTypeLabel}
              {isAlreadyCompleted ? ' · Riješeno' : ''}
            </p>
            <h2 className="text-lg font-bold text-slate-900">{challenge.title}</h2>
            <p className="text-sm text-slate-600 mt-1">{challenge.description}</p>
          </div>

          <RobotGrid
            rows={challenge.rows}
            cols={challenge.cols}
            start={challenge.start}
            goal={challenge.goal}
            obstacles={challenge.obstacles}
            robotPosition={{ x: currentStep.x, y: currentStep.y }}
            robotDirection={currentStep.direction}
            trail={currentStep.trail}
            outcome={currentStep.outcome}
          />

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {isPlaying && !isPaused ? (
              <button
                type="button"
                onClick={() => setIsPaused(true)}
                className="flex-1 min-w-[120px] py-2.5 px-4 min-h-[44px] bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Pause className="w-4 h-4" />
                <span>Pauziraj</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={isPaused && result ? () => setIsPaused(false) : handleRun}
                className="flex-1 min-w-[120px] py-2.5 px-4 min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>{isPaused && result ? 'Nastavi' : 'Pokreni'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleStep}
              className="py-2.5 px-3.5 min-h-[44px] bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-sm font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <StepForward className="w-4 h-4" />
              <span>Korak</span>
            </button>

            <button
              type="button"
              onClick={() => handleReset(false)}
              className="py-2.5 px-3.5 min-h-[44px] bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-sm font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-4">
          <BlockBuilder
            title="Neispravan program (uredi ga)"
            blocks={blocks}
            availableCommands={challenge.availableCommands}
            activeBlockIds={currentStep.activeBlockIds}
            optimalBlocks={challenge.optimalBlocks}
            maxSteps={challenge.maxSteps}
            executedSteps={currentStep.executedSteps}
            onChange={(next) => {
              setBlocks(next);
              if (result) {
                setResult(null);
                setStepIdx(0);
              }
            }}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className="px-3 py-2 min-h-[40px] rounded-lg bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Lightbulb className="w-4 h-4" />
              <span>{showHint ? 'Sakrij trag' : 'Prikaži trag za bug'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleReset(true)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Vrati izvorni neispravan kod
            </button>
          </div>

          {showHint && (
            <div className="rounded-lg bg-purple-50 border border-purple-200 p-3.5 text-sm text-purple-900">
              <strong>Trag:</strong> {challenge.solutionHint}
            </div>
          )}
        </div>
      </div>

      {/* Feedback & explanation bar */}
      <div
        className={`rounded-xl border p-4 sm:p-5 ${
          isSolvedNow
            ? 'bg-teal-50 border-teal-200 text-teal-950'
            : currentStep.outcome === 'collision' ||
                currentStep.outcome === 'out_of_bounds' ||
                currentStep.outcome === 'incomplete' ||
                currentStep.outcome === 'stopped_early'
              ? 'bg-rose-50 border-rose-200 text-rose-950'
              : 'bg-white border-slate-200 text-slate-800'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {isSolvedNow ? (
            <CheckCircle2 className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
          ) : currentStep.outcome !== 'running' ? (
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          ) : null}
          <div className="flex-1">
            <p className="text-sm font-semibold">{currentStep.message}</p>
            {isSolvedNow && (
              <div className="mt-2 pt-2 border-t border-teal-200/80 text-sm text-teal-900 leading-relaxed">
                <strong>Što smo naučili:</strong> {challenge.postFixExplanation}
                {selectedIdx < DEBUG_CHALLENGES.length - 1 && (
                  <button
                    type="button"
                    onClick={() => setSelectedIdx((i) => i + 1)}
                    className="ml-3 underline font-semibold text-teal-800 cursor-pointer"
                  >
                    Sljedeći bug
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
