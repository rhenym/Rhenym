import React, { useContext, useEffect, useState } from 'react';
import { useSnackbar } from 'notistack';
import { AppContext } from 'src/context';
import { useOpenChat } from 'src/hooks/useOpenChat';
import { type ChatPayment, type ChatPaymentResult, takePendingPayment } from 'src/utils/chatPayment';
import { SendModal } from './SendModal';

export const CHAT_PAYMENT_EVENT = 'rhenym-payment';

/** Confirms a transfer prepared in the chat and goes back there, with the outcome if there is one. */
export const ChatPaymentModal = () => {
  const { network, clientDetails } = useContext(AppContext);
  const { open } = useOpenChat();
  const { enqueueSnackbar } = useSnackbar();
  /** The first one is on the screen. The next waits for it: its outcome must not be lost. */
  const [payments, setPayments] = useState<ChatPayment[]>([]);
  const [results, setResults] = useState<ChatPaymentResult[]>([]);
  const address = clientDetails?.client_address;

  useEffect(() => {
    if (!network || !address) return undefined;
    const take = () => {
      const pending = takePendingPayment();
      if (!pending) return;
      if (network !== 'MAINNET') {
        enqueueSnackbar('Transfers from the chat work on the main network. Switch the network to Mainnet.', {
          variant: 'warning',
        });
        return;
      }
      if (pending.from !== address) {
        enqueueSnackbar(
          'This transfer was prepared in the chat of another account. Switch to that account and prepare it again.',
          { variant: 'warning', autoHideDuration: 10000 },
        );
        return;
      }
      setPayments((waiting) => [...waiting.filter(({ id }) => id !== pending.id), pending]);
    };
    take();
    window.addEventListener(CHAT_PAYMENT_EVENT, take);
    return () => window.removeEventListener(CHAT_PAYMENT_EVENT, take);
  }, [network, address, enqueueSnackbar]);

  // what was prepared for one account must not be sent from another
  useEffect(() => {
    setPayments((waiting) => waiting.filter(({ from }) => from === address));
  }, [address]);

  const [payment, ...next] = payments;
  if (!payment) return null;
  const others = results.filter(({ id }) => id !== payment.id);
  return (
    <SendModal
      key={payment.id}
      payment={payment}
      onSent={(amount, to, hash, unknown) => setResults([...others, { id: payment.id, amount, to, hash, unknown }])}
      onFailed={() => setResults(others)}
      onClose={() => {
        setPayments(next);
        if (next.length) return;
        setResults([]);
        open(results.length ? results : undefined);
      }}
    />
  );
};
