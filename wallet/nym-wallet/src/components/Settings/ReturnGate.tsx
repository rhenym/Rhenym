import React, { useEffect, useState } from 'react';
import { Switch } from '@mui/material';
import { GATE_EVENT, getGate, setGate } from 'src/utils/androidBridge';

/** The state comes from the phone: the screen lock may be set up or removed while this page is open. */
export const useGate = () => {
  const [state, setState] = useState(getGate);
  useEffect(() => {
    const refresh = () => setState(getGate());
    window.addEventListener(GATE_EVENT, refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener(GATE_EVENT, refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return state;
};

/** The switch moves only when the phone has saved the choice. */
export const ReturnGate = ({ state }: { state: ReturnType<typeof getGate> }) => (
  <Switch
    checked={state === 'on'}
    disabled={state === 'no-screen-lock'}
    onChange={(e) => setGate(e.target.checked)}
    inputProps={{ 'aria-label': 'Fingerprint when coming back' }}
  />
);
