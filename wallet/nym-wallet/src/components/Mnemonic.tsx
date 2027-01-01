import React, { useState } from 'react';
import { Box, Button, Checkbox, FormControlLabel, Stack, TextField, Typography } from '@mui/material';
import { Check, ContentCopy } from '@mui/icons-material';
import { copySecret } from 'src/utils/androidBridge';
import { Title } from 'src/pages/auth/components/heading';
import { Warning } from './Warning';

/** The prop must not be called `text`: the interface translator would take the phrase for a label, see `TEXT_PROPS`. */
const CopyButton = ({ phrase }: { phrase: string }) => {
  const [note, setNote] = useState<string>();
  const copy = async () => {
    try {
      setNote(
        (await copySecret(phrase))
          ? 'Copied. It will be erased from the clipboard in a minute, so paste it right away.'
          : 'Copied. Copy something else afterwards, so that the phrase does not stay in the clipboard.',
      );
    } catch {
      setNote('It could not be copied. Write the words down.');
    }
  };
  return (
    <Box>
      <Button
        variant="outlined"
        fullWidth
        size="large"
        startIcon={note ? <Check /> : <ContentCopy />}
        onClick={copy}
        disabled={!phrase}
      >
        Copy
      </Button>
      {note && (
        <Typography variant="body2" color="text.secondary" role="status" sx={{ mt: 1, textAlign: 'center' }}>
          {note}
        </Typography>
      )}
    </Box>
  );
};

export const Mnemonic = ({
  mnemonic,
  confirmed,
  withTitle,
  handleConfirmed,
}: {
  mnemonic: string;
  confirmed?: boolean;
  withTitle?: boolean;
  handleConfirmed?: (confirmed: boolean) => void;
}) => (
  <Stack spacing={2}>
    {withTitle && (
      <Box sx={{ pb: 2, textAlign: 'center' }}>
        <Title title="Copy and save or write down your mnemonic" />
      </Box>
    )}
    <Box sx={{ pb: 2 }}>
      <Warning>
        <Typography sx={{ textAlign: 'center' }}>
          Below is your 24 word recovery phrase. Keep it in a safe place: you need it to sign in
        </Typography>
      </Warning>
    </Box>
    <TextField
      label="Mnemonic"
      value={mnemonic}
      multiline
      autoFocus={false}
      fullWidth
      inputProps={{
        readOnly: true,
        'aria-readonly': true,
        style: {
          minHeight: '160px',
          alignSelf: 'flex-start',
        },
      }}
      InputLabelProps={{ shrink: true }}
      helperText="Read-only - copy or write it down. It cannot be edited here."
      FormHelperTextProps={{ sx: { textAlign: 'center' } }}
      sx={{
        '& .MuiInputBase-input': {
          cursor: 'text',
          caretColor: 'transparent',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          lineHeight: 1.5,
        },
        'textarea::-webkit-textfield-decoration-container': {
          alignItems: 'start',
        },
      }}
    />

    <CopyButton phrase={mnemonic} />

    {handleConfirmed && (
      <FormControlLabel
        label="I saved my mnemonic"
        control={<Checkbox checked={confirmed} onChange={(_, checked) => handleConfirmed(checked)} />}
      />
    )}
  </Stack>
);
