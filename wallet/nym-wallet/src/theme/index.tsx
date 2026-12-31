import React, { useContext } from 'react';
import { AppContext } from '../context/main';
import { NymWalletThemeWithMode } from './NymWalletTheme';

/** Provides the theme by reacting to the choice stored in the app context. */
export const NymWalletTheme: FCWithChildren = ({ children }) => {
  const { theme } = useContext(AppContext);
  return <NymWalletThemeWithMode mode={theme}>{children}</NymWalletThemeWithMode>;
};
