import React from 'react';
import { IconButton } from '@mui/material';
import { AccountCircleOutlined } from '@mui/icons-material';
import { AccountEntry } from '@nymproject/types';

/** Next to the settings, the same as in the header of the chat. */
export const AccountOverview = ({ account, onClick }: { account: AccountEntry; onClick: () => void }) => (
  <IconButton aria-label="Accounts" title={account.id} size="small" onClick={onClick} sx={{ color: 'text.primary' }}>
    <AccountCircleOutlined fontSize="small" />
  </IconButton>
);
