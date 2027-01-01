import { invokeWrapper } from './wrapper';

/** What became of a transfer: whether it went through, or `null` while it is not on the chain. */
export const sendOutcome = async (hash: string) => invokeWrapper<boolean | null>('send_outcome', { hash });

/** The hash of a transfer that may have gone through although `send` has failed. */
export const unknownTransfer = (error: unknown) =>
  /^The outcome of the transfer is unknown: ([0-9A-F]{64})$/i.exec(
    error instanceof Error ? error.message : String(error),
  )?.[1];
