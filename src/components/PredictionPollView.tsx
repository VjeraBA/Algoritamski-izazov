import React, { useEffect, useState } from 'react';
import { CheckCircle2, Play, RotateCcw } from 'lucide-react';
import { ExecutionResult, PollState } from '../types';
import { executeAlgorithm, formatProgramText } from '../utils/engine';
import { getPollTotals } from '../utils/storage';
import { RobotGrid } from './RobotGrid';

interface PredictionPollViewProps {
  poll: PollState | null;
  studentId: string;
  onVote: (optionId: string) => void;
  demoMode: boolean;
}

export const PredictionPollView: React.FC<PredictionPollViewProps> = ({
  poll,
  studentId,
  onVote,
  demoMode,
}) => {
  const [simResult, setSimResult] = useState<ExecutionResult | null>(null);
  const [simStepIdx, setSimStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setSimResult(null);
    setSimStepIdx(0);
    setPlaying(false);
  }, [poll?.id]);

  useEffect(() => {
    if (!playing || !simResult) return;
    if (simStepIdx >= simResult.steps.length - 1) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => setSimStepIdx((i) => i + 1), 400);
    return () => window.clearTimeout(id);
  }, [playing, simStepIdx, simResult]);

  if (!poll) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Prognoza rezultata</h1>
        <p className="text-sm text-slate-600">
          Trenutno nema aktivne ankete. Učitelj može pokrenuti pitanje iz Učiteljskog panela.
        </p>
      </div>
    );
  }

  const myVote = poll.votes?.[studentId] ?? null;
  const totals = getPollTotals(poll);
  const totalVotes = Object.values(totals).reduce((sum, n) => sum + n, 0);

  const handleRunVerify = () => {
    const res = executeAlgorithm(poll.program, {
      rows: poll.gridRows,
      cols: poll.gridCols,
      start: poll.start,
      startDirection: poll.startDirection,
      goal: poll.goal,
      obstacles: poll.obstacles,
      maxSteps: 30,
    });
    setSimResult(res);
    setSimStepIdx(0);
    setPlaying(true);
  };

  const activeStep = simResult?.steps[simStepIdx] ?? {
    x: poll.start.x,
    y: poll.start.y,
    direction: poll.startDirection,
    trail: [{ ...poll.start }],
    outcome: 'running' as const,
    message: 'Promotri mrežu i algoritam pa odaberi odgovor prije pokretanja.',
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 sm:py-6 flex flex-col gap-5">
      <div>
        <p className="text-xs font-semibold text-teal-700 mb-1">
          Pogodi rezultat · {poll.isOpen ? 'Glasanje je otvoreno' : 'Glasanje je zatvoreno'}
          {demoMode ? ' · Uključuje demo glasove' : ''}
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          {poll.question}
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Grid & Program */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-4">
          <RobotGrid
            rows={poll.gridRows}
            cols={poll.gridCols}
            start={poll.start}
            goal={poll.goal}
            obstacles={poll.obstacles}
            robotPosition={{ x: activeStep.x, y: activeStep.y }}
            robotDirection={activeStep.direction}
            trail={activeStep.trail}
            outcome={activeStep.outcome}
            compact
          />

          <div>
            <p className="text-xs font-semibold text-slate-500 mb-1.5">
              Zadani algoritam
            </p>
            <pre className="rounded-lg bg-slate-900 text-slate-100 p-4 text-sm font-mono leading-relaxed overflow-x-auto whitespace-pre-wrap">
              {formatProgramText(poll.program)}
            </pre>
          </div>

          {poll.revealed && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRunVerify}
                className="flex-1 py-2.5 px-4 min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Provjeri simulacijom</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSimResult(null);
                  setSimStepIdx(0);
                  setPlaying(false);
                }}
                className="py-2.5 px-3.5 min-h-[44px] bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-sm font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset</span>
              </button>
            </div>
          )}
        </div>

        {/* Right: Voting options & live bar chart */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900">
              {poll.revealed ? 'Rezultati i točan odgovor' : 'Odaberi svoje predviđanje'}
            </h2>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              Ukupno glasova: {totalVotes}
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {poll.options.map((opt) => {
              const votes = totals[opt.id] ?? 0;
              const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
              const isSelected = myVote === opt.id;
              const isCorrect = poll.revealed && poll.correctOptionId === opt.id;

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!poll.isOpen || poll.revealed}
                  onClick={() => onVote(opt.id)}
                  className={`relative overflow-hidden rounded-xl border p-3.5 text-left transition-colors ${
                    isCorrect
                      ? 'border-teal-500 bg-teal-50'
                      : isSelected
                        ? 'border-blue-600 bg-blue-50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                  } ${!poll.isOpen || poll.revealed ? 'cursor-default' : 'cursor-pointer'}`}
                >
                  {/* Animated proportion bar behind label */}
                  <div
                    className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                      isCorrect
                        ? 'bg-teal-200/50'
                        : isSelected
                          ? 'bg-blue-200/50'
                          : 'bg-slate-100'
                    }`}
                    style={{ width: `${myVote || poll.revealed || !poll.isOpen ? pct : 0}%` }}
                    aria-hidden="true"
                  />

                  <div className="relative flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-xs font-bold uppercase text-slate-500 shrink-0">
                        {opt.id}.
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        {opt.label}
                      </span>
                      {isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                      )}
                    </div>

                    {(myVote || poll.revealed || !poll.isOpen) && (
                      <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums shrink-0">
                        {votes} ({pct}%)
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {!poll.revealed && myVote && (
            <p className="text-xs text-blue-700 font-medium">
              Tvoj glas je zabilježen. Točan odgovor bit će prikazan čim učitelj zatvori glasanje i objavi rezultat.
            </p>
          )}

          {!poll.revealed && !myVote && poll.isOpen && (
            <p className="text-xs text-slate-500">
              Odaberi jedan odgovor iznad. Rezultati glasanja prikazuju se odmah nakon tvog glasa, a točan odgovor nakon zatvaranja ankete.
            </p>
          )}

          {poll.revealed && (
            <div className="rounded-xl bg-teal-50 border border-teal-200 p-4 text-sm text-teal-950 leading-relaxed">
              <strong className="block mb-1">Objašnjenje:</strong>
              {poll.explanation}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
