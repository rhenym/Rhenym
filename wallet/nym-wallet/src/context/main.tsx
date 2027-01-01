import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { forage } from '@tauri-apps/tauri-forage';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { Account, AccountEntry, MixNodeDetails } from '@nymproject/types';
import { getVersion } from '@tauri-apps/api/app';
import { AppEnv, Network, TauriContractStateParams } from '../types';
import { TUseuserBalance, useGetBalance } from '../hooks/useGetBalance';
import {
  getContractParams,
  getEnv,
  getMixnodeBondDetails,
  listAccounts,
  selectNetwork,
  signInWithMnemonic,
  signInWithPassword,
  signOut,
  switchAccount,
} from '../requests';
import { Console } from '../utils/console';
import { COINS_EVENT, dropSession, keepSession, lockChat, watchCoins } from '../utils/androidBridge';
import { readLook, saveLook, themeNames, type ThemeName } from '../utils/look';
import { createSignInWindow, getReactState, setReactState } from '../requests/app';
import { fetchNymPriceDeduped, getNetworkOverviewEndpoints, clearNymPriceCache } from '../api/networkOverview';
import { signInAndNavigateToBalance } from '../utils/signInAndNavigateToBalance';
import { dedupeInflightByKey } from '../utils/dedupeInflightByKey';
import { shouldRefreshAccountOnManualNetworkSwitch } from '../utils/networkSwitchPolicy';
import {
  didNetworkRefreshSucceed,
  resolveNetworkSwitchOutcome,
  selectNetworkForPersistence,
  shouldClearWalletUiStateOnNetworkSwitchCommit,
} from '../utils/networkSwitchExecution';
import { toDisplay } from '../utils';

export const urls = (networkName?: Network) =>
  networkName === 'MAINNET'
    ? {
        mixnetExplorer: 'https://explorer.nym.spectredao.net/',
        blockExplorer: 'https://ping.pub/nyx',
        networkExplorer: 'https://explorer.nym.spectredao.net',
      }
    : {
        mixnetExplorer: 'https://sandbox-blocks.nymtech.net/sandbox/',
        blockExplorer: 'https://sandbox-blocks.nymtech.net/sandbox',
        networkExplorer: 'https://sandbox-blocks.nymtech.net/sandbox',
      };

type TLoginType = 'mnemonic' | 'password';

/** The address of the account used last, for the next sign-in with the password. */
const CHOSEN_ACCOUNT = 'rhenym-account';

/** `auth-splash`: full-screen auth-style loader (fallback). `app-overlay`: blurred in-app card (sign-in, account switch, sign-out). */
export type AppLoadingPresentation = 'auth-splash' | 'app-overlay';

export type TAppContext = {
  mode: 'light' | 'dark';
  /** `mode` with the gray theme told apart from the dark one. */
  theme: ThemeName;
  appEnv?: AppEnv;
  appVersion?: string;
  clientDetails?: Account;
  storedAccounts?: AccountEntry[];
  mixnodeDetails?: MixNodeDetails | null;
  userBalance: TUseuserBalance;
  showAdmin: boolean;
  showTerminal: boolean;
  network?: Network;
  isLoading: boolean;
  /** While `isLoading` is true, selects {@link LoadingPage} vs {@link AppSessionLoadingOverlay}. */
  loadingPresentation: AppLoadingPresentation;
  /** Short line shown on the in-app loading overlay. */
  loadingOverlayTitle: string;
  loadingOverlaySubtitle?: string;
  isAdminAddress: boolean;
  error?: string;
  loginType?: TLoginType;
  showSendModal: boolean;
  showReceiveModal: boolean;
  onAccountChange: ({ accountId, password }: { accountId: string; password: string }) => void;
  handleSwitchMode: () => void;
  handleShowSendModal: () => void;
  handleShowReceiveModal: () => void;
  handleCloseSendModal: () => void;
  handleCloseReceiveModal: () => void;
  setIsLoading: (isLoading: boolean) => void;
  setError: (value?: string) => void;
  switchNetwork: (network: Network) => void | Promise<void>;
  getBondDetails: () => Promise<void>;
  handleShowAdmin: () => void;
  logIn: (opts: { type: TLoginType; value: string }, again?: boolean) => void;
  handleShowTerminal: () => void;
  signInWithPassword: (password: string) => void;
  logOut: () => void;
  keepState: (persistedNetwork?: Network) => Promise<void>;
  reloadStoredAccounts: () => Promise<AccountEntry[]>;
  printBalance: string;
  printVestedBalance?: string; // spendable vested token
  mixnetContractParams?: TauriContractStateParams;
};

