import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ApplicationLayout } from '../layouts';
import { Terminal } from '../pages/terminal';
import { ChatPaymentModal, Send } from '../components/Send';
import { Receive } from '../components/Receive';
import { ProfileRemoval } from '../components/Settings';
import { config } from '../config';
import { homeRoute } from '../utils/androidBridge';
import {
  Balance,
  InternalDocs,
  DelegationPage,
  Admin,
  BondingPage,
  NodeSettingsPage,
  BuyPage,
  ChatAccessModal,
  ChatPage,
  Settings,
  FamilyPageWithProvider,
  FamilySettingsPageWithProvider,
} from '../pages';

export const AppRoutes = () => (
  <ApplicationLayout>
    <Terminal />
    <Send />
    <ChatPaymentModal />
    <ChatAccessModal />
    <ProfileRemoval />
    <Receive />
    <Routes>
      <Route path="/" element={<Navigate to={homeRoute()} />} />
      <Route path="/balance" element={<Balance />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/bonding" element={<BondingPage />} />
      <Route path="/bonding/node-settings" element={<NodeSettingsPage />} />
      <Route path="/delegation" element={<DelegationPage />} />
      <Route path="/family" element={<FamilyPageWithProvider />} />
      <Route path="/family/settings" element={<FamilySettingsPageWithProvider />} />
      {config.INTERNAL_DOCS_ENABLED && <Route path="/docs" element={<InternalDocs />} />}
      <Route path="/admin" element={<Admin />} />
      <Route path="/chat" element={<ChatPage />} />
      <Route path="/buy" element={<BuyPage />} />
    </Routes>
  </ApplicationLayout>
);
