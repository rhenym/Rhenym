import React, { useMemo } from 'react';
import { CacheProvider } from '@emotion/react';
import { CssBaseline } from '@mui/material';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { isRightToLeft } from 'src/i18n/direction';
import { readLook, type ThemeName } from 'src/utils/look';
import { getDesignTokens } from './theme';
import { muiEmotionCache, muiRtlEmotionCache } from './emotionCache';

export const NymWalletThemeWithMode: FCWithChildren<{ mode: ThemeName; children: React.ReactNode }> = ({
  mode,
  children,
}) => {
  const rtl = isRightToLeft(readLook().lang);
  // Create theme with memoization for performance
  const theme = useMemo(() => createTheme({ ...getDesignTokens(mode), direction: rtl ? 'rtl' : 'ltr' }), [mode, rtl]);

  return (
    <CacheProvider value={rtl ? muiRtlEmotionCache : muiEmotionCache}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </CacheProvider>
  );
};
