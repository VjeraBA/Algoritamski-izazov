import {
  Challenge,
  CommandBlock,
  CommandType,
  ConditionType,
  Direction,
  ErrorCategory,
  ExecutionOutcome,
  ExecutionResult,
  ExecutionStep,
  GridPoint,
  ScoreBreakdown,
} from '../types';

export const DIRECTION_VECTORS: Record<Direction, GridPoint> = {
  N: { x: 0, y: -1 },
  E: { x: 1, y: 0 },
  S: { x: 0, y: 1 },
  W: { x: -1, y: 0 },
};

export const DIRECTION_ANGLES: Record<Direction, number> = {
  N: 0,
  E: 90,
  S: 180,
  W: 270,
};

export const DIRECTION_LABELS: Record<Direction, string> = {
  N: 'sjever (gore)',
  E: 'istok (desno)',
  S: 'jug (dolje)',
  W: 'zapad (lijevo)',
};

export const COMMAND_LABELS: Record<CommandType, string> = {
  forward: 'Naprijed',
  left: 'Skreni lijevo',
  right: 'Skreni desno',
  repeat: 'Ponovi',
  if: 'Ako ... onda',
  stop: 'Zaustavi',
};

export const CONDITION_LABELS: Record<ConditionType, string> = {
  path_clear: 'Put ispred je slobodan',
  obstacle_ahead: 'Prepreka je ispred',
  edge_ahead: 'Rub mreže je ispred',
  at_goal: 'Robot je na cilju',
};

export const ERROR_CATEGORY_LABELS: Record<ErrorCategory, string> = {
  sudar: 'Sudar s preprekom',
  rub: 'Izlazak izvan mreže',
  nedovrseno: 'Cilj nije dosegnut',
  prerani_stop: 'Prerano zaustavljanje',
  petlja: 'Previše koraka (petlja)',
  none: 'Bez pogreške',
};

export function turnLeft(dir: Direction): Direction {
  const order: Direction[] = ['N', 'W', 'S', 'E'];
  return order[(order.indexOf(dir) + 1) % 4];
}

export function turnRight(dir: Direction): Direction {
  const order: Direction[] = ['N', 'E', 'S', 'W'];
  return order[(order.indexOf(dir) + 1) % 4];
}

