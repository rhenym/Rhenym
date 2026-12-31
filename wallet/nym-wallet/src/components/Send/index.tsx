import React, { useContext } from 'react';
import { AppContext } from 'src/context';
import { SendModal } from './SendModal';

export { CHAT_PAYMENT_EVENT, ChatPaymentModal } from './ChatPaymentModal';

export const Send = () => {
  const { showSendModal, handleCloseSendModal } = useContext(AppContext);

  if (showSendModal) return <SendModal onClose={handleCloseSendModal} />;

  return null;
};
