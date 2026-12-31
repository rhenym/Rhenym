import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { usePendingInviteCountForNodes } from 'src/context/families';
import { useControlledNodeIds } from 'src/hooks/useControlledNodeIds';
import { InviteNotificationBadge } from '../Families/InviteNotificationBadge';

/** The two parts of the bonding section: the node itself and the family it belongs to. */
export const BondingSections = ({ current }: { current: '/bonding' | '/family' }) => {
  const navigate = useNavigate();
  const invites = usePendingInviteCountForNodes(useControlledNodeIds());
  return (
    <ToggleButtonGroup
      exclusive
      fullWidth
      color="primary"
      value={current}
      aria-label="Bonding sections"
      onChange={(_event, route: string | null) => route && navigate(route, { replace: true })}
      sx={{ mb: 2, '& button': { minHeight: 44, fontSize: 15, textTransform: 'none' } }}
    >
      <ToggleButton value="/bonding">Node</ToggleButton>
      <ToggleButton value="/family">
        <InviteNotificationBadge badgeContent={invites}>Family</InviteNotificationBadge>
      </ToggleButton>
    </ToggleButtonGroup>
  );
};
