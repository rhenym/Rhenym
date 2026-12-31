import React from 'react';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { SimpleModal } from 'src/components/Modals/SimpleModal';
import type { ChatAccess } from 'src/requests';
import { formatDate, text } from './text';

const TRIAL_SECS = 7 * 24 * 60 * 60;

type Props = {
  access: ChatAccess;
  busy: boolean;
  failed: boolean;
  onStart: () => void;
  onOpen: () => void;
  onOptions: () => void;
  onClose: () => void;
};

/**
 * The first thing a new person sees in the chat: it is free for now, and what comes after. The trial belongs to the
 * phone as well as to the phrase, so for a second account it may be running already, or be over.
 */
export const TrialWindow = ({ access, busy, failed, onStart, onOpen, onOptions, onClose }: Props) => {
  const running = access.trial_until;
  const over = !running && !access.trial_available;
  const title = (running && text.trialRunning) || (over ? text.trialOver : text.trialTitle);
  return (
    <SimpleModal
      open
      header={title}
      onClose={onClose}
      sx={{ maxWidth: 440, width: 'calc(100vw - 24px)', p: { xs: 2, sm: 3 } }}
    >
      <Stack spacing={1.5} sx={{ width: '100%', pt: 1 }}>
        {running && <Typography variant="body2">{text.trialOpen(formatDate(running))}</Typography>}
        {!running && !over && (
          <Typography variant="body2">{text.trialNow(formatDate(Date.now() / 1000 + TRIAL_SECS))}</Typography>
        )}
        <Typography variant="body2">{over ? text.trialOverThen : text.trialThen}</Typography>
        {!over && (
          <Typography variant="body2" color="text.secondary">
            {text.trialNote}
          </Typography>
        )}
        {failed && <Alert severity="warning">{text.trialFailed}</Alert>}
        {!over && (
          <Button variant="contained" size="large" fullWidth disabled={busy} onClick={running ? onOpen : onStart}>
            {(busy && text.checking) || (running ? text.open : text.trialStart)}
          </Button>
        )}
        <Button variant={over ? 'contained' : 'outlined'} size="large" fullWidth disabled={busy} onClick={onOptions}>
          {text.accessOptions}
        </Button>
      </Stack>
    </SimpleModal>
  );
};
