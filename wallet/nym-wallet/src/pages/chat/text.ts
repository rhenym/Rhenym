import type { ChatAccess } from 'src/requests';
import { locale } from 'src/utils/look';

/** Values are put into whole sentences, so that a translation can place them where its grammar wants. */
export const text = {
  title: 'Rhenym chat',
  intro: 'Private messages over the Nym mixnet, for those who support the network.',
  open: 'Open chat',
  granted: 'Access is open',
  grantedNote: 'Confirmed on the blockchain. The chat is open to you.',
  rule: (min: string) => `One of these is enough, from ${min} NYM:`,
  delegated: 'Delegation',
  delegatedNote:
    'To any Nym node, for as long as it stays delegated. A new delegation counts from the next epoch, within an hour. Not withdrawn for the first 30 days, plus the days left of the trial.',
  bonded: 'Bonding',
  bondedNote:
    'Your own node, for as long as it stays bonded. Not withdrawn for the first 30 days, plus the days left of the trial.',
  sent: 'Transfer to the developer',
  sentNote: (min: string) =>
    `Every ${min} NYM opens the chat for 30 days: two hundred for 60 days, three hundred for 90, and so on.`,
  paidUntil: (date: string) => `Paid until ${date}`,
  trialTitle: 'Try it free for 7 days',
  trialNote: 'No NYM needed. The trial can be used once with each recovery phrase.',
  trialRunning: 'Your trial is running',
  trialOpen: (date: string) => `The chat is free until ${date}.`,
  trialOver: 'The trial is over',
  trialOverThen: 'One of these opens the chat: a payment, a delegation or a bonded node.',
  trialNow: (date: string) => `If you start now, the chat is open until ${date}.`,
  trialThen: 'After that, one of these keeps it open: a payment, a delegation or a bonded node.',
  trialUsed: 'The free trial has already been used with this recovery phrase or on this phone.',
  trialFailed: 'Too few servers answered, so the trial has not started. Check the connection and try again.',
  trialStart: 'Start the trial',
  trialUntil: (date: string) => `Trial until ${date}. After that, one of the access options is needed.`,
  actionFailed: 'It did not work. Check the connection and try again.',
  stakeTitle: 'Your stake is enough for the chat',
  stakeTerms: (min: string) =>
    `Once the chat is open, at least ${min} NYM have to stay delegated or bonded for 30 days: during that time this wallet will not withdraw them. Anything above that amount can be withdrawn at any time.`,
  stakeWhole: (delegated: string, min: string) =>
    `You have ${delegated} NYM delegated, and a delegation can only be withdrawn as a whole. If it all sits on one node, all of it stays in place for 30 days. To keep the rest free, first make a separate delegation of ${min} NYM to another node.`,
  stakeTrial: 'The trial is still running, so the 30 days start when it ends.',
  stakeUntil: (date: string) => `The stake will stay in place until ${date}.`,
  stakeAfter: 'After 30 days you can withdraw whenever you like, and the chat closes when you do.',
  stakeOwner: 'The NYM stay yours. This is a rule of this app, not of the blockchain.',
  stakeAgree: 'I agree not to withdraw this stake until then',
  stakeOpen: 'Open the chat with my stake',
  lockedUntil: (date: string) => `The stake stays in place until ${date}. Withdrawing it later closes the chat.`,
  stakeOpenNote: 'The chat is open for as long as the stake is in place. Withdrawing it closes the chat.',
  toDelegation: 'Delegate',
  toBonding: 'Bond a node',
  accessTitle: 'Chat access and payment',
  accessOptions: 'Payment options',
  months: 'Months',
  opensUntil: (date: string) => `The chat will be open until ${date}.`,
  afterTrial: 'The paid time starts when the trial ends.',
  payPublic: 'The transfer is recorded on the public blockchain: anyone can see that your address paid for the chat.',
  pay: (amount: string) => `Pay ${amount} NYM`,
  purpose: (days: number) => `Payment to the developer: the chat for ${days} days.`,
  unknown: 'no answer',
  again: 'Check again',
  checking: 'Checking the blockchain',
  failed: 'The blockchain did not answer. Check the connection and try again.',
  sandbox: 'Access is checked on the main network. Switch the network to Mainnet.',
  androidOnly: 'The chat opens in the Android app.',
};

export const formatDate = (seconds: number) =>
  new Date(seconds * 1000)
    .toLocaleDateString(locale(), {
      day: 'numeric',
      month: 'long',
      // months paid ahead can reach into another year
      year: new Date(seconds * 1000).getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
    })
    // Russian adds the word for a year with a full stop of its own
    .replace(/\s?г\.$/, '');
export const formatNym = (amount: number) => amount.toLocaleString(locale(), { maximumFractionDigits: 2 });

const hasStake = ({ delegated, bonded, minimum }: ChatAccess) =>
  [delegated, bonded].some((amount) => (amount ?? 0) >= minimum);

/** Says what keeps the chat open and until when. */
export const accessNote = (access: ChatAccess) => {
  if (access.locked_until) return text.lockedUntil(formatDate(access.locked_until));
  if (hasStake(access) && !access.stake_needs_consent) return text.stakeOpenNote;
  if (access.trial_until && !access.paid_until) return text.trialUntil(formatDate(access.trial_until));
  return text.grantedNote;
};
