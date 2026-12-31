import { invokeWrapper } from './wrapper';

/** Mirrors `ChatAccess` in `src-tauri/src/operations/chat.rs`. Amounts are in NYM, `null` when the chain did not answer. */
export type ChatAccess = {
  allowed: boolean;
  delegated: number | null;
  bonded: number | null;
  /** Transferred towards the next month, on top of the months already paid for. */
  sent: number | null;
  /** Unix time in seconds, only while it lies ahead. */
  paid_until: number | null;
  trial_until: number | null;
  trial_available: boolean;
  /** There is enough stake, but its owner has not agreed to keep it for a month yet. */
  stake_needs_consent: boolean;
  /** Unix time in seconds until which this wallet does not withdraw the stake. */
  locked_until: number | null;
  /** The same for someone who would agree right now. */
  would_lock_until: number | null;
  minimum: number;
  developer_address: string | null;
  mainnet: boolean;
};

/** `accept_stake` records that the person agrees to keep the stake for a month. */
export type ChatAction = 'accept_stake';

/** Proof that the trial has started: a signed record without the wallet's address, see `chat_keys.rs`. */
export type TrialMark = {
  id: string;
  pubkey: string;
  created_at: number;
  kind: number;
  tags: string[][];
  content: string;
  sig: string;
};

/** `marks` are the trial marks found on, or just left on, the servers. */
export const getChatAccess = async (action?: ChatAction, marks?: TrialMark[]) =>
  invokeWrapper<ChatAccess>('chat_access', { action, marks });

/** Drops everything that is not a mark signed by this very phrase. */
export const checkTrialMarks = async (marks: TrialMark[]) => invokeWrapper<TrialMark[]>('chat_own_marks', { marks });
export const getTrialMark = async () => invokeWrapper<TrialMark>('chat_trial_mark');

/** The chat's own recovery phrase, computed from the wallet's. */
export const getChatPhrase = async () => invokeWrapper<string>('chat_phrase');

/** Whether this is the phrase of the account that is signed in; `removeProfile` works only after that. */
export const confirmProfileRemoval = async (mnemonic: string) =>
  invokeWrapper<boolean>('confirm_profile_removal', { mnemonic });

export const removeProfile = async () => invokeWrapper<boolean>('remove_profile');
