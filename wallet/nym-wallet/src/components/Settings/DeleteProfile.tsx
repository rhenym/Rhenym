import React, { useContext, useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, FormControlLabel, Stack, TextField, Typography } from '@mui/material';
import { useSnackbar } from 'notistack';
import { SimpleModal } from 'src/components/Modals/SimpleModal';
import { AppContext } from 'src/context';
import { useOpenChat } from 'src/hooks/useOpenChat';
import { confirmProfileRemoval, isPasswordCreated, removeProfile } from 'src/requests';
import { canOpenChat, forgetProfile, takeErased } from 'src/utils/androidBridge';
import { erasedRequest } from 'src/utils/chatRequests';

/** Waits for the chat to erase its part of the profile, then deletes the wallet's part and signs out. */
export const ProfileRemoval = () => {
  const { logOut } = useContext(AppContext);
  const { enqueueSnackbar } = useSnackbar();
  const [failed, setFailed] = useState<string[]>([]);
  useEffect(
    () =>
      erasedRequest.listen(async () => {
        const report = takeErased();
        if (!report) return;
        try {
          if (!(await removeProfile())) {
            // too much time has passed since the phrase was typed, or the app was closed in between
            enqueueSnackbar('The chat is erased, the wallet is not. Delete the profile once more.', {
              variant: 'warning',
              autoHideDuration: 15000,
            });
            return;
          }
        } catch (e) {
          enqueueSnackbar('The saved accounts could not be deleted. Try again.', { variant: 'error' });
          return;
        }
        forgetProfile();
        window.localStorage.clear();
        const problems = [
          report.left &&
            'Some chats are still on the phone. To erase them, clear the data of the app in the Android settings.',
          report.listed && 'Not all directory servers answered: your chat name may still be found on some of them.',
        ].filter((problem): problem is string => Boolean(problem));
        // signing out loads another page, so what went wrong has to be read before that
        if (problems.length) setFailed(problems);
        else await logOut();
      }),
    [logOut],
  );
  if (!failed.length) return null;
  return (
    <SimpleModal
      open
      hideCloseIcon
      header="The wallet is deleted"
      okLabel="Log out"
      onOk={async () => logOut()}
      sx={{ maxWidth: 440, width: 'calc(100vw - 24px)', p: { xs: 2, sm: 3 } }}
    >
      <Stack spacing={1.5} sx={{ width: '100%', pt: 1 }}>
        {failed.map((problem) => (
          <Alert key={problem} severity="warning">
            {problem}
          </Alert>
        ))}
      </Stack>
    </SimpleModal>
  );
};

/** The chat can take out of the directory only the account that is open. */
const OTHERS =
  'Only the account that is open now leaves the directory and its groups. In each of the others, first turn off the search by name and leave the groups.';

/** See `delete_wallet_files`: these go too, and nothing on the screen would tell about them otherwise. */
const COPIES = 'Copies of earlier wallets, kept after a forgotten password, will be erased as well.';

/** The saved wallet can hold accounts whose phrases nobody has typed here: those must not disappear silently. */
const useWarning = () => {
  const { loginType, storedAccounts } = useContext(AppContext);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    isPasswordCreated()
      .then(setSaved)
      .catch(() => setSaved(true));
  }, []);
  if (saved && loginType !== 'password')
    return 'Accounts protected by a password are also saved on this phone. They will be erased too.';
  if (loginType === 'password' && (storedAccounts?.length ?? 0) > 1)
    return 'The app holds several accounts. All of them will be erased from this phone.';
  return undefined;
};

const DeleteWindow = ({ onClose }: { onClose: () => void }) => {
  const [phrase, setPhrase] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'wrong' | 'unsure' | 'failed'>('idle');
  const [sure, setSure] = useState(false);
  const { open } = useOpenChat();
  const warning = useWarning();
  const typed = phrase.toLowerCase().trim().split(/\s+/);

  // the reason of a refusal must not hide behind the button
  const reason = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state === 'wrong' || state === 'unsure' || state === 'failed')
      reason.current?.scrollIntoView({ block: 'center' });
  }, [state]);

  const remove = async () => {
    if (typed.length < 12) {
      setState('wrong');
      return;
    }
    if (warning && !sure) {
      setState('unsure');
      return;
    }
    setState('busy');
    try {
      if (!(await confirmProfileRemoval(typed.join(' ')))) {
        setState('wrong');
        return;
      }
      setPhrase('');
      if (canOpenChat()) await open(undefined, 'settings!erase');
      else erasedRequest.ask();
    } catch {
      setState('failed');
    }
  };

  return (
    <SimpleModal
      open
      header="Delete the profile?"
      onClose={onClose}
      sx={{ maxWidth: 440, width: 'calc(100vw - 24px)', p: { xs: 2, sm: 3 } }}
    >
      <Stack spacing={1.5} sx={{ width: '100%', pt: 1 }}>
        <Typography variant="body2">
          Your accounts, all messages and your groups will be erased from this phone, and your name will leave the
          directory. This cannot be undone.
        </Typography>
        <Typography variant="body2">{COPIES}</Typography>
        <Typography variant="body2">
          The NYM stay on the blockchain. Only the recovery phrase gives access to them, so make sure you have written
          it down.
        </Typography>
        <TextField
          ref={state === 'wrong' ? reason : undefined}
          label="Recovery phrase"
          value={phrase}
          onChange={(e) => {
            setPhrase(e.target.value);
            setState('idle');
          }}
          multiline
          minRows={3}
          fullWidth
          error={state === 'wrong'}
          helperText={
            state === 'wrong' ? 'This is not the phrase of this profile' : 'Type all the words to confirm the deletion'
          }
          // keep on-screen keyboards from suggesting, correcting or remembering the words
          inputProps={{ autoComplete: 'off', autoCorrect: 'off', autoCapitalize: 'none', spellCheck: false }}
        />
        {warning && (
          <>
            <Alert severity="warning">{warning}</Alert>
            <Alert severity="warning">{OTHERS}</Alert>
            <FormControlLabel
              control={
                <Checkbox
                  checked={sure}
                  onChange={(e) => {
                    setSure(e.target.checked);
                    setState('idle');
                  }}
                />
              }
              label="I have written down the phrases of all these accounts"
            />
            {state === 'unsure' && (
              <Alert ref={reason} severity="error">
                Tick the box above first
              </Alert>
            )}
          </>
        )}
        {state === 'failed' && (
          <Alert ref={reason} severity="warning">
            It did not work. Try again.
          </Alert>
        )}
        <Button
          variant="contained"
          color="error"
          size="large"
          fullWidth
          disabled={state === 'busy'}
          // stays in sight above the keyboard while the rest scrolls
          sx={{
            position: 'sticky',
            bottom: 0,
            zIndex: 1,
            flexShrink: 0,
            '&.Mui-disabled': { bgcolor: 'background.paper' },
          }}
          onClick={remove}
        >
          Delete for good
        </Button>
        <Button variant="text" onClick={onClose}>
          Cancel
        </Button>
      </Stack>
    </SimpleModal>
  );
};

export const DeleteProfile = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outlined" color="error" onClick={() => setOpen(true)}>
        Delete
      </Button>
      {open && <DeleteWindow onClose={() => setOpen(false)} />}
    </>
  );
};