export function makeBlockId(prefix = 'blk'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function createCommandBlock(type: CommandType): CommandBlock {
  if (type === 'repeat') {
    return {
      id: makeBlockId('rep'),
      type: 'repeat',
      count: 3,
      children: [],
    };
  }
  if (type === 'if') {
    return {
      id: makeBlockId('if'),
      type: 'if',
      condition: 'obstacle_ahead',
      children: [],
    };
  }
  return {
    id: makeBlockId(type.slice(0, 3)),
    type,
  };
}

export function countCommandBlocks(blocks: CommandBlock[]): number {
  let total = 0;
  for (const block of blocks) {
    total += 1;
    if (block.children && block.children.length > 0) {
      total += countCommandBlocks(block.children);
    }
  }
  return total;
}

export function cloneBlocks(blocks: CommandBlock[]): CommandBlock[] {
  return blocks.map((b) => ({
    ...b,
    children: b.children ? cloneBlocks(b.children) : undefined,
  }));
}

export function isObstacle(x: number, y: number, obstacles: GridPoint[]): boolean {
  return obstacles.some((o) => o.x === x && o.y === y);
}

export function isOutOfBounds(x: number, y: number, rows: number, cols: number): boolean {
  return x < 0 || y < 0 || x >= cols || y >= rows;
}

export function evaluateCondition(
  condition: ConditionType,
  x: number,
  y: number,
  direction: Direction,
  challenge: Pick<Challenge, 'rows' | 'cols' | 'goal' | 'obstacles'>
): boolean {
  const vec = DIRECTION_VECTORS[direction];
  const nx = x + vec.x;
  const ny = y + vec.y;
  const edge = isOutOfBounds(nx, ny, challenge.rows, challenge.cols);
  const obstacle = !edge && isObstacle(nx, ny, challenge.obstacles);

  switch (condition) {
    case 'path_clear':
      return !edge && !obstacle;
    case 'obstacle_ahead':
      return obstacle || edge;
    case 'edge_ahead':
      return edge;
    case 'at_goal':
      return x === challenge.goal.x && y === challenge.goal.y;
    default:
      return false;
  }
}

const MAX_EXECUTION_STEPS = 120;

export function executeAlgorithm(
  blocks: CommandBlock[],
  challenge: Pick<Challenge, 'rows' | 'cols' | 'start' | 'startDirection' | 'goal' | 'obstacles' | 'maxSteps'>
): ExecutionResult {
  let x = challenge.start.x;
  let y = challenge.start.y;
  let direction: Direction = challenge.startDirection;
  let executedSteps = 0;
  let halted = false;
  let outcome: ExecutionOutcome = 'running';
  let errorCategory: ErrorCategory = 'none';
  let finalMessage = '';

  const trail: GridPoint[] = [{ x, y }];
  const steps: ExecutionStep[] = [
    {
      stepIndex: 0,
      x,
      y,
      direction,
      activeBlockIds: [],
      executedSteps: 0,
      trail: [{ x, y }],
      message: 'Robot je spreman na početnom polju.',
      outcome: 'running',
      errorCategory: 'none',
    },
  ];

  const commandCount = countCommandBlocks(blocks);
  const stepCap = Math.min(MAX_EXECUTION_STEPS, Math.max(challenge.maxSteps * 2, 40));

  function pushStep(
    activeBlockIds: string[],
    message: string,
    nextOutcome: ExecutionOutcome,
    nextError: ErrorCategory,
    soundEvent?: 'step' | 'turn' | 'error' | 'success',
    conditionResult?: boolean
  ) {
    steps.push({
      stepIndex: steps.length,
      x,
      y,
      direction,
      activeBlockIds: [...activeBlockIds],
      executedSteps,
      trail: trail.map((p) => ({ ...p })),
      message,
      outcome: nextOutcome,
      errorCategory: nextError,
      soundEvent,
      conditionResult,
    });
  }

  function runBlockList(list: CommandBlock[], parentIds: string[]) {
    for (const block of list) {
      if (halted) return;
      const activeIds = [...parentIds, block.id];

      if (executedSteps >= stepCap) {
        halted = true;
        outcome = 'max_steps';
        errorCategory = 'petlja';
        finalMessage = `Dosegnut je najveći dopušteni broj koraka (${stepCap}). Provjeri broj ponavljanja u petlji.`;
        pushStep(activeIds, finalMessage, outcome, errorCategory, 'error');
        return;
      }

      switch (block.type) {
        case 'forward': {
          executedSteps += 1;
          const vec = DIRECTION_VECTORS[direction];
          const nx = x + vec.x;
          const ny = y + vec.y;

          if (isOutOfBounds(nx, ny, challenge.rows, challenge.cols)) {
            halted = true;
            outcome = 'out_of_bounds';
            errorCategory = 'rub';
            finalMessage = `Robot je pokušao izaći izvan ruba mreže iz polja (${colLabel(x)}${y + 1}). Provjeri smjer ili broj koraka.`;
            pushStep(activeIds, finalMessage, outcome, errorCategory, 'error');
            return;
          }

          if (isObstacle(nx, ny, challenge.obstacles)) {
            halted = true;
            outcome = 'collision';
            errorCategory = 'sudar';
            finalMessage = `Sudar s preprekom na polju ${colLabel(nx)}${ny + 1}! Skreni ranije ili zaobiđi prepreku.`;
            pushStep(activeIds, finalMessage, outcome, errorCategory, 'error');
            return;
          }

          x = nx;
          y = ny;
          trail.push({ x, y });

          if (x === challenge.goal.x && y === challenge.goal.y) {
            pushStep(
              activeIds,
              `Korak naprijed na ${colLabel(x)}${y + 1} – robot je stigao na cilj!`,
              'running',
              'none',
              'step'
            );
          } else {
            pushStep(
              activeIds,
              `Korak naprijed na polje ${colLabel(x)}${y + 1}.`,
              'running',
              'none',
              'step'
            );
          }
          break;
        }

        case 'left': {
          executedSteps += 1;
          direction = turnLeft(direction);
          pushStep(
            activeIds,
            `Skretanje ulijevo – novi smjer: ${DIRECTION_LABELS[direction]}.`,
            'running',
            'none',
            'turn'
          );
          break;
        }

        case 'right': {
          executedSteps += 1;
          direction = turnRight(direction);
          pushStep(
            activeIds,
            `Skretanje udesno – novi smjer: ${DIRECTION_LABELS[direction]}.`,
            'running',
            'none',
            'turn'
          );
          break;
        }

        case 'stop': {
          executedSteps += 1;
          halted = true;
          if (x === challenge.goal.x && y === challenge.goal.y) {
            outcome = 'success';
            errorCategory = 'none';
            finalMessage = `Bravo! Robot je uspješno stigao na cilj ${colLabel(x)}${y + 1} i sigurno se zaustavio.`;
            pushStep(activeIds, finalMessage, outcome, errorCategory, 'success');
          } else {
            outcome = 'stopped_early';
            errorCategory = 'prerani_stop';
            finalMessage = `Naredba "Zaustavi" je zaustavila robota na polju ${colLabel(x)}${y + 1}, prije cilja ${colLabel(challenge.goal.x)}${challenge.goal.y + 1}.`;
            pushStep(activeIds, finalMessage, outcome, errorCategory, 'error');
          }
          return;
        }

        case 'repeat': {
          const repeatCount = Math.max(1, Math.min(12, Math.floor(block.count ?? 2)));
          const inner = block.children ?? [];
          if (inner.length === 0) {
            pushStep(
              activeIds,
              'Petlja "Ponovi" je prazna – dodaj naredbe unutar nje.',
              'running',
              'none'
            );
            break;
          }
          for (let i = 1; i <= repeatCount; i += 1) {
            if (halted) return;
            pushStep(
              activeIds,
              `Petlja ponavljanja: prolaz ${i} od ${repeatCount}.`,
              'running',
              'none'
            );
            runBlockList(inner, activeIds);
          }
          break;
        }

        case 'if': {
          const cond: ConditionType = block.condition ?? 'obstacle_ahead';
          const result = evaluateCondition(cond, x, y, direction, challenge);
          const inner = block.children ?? [];
          pushStep(
            activeIds,
            `Provjera uvjeta "${CONDITION_LABELS[cond]}": ${result ? 'TOČNO (izvršavam)' : 'NETOČNO (preskačem)'}.`,
            'running',
            'none',
            undefined,
            result
          );
          if (result && inner.length > 0) {
            runBlockList(inner, activeIds);
          }
          break;
        }
      }
    }
  }

  runBlockList(blocks, []);

  if (!halted) {
    if (x === challenge.goal.x && y === challenge.goal.y) {
      outcome = 'success';
      errorCategory = 'none';
      finalMessage = `Odlično! Robot je stigao na cilj ${colLabel(x)}${y + 1} u ${executedSteps} ${pluralSteps(executedSteps)} (${commandCount} ${pluralBlocks(commandCount)}).`;
      pushStep([], finalMessage, outcome, errorCategory, 'success');
    } else {
      outcome = 'incomplete';
      errorCategory = 'nedovrseno';
      finalMessage =
        commandCount === 0
          ? 'Dodaj naredbe u program prije pokretanja robota.'
          : `Program je završio na polju ${colLabel(x)}${y + 1}, ali cilj je na ${colLabel(challenge.goal.x)}${challenge.goal.y + 1}.`;
      pushStep([], finalMessage, outcome, errorCategory, 'error');
    }
  }

  return {
    steps,
    finalOutcome: outcome,
    errorCategory,
    executedSteps,
    commandCount,
    finalMessage,
    finalPosition: { x, y },
    finalDirection: direction,
  };
}

export function calculateScore(
  isSuccess: boolean,
  commandCount: number,
  optimalBlocks: number,
  elapsedSec: number,
  timerDuration: number
): ScoreBreakdown {
  if (!isSuccess) {
    return {
      correctnessPoints: 0,
      efficiencyPoints: 0,
      speedPoints: 0,
      totalPoints: 0,
      explanation: 'Bodovi se dodjeljuju nakon što robot uspješno stigne na cilj.',
    };
  }

  const correctnessPoints = 100;

  let efficiencyPoints = 30;
  if (commandCount > optimalBlocks) {
    const extra = commandCount - optimalBlocks;
    efficiencyPoints = Math.max(0, Math.round(30 - extra * 5));
  }

  const safeDuration = Math.max(30, timerDuration);
  const ratio = Math.min(1, Math.max(0, elapsedSec / safeDuration));
  const speedPoints = Math.max(0, Math.round(20 * (1 - ratio * 0.85)));

  const totalPoints = Math.min(150, correctnessPoints + efficiencyPoints + speedPoints);

  const explanation = `Točnost: ${correctnessPoints}/100 · Učinkovitost (${commandCount} od ${optimalBlocks} blokova): ${efficiencyPoints}/30 · Brzina (${Math.round(elapsedSec)} s): ${speedPoints}/20.`;

  return {
    correctnessPoints,
    efficiencyPoints,
    speedPoints,
    totalPoints,
    explanation,
  };
}

export function colLabel(colIndex: number): string {
  return String.fromCharCode(65 + colIndex);
}

export function pluralSteps(n: number): string {
  if (n % 10 === 1 && n % 100 !== 11) return 'korak';
  if ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)) return 'koraka';
  return 'koraka';
}

