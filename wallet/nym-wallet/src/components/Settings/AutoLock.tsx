import React, { useState } from 'react';
import { MenuItem, Select } from '@mui/material';
import { getAutoLock, setAutoLock } from 'src/utils/androidBridge';

const MINUTES = [1, 5, 15, 30, 60];

/** How long the app may stay minimised or closed before it asks to sign in again. Zero means never. */
export const AutoLock = () => {
  const [minutes, setMinutes] = useState(getAutoLock);
  return (
    <Select
      size="small"
      value={minutes}
      inputProps={{ 'aria-label': 'Close the app automatically' }}
      onChange={(e) => {
        const chosen = Number(e.target.value);
        setAutoLock(chosen);
        setMinutes(chosen);
      }}
      sx={{ minWidth: 150, borderRadius: 3 }}
    >
      {MINUTES.map((n) => (
        <MenuItem key={n} value={n}>
          {`After ${n} min`}
        </MenuItem>
      ))}
      <MenuItem value={0}>Never</MenuItem>
    </Select>
  );
};
