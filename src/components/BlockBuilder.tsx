import React, { useState } from 'react';
import {
  ArrowUp,
  CornerUpLeft,
  CornerUpRight,
  GitBranch,
  OctagonX,
  Repeat,
  ChevronUp,
  ChevronDown,
  Trash2,
  Plus,
} from 'lucide-react';
import { CommandBlock, CommandType, ConditionType } from '../types';
import {
  COMMAND_LABELS,
  CONDITION_LABELS,
  createCommandBlock,
  countCommandBlocks,
} from '../utils/engine';

interface BlockBuilderProps {
  blocks: CommandBlock[];
  availableCommands: CommandType[];
  activeBlockIds: string[];
  optimalBlocks: number;
  maxSteps: number;
  executedSteps: number;
  onChange: (nextBlocks: CommandBlock[]) => void;
  onUserInteraction?: () => void;
  disabled?: boolean;
  readOnly?: boolean;
  title?: string;
}

const COMMAND_STYLES: Record<
  CommandType,
  { bg: string; border: string; text: string; iconBg: string }
> = {
  forward: {
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    text: 'text-blue-900',
    iconBg: 'bg-blue-600 text-white',
  },
  left: {
    bg: 'bg-indigo-50',
    border: 'border-indigo-200',
    text: 'text-indigo-900',
    iconBg: 'bg-indigo-600 text-white',
  },
  right: {
    bg: 'bg-sky-50',
    border: 'border-sky-200',
    text: 'text-sky-900',
    iconBg: 'bg-sky-600 text-white',
  },
  repeat: {
    bg: 'bg-purple-50',
    border: 'border-purple-200',
    text: 'text-purple-900',
    iconBg: 'bg-purple-700 text-white',
  },
  if: {
    bg: 'bg-teal-50',
    border: 'border-teal-200',
    text: 'text-teal-900',
    iconBg: 'bg-teal-700 text-white',
  },
  stop: {
    bg: 'bg-rose-50',
    border: 'border-rose-200',
    text: 'text-rose-900',
    iconBg: 'bg-rose-600 text-white',
  },
};

export function renderCommandIcon(type: CommandType, className = 'w-4 h-4') {
  switch (type) {
    case 'forward':
      return <ArrowUp className={className} />;
    case 'left':
      return <CornerUpLeft className={className} />;
    case 'right':
      return <CornerUpRight className={className} />;
    case 'repeat':
      return <Repeat className={className} />;
    case 'if':
      return <GitBranch className={className} />;
    case 'stop':
      return <OctagonX className={className} />;
  }
}

function appendToContainer(
  list: CommandBlock[],
  targetId: string | null,
  newBlock: CommandBlock
): CommandBlock[] {
  if (!targetId) {
    return [...list, newBlock];
  }
  return list.map((b) => {
    if (b.id === targetId && (b.type === 'repeat' || b.type === 'if')) {
      return { ...b, children: [...(b.children ?? []), newBlock] };
    }
    if (b.children) {
      return { ...b, children: appendToContainer(b.children, targetId, newBlock) };
    }
    return b;
  });
}

function removeBlockById(list: CommandBlock[], id: string): CommandBlock[] {
  return list
    .filter((b) => b.id !== id)
    .map((b) =>
      b.children ? { ...b, children: removeBlockById(b.children, id) } : b
    );
}

function updateBlockById(
  list: CommandBlock[],
  id: string,
  updater: (b: CommandBlock) => CommandBlock
): CommandBlock[] {
  return list.map((b) => {
    if (b.id === id) return updater(b);
    if (b.children) {
      return { ...b, children: updateBlockById(b.children, id, updater) };
    }
    return b;
  });
}

function moveBlockInList(
  list: CommandBlock[],
  id: string,
  delta: -1 | 1
): CommandBlock[] {
  const idx = list.findIndex((b) => b.id === id);
  if (idx >= 0) {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= list.length) return list;
    const copy = [...list];
    const [item] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, item);
    return copy;
  }
  return list.map((b) =>
    b.children ? { ...b, children: moveBlockInList(b.children, id, delta) } : b
  );
}

function findBlockExists(list: CommandBlock[], id: string | null): boolean {
  if (!id) return false;
  for (const b of list) {
    if (b.id === id) return true;
    if (b.children && findBlockExists(b.children, id)) return true;
  }
  return false;
}

