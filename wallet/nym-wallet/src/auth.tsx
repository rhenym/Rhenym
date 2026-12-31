import React from 'react';
import { renderPage } from './utils/renderPage';
import { AppCommon } from './common';
import { AuthRoutes } from './routes/auth';
import { keepPendingRoute, startFreshHistory } from './utils/androidBridge';
import { keepPendingPayment } from './utils/chatPayment';

startFreshHistory();

/** What the chat asked for has to wait until the person has signed in. */
const keepRequests = () => {
  keepPendingRoute();
  keepPendingPayment();
};
keepRequests();
window.onNymRoute = keepRequests;

const AuthApp = () => (
  <AppCommon>
    <AuthRoutes />
  </AppCommon>
);

// what has been typed so far does not survive a switch of the language, so start from the first screen
renderPage(<AuthApp />, () => window.history.replaceState(null, '', '/'));
