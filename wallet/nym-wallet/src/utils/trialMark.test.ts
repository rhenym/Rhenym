import type { TrialMark } from 'src/requests';
import { claimTrial } from './trialMark';

jest.mock('src/requests', () => ({ checkTrialMarks: async (marks: unknown[]) => marks }));

const mark = (created_at: number): TrialMark => ({
  id: String(created_at).padStart(64, '0'),
  pubkey: 'a'.repeat(64),
  created_at,
  kind: 30078,
  tags: [['d', 'trial']],
  content: '',
  sig: 'b'.repeat(128),
});

/** What each of the five servers keeps; `null` is a server that does not answer. */
let kept: (TrialMark[] | null)[] = [];
let opened: string[] = [];
let published = 0;

class FakeSocket {
  onopen?: () => void;

  onerror?: () => void;

  onmessage?: (event: { data: string }) => void;

  private marks: TrialMark[] | null;

  constructor(url: string) {
    if (!opened.includes(url)) opened.push(url);
    this.marks = kept[opened.indexOf(url)] ?? null;
    setTimeout(() => (this.marks ? this.onopen?.() : this.onerror?.()));
  }

  send(text: string) {
    const [type, event] = JSON.parse(text);
    const say = (...reply: unknown[]) => this.onmessage?.({ data: JSON.stringify(reply) });
    if (type === 'EVENT') {
      published += 1;
      say('OK', event.id, true);
      return;
    }
    this.marks?.forEach((one) => say('EVENT', 'trial', one));
    say('EOSE', 'trial');
  }

  close() {
    this.marks = null;
  }
}

describe('claimTrial', () => {
  const own = mark(2000);
  const old = mark(1000);

  beforeEach(() => {
    opened = [];
    published = 0;
    (globalThis as any).WebSocket = FakeSocket;
    (globalThis as any).window ??= globalThis;
  });

  it('starts the trial when nobody has a mark', async () => {
    kept = [[], [], [], [], []];
    expect(await claimTrial(own)).toStrictEqual([own]);
    expect(published).toBe(5);
  });

  it('counts a mark kept by two servers as a used trial', async () => {
    kept = [[old], [old], [], [], null];
    expect((await claimTrial(own)).every(({ id }) => id === old.id)).toBe(true);
    expect(published).toBe(0);
  });

  it('does not count what a failed attempt left on one server', async () => {
    kept = [[old], [], [], [], []];
    expect(await claimTrial(own)).toStrictEqual([own]);
  });

  it('asks to try again while it is not clear', async () => {
    kept = [[old], [], null, null, null];
    await expect(claimTrial(own)).rejects.toThrow();
    expect(published).toBe(0);
  });
});
