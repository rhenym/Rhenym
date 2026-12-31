import React, { useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { accountsRequest } from 'src/utils/chatRequests';
import { AccountsContext, AppContext } from 'src/context';
import { EditAccountModal } from './modals/EditAccountModal';
import { DeleteAccountModal } from './modals/DeleteAccountModal';
import { AddAccountModal } from './modals/AddAccountModal';
import { AccountsModal } from './modals/AccountsModal';
import { MnemonicModal } from './modals/MnemonicModal';
import { AccountOverview } from './AccountOverview';
import { MultiAccountHowTo } from './modals/MultiAccountHowTo';

/** Opens the accounts for the chat, and leads back there once the last of their windows is closed. */
const useAccountsRequest = (isOpen: boolean, open: () => void, close: () => void) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // the back button of the phone leaves the page under the window
  useEffect(() => {
    if (isOpen && pathname === '/chat') close();
  }, [pathname]);
  const stage = useRef<'none' | 'asked' | 'open'>('none');
  useEffect(
    () =>
      accountsRequest.listen(() => {
        stage.current = 'asked';
        open();
      }),
    [],
  );
  useEffect(() => {
    if (isOpen && stage.current === 'asked') stage.current = 'open';
    if (!isOpen && stage.current === 'open') {
      stage.current = 'none';
      navigate('/chat');
    }
  }, [isOpen]);
};

export const Accounts = () => {
  const { accounts, selectedAccount, dialogToDisplay, setDialogToDisplay } = useContext(AccountsContext);
  useAccountsRequest(
    dialogToDisplay !== undefined,
    () => setDialogToDisplay('Accounts'),
    () => setDialogToDisplay(undefined),
  );

  return accounts && selectedAccount ? (
    <>
      <AccountOverview account={selectedAccount} onClick={() => setDialogToDisplay('Accounts')} />
      <AccountsModal />
      <AddAccountModal />
      <EditAccountModal />
      <DeleteAccountModal />
      <MnemonicModal />
    </>
  ) : null;
};

export const SingleAccount = () => {
  const [showHowToDialog, setShowHowToDialog] = useState(false);
  const { clientDetails } = useContext(AppContext);
  useAccountsRequest(
    showHowToDialog,
    () => setShowHowToDialog(true),
    () => setShowHowToDialog(false),
  );

  return (
    <>
      <AccountOverview
        account={{ id: 'Account 1', address: clientDetails?.client_address || '' }}
        onClick={() => setShowHowToDialog(true)}
      />
      <MultiAccountHowTo show={showHowToDialog} handleClose={() => setShowHowToDialog(false)} />
    </>
  );
};
