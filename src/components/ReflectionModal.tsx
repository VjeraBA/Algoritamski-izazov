import React, { useState } from 'react';
import { X, CheckCircle2 } from 'lucide-react';
import { ReflectionEntry } from '../types';

interface ReflectionModalProps {
  challengeId: string;
  challengeTitle: string;
  score: number;
  scoreExplanation: string;
  onSave: (entry: ReflectionEntry) => void;
  onClose: () => void;
  onNextChallenge?: () => void;
}

const DIFFICULTY_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'Vrlo lako',
  2: 'Lako',
  3: 'Srednje',
  4: 'Zahtjevno',
  5: 'Vrlo teško',
};

export const ReflectionModal: React.FC<ReflectionModalProps> = ({
  challengeId,
  challengeTitle,
  score,
  scoreExplanation,
  onSave,
  onClose,
  onNextChallenge,
}) => {
  const [difficulty, setDifficulty] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [learned, setLearned] = useState('');
  const [improve, setImprove] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      challengeId,
      challengeTitle,
      difficulty,
      learned: learned.trim(),
      improve: improve.trim(),
      createdAt: new Date().toISOString(),
    });
    if (onNextChallenge) {
      onNextChallenge();
    } else {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reflection-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 sm:p-6 shadow-xl max-h-[92dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2 text-teal-700 font-semibold text-sm mb-1">
              <CheckCircle2 className="w-5 h-5" />
              <span>Zadatak uspješno riješen!</span>
            </div>
            <h2 id="reflection-title" className="text-xl font-bold text-slate-900">
              {challengeTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zatvori prozor"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Score summary */}
        <div className="rounded-xl bg-teal-50 border border-teal-200 p-4 mb-5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-semibold text-teal-900">Osvojeni bodovi</span>
            <span className="text-2xl font-extrabold font-mono text-teal-800 tabular-nums">
              {score} / 150
            </span>
          </div>
          <p className="text-xs text-teal-800 mt-1.5 leading-relaxed">
            {scoreExplanation}
          </p>
        </div>

        {/* 3 Reflection questions */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <span className="block text-sm font-semibold text-slate-900 mb-2">
              1. Koliko mi je zadatak bio težak?
            </span>
            <div className="grid grid-cols-5 gap-1.5">
              {([1, 2, 3, 4, 5] as const).map((level) => {
                const active = difficulty === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setDifficulty(level)}
                    className={`py-2 px-1 rounded-lg border text-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="font-mono font-bold text-sm">{level}</div>
                    <div className="text-[10px] leading-tight mt-0.5 truncate">
                      {DIFFICULTY_LABELS[level]}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="refl-learned"
              className="block text-sm font-semibold text-slate-900 mb-1.5"
            >
              2. Što sam danas naučio/la? <span className="font-normal text-slate-500">(neobavezno)</span>
            </label>
            <textarea
              id="refl-learned"
              rows={2}
              value={learned}
              onChange={(e) => setLearned(e.target.value)}
              placeholder="npr. Kako koristiti petlju Ponovi da skratim program..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="refl-improve"
              className="block text-sm font-semibold text-slate-900 mb-1.5"
            >
              3. Što bih sljedeći put mogao/la napraviti bolje? <span className="font-normal text-slate-500">(neobavezno)</span>
            </label>
            <textarea
              id="refl-improve"
              rows={2}
              value={improve}
              onChange={(e) => setImprove(e.target.value)}
              placeholder="npr. Prvo bih isplanirao/la putanju na mreži..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[44px] rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
            >
              Preskoči
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 min-h-[44px] rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
            >
              {onNextChallenge ? 'Spremi i idi na sljedeći' : 'Spremi osvrt'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
