import React, { useState } from 'react';
import { Lightbulb, Compass, SearchCheck, Loader2 } from 'lucide-react';
import { Challenge, CommandBlock, ExecutionResult, HelpLevel } from '../types';
import { askAlgoMentor, MentorResponse } from '../utils/algoMentor';

interface AlgoMentorPanelProps {
  challenge: Challenge;
  blocks: CommandBlock[];
  lastResult: ExecutionResult | null;
  grade: number;
}

export const AlgoMentorPanel: React.FC<AlgoMentorPanelProps> = ({
  challenge,
  blocks,
  lastResult,
  grade,
}) => {
  const [loadingLevel, setLoadingLevel] = useState<HelpLevel | null>(null);
  const [response, setResponse] = useState<MentorResponse | null>(null);
  const [activeLevel, setActiveLevel] = useState<HelpLevel | null>(null);

  const handleAsk = async (level: HelpLevel) => {
    setLoadingLevel(level);
    setActiveLevel(level);
    try {
      const res = await askAlgoMentor({
        level,
        challenge,
        blocks,
        lastResult,
        grade,
      });
      setResponse(res);
    } finally {
      setLoadingLevel(null);
    }
  };

  const levelLabels: Record<HelpLevel, string> = {
    small: 'Mali trag',
    big: 'Veći trag',
    explain_error: 'Objasni mi pogrešku',
  };

  return (
    <section
      aria-label="AlgoMentor pomoćnik"
      className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">AlgoMentor</h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Ne daje gotovo rješenje — vodi te pitanjima i tragovima prilagođenim {grade}. razredu.
          </p>
        </div>
        {response && (
          <span className="text-xs text-slate-500">
            {response.source === 'ai' ? 'AI mentor' : 'Ugrađeni trag'}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={loadingLevel !== null}
          onClick={() => handleAsk('small')}
          className="px-3.5 py-2 min-h-[42px] rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          <Lightbulb className="w-4 h-4" />
          <span>Mali trag</span>
        </button>

        <button
          type="button"
          disabled={loadingLevel !== null}
          onClick={() => handleAsk('big')}
          className="px-3.5 py-2 min-h-[42px] rounded-lg border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          <Compass className="w-4 h-4" />
          <span>Veći trag</span>
        </button>

        <button
          type="button"
          disabled={loadingLevel !== null}
          onClick={() => handleAsk('explain_error')}
          className="px-3.5 py-2 min-h-[42px] rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          <SearchCheck className="w-4 h-4" />
          <span>Objasni mi pogrešku</span>
        </button>
      </div>

      {loadingLevel && (
        <div className="mt-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
          <span>AlgoMentor razmišlja o tvom algoritmu...</span>
        </div>
      )}

      {!loadingLevel && response && activeLevel && (
        <div className="mt-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
          <p className="text-xs font-semibold text-slate-500 mb-1">
            {levelLabels[activeLevel]}
          </p>
          <p className="text-sm text-slate-800 leading-relaxed">{response.text}</p>
        </div>
      )}
    </section>
  );
};
