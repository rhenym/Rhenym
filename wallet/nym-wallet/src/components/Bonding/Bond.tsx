import React from 'react';
import { TauriLink as Link } from 'src/components/TauriLinkWrapper';
import { Button, Stack } from '@mui/material';
import { NymCard } from '../NymCard';
import { BondingIntro } from './BondingHelp';

export const Bond = ({ onBond, onHelp, disabled }: { onBond: () => void; onHelp: () => void; disabled: boolean }) => (
  <NymCard hideHeader borderless dataTestid="bond-run-node">
    <Stack gap={2.5}>
      <BondingIntro onHelp={onHelp} />
      <Button size="large" variant="contained" disableElevation fullWidth onClick={onBond} disabled={disabled}>
        Bond
      </Button>
      <Link href="https://nym.com/docs/operators/nodes/nym-node" target="_blank">
        Node setup and bonding guide
      </Link>
    </Stack>
  </NymCard>
);
