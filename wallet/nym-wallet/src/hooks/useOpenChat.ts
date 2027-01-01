import { useCallback, useContext, useMemo } from 'react';
import { AppContext } from 'src/context/main';
import { type ChatAccess, getChatAccess, getChatPhrase, getTrialMark } from 'src/requests';
import type { ChatPaymentResult } from 'src/utils/chatPayment';
import { findTrial } from 'src/utils/trialMark';
import { isChatReady, openChat } from 'src/utils/androidBridge';

/** The pass is one per phone, so remember whose it is: accounts differ in what they may do. */
const PASS_OWNER = 'rhenym-chat-pass';
/** Whose stake has to be asked about before the chat opens, and who has put the question off. */
const STAKE_ASK = 'rhenym-stake-ask';
const STAKE_LATER = 'rhenym-stake-later';
/** Addresses that have already seen the window about the trial. */
const GREETED = 'rhenym-greeted';

const stored = (key: string) => window.localStorage.getItem(key);
const greeted = () => (stored(GREETED) ?? '').split(' ');

export const useOpenChat = () => {
  const { clientDetails, network } = useContext(AppContext);
  const address = clientDetails?.client_address;

  const checkAccess = useCallback(
    async (...args: Parameters<typeof getChatAccess>): Promise<ChatAccess> => {
      let access = await getChatAccess(...args);
      const paid = Boolean(access.paid_until || access.sent);
      if (access.mainnet && access.trial_available && (paid || !access.allowed)) {
        // a new installation does not know yet whether this phrase has had its trial
        const marks = await getTrialMark()
          .then(findTrial)
          .catch(() => []);
        if (marks.length) access = await getChatAccess(args[0], marks);
      }
      if (access.mainnet) {
        window.localStorage.setItem(PASS_OWNER, access.allowed && address ? address : '');
        const ask = access.stake_needs_consent && stored(STAKE_LATER) !== address;
        window.localStorage.setItem(STAKE_ASK, ask && address ? address : '');
        if (!access.stake_needs_consent && stored(STAKE_LATER) === address) window.localStorage.removeItem(STAKE_LATER);
      }
      return access;
    },
    [address],
  );

  const open = useCallback(
    async (paid?: ChatPaymentResult[], screen?: string) => openChat(await getChatPhrase(), address ?? '', paid, screen),
    [address],
  );

  /** Opens the chat at once if an earlier check still holds, and renews that check in the background. */
  const openIfReady = useCallback(
    (screen?: string) => {
      const ready =
        Boolean(address) &&
        network === 'MAINNET' &&
        isChatReady() &&
        greeted().includes(address as string) &&
        stored(PASS_OWNER) === address &&
        stored(STAKE_ASK) !== address;
      if (ready) {
        open(undefined, screen);
        checkAccess().catch(() => undefined);
      }
      return ready;
    },
    [address, network, open, checkAccess],
  );

  /** The stake is enough, but the chat is open without it for now: the person may decide later. */
  const putStakeOff = useCallback(() => {
    if (address) window.localStorage.setItem(STAKE_LATER, address);
    window.localStorage.setItem(STAKE_ASK, '');
  }, [address]);
  const isStakePutOff = useCallback(() => Boolean(address) && stored(STAKE_LATER) === address, [address]);

  const greeting = useMemo(
    () => ({
      isSeen: () => Boolean(address) && greeted().includes(address as string),
      setSeen: () => {
        if (address && !greeted().includes(address))
          window.localStorage.setItem(GREETED, [...greeted(), address].join(' ').trim());
      },
    }),
    [address],
  );

  return { greeting, checkAccess, open, openIfReady, putStakeOff, isStakePutOff };
};
