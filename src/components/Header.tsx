import React from 'react';
import { AppView } from '../types';

interface HeaderProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onToggleTeacherSidebar: () => void;
  teacherSidebarOpen: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onSelectView,
  onToggleTeacherSidebar,
  teacherSidebarOpen,
}) => {
  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'lab', label: 'Laboratorij' },
    { id: 'debug', label: 'Lovci na bugove' },
    { id: 'poll', label: 'Prognoza' },
    { id: 'teacher', label: 'Nadzorna ploča' },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('lab')}
          className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-blue-700 transition-colors cursor-pointer"
        >
          Algoritamski izazov
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Glavna navigacija"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'text-blue-700 border-blue-600'
                    : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <button
          type="button"
          onClick={onToggleTeacherSidebar}
          className={`px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            teacherSidebarOpen
              ? 'bg-slate-900 text-white hover:bg-slate-800'
              : 'bg-blue-600 text-white hover:bg-blue-700'
          }`}
        >
          {teacherSidebarOpen ? 'Zatvori panel' : 'Učiteljski panel'}
        </button>
      </div>

      {/* Mobile compact single-line nav strip */}
      <nav
        aria-label="Mobilna navigacija"
        className="md:hidden border-t border-slate-100 px-3 py-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar bg-white"
      >
        {navItems.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
