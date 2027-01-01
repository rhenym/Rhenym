/** A transfer that somebody prepared in the chat. Nothing is sent until it is confirmed in the wallet. */
export type ChatPayment = {
  /** Lets the chat match the outcome with the conversation. */
  id: string;
  to: string;
  /** Empty when the chat left it to the sender. */
  amount: string;
  /** What the chat calls the recipient. */
  name: string;
  /** The account whose chat asks for the transfer. */
  from: string;
  /** When it was asked for, in milliseconds. */
  at: number;
};

/** `unknown`: the transfer has left the phone, but nobody has confirmed it yet. */
export type ChatPaymentResult = { id: string; to: string; amount: string; hash: string; unknown?: boolean };

/** A request that has been waiting longer is not what the person wants right now. */
const FRESH_MS = 15 * 60 * 1000;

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
    const valid = payment && ['id', 'to', 'amount', 'name', 'from'].every((key) => typeof payment[key] === 'string');
    return valid && Math.abs(Date.now() - payment.at) < FRESH_MS ? payment : undefined;
  } catch {
    return undefined;
  }
};
