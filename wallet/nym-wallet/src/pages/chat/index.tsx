import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Alert, Box, Button, Checkbox, CircularProgress, FormControlLabel, Stack, Typography } from '@mui/material';
import { RhenymLogo } from 'src/components';
import { ChatAccess, getTrialMark } from 'src/requests';
import { canOpenChat } from 'src/utils/androidBridge';
import { claimTrial } from 'src/utils/trialMark';
import { useChatAccess } from 'src/hooks/useChatAccess';
import { showChatAccess } from 'src/utils/chatAccessModal';
import { PageLayout } from '../../layouts';
import { TrialWindow } from './TrialWindow';
import { accessNote, formatDate, formatNym, text } from './text';

type ActionProps = { access: ChatAccess; busy: boolean; onAct: () => void };

/** The terms come before the choice: withdrawing is held back only for those who agreed to it here. */
const StakeConsent = ({ access, busy, onAct }: ActionProps) => {
  const [agreed, setAgreed] = useState(false);
  return (
    <Stack
      spacing={1.25}
      sx={{ p: 2, borderRadius: 4, bgcolor: 'background.paper', border: '1px solid', borderColor: 'primary.main' }}
    >
      <Typography fontWeight={700}>{text.stakeTitle}</Typography>
      <Typography variant="body2">{text.stakeTerms(formatNym(access.minimum))}</Typography>
      {(access.delegated ?? 0) > access.minimum && (access.bonded ?? 0) < access.minimum && (
        <Alert severity="warning">
          {text.stakeWhole(formatNym(access.delegated ?? 0), formatNym(access.minimum))}
        </Alert>
      )}
      {access.trial_until && <Typography variant="body2">{text.stakeTrial}</Typography>}
      {access.would_lock_until && (
        <Typography variant="body2" fontWeight={600}>
          {text.stakeUntil(formatDate(access.would_lock_until))}
        </Typography>
      )}
      <Typography variant="body2">{text.stakeAfter}</Typography>
      <Typography variant="body2" color="text.secondary">
        {text.stakeOwner}
      </Typography>
      <FormControlLabel
        control={<Checkbox checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />}
        label={text.stakeAgree}
      />
      <Button variant="contained" size="large" fullWidth disabled={!agreed || busy} onClick={onAct}>
        {busy ? text.checking : text.stakeOpen}
      </Button>
    </Stack>
  );
};

const TrialOffer = ({ access, busy, onAct }: ActionProps) => (
  <Stack spacing={1.5}>
    <Box>
      <Typography fontWeight={700}>{text.trialTitle}</Typography>
      <Typography variant="body2" color="text.secondary">
        {text.trialNote}
      </Typography>
    </Box>
    <Button
      variant={access.stake_needs_consent ? 'outlined' : 'contained'}
      size="large"
      fullWidth
      disabled={busy}
      onClick={onAct}
    >
      {busy ? text.checking : text.trialStart}
    </Button>
  </Stack>
);

export { ChatAccessModal } from './ChatAccessModal';

