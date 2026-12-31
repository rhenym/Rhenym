import { getGate, readSession } from './androidBridge';

const kept = JSON.stringify({ type: 'password', value: 'secret' });

const phone = (bridge: object) => {
  (globalThis as unknown as { window: object }).window = { NymAndroid: bridge };
};

describe('coming back without the password', () => {
  it('takes what was kept at once when the fingerprint is off', () => {
    const unlockSession = jest.fn();
    phone({ session: () => kept, unlockSession });
    const onSession = jest.fn();
    readSession(onSession);
    expect(onSession).toHaveBeenCalledWith({ type: 'password', value: 'secret' });
    expect(unlockSession).not.toHaveBeenCalled();
  });

  it('waits for the fingerprint when it is on', () => {
    let out = '';
    phone({ session: () => out, unlockSession: () => true });
    const onSession = jest.fn();
    readSession(onSession);
    expect(onSession).not.toHaveBeenCalled();
    out = kept;
    window.onNymSession?.();
    expect(onSession).toHaveBeenCalledTimes(1);
  });

  it('leaves the usual sign-in when nothing is kept', () => {
    phone({ session: () => '', unlockSession: () => false });
    const onSession = jest.fn();
    readSession(onSession);
    window.onNymSession?.();
    expect(onSession).not.toHaveBeenCalled();
  });

  it('reads the state of the switch', () => {
    const states = [1, 0, -1].map((n) => {
      phone({ gate: () => n });
      return getGate();
    });
    expect(states).toStrictEqual(['on', 'off', 'no-screen-lock']);
  });
});