export function pluralBlocks(n: number): string {
  if (n % 10 === 1 && n % 100 !== 11) return 'naredba';
  if ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)) return 'naredbe';
  return 'naredbi';
}

export function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatProgramText(blocks: CommandBlock[], indent = 0): string {
  const pad = '  '.repeat(indent);
  return blocks
    .map((b) => {
      if (b.type === 'repeat') {
        const inner = b.children && b.children.length > 0
          ? `\n${formatProgramText(b.children, indent + 1)}\n${pad}`
          : '';
        return `${pad}Ponovi ${b.count ?? 2}× {${inner}}`;
      }
      if (b.type === 'if') {
        const inner = b.children && b.children.length > 0
          ? `\n${formatProgramText(b.children, indent + 1)}\n${pad}`
          : '';
        return `${pad}Ako (${CONDITION_LABELS[b.condition ?? 'obstacle_ahead']}) {${inner}}`;
      }
      return `${pad}${COMMAND_LABELS[b.type]}`;
    })
    .join('\n');
}

// Optional Web Audio sound effects (zero external dependencies)
let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playSound(
  event: 'step' | 'turn' | 'error' | 'success' | 'click',
  muted: boolean
): void {
  if (muted) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (event === 'click') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.05);
      return;
    }

    if (event === 'step') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.07);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.09);
      return;
    }

    if (event === 'turn') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(600, now + 0.07);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.08);
      return;
    }

    if (event === 'error') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(140, now + 0.22);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.25);
      return;
    }

    if (event === 'success') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, now + idx * 0.085);
        g.gain.setValueAtTime(0.07, now + idx * 0.085);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.22);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now + idx * 0.085);
        o.stop(now + idx * 0.085 + 0.23);
      });
    }
  } catch {
    // Ignore Web Audio failures gracefully
  }
}
