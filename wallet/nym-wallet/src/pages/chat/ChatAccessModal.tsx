import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, LinearProgress, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { CheckCircle } from '@mui/icons-material';
import { SimpleModal } from 'src/components/Modals/SimpleModal';
import { SendModal } from 'src/components/Send/SendModal';
import { useChatAccess } from 'src/hooks/useChatAccess';
import type { ChatAccess } from 'src/requests';
import { CHAT_ACCESS_EVENT, type ChatAccessRequest, takeChatAccessRequest } from 'src/utils/chatAccessModal';
import { accessNote, formatDate, formatNym, text } from './text';

const DAY = 24 * 60 * 60;
/** What one minimal payment buys, as in `chat.rs`. */
const DAYS_PER_PAYMENT = 30;
const MONTHS = [1, 2, 3, 6, 12];

type ConditionProps = {
  title: string;
  note: string;
  status: string;
  met: boolean;
  progress?: number;
  children?: React.ReactNode;
};

const Condition = ({ title, note, status, met, progress, children }: ConditionProps) => (
  <Box
    sx={{
      p: 2,
      borderRadius: 4,
      border: '1px solid',
      borderColor: met ? 'primary.main' : 'divider',
    }}
  >
    <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
      <Typography fontWeight={700}>{title}</Typography>
      <Stack direction="row" alignItems="center" spacing={0.75} sx={{ flexShrink: 0 }}>
        {met && <CheckCircle color="primary" sx={{ fontSize: 18 }} />}
        <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {status}
        </Typography>
      </Stack>
    </Stack>
    {progress !== undefined && (
      <LinearProgress variant="determinate" aria-label={title} value={Math.min(100, progress)} sx={{ mt: 1.25 }} />
    )}
    <Typography variant="body2" color="text.secondary" sx={{ mt: 1.25 }}>
      {note}
    </Typography>
    {children}
  </Box>
);

const amountStatus = (amount: number | null) => (amount === null ? text.unknown : `${formatNym(amount)} NYM`);

type StakeProps = {
  title: string;
  note: string;
  amount: number | null;
  minimum: number;
  action: string;
  onAction: () => void;
};

const StakeCondition = ({ title, note, amount, minimum, action, onAction }: StakeProps) => {
  const met = (amount ?? 0) >= minimum;
  return (
    <Condition
      title={title}
      note={note}
      status={amountStatus(amount)}
      met={met}
      progress={((amount ?? 0) / minimum) * 100}
    >
      {!met && (
        <Button variant="outlined" size="small" onClick={onAction} sx={{ mt: 1.5 }}>
          {action}
        </Button>
      )}
    </Condition>
  );
};

/** Paid time is added after whatever is already open: the months paid before, or the trial. */
const paidEnd = ({ paid_until, trial_until }: ChatAccess, months: number) =>
  Math.max(Date.now() / 1000, paid_until ?? 0, trial_until ?? 0) + months * DAYS_PER_PAYMENT * DAY;

