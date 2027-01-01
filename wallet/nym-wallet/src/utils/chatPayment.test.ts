import { takePendingPayment } from './chatPayment';
import { unknownTransfer } from '../requests/sendOutcome';

jest.mock('../requests/wrapper', () => ({ invokeWrapper: jest.fn() }));

const ask = (extra: object) => {
  const kept = new Map<string, string>();
  (globalThis as unknown as { window: object }).window = {
    NymAndroid: {
      takePayment: () => JSON.stringify({ id: '1', to: 'n1a', amount: '5', name: 'A', from: 'n1b', ...extra }),
    },
    sessionStorage: {
      setItem: (key: string, value: string) => kept.set(key, value),
      getItem: (key: string) => kept.get(key) ?? null,
      removeItem: (key: string) => kept.delete(key),
    },
  };
  return takePendingPayment();
};

describe('a transfer prepared in the chat', () => {
  it('is taken with the account it was prepared for', () => {
    expect(ask({ at: Date.now() })?.from).toBe('n1b');
  });

  it('is dropped when it is old or says nothing about the account or the time', () => {
    expect(ask({ at: Date.now() - 3600000 })).toBeUndefined();
    expect(ask({})).toBeUndefined();
    expect(ask({ at: Date.now(), from: undefined })).toBeUndefined();
  });
});

describe('the outcome of a transfer', () => {
  it('is unknown only when the wallet says so', () => {
    const hash = 'A'.repeat(64);
    expect(unknownTransfer(`The outcome of the transfer is unknown: ${hash}`)).toBe(hash);
    expect(unknownTransfer('insufficient funds')).toBeUndefined();
  });
});
