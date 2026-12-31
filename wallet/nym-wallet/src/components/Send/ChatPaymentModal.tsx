import React, { useContext, useEffect, useState } from 'react';
import { useSnackbar } from 'notistack';
import { AppContext } from 'src/context';
import { useOpenChat } from 'src/hooks/useOpenChat';
import { type ChatPayment, type ChatPaymentResult, takePendingPayment } from 'src/utils/chatPayment';
import { SendModal } from './SendModal';

export const CHAT_PAYMENT_EVENT = 'rhenym-payment';

/** Confirms a transfer prepared in the chat and goes back there, with the outcome if there is one. */
export const ChatPaymentModal = () => {
  const { network } = useContext(AppContext);
  const { open } = useOpenChat();
  const { enqueueSnackbar } = useSnackbar();
  const [payment, setPayment] = useState<ChatPayment>();
  const [result, setResult] = useState<ChatPaymentResult>();

  useEffect(() => {
    if (!network) return undefined;
    const take = () => {
      const pending = takePendingPayment();
      if (!pending) return;
      if (network !== 'MAINNET') {
        enqueueSnackbar('Transfers from the chat work on the main network. Switch the network to Mainnet.', {
          variant: 'warning',
        });
        return;
      }
      setResult(undefined);
      setPayment(pending);
    };
    take();
    window.addEventListener(CHAT_PAYMENT_EVENT, take);
    return () => window.removeEventListener(CHAT_PAYMENT_EVENT, take);
  }, [network, enqueueSnackbar]);

  if (!payment) return null;
  return (
    <SendModal
      key={payment.id}
      payment={payment}
      onSent={(amount, to, hash) => setResult({ id: payment.id, amount, to, hash })}
      onClose={() => {
        setPayment(undefined);
        open(result);
      }}
    />
  );
};
