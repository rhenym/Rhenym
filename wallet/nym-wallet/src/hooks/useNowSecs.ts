import { useEffect, useState } from 'react';
import { whileVisible } from 'src/utils/whileVisible';

/** Unix seconds that tick every second — used for invitation TTL display. */
export const useNowSecs = (): number => {
  const [nowSecs, setNowSecs] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => whileVisible(() => setNowSecs(Math.floor(Date.now() / 1000)), 1000), []);

  return nowSecs;
};