const Payment = ({ access, onPay }: { access: ChatAccess; onPay: (months: number) => void }) => {
  const [months, setMonths] = useState(1);
  return (
    <Condition
      title={text.sent}
      note={text.sentNote(formatNym(access.minimum))}
      status=""
      met={Boolean(access.paid_until)}
    >
      {access.paid_until && (
        <Typography variant="body2" sx={{ mt: 1, fontWeight: 600 }}>
          {text.paidUntil(formatDate(access.paid_until))}
        </Typography>
      )}
      <Typography variant="body2" id="chat-months" sx={{ mt: 1.5, mb: 0.75, fontWeight: 600 }}>
        {text.months}
      </Typography>
      <ToggleButtonGroup
        exclusive
        fullWidth
        size="small"
        color="primary"
        value={months}
        aria-labelledby="chat-months"
        onChange={(_event, value: number | null) => value && setMonths(value)}
      >
        {MONTHS.map((count) => (
          <ToggleButton key={count} value={count} sx={{ fontSize: 15, minHeight: 40 }}>
            {count}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Typography variant="body2" sx={{ mt: 1 }}>
        {text.opensUntil(formatDate(paidEnd(access, months)))}
      </Typography>
      {access.trial_until && !access.paid_until && (
        <Typography variant="body2" color="text.secondary">
          {text.afterTrial}
        </Typography>
      )}
      <Typography variant="body2" color="text.secondary">
        {text.payPublic}
      </Typography>
      <Button variant="contained" fullWidth onClick={() => onPay(months)} sx={{ mt: 1.5 }}>
        {text.pay(formatNym(months * access.minimum))}
      </Button>
    </Condition>
  );
};

const AccessWindow = ({ fromChat, onClose }: ChatAccessRequest & { onClose: () => void }) => {
  const navigate = useNavigate();
  const { data, isFetching, isError, refetch, open } = useChatAccess();
  const [paying, setPaying] = useState<number>();
  const failed = isError || (data?.mainnet && [data.delegated, data.bonded, data.sent].includes(null));

  const goTo = (route: string) => {
    onClose();
    navigate(route);
  };

  if (paying && data?.developer_address)
    return (
      <SendModal
        fixed={{
          to: data.developer_address,
          amount: String(paying * data.minimum),
          purpose: text.purpose(paying * DAYS_PER_PAYMENT),
        }}
        onClose={() => {
          setPaying(undefined);
          refetch();
        }}
      />
    );

  return (
    <SimpleModal
      open
      header={text.accessTitle}
      onClose={() => {
        onClose();
        if (fromChat) open();
      }}
      sx={{ maxWidth: 480, width: 'calc(100vw - 24px)', p: { xs: 2, sm: 3 } }}
    >
      <Stack spacing={1.5} sx={{ width: '100%', pt: 1 }}>
        {data?.allowed && (
          <Typography variant="body2" color="text.secondary">
            {accessNote(data)}
          </Typography>
        )}
        {failed && !isFetching && <Alert severity="warning">{text.failed}</Alert>}
        {data && !data.mainnet && <Alert severity="info">{text.sandbox}</Alert>}
        {data?.mainnet && (
          <>
            <Typography variant="body2">{text.rule(formatNym(data.minimum))}</Typography>
            {data.developer_address && <Payment access={data} onPay={setPaying} />}
            <StakeCondition
              title={text.delegated}
              note={text.delegatedNote}
              amount={data.delegated}
              minimum={data.minimum}
              action={text.toDelegation}
              onAction={() => goTo('/delegation')}
            />
            <StakeCondition
              title={text.bonded}
              note={text.bondedNote}
              amount={data.bonded}
              minimum={data.minimum}
              action={text.toBonding}
              onAction={() => goTo('/bonding')}
            />
          </>
        )}
        <Button variant="text" disabled={isFetching} onClick={() => refetch()}>
          {isFetching ? text.checking : text.again}
        </Button>
      </Stack>
    </SimpleModal>
  );
};

/** Shows the ways to get into the chat on request. */
export const ChatAccessModal = () => {
  const [request, setRequest] = useState<ChatAccessRequest>();
  const { pathname } = useLocation();

  // opened from the chat over another page: the back button of the phone leads back and closes it
  useEffect(() => {
    if (pathname === '/chat') setRequest((shown) => (shown?.fromChat ? undefined : shown));
  }, [pathname]);

  useEffect(() => {
    const take = () => {
      const next = takeChatAccessRequest();
      if (next) setRequest(next);
    };
    take();
    window.addEventListener(CHAT_ACCESS_EVENT, take);
    return () => window.removeEventListener(CHAT_ACCESS_EVENT, take);
  }, []);

  return request ? <AccessWindow fromChat={request.fromChat} onClose={() => setRequest(undefined)} /> : null;
};