export const BlockBuilder: React.FC<BlockBuilderProps> = ({
  blocks,
  availableCommands,
  activeBlockIds,
  optimalBlocks,
  maxSteps,
  executedSteps,
  onChange,
  onUserInteraction,
  disabled = false,
  readOnly = false,
  title = 'Algoritam (naredbe)',
}) => {
  const [selectedContainerId, setSelectedContainerId] = useState<string | null>(null);

  const effectiveTargetId = findBlockExists(blocks, selectedContainerId)
    ? selectedContainerId
    : null;

  const totalBlocks = countCommandBlocks(blocks);

  const handleAdd = (type: CommandType) => {
    if (disabled || readOnly) return;
    onUserInteraction?.();
    const newBlock = createCommandBlock(type);
    const next = appendToContainer(blocks, effectiveTargetId, newBlock);
    onChange(next);
    if (type === 'repeat' || type === 'if') {
      setSelectedContainerId(newBlock.id);
    }
  };

  const handleRemove = (id: string) => {
    if (disabled || readOnly) return;
    onUserInteraction?.();
    if (selectedContainerId === id) setSelectedContainerId(null);
    onChange(removeBlockById(blocks, id));
  };

  const handleMove = (id: string, delta: -1 | 1) => {
    if (disabled || readOnly) return;
    onUserInteraction?.();
    onChange(moveBlockInList(blocks, id, delta));
  };

  const handleUpdateCount = (id: string, count: number) => {
    if (disabled || readOnly) return;
    onUserInteraction?.();
    onChange(
      updateBlockById(blocks, id, (b) => ({
        ...b,
        count: Math.max(1, Math.min(12, count)),
      }))
    );
  };

  const handleUpdateCondition = (id: string, condition: ConditionType) => {
    if (disabled || readOnly) return;
    onUserInteraction?.();
    onChange(
      updateBlockById(blocks, id, (b) => ({
        ...b,
        condition,
      }))
    );
  };

  const renderBlockList = (list: CommandBlock[], depth = 0) => {
    if (list.length === 0) {
      return (
        <div className="py-5 px-4 text-center text-xs sm:text-sm text-slate-400 border border-dashed border-slate-200 rounded-lg bg-slate-50/70">
          {depth === 0
            ? 'Dodirni naredbu iznad kako bi započeo/la svoj algoritam.'
            : 'Dodirni naredbu iznad dok je ovaj blok označen.'}
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-2">
        {list.map((block, index) => {
          const style = COMMAND_STYLES[block.type];
          const isActive = activeBlockIds.includes(block.id);
          const isContainer = block.type === 'repeat' || block.type === 'if';
          const isSelectedTarget = effectiveTargetId === block.id;

          return (
            <div
              key={block.id}
              className={`rounded-lg border transition-all ${style.bg} ${
                isActive
                  ? 'ring-2 ring-amber-400 border-amber-500 animate-step-pulse'
                  : isSelectedTarget
                    ? 'ring-2 ring-blue-500 border-blue-400'
                    : style.border
              }`}
            >
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 min-h-[44px]">
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  <span
                    className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${style.iconBg}`}
                    aria-hidden="true"
                  >
                    {renderCommandIcon(block.type, 'w-3.5 h-3.5')}
                  </span>

                  <span className={`text-sm font-semibold whitespace-nowrap ${style.text}`}>
                    {block.type === 'repeat'
                      ? 'Ponovi'
                      : block.type === 'if'
                        ? 'Ako'
                        : COMMAND_LABELS[block.type]}
                  </span>

                  {block.type === 'repeat' && (
                    <div className="inline-flex items-center gap-1">
                      <select
                        aria-label="Broj ponavljanja"
                        value={block.count ?? 3}
                        disabled={disabled || readOnly}
                        onChange={(e) =>
                          handleUpdateCount(block.id, Number(e.target.value))
                        }
                        className="px-2 py-1 text-xs font-mono font-semibold bg-white border border-purple-200 rounded-md text-purple-900 cursor-pointer"
                      >
                        {[2, 3, 4, 5, 6, 7, 8, 9, 10, 12].map((n) => (
                          <option key={n} value={n}>
                            {n}×
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {block.type === 'if' && (
                    <select
                      aria-label="Uvjet naredbe"
                      value={block.condition ?? 'obstacle_ahead'}
                      disabled={disabled || readOnly}
                      onChange={(e) =>
                        handleUpdateCondition(
                          block.id,
                          e.target.value as ConditionType
                        )
                      }
                      className="px-2 py-1 text-xs font-medium bg-white border border-teal-200 rounded-md text-teal-900 max-w-[180px] sm:max-w-none cursor-pointer"
                    >
                      {(Object.keys(CONDITION_LABELS) as ConditionType[]).map(
                        (cond) => (
                          <option key={cond} value={cond}>
                            {CONDITION_LABELS[cond]}
                          </option>
                        )
                      )}
                    </select>
                  )}

                  {isActive && (
                    <span className="text-[11px] font-semibold text-amber-800 whitespace-nowrap">
                      Izvršava se
                    </span>
                  )}
                </div>

                {!readOnly && (
                  <div className="flex items-center gap-0.5 shrink-0">
                    {isContainer && (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() =>
                          setSelectedContainerId(
                            isSelectedTarget ? null : block.id
                          )
                        }
                        className={`px-2 py-1 text-xs font-semibold rounded-md inline-flex items-center gap-1 transition-colors cursor-pointer ${
                          isSelectedTarget
                            ? 'bg-blue-600 text-white'
                            : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                        }`}
                        title={
                          isSelectedTarget
                            ? 'Dodaješ unutar ovog bloka (klikni za izlaz)'
                            : 'Dodaj naredbe unutar ovog bloka'
                        }
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">
                          {isSelectedTarget ? 'Unutra' : 'Dodaj unutra'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={disabled || index === 0}
                      onClick={() => handleMove(block.id, -1)}
                      aria-label="Pomakni gore"
                      className="p-1.5 rounded-md text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={disabled || index === list.length - 1}
                      onClick={() => handleMove(block.id, 1)}
                      aria-label="Pomakni dolje"
                      className="p-1.5 rounded-md text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => handleRemove(block.id)}
                      aria-label="Obriši naredbu"
                      className="p-1.5 rounded-md text-rose-600 hover:bg-white hover:text-rose-700 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {isContainer && (
                <div className="px-2.5 pb-2.5 pl-6">
                  {renderBlockList(block.children ?? [], depth + 1)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        <div className="flex items-center gap-2 text-xs font-mono text-slate-600 tabular-nums">
          <span>
            Naredbi: <strong className="text-slate-900">{totalBlocks}</strong> (opt.{' '}
            {optimalBlocks})
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Koraci: <strong className="text-slate-900">{executedSteps}</strong>/{maxSteps}
          </span>
        </div>
      </div>

      {/* Command Palette */}
      {!readOnly && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              {effectiveTargetId
                ? 'Odabrano umetanje: unutar bloka (petlja/uvjet)'
                : 'Dodaj naredbu na kraj programa'}
            </span>
            {effectiveTargetId && (
              <button
                type="button"
                onClick={() => setSelectedContainerId(null)}
                className="text-blue-600 font-semibold hover:underline cursor-pointer whitespace-nowrap"
              >
                Vrati na glavnu razinu
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {availableCommands.map((cmd) => {
              const s = COMMAND_STYLES[cmd];
              return (
                <button
                  key={cmd}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleAdd(cmd)}
                  className={`flex items-center gap-2 px-3 py-2.5 min-h-[44px] rounded-lg border text-left transition-colors cursor-pointer disabled:opacity-45 ${s.bg} ${s.border} ${s.text} hover:brightness-95 active:scale-[0.98]`}
                >
                  <span
                    className={`w-6 h-6 rounded flex items-center justify-center shrink-0 ${s.iconBg}`}
                    aria-hidden="true"
                  >
                    {renderCommandIcon(cmd, 'w-3.5 h-3.5')}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold whitespace-nowrap truncate">
                    {COMMAND_LABELS[cmd]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Program workspace */}
      <div className="max-h-[340px] sm:max-h-[400px] overflow-y-auto pr-0.5">
        {renderBlockList(blocks, 0)}
      </div>

      {!readOnly && blocks.length > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onUserInteraction?.();
              setSelectedContainerId(null);
              onChange([]);
            }}
            className="text-xs font-semibold text-slate-500 hover:text-rose-600 transition-colors cursor-pointer disabled:opacity-40"
          >
            Očisti sve naredbe
          </button>
        </div>
      )}
    </div>
  );
};
