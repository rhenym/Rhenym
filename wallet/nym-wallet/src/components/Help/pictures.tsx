import React from 'react';
import { Box } from '@mui/material';

/** Parts of the drawings in the explanations, in the colours of the theme. The drawings repeat the text, so readers skip them. */
export const Frame = ({ children }: { children: React.ReactNode }) => (
  <Box
    component="svg"
    viewBox="0 0 320 120"
    aria-hidden
    direction="ltr"
    // the drawings read from left to right in every language
    sx={{
      display: 'block',
      width: '100%',
      maxWidth: 420,
      mx: 'auto',
      borderRadius: 4,
      bgcolor: 'action.hover',
      '& .l': { stroke: (t) => t.palette.text.secondary, strokeWidth: 2, fill: 'none', strokeLinecap: 'round' },
      '& .t': { stroke: (t) => t.palette.text.secondary, strokeWidth: 1, opacity: 0.45, fill: 'none' },
      '& .a': { stroke: (t) => t.palette.primary.main, strokeWidth: 2.5, fill: 'none', strokeLinecap: 'round' },
      '& .p': { fill: (t) => t.palette.primary.main },
      '& .s': { fill: (t) => t.palette.text.secondary },
      '& .f': { fill: (t) => t.palette.background.paper, stroke: (t) => t.palette.text.secondary, strokeWidth: 2 },
      '& .g': { fill: (t) => t.palette.background.paper, stroke: (t) => t.palette.primary.main, strokeWidth: 2.5 },
      '& .e': { fill: (t) => t.palette.error.main },
      '& .c': { fill: (t) => t.palette.primary.contrastText, fontWeight: 700, textAnchor: 'middle' },
      '& text': { fontSize: 12, fontFamily: 'inherit' },
    }}
  >
    {children}
  </Box>
);

export const Coin = ({ x, y, r = 11 }: { x: number; y: number; r?: number }) => (
  <g>
    <circle className="p" cx={x} cy={y} r={r} />
    <text className="c" x={x} y={y + 4}>
      N
    </text>
  </g>
);

export const Person = ({ x, y }: { x: number; y: number }) => (
  <g>
    <circle className="f" cx={x} cy={y - 17} r={11} />
    <path className="f" d={`M${x - 20} ${y + 20}a20 20 0 0 1 40 0z`} />
  </g>
);

export const Server = ({ x, y, lit }: { x: number; y: number; lit?: boolean }) => (
  <g>
    {[0, 1, 2].map((i) => (
      <g key={i}>
        <rect className={lit ? 'g' : 'f'} x={x - 24} y={y - 28 + i * 19} width={48} height={16} rx={4} />
        <circle className={lit ? 'p' : 's'} cx={x - 15} cy={y - 20 + i * 19} r={2.5} />
        <path className={lit ? 'a' : 'l'} d={`M${x + 2} ${y - 20 + i * 19}h13`} />
      </g>
    ))}
  </g>
);

/** A phone with room for something on its screen. */
export const Phone = ({ x, y, children }: { x: number; y: number; children?: React.ReactNode }) => (
  <g>
    <rect className="g" x={x - 22} y={y - 38} width={44} height={76} rx={8} />
    <path className="l" d={`M${x - 6} ${y - 31}h12`} />
    {children}
  </g>
);

/** One node of the network. */
export const Hex = ({ x, y, r = 18, lit }: { x: number; y: number; r?: number; lit?: boolean }) => (
  <path
    className={lit ? 'g' : 'f'}
    d={`M${x} ${y - r}l${r * 0.87} ${r / 2}v${r}l${-r * 0.87} ${r / 2}l${-r * 0.87} ${-r / 2}v${-r}z`}
  />
);

/** An observer. */
export const Eye = ({ x, y, children }: { x: number; y: number; children?: React.ReactNode }) => (
  <g>
    <path className="f" d={`M${x - 26} ${y}q26 -30 52 0q-26 30 -52 0z`} />
    {children ?? <circle className="e" cx={x} cy={y} r={8} />}
  </g>
);

export const Lock = ({ x, y }: { x: number; y: number }) => (
  <g>
    <path className="a" d={`M${x - 7} ${y - 4}v-6a7 7 0 0 1 14 0v6`} />
    <rect className="p" x={x - 11} y={y - 4} width={22} height={16} rx={4} />
  </g>
);