interface RustState {
  network?: Network;
  loginType?: 'mnemonic' | 'password';
}

export const AppContext = createContext({} as TAppContext);

export const AppProvider: FCWithChildren = ({ children }) => {
  const [clientDetails, setClientDetails] = useState<Account>();
  const [storedAccounts, setStoredAccounts] = useState<AccountEntry[]>();
  const [mixnodeDetails, setMixnodeDetails] = useState<MixNodeDetails | null>(null);
  const [network, setNetwork] = useState<Network | undefined>();
  const [appEnv, setAppEnv] = useState<AppEnv>();
  const [showAdmin, setShowAdmin] = useState(false);
  const [showTerminal, setShowTerminal] = useState(false);
  /** Default dark avoids a light flash before forage restores a saved preference. */
  const [theme, setTheme] = useState<ThemeName>(readLook().theme ?? 'dark');
  const mode = theme === 'light' ? 'light' : 'dark';
  const [loginType, setLoginType] = useState<'mnemonic' | 'password'>();
  const [isLoading, setIsLoadingInternal] = useState(false);
  const hadClientDetailsRef = useRef(false);
  const accountLoadInflightRef = useRef<Map<Network, Promise<Account | undefined>>>(new Map());
  const [loadingPresentation, setLoadingPresentation] = useState<AppLoadingPresentation>('auth-splash');
  const [loadingOverlayTitle, setLoadingOverlayTitle] = useState('');
  const [loadingOverlaySubtitle, setLoadingOverlaySubtitle] = useState<string | undefined>();
  const [error, setError] = useState<string>();

  /** Context-exposed setter: turning loading off also resets overlay copy and presentation to defaults. */
  const publishSetIsLoading = useCallback((loading: boolean) => {
    setIsLoadingInternal(loading);
    if (!loading) {
      setLoadingPresentation('auth-splash');
      setLoadingOverlayTitle('');
      setLoadingOverlaySubtitle(undefined);
    }
  }, []);
  const [appVersion, setAppVersion] = useState<string>();
  const [isAdminAddress, setIsAdminAddress] = useState<boolean>(false);
  const [showSendModal, setShowSendModal] = useState(false);
  const [showReceiveModal, setShowReceiveModal] = useState(false);
  const [printBalance, setPrintBalance] = useState<string>('-');
  const [printVestedBalance, setPrintVestedBalance] = useState<string | undefined>();
  const [mixnetContractParams, setMixnetContractParams] = useState<TauriContractStateParams>();

  const userBalance = useGetBalance(clientDetails);
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();

  const initFromRustState = async () => {
    const stateJson = await getReactState();
    if (!stateJson) {
      return;
    }
    const state: RustState = JSON.parse(stateJson);
    setNetwork(state.network);
    setLoginType(state.loginType);
  };

  useEffect(() => {
    initFromRustState();
  }, []);

  const keepState = async (persistedNetwork?: Network) => {
    const state: RustState = {
      network: selectNetworkForPersistence(network, persistedNetwork),
      loginType,
    };
    await setReactState(JSON.stringify(state));
  };

  const clearState = () => {
    userBalance.clearAll();
    setStoredAccounts(undefined);
    setNetwork(undefined);
    setError(undefined);
    publishSetIsLoading(false);
    setMixnodeDetails(null);
  };

  const loadAccount = async (n: Network): Promise<Account | undefined> =>
    dedupeInflightByKey(accountLoadInflightRef.current, n, async () => {
      try {
        const client = await selectNetwork(n);
        setClientDetails(client);
        return client;
      } catch (e) {
        enqueueSnackbar('Error loading account', { variant: 'error' });
        Console.error(e as string);
        return undefined;
      }
    });

  const loadStoredAccounts = async (): Promise<AccountEntry[]> => {
    const accounts = await listAccounts();
    setStoredAccounts(accounts);
    return accounts;
  };

  const getBondDetails = async () => {
    setMixnodeDetails(null);
    try {
      const mixnode = await getMixnodeBondDetails();
      setMixnodeDetails(mixnode);
    } catch (e) {
      Console.error(e as string);
    }
  };

  const refreshAccount = async (_network: Network): Promise<Account | undefined> => {
    const client = await loadAccount(_network);
    if (loginType === 'password') {
      await loadStoredAccounts();
    }
    return client;
  };

  const getModeFromStorage = async () => {
    try {
      // from the versions that did not share the theme with the chat
      const modeFromStorage = readLook().theme ? undefined : await forage.getItem({ key: 'nym-wallet-mode' })();
      if (modeFromStorage === 'light') setTheme('light');
    } catch (e) {
      Console.error(e);
    }
  };

  useEffect(() => {
    getVersion().then(setAppVersion);
    getModeFromStorage();
    // the theme may have been changed in the chat
    const refreshTheme = () => {
      const { theme: chosen } = readLook();
      if (!document.hidden && chosen) setTheme(chosen);
    };
    document.addEventListener('visibilitychange', refreshTheme);
    return () => document.removeEventListener('visibilitychange', refreshTheme);
  }, []);

  useEffect(() => {
    if (clientDetails) {
      hadClientDetailsRef.current = true;
      return;
    }
    if (!hadClientDetailsRef.current) {
      return;
    }
    clearState();
    navigate('/');
  }, [clientDetails]);

  useEffect(() => {
    if (network) {
      if (!clientDetails) {
        refreshAccount(network);
      }
      getEnv().then(setAppEnv);
    }
  }, [network, clientDetails?.client_address]);

  useEffect(() => {
    if (network !== 'MAINNET' || !clientDetails?.client_address) return undefined;
    watchCoins(clientDetails.client_address);
    const refresh = () => {
      userBalance.fetchBalance();
    };
    window.addEventListener(COINS_EVENT, refresh);
    return () => window.removeEventListener(COINS_EVENT, refresh);
  }, [network, clientDetails?.client_address]);

  useEffect(() => {
    if (network !== 'MAINNET' || !clientDetails?.client_address) {
      return;
    }
    const { nymPrice } = getNetworkOverviewEndpoints('MAINNET');
    fetchNymPriceDeduped(nymPrice).catch(() => {
      /* Balance card handles display errors */
    });
  }, [network, clientDetails?.client_address]);

  useEffect(() => {
    const currency = clientDetails?.display_mix_denom.toUpperCase() || 'NYM';
    if (userBalance.originalVesting) {
      setPrintVestedBalance(`${toDisplay(userBalance.tokenAllocation?.spendableVestedCoins || 0)} ${currency}`);
    }
    if (userBalance?.balance?.amount) {
      setPrintBalance(`${toDisplay(userBalance.balance.amount.amount)} ${currency}`);
    } else {
      setPrintBalance(`${toDisplay(0)} ${currency}`);
    }
  }, [userBalance, clientDetails]);

  useEffect(() => {
    let newValue = false;
    if (network && appEnv?.ADMIN_ADDRESS && clientDetails?.client_address) {
      try {
        const adminAddressMap = JSON.parse(appEnv.ADMIN_ADDRESS);
        const adminAddresses = adminAddressMap[network] || [];
        if (adminAddresses.length) {
          newValue = adminAddresses.includes(clientDetails?.client_address);
          if (newValue) {
            Console.log('Wallet is in admin mode: ', {
              network,
              adminAddress: adminAddressMap[network],
              clientAddress: clientDetails?.client_address,
            });
          }
        }
      } catch (e) {
        Console.error('Failed to check admin addresses', e);
      }
    }
    setIsAdminAddress(newValue);

    getContractParams()
      .then((params) => {
        setMixnetContractParams(params);
      })
      .catch((e) => {
        setMixnetContractParams(undefined);
        const msg = typeof e === 'string' ? e : String(e);
        if (!msg.includes('temporarily disabled')) {
          Console.error('get_contract_settings failed', e);
        }
      });
  }, [appEnv, network, clientDetails?.client_address]);

  /** The wallet signs in to its first account. Goes on to the one the person used last. */
  const signInToChosenAccount = async (password: string) => {
    const first = await signInWithPassword(password);
    const address = window.localStorage.getItem(CHOSEN_ACCOUNT);
    if (!address || address === first.client_address) return first;
    const chosen = (await listAccounts()).find((account) => account.address === address);
    if (!chosen) {
      window.localStorage.removeItem(CHOSEN_ACCOUNT);
      return first;
    }
    return switchAccount({ accountId: chosen.id, password });
  };

  /** `again`: the person is coming back before the time ran out, nobody has typed anything. */
  const logIn = async ({ type, value }: { type: TLoginType; value: string }, again = false) => {
    if (value.length === 0) {
      setError(`A ${type} must be provided`);
      return;
    }
    try {
      setLoadingPresentation('app-overlay');
      setLoadingOverlayTitle('Signing in');
      setLoadingOverlaySubtitle(
        type === 'mnemonic'
          ? 'Restoring your account from the recovery phrase.'
          : 'Unlocking the app and connecting to the network.',
      );
      setIsLoadingInternal(true);
      await signInAndNavigateToBalance({
        type,
        value,
        network: 'MAINNET',
        signInWithMnemonic,
        signInWithPassword: signInToChosenAccount,
        loadAccount,
        setLoginType,
        navigate,
      });
      setNetwork('MAINNET');
      keepSession({ type, value });
    } catch (e) {
      setError(again ? undefined : (e as string));
      publishSetIsLoading(false);
    }
  };

  const logOut = async () => {
    try {
      dropSession();
      await signOut();
      lockChat();
      await setReactState(undefined);
      clearNymPriceCache();
      setClientDetails(undefined);
      hadClientDetailsRef.current = false;
      enqueueSnackbar('You are signed out', { variant: 'success' });
      await createSignInWindow();
    } catch (e) {
      Console.error(e as string);
      enqueueSnackbar('Error signing out', { variant: 'error' });
    }
  };

  const onAccountChange = async ({ accountId, password }: { accountId: string; password: string }) => {
    if (network) {
      setLoadingPresentation('app-overlay');
      setLoadingOverlayTitle('Switching account');
      setLoadingOverlaySubtitle('Refreshing your balances.');
      setIsLoadingInternal(true);
      try {
        const chosen = await switchAccount({ accountId, password });
        window.localStorage.setItem(CHOSEN_ACCOUNT, chosen.client_address);
        await loadAccount(network);
        enqueueSnackbar('Account switch success', { variant: 'success', preventDuplicate: true });
      } catch (e) {
        throw new Error(`Error swtiching account: ${e}`);
      } finally {
        publishSetIsLoading(false);
      }
    }
  };

  const handleShowAdmin = () => setShowAdmin((show) => !show);
  const handleShowTerminal = () => setShowTerminal((show) => !show);
  const switchNetwork = async (_network: Network) => {
    if (_network === network) {
      return;
    }
    const hasActiveSession = shouldRefreshAccountOnManualNetworkSwitch(Boolean(clientDetails));
    if (!hasActiveSession) {
      setNetwork(_network);
      return;
    }
    let refreshSucceeded = false;
    try {
      // loadAccount swallows backend errors and returns undefined, so a thrown
      // error alone is not a reliable success signal; require a loaded client.
      const client = await refreshAccount(_network);
      refreshSucceeded = didNetworkRefreshSucceed(client);
    } catch (e) {
      Console.error(e as string);
    }
    const outcome = resolveNetworkSwitchOutcome(network, _network, refreshSucceeded, true);
    if (shouldClearWalletUiStateOnNetworkSwitchCommit(outcome)) {
      userBalance.clearAll();
      setMixnodeDetails(null);
      setNetwork(outcome.network);
      await keepState(outcome.network);
    }
  };
  const handleShowSendModal = () => setShowSendModal(true);
  const handleShowReceiveModal = () => setShowReceiveModal(true);
  const handleCloseSendModal = () => setShowSendModal(false);
  const handleCloseReceiveModal = () => setShowReceiveModal(false);
  const handleSwitchMode = () => {
    const next = themeNames[(themeNames.indexOf(theme) + 1) % themeNames.length];
    saveLook({ theme: next });
    setTheme(next);
  };

  const memoizedValue = useMemo(
    (): TAppContext => ({
      mode,
      theme,
      appEnv,
      appVersion,
      isAdminAddress,
      isLoading,
      loadingPresentation,
      loadingOverlayTitle,
      loadingOverlaySubtitle,
      error,
      clientDetails,
      storedAccounts,
      mixnodeDetails,
      userBalance,
      showAdmin,
      showTerminal,
      network,
      loginType,
      setIsLoading: publishSetIsLoading,
      setError,
      signInWithPassword,
      switchNetwork,
      getBondDetails,
      handleShowAdmin,
      handleShowTerminal,
      logIn,
      logOut,
      keepState,
      reloadStoredAccounts: loadStoredAccounts,
      onAccountChange,
      showSendModal,
      showReceiveModal,
      handleShowSendModal,
      handleShowReceiveModal,
      handleCloseSendModal,
      handleCloseReceiveModal,
      handleSwitchMode,
      printBalance,
      printVestedBalance,
      mixnetContractParams,
    }),
    [
      appVersion,
      loginType,
      isAdminAddress,
      mode,
      theme,
      appEnv,
      isLoading,
      loadingPresentation,
      loadingOverlayTitle,
      loadingOverlaySubtitle,
      error,
      clientDetails,
      mixnodeDetails,
      userBalance,
      showAdmin,
      network,
      storedAccounts,
      showTerminal,
      showSendModal,
      showReceiveModal,
      mixnetContractParams,
      publishSetIsLoading,
    ],
  );

  return <AppContext.Provider value={memoizedValue}>{children}</AppContext.Provider>;
};
