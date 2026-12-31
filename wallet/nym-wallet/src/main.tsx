import React from 'react';
import { HashRouter } from 'react-router-dom';
import { renderPage } from './utils/renderPage';
import { AppRoutes } from './routes/app';
import { CHAT_PAYMENT_EVENT } from './components/Send';
import { AppCommon } from './common';
import { homeRoute, startFreshHistory, takePendingRoute } from './utils/androidBridge';
import { showChatAccess } from './utils/chatAccessModal';
import { accountsRequest, erasedRequest } from './utils/chatRequests';

/** These open a window over the page or do something, they are not pages themselves. */
const REQUESTS = ['/pay', '/chat?info', '/accounts', '/erased'];

/** Tauri may keep the document at `/` while still serving the main bundle; `BrowserRouter` + `/balance` then points at a non-existent path and the content pane stays blank until navigation. Hash history keeps the asset URL stable. */
function seedMainWalletHash() {
  if (typeof window === 'undefined') {
    return;
  }
  const h = window.location.hash;
  if (!h || h === '#' || h === '#/') {
    const { pathname, search } = window.location;
    window.history.replaceState(window.history.state, '', `${pathname}${search}#${homeRoute()}`);
  }
}

seedMainWalletHash();
startFreshHistory();

/** The chat names the tab to go to, also when it was the one that asked to sign in. */
const followChat = () => {
  const route = takePendingRoute();
  if (route) window.location.hash = REQUESTS.includes(route) ? '/balance' : route;
  if (route === '/chat?info') showChatAccess(true);
  if (route === '/accounts') accountsRequest.ask();
  if (route === '/erased') erasedRequest.ask();
  window.dispatchEvent(new Event(CHAT_PAYMENT_EVENT));
};
followChat();
window.onNymRoute = followChat;

const MainApp = () => (
  <AppCommon Router={HashRouter}>
    <AppRoutes />
  </AppCommon>
);
renderPage(<MainApp />);
