import React from 'react';
import { Direction, ExecutionOutcome, GridPoint } from '../types';
import { colLabel, DIRECTION_ANGLES } from '../utils/engine';

interface RobotGridProps {
  rows: number;
  cols: number;
  start: GridPoint;
  goal: GridPoint;
  obstacles: GridPoint[];
  robotPosition: GridPoint;
  robotDirection: Direction;
  trail?: GridPoint[];
  outcome?: ExecutionOutcome;
  onCellClick?: (point: GridPoint) => void;
  editHint?: string;
  compact?: boolean;
}

export const RobotGrid: React.FC<RobotGridProps> = ({
  rows,
  cols,
  start,
  goal,
  obstacles,
  robotPosition,
  robotDirection,
  trail = [],
  outcome = 'running',
  onCellClick,
  editHint,
  compact = false,
}) => {
  const cellSize = compact ? 52 : 68;
  const axisMargin = compact ? 24 : 30;
  const width = cols * cellSize + axisMargin + 8;
  const height = rows * cellSize + axisMargin + 8;

  const isObstacleCell = (x: number, y: number) =>
    obstacles.some((o) => o.x === x && o.y === y);

  const cellCenter = (p: GridPoint) => ({
    cx: axisMargin + p.x * cellSize + cellSize / 2,
    cy: axisMargin + p.y * cellSize + cellSize / 2,
  });

  const robotCenter = cellCenter(robotPosition);
  const rotation = DIRECTION_ANGLES[robotDirection];

  const trailPoints =
    trail.length > 1
      ? trail
          .map((p) => {
            const c = cellCenter(p);
            return `${c.cx},${c.cy}`;
          })
          .join(' ')
      : '';

  const isError = outcome === 'collision' || outcome === 'out_of_bounds';
  const isSuccess = outcome === 'success';

  const robotAccent = isError
    ? '#DC2626'
    : isSuccess
      ? '#0D9488'
      : '#2563EB';

  return (
    <div className="w-full flex flex-col items-center">
      <div
        className={`w-full ${
          compact ? 'max-w-[340px]' : 'max-w-[540px]'
        } rounded-xl bg-white border border-slate-200 p-2 sm:p-3`}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label={`Interaktivna mreža ${cols} puta ${rows}. Robot je na polju ${colLabel(robotPosition.x)}${robotPosition.y + 1}, cilj je na ${colLabel(goal.x)}${goal.y + 1}.`}
        >
          <defs>
            <pattern
              id="obstacleHatch"
              width="10"
              height="10"
              patternTransform="rotate(45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="10"
                stroke="#CBD5E1"
                strokeWidth="3"
              />
            </pattern>
            <filter id="robotShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow
                dx="0"
                dy="2"
                stdDeviation="2.5"
                floodColor="#0F172A"
                floodOpacity="0.18"
              />
            </filter>
          </defs>

          {/* Column headers (A, B, C...) */}
          {Array.from({ length: cols }).map((_, c) => (
            <text
              key={`col-${c}`}
              x={axisMargin + c * cellSize + cellSize / 2}
              y={axisMargin - 9}
              textAnchor="middle"
              className="fill-slate-500 font-mono text-[12px] font-medium"
            >
              {colLabel(c)}
            </text>
          ))}

          {/* Row headers (1, 2, 3...) */}
          {Array.from({ length: rows }).map((_, r) => (
            <text
              key={`row-${r}`}
              x={axisMargin - 12}
              y={axisMargin + r * cellSize + cellSize / 2 + 4}
              textAnchor="middle"
              className="fill-slate-500 font-mono text-[12px] font-medium"
            >
              {r + 1}
            </text>
          ))}

          {/* Grid cells */}
          {Array.from({ length: rows }).map((_, r) =>
            Array.from({ length: cols }).map((__, c) => {
              const xPos = axisMargin + c * cellSize;
              const yPos = axisMargin + r * cellSize;
              const blocked = isObstacleCell(c, r);
              const isStart = start.x === c && start.y === r;
              const isGoal = goal.x === c && goal.y === r;
              const isEven = (r + c) % 2 === 0;

              let fill = isEven ? '#F8FAFC' : '#F1F5F9';
              if (isStart) fill = '#EFF6FF';
              if (isGoal) fill = '#CCFBF1';
              if (blocked) fill = '#334155';

              return (
                <g
                  key={`cell-${c}-${r}`}
                  onClick={onCellClick ? () => onCellClick({ x: c, y: r }) : undefined}
                  className={onCellClick ? 'cursor-pointer' : undefined}
                >
                  <rect
                    x={xPos + 2}
                    y={yPos + 2}
                    width={cellSize - 4}
                    height={cellSize - 4}
                    rx={8}
                    fill={fill}
                    stroke={
                      isGoal
                        ? '#0D9488'
                        : isStart
                          ? '#93C5FD'
                          : blocked
                            ? '#1E293B'
                            : '#E2E8F0'
                    }
                    strokeWidth={isGoal || isStart ? 1.5 : 1}
                  />

                  {/* Obstacle visual */}
                  {blocked && (
                    <g>
                      <rect
                        x={xPos + 5}
                        y={yPos + 5}
                        width={cellSize - 10}
                        height={cellSize - 10}
                        rx={6}
                        fill="url(#obstacleHatch)"
                        opacity={0.45}
                      />
                      <rect
                        x={xPos + 10}
                        y={yPos + 10}
                        width={cellSize - 20}
                        height={cellSize - 20}
                        rx={4}
                        fill="#1E293B"
                        opacity={0.4}
                      />
                    </g>
                  )}

                  {/* Start marker */}
                  {isStart && !isGoal && (
                    <text
                      x={xPos + 10}
                      y={yPos + cellSize - 9}
                      className="fill-blue-600 font-mono text-[9px] font-semibold"
                    >
                      START
                    </text>
                  )}

                  {/* Goal flag beacon */}
                  {isGoal && (
                    <g transform={`translate(${xPos + cellSize / 2}, ${yPos + cellSize / 2})`}>
                      <circle r={cellSize * 0.28} fill="#14B8A6" opacity={0.18} />
                      <line
                        x1={-6}
                        y1={11}
                        x2={-6}
                        y2={-11}
                        stroke="#0F766E"
                        strokeWidth={2.5}
                        strokeLinecap="round"
                      />
                      <path
                        d="M -6 -10 L 12 -3 L -6 4 Z"
                        fill="#0D9488"
                      />
                      <line
                        x1={-10}
                        y1={11}
                        x2={-2}
                        y2={11}
                        stroke="#0F766E"
                        strokeWidth={2.5}
                        strokeLinecap="round"
                      />
                    </g>
                  )}
                </g>
              );
            })
          )}

          {/* Path trail line */}
          {trailPoints && (
            <polyline
              points={trailPoints}
              fill="none"
              stroke={isError ? '#EF4444' : isSuccess ? '#0D9488' : '#3B82F6'}
              strokeWidth={4}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="6 6"
              opacity={0.75}
            />
          )}

          {/* Animated Robot SVG */}
          <g
            transform={`translate(${robotCenter.cx}, ${robotCenter.cy})`}
            style={{
              transition: 'transform 280ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            filter="url(#robotShadow)"
          >
            <g
              transform={`rotate(${rotation})`}
              style={{
                transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              {/* Sensor cone pointing forward (North in local coordinates) */}
              <path
                d={`M -6 ${-cellSize * 0.26} L 0 ${-cellSize * 0.44} L 6 ${-cellSize * 0.26} Z`}
                fill={robotAccent}
                opacity={0.28}
              />

              {/* Chassis */}
              <rect
                x={-cellSize * 0.28}
                y={-cellSize * 0.25}
                width={cellSize * 0.56}
                height={cellSize * 0.5}
                rx={cellSize * 0.14}
                fill={robotAccent}
                stroke="#FFFFFF"
                strokeWidth={2.5}
              />

              {/* Side treads */}
              <rect
                x={-cellSize * 0.34}
                y={-cellSize * 0.18}
                width={5}
                height={cellSize * 0.36}
                rx={2.5}
                fill="#0F172A"
              />
              <rect
                x={cellSize * 0.34 - 5}
                y={-cellSize * 0.18}
                width={5}
                height={cellSize * 0.36}
                rx={2.5}
                fill="#0F172A"
              />

              {/* Front visor & glowing direction eyes */}
              <rect
                x={-cellSize * 0.19}
                y={-cellSize * 0.17}
                width={cellSize * 0.38}
                height={cellSize * 0.17}
                rx={5}
                fill="#0F172A"
              />
              <circle cx={-cellSize * 0.08} cy={-cellSize * 0.085} r={3} fill="#5EEAD4" />
              <circle cx={cellSize * 0.08} cy={-cellSize * 0.085} r={3} fill="#5EEAD4" />

              {/* Forward arrow chevron on robot body */}
              <path
                d={`M -6 ${cellSize * 0.1} L 0 ${cellSize * 0.01} L 6 ${cellSize * 0.1}`}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>
        </svg>
      </div>

      {editHint && (
        <p className="mt-2 text-xs text-slate-500 text-center">{editHint}</p>
      )}

      {/* Subtle legend */}
      {!compact && (
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-600 inline-block" aria-hidden="true" />
            Robot
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-teal-600 inline-block" aria-hidden="true" />
            Cilj
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-700 inline-block" aria-hidden="true" />
            Prepreka
          </span>
        </div>
      )}
    </div>
  );
};