export const ChatPage = () => {
  const { key: visit } = useLocation();
  const [action, setAction] = useState<'idle' | 'busy' | 'failed' | 'trial-failed'>('idle');
  const {
    data,
    isFetching,
    isError,
    isFetchedAfterMount,
    refetch,
    setAccess,
    checkAccess,
    open,
    openIfReady,
    greeting,
    ...stake
  } = useChatAccess();
  const [closed, setClosed] = useState(false);
  // nothing to tell those who pay already or keep a stake
  const welcome =
    !closed &&
    Boolean(data?.mainnet && (data.trial_until || !data.allowed)) &&
    !data?.paid_until &&
    !data?.locked_until &&
    !data?.stake_needs_consent &&
    !greeting.isSeen();
  const closeWelcome = () => {
    setClosed(true);
    greeting.setSeen();
  };
  const update = (access: ChatAccess) => {
    setAccess(access);
    setAction('idle');
    if (access.allowed) {
      closeWelcome();
      open();
    }
  };
  const acceptStake = async () => {
    setAction('busy');
    try {
      update(await checkAccess('accept_stake'));
    } catch {
      setAction('failed');
    }
  };
  const startTrial = async () => {
    setAction('busy');
    try {
      const mark = await getTrialMark();
      update(await checkAccess(undefined, await claimTrial(mark)));
    } catch {
      setAction('trial-failed');
    }
  };

  // The tab, and signing in, lead straight into the chat.
  const opened = useRef<string>(undefined);
  useEffect(() => {
    if (opened.current === visit) return;
    if (openIfReady()) opened.current = visit;
    else if (isFetchedAfterMount && !isFetching && data) {
      opened.current = visit;
      if (data.allowed && !welcome && (!data.stake_needs_consent || stake.isStakePutOff()) && canOpenChat()) open();
    }
  }, [visit, data, isFetching, isFetchedAfterMount, open, openIfReady]);

  const busy = action === 'busy';
  const noAnswer =
    isError || (data?.mainnet && !data.allowed && [data.delegated, data.bonded, data.sent].includes(null));

  return (
    <PageLayout>
      <Stack spacing={2.5} sx={{ maxWidth: 560, mx: 'auto', pb: 3 }}>
        <Stack direction="row" spacing={2} alignItems="center">
          <RhenymLogo size={56} />
          <Box>
            <Typography variant="h5" component="h1">
              {text.title}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {text.intro}
            </Typography>
          </Box>
        </Stack>

        {!data && isFetching && (
          <Stack direction="row" spacing={1.5} alignItems="center" role="status">
            <CircularProgress size={22} />
            <Typography>{text.checking}</Typography>
          </Stack>
        )}
        {noAnswer && !isFetching && <Alert severity="warning">{text.failed}</Alert>}
        {data && !data.mainnet && <Alert severity="info">{text.sandbox}</Alert>}

        {data?.allowed && (
          <Stack spacing={1.5}>
            <Box>
              <Typography fontWeight={700}>{text.granted}</Typography>
              <Typography variant="body2" color="text.secondary">
                {accessNote(data)}
              </Typography>
            </Box>
            {canOpenChat() ? (
              <Button
                variant={data.stake_needs_consent ? 'outlined' : 'contained'}
                size="large"
                fullWidth
                onClick={() => {
                  if (data.stake_needs_consent) stake.putStakeOff();
                  open();
                }}
              >
                {text.open}
              </Button>
            ) : (
              <Alert severity="info">{text.androidOnly}</Alert>
            )}
          </Stack>
        )}

        {action === 'failed' && <Alert severity="warning">{text.actionFailed}</Alert>}
        {action === 'trial-failed' && <Alert severity="warning">{text.trialFailed}</Alert>}
        {data?.mainnet && !data.allowed && !data.trial_available && <Alert severity="info">{text.trialUsed}</Alert>}
        {data?.stake_needs_consent && <StakeConsent access={data} busy={busy} onAct={acceptStake} />}
        {data?.trial_available && !data.allowed && <TrialOffer access={data} busy={busy} onAct={startTrial} />}

        {data && welcome && (
          <TrialWindow
            access={data}
            busy={busy}
            failed={action === 'trial-failed'}
            onStart={startTrial}
            onOpen={() => {
              closeWelcome();
              open();
            }}
            onOptions={() => {
              closeWelcome();
              showChatAccess();
            }}
            onClose={closeWelcome}
          />
        )}

        {data?.mainnet && (
          <Button variant="outlined" size="large" fullWidth onClick={() => showChatAccess()}>
            {text.accessOptions}
          </Button>
        )}
        {(data || isError) && (
          <Button variant="text" onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? text.checking : text.again}
          </Button>
        )}
      </Stack>
    </PageLayout>
  );
};
