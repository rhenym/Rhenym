/** A transfer that somebody prepared in the chat. Nothing is sent until it is confirmed in the wallet. */
export type ChatPayment = {
  /** Lets the chat match the outcome with the conversation. */
  id: string;
  to: string;
  /** Empty when the chat left it to the sender. */
  amount: string;
  /** What the chat calls the recipient. */
  name: string;
};

export type ChatPaymentResult = { id: string; to: string; amount: string; hash: string };

const PENDING_PAYMENT = 'rhenym-payment';

/** Kept over the sign-in, which happens on another page. */
export const keepPendingPayment = () => {
  const json = window.NymAndroid?.takePayment?.();
  if (json) window.sessionStorage.setItem(PENDING_PAYMENT, json);
};

export const takePendingPayment = (): ChatPayment | undefined => {
  keepPendingPayment();
  const json = window.sessionStorage.getItem(PENDING_PAYMENT);
  window.sessionStorage.removeItem(PENDING_PAYMENT);
  try {
    const payment = JSON.parse(json ?? 'null');
    const valid = payment && ['id', 'to', 'amount', 'name'].every((key) => typeof payment[key] === 'string');
    return valid ? payment : undefined;
  } catch {
    return undefined;
  }
};
