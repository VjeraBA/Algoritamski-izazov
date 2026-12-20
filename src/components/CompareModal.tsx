import React from 'react';
import { X } from 'lucide-react';
import { StudentRecord } from '../types';
import { countCommandBlocks, formatProgramText } from '../utils/engine';

interface CompareModalProps {
  first: StudentRecord;
  second?: StudentRecord | null;
  onClose: () => void;
}

export const CompareModal: React.FC<CompareModalProps> = ({
  first,
  second,
  onClose,
}) => {
  const renderStudentCard = (student: StudentRecord) => {
    const blocks = countCommandBlocks(student.lastAlgorithm ?? []);
    const programText =
      student.lastAlgorithm && student.lastAlgorithm.length > 0
        ? formatProgramText(student.lastAlgorithm)
        : '(Nema spremljenog algoritma)';

    return (
      <div className="flex flex-col rounded-xl border border-slate-200 bg-slate-50 p-5 h-full">
        <div className="flex items-baseline justify-between gap-2 mb-1">
          <h3 className="text-xl font-bold text-slate-900">{student.name}</h3>
          <span className="text-sm font-mono font-semibold text-blue-700 tabular-nums">
            {student.score} bod.
          </span>
        </div>
        <p className="text-xs text-slate-600 mb-4">
          {student.grade}. razred · {student.currentChallengeTitle} · {blocks} naredbi · {student.executedSteps} koraka · {student.attempts} pokušaja
        </p>

        <pre className="flex-1 rounded-lg bg-slate-900 text-slate-100 p-4 text-sm sm:text-base font-mono leading-relaxed overflow-x-auto whitespace-pre-wrap">
          {programText}
        </pre>

        <div className="mt-3 text-xs text-slate-600">
          {student.isDemo
            ? 'Napomena: simulirani (demo) podatak.'
            : 'Stvarno rješenje učenika iz sesije.'}
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Projektor prikaz algoritma"
    >
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-5xl max-h-[92dvh] overflow-y-auto p-5 sm:p-7 shadow-2xl">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-semibold text-blue-700 mb-1">
              Projektor prikaz za razred
            </p>
            <h2 className="text-2xl font-extrabold text-slate-900">
              {second ? 'Usporedba dvaju rješenja' : 'Prikaz rješenja na projektoru'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zatvori projektor prikaz"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div
          className={`grid grid-cols-1 ${
            second ? 'md:grid-cols-2' : ''
          } gap-5`}
        >
          {renderStudentCard(first)}
          {second && renderStudentCard(second)}
        </div>

        {second && (
          <div className="mt-5 rounded-xl bg-blue-50 border border-blue-200 p-4 text-sm text-blue-900">
            <strong>Pitanje za razred:</strong> Koje rješenje koristi manje naredbi i zašto je lakše za čitanje i izmjenu?
            ({first.name}: {countCommandBlocks(first.lastAlgorithm ?? [])} blokova vs. {second.name}: {countCommandBlocks(second.lastAlgorithm ?? [])} blokova)
          </div>
        )}
      </div>
    </div>
  );
};
