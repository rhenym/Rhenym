import React, { useState } from 'react';
import { Button, Stack, Typography } from '@mui/material';
import { TauriLink as Link } from 'src/components/TauriLinkWrapper';
import { sendOutcome } from 'src/requests';
import { SimpleModal } from '../Modals/SimpleModal';

/** The transfer has left the phone and nobody knows yet whether it went through: sending it again could pay twice. */
export const SendUnknownModal = ({
  hash,
  txUrl,
  onDone,
  onFailed,
  onClose,
}: {
  hash: string;
  txUrl: string;
  onDone: () => void;
  onFailed: () => void;
  onClose: () => void;
}) => {
  const [note, setNote] = useState<string>();
  const [checking, setChecking] = useState(false);

  const check = async () => {
    setChecking(true);
    try {
      const went = await sendOutcome(hash);
      if (went === true) return onDone();
      if (went === false) return onFailed();
      setNote('The network does not know this transfer yet. Check again in a few minutes.');
    } catch {
      setNote('Could not check. Look at your internet connection and try again.');
    } finally {
      setChecking(false);
    }
    return undefined;
  };

  return (
    <SimpleModal
      open
      hideCloseIcon
      disableBackdropClose
      onClose={onClose}
      onOk={async () => onClose()}
      header="Possibly sent"
      subHeader="The connection broke before the network confirmed the transfer. Do not send it again until you have checked: otherwise you may pay twice."
      okLabel="Close"
    >
      <Stack spacing={1.5} sx={{ my: 2 }}>
        <Typography variant="body2" color="text.secondary">
          Transaction number
        </Typography>
        <Typography variant="body2" translate="no" sx={{ fontFamily: 'monospace', overflowWrap: 'anywhere' }}>
          {hash}
        </Typography>
        <Link href={txUrl} target="_blank" text="View on blockchain" />
        <Button variant="outlined" fullWidth onClick={check} disabled={checking}>
          Check
        </Button>
        {note && (
          <Typography variant="body2" role="status">
            {note}
          </Typography>
        )}
      </Stack>
    </SimpleModal>
  );
};
