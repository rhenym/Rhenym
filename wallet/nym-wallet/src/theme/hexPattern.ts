import type { PaletteMode } from '@mui/material';

/** The faint hexagons behind the chat, so that both halves of Rhenym share one background. */
const tile = (color: string) =>
  `url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2784%27 height=%27145.5%27%3E%3Cpath fill=%27${color}%27 d=%27M21.0 7.0L35.7 15.5L35.7 32.5L21.0 41.0L6.3 32.5L6.3 15.5ZM63.0 15.0L70.8 19.5L70.8 28.5L63.0 33.0L55.2 28.5L55.2 19.5ZM42.0 48.4L52.4 54.4L52.4 66.4L42.0 72.4L31.6 66.4L31.6 54.4ZM0.0 55.4L4.3 57.9L4.3 62.9L0.0 65.4L-4.3 62.9L-4.3 57.9ZM84.0 55.4L88.3 57.9L88.3 62.9L84.0 65.4L79.7 62.9L79.7 57.9ZM21.0 89.8L27.1 93.3L27.1 100.3L21.0 103.8L14.9 100.3L14.9 93.3ZM63.0 81.8L76.0 89.3L76.0 104.3L63.0 111.8L50.0 104.3L50.0 89.3ZM42.0 129.0L45.5 131.0L45.5 135.0L42.0 137.0L38.5 135.0L38.5 131.0Z%27/%3E%3C/svg%3E")`;

export const hexPattern = (mode: PaletteMode) => ({
  backgroundImage: tile(mode === 'dark' ? 'rgba(243,247,236,.045)' : 'rgba(22,29,14,.045)'),
  backgroundSize: '84px 145.5px',
});
