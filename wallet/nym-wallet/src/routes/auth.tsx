import React, { useContext } from 'react';
import { Routes, Route } from 'react-router-dom';
import { AppContext, AuthProvider } from 'src/context';
import { AuthLayout } from 'src/layouts/AuthLayout';
import {
  CreateMnemonic,
  CreatePassword,
  ExistingAccount,
  SignInMnemonic,
  SignInPassword,
  VerifyMnemonic,
  WelcomeContent,
  ConnectPassword,
} from 'src/pages/auth/pages';
import { ConfirmMnemonic } from 'src/pages/auth/pages/confirm-mnemonic';
import { ForgotPassword } from 'src/pages/auth/pages/forgot-password';
import { createMainWindow } from '../requests/app';
import { readSession } from '../utils/androidBridge';

export const AuthRoutes = () => {
  const { clientDetails, keepState, logIn } = useContext(AppContext);

  // back before the time ran out: no need to sign in
  React.useEffect(() => {
    const saved = readSession();
    if (saved) logIn(saved, true);
  }, []);

  const switchWindows = async () => {
    if (clientDetails) {
      // stash some of the state in the Rust process, because this React app is about the unload
      // when the window is closed
      await keepState();

      // close the window and open the main app in a new window
      await createMainWindow();
    }
  };

  React.useEffect(() => {
    switchWindows();
  }, [clientDetails]);

  return (
    <AuthProvider>
      <AuthLayout>
        <Routes>
          <Route path="/" element={<WelcomeContent />} />
          <Route path="/existing-account" element={<ExistingAccount />} />
          <Route path="/create-mnemonic" element={<CreateMnemonic />} />
          <Route path="/verify-mnemonic" element={<VerifyMnemonic />} />
          <Route path="/create-password" element={<CreatePassword />} />
          <Route path="/sign-in-mnemonic" element={<SignInMnemonic />} />
          <Route path="/sign-in-password" element={<SignInPassword />} />
          <Route path="/confirm-mnemonic" element={<ConfirmMnemonic />} />
          <Route path="/connect-password" element={<ConnectPassword />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Routes>
      </AuthLayout>
    </AuthProvider>
  );
};
