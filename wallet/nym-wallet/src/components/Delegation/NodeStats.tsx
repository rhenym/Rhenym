import React from 'react';
import { Box, Typography } from '@mui/material';

export type NodeStat = { label: string; value: React.ReactNode; color?: string };

/** Numbers in small cells: a short label above, the value under it. In one line, or in columns no narrower than `min`. */
export const NodeStats = ({ stats, min }: { stats: NodeStat[]; min?: number }) => (
  <Box
    component="dl"
    sx={{
      m: 0,
      gap: min ? '6px 8px' : '6px 4px',
      ...(min
        ? { display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))` }
        : { display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }),
    }}
  >
    {stats.map(({ label, value, color }) => (
      <Box key={label} sx={{ minWidth: 0 }}>
        <Typography component="dt" sx={{ fontSize: min ? 10 : 9.5, lineHeight: 1.3, color: 'text.secondary' }}>
          {label}
        </Typography>
        <Typography
          component="dd"
          sx={{
            m: 0,
            fontSize: min ? 12 : 11.5,
            lineHeight: 1.4,
            fontWeight: 600,
            fontVariantNumeric: 'tabular-nums',
            color,
          }}
        >
          {value}
        </Typography>
      </Box>
    ))}
  </Box>
);
