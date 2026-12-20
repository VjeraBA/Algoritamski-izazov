import React, { useState } from 'react';
import { Bot, Bug, BarChart3, ArrowRight, Presentation } from 'lucide-react';
import { StudentSession } from '../types';

interface StudentOnboardingProps {
  onJoin: (session: StudentSession) => void;
  onStartDemoClassroom: () => void;
  onOpenTeacherMode: () => void;
  isApiramaSync: boolean;
}

export const StudentOnboarding: React.FC<StudentOnboardingProps> = ({
  onJoin,
  onStartDemoClassroom,
  onOpenTeacherMode,
  isApiramaSync,
}) => {
  const [name, setName] = useState('');
  const [grade, setGrade] = useState<5 | 6 | 7 | 8>(6);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim();
    if (cleaned.length < 2) {
      setError('Upiši svoje ime ili nadimak (najmanje 2 znaka).');
      return;
    }
    setError('');
    const session: StudentSession = {
      id: `st_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`,
      name: cleaned.slice(0, 32),
      grade,
      joinedAt: new Date().toISOString(),
    };
    onJoin(session);
  };

  return (
    <div className="min-h-[100dvh] bg-[#F6F8FC] flex flex-col justify-center px-4 py-10">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        {/* Left editorial welcome & value overview */}
        <div className="lg:col-span-7 flex flex-col justify-center">
          <p className="text-sm font-semibold text-blue-700 mb-3">
            Informatika za 5.–8. razred · Pametna učionica uživo
          </p>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12] mb-5">
            Algoritamski izazov
          </h1>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mb-8">
            Slaži vizualne naredbe, upravljaj robotom kroz labirint, koristi petlje i uvjete te otkrivaj pogreške u programu — uživo na mobitelu, tabletu ili pametnoj ploči.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 border-t border-slate-200 pt-6">
            <div>
              <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm mb-1">
                <Bot className="w-4 h-4 text-blue-600" />
                <span>Laboratorij robota</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Tri razine zadataka: Početnik, Istraživač i Ekspert.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm mb-1">
                <Bug className="w-4 h-4 text-purple-700" />
                <span>Lovci na bugove</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Pronađi i ispravi pogreške u redoslijedu, petljama i uvjetima.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm mb-1">
                <BarChart3 className="w-4 h-4 text-teal-700" />
                <span>Prognoza i analiza</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Glasuj za rezultat algoritma i prati napredak cijelog razreda.
              </p>
            </div>
          </div>

          <p className="mt-8 text-xs text-slate-500">
            {isApiramaSync
              ? 'Način rada: povezana učionica (sigurna predaja putem privatnog pretinca).'
              : 'Način rada: lokalni demo način u pregledniku (sinkronizacija između kartica istog preglednika; bez vanjske baze podataka).'}
          </p>
        </div>

        {/* Right entry card */}
        <div className="lg:col-span-5 flex flex-col justify-center">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900 mb-1">
              Pridruži se učionici
            </h2>
            <p className="text-sm text-slate-600 mb-6">
              Upiši svoje ime ili nadimak i odaberi razred. Bez lozinke i prijave.
            </p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              <div>
                <label
                  htmlFor="student-name"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Ime ili nadimak
                </label>
                <input
                  id="student-name"
                  type="text"
                  autoComplete="off"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="npr. Ana K."
                  className="w-full px-3.5 py-3 min-h-[46px] text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
                {error && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>
                )}
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-800 mb-2">
                  Odaberi razred
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {([5, 6, 7, 8] as const).map((g) => {
                    const active = grade === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGrade(g)}
                        className={`py-2.5 min-h-[44px] rounded-lg border text-sm font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {g}. r.
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 px-4 min-h-[48px] bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Uđi u laboratorij</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onStartDemoClassroom}
                className="w-full py-2.5 px-4 min-h-[44px] bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Pokreni demo učionicu
              </button>
              <button
                type="button"
                onClick={onOpenTeacherMode}
                className="w-full py-2.5 px-4 min-h-[44px] bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Presentation className="w-4 h-4" />
                <span>Učiteljski način i projektor</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
