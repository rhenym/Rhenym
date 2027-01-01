import { checkTrialMarks, type TrialMark } from 'src/requests';

/** The public servers that hold the chat's name directory, see `RELAYS` in Rhenym's `net.js`. */
const RELAYS = [
  'wss://relay.damus.io',
  'wss://nos.lol',
  'wss://relay.primal.net',
  'wss://offchain.pub',
  'wss://nostr.mom',
];
/** One server may be down or may have lost the record, so a single answer is not enough. */
const ENOUGH = 2;
const TIMEOUT_MS = 8000;

/** Sends one request and resolves with what `read` makes of the replies, or with `undefined` if there are none. */
const ask = <T>(url: string, request: unknown[], read: (reply: unknown[]) => T | undefined): Promise<T | undefined> =>
  new Promise((resolve) => {
    let socket: WebSocket | undefined;
    let timer = 0;
    const finish = (value?: T) => {
      window.clearTimeout(timer);
      socket?.close();
      resolve(value);
    };
    timer = window.setTimeout(finish, TIMEOUT_MS);
    try {
      socket = new WebSocket(url);
    } catch {
      finish();
      return;
    }
    socket.onopen = () => socket?.send(JSON.stringify(request));
    socket.onerror = () => finish();
    socket.onclose = () => finish();
    socket.onmessage = ({ data }) => {
      try {
        const value = read(JSON.parse(data));
        if (value !== undefined) finish(value);
      } catch {
        // not a reply we understand
      }
    };
  });

const hex = (value: unknown, length: number) =>
  typeof value === 'string' && value.length === length && /^[0-9a-f]+$/.test(value);
/** A server may send anything. What does not even look like a mark of ours must not reach the rest of the wallet. */
const looksOwn = (event: unknown, own: TrialMark): event is TrialMark => {
  const mark = event as TrialMark | null;
  return (
    typeof mark === 'object' &&
    mark !== null &&
    mark.pubkey === own.pubkey &&
    mark.kind === own.kind &&
    hex(mark.id, 64) &&
    hex(mark.sig, 128) &&
    Number.isSafeInteger(mark.created_at) &&
    mark.created_at > 0 &&
    typeof mark.content === 'string' &&
    mark.content.length <= 1000 &&
    Array.isArray(mark.tags) &&
    mark.tags.length <= 10 &&
    mark.tags.every((tag) => Array.isArray(tag) && tag.every((part) => typeof part === 'string' && part.length <= 200))
  );
};

const find = (url: string, own: TrialMark) => {
  const marks: TrialMark[] = [];
  const filter = { kinds: [own.kind], authors: [own.pubkey], '#d': [own.tags[0][1]] };
  return ask(url, ['REQ', 'trial', filter], ([type, , event]) => {
    if (type === 'EVENT' && marks.length < 20 && looksOwn(event, own)) {
      marks.push({
        id: event.id,
        pubkey: event.pubkey,
        created_at: event.created_at,
        kind: event.kind,
        tags: event.tags,
        content: event.content,
        sig: event.sig,
      });
    }
    return type === 'EOSE' ? marks : undefined;
  });
};

const publish = (url: string, own: TrialMark) =>
  ask(url, ['EVENT', own], ([type, id, accepted]) => (type === 'OK' && id === own.id ? Boolean(accepted) : undefined));

const search = async (own: TrialMark) => {
  const answers = (await Promise.all(RELAYS.map((url) => find(url, own)))).filter((marks) => marks !== undefined);
  const marks = answers.flat();
  // the signature decides: a made-up mark neither uses up the trial nor breaks the check of access
  const signed = marks.length ? await checkTrialMarks(marks) : [];
  // A trial starts once two servers have its mark. A mark that only one of them kept is left from an attempt that
  // failed, and the person was told so. Until every server has answered, it may still be a trial that did start.
  const holders = answers.filter((list) => list.some(({ id }) => signed.some((mark) => mark.id === id))).length;
  const lone = holders > 0 && holders < ENOUGH;
  return {
    earlier: lone ? [] : signed,
    enough: answers.length >= ENOUGH && (!lone || answers.length === RELAYS.length),
  };
};

const neverUsed = new Set<string>();

/** Looks for a trial from an earlier installation. Paid time depends on it: it starts after the trial. */
export const findTrial = async (own: TrialMark): Promise<TrialMark[]> => {
  if (neverUsed.has(own.pubkey)) return [];
  const { earlier, enough } = await search(own);
  if (enough && !earlier.length) neverUsed.add(own.pubkey);
  return earlier;
};

/**
 * Returns the marks an earlier trial with this phrase has left, or, if there are none, leaves `own`.
 * Throws when too few servers answer: then nobody can tell whether the trial has been used.
 */
export const claimTrial = async (own: TrialMark): Promise<TrialMark[]> => {
  const { earlier, enough } = await search(own);
  if (earlier.length) return earlier;
  if (!enough) throw new Error('Too few servers answered');
  const stored = (await Promise.all(RELAYS.map((url) => publish(url, own)))).filter(Boolean);
  if (stored.length < ENOUGH) throw new Error('Too few servers accepted the record');
  return [own];
};
