import React, { useContext } from 'react';
import { Stack, Box } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { AppContext } from 'src/context';
import { AppSessionLoadingOverlay, LoadingPage, LookButtons, RhenymWordmark } from 'src/components';
import { hexPattern } from '../theme/hexPattern';
import { Step } from '../pages/auth/components/step';

export const AuthLayout: FCWithChildren = ({ children }) => {
  const { isLoading, loadingPresentation, loadingOverlayTitle, loadingOverlaySubtitle } = useContext(AppContext);
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  if (isLoading) {
    if (loadingPresentation === 'app-overlay') {
      return <AppSessionLoadingOverlay title={loadingOverlayTitle} subtitle={loadingOverlaySubtitle} />;
    }
    return <LoadingPage />;
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        width: '100%',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        px: { xs: 2, md: 4 },
        py: { xs: 4, md: 6 },
        bgcolor: 'background.default',
        ...hexPattern(theme.palette.mode),
      }}
    >
      <Stack spacing={3} alignItems="center" sx={{ width: '100%', maxWidth: 1080 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ width: '100%', maxWidth: 480 }}>
          <RhenymWordmark size={48} />
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <LookButtons />
          </Box>
        </Stack>
        <Box
          sx={{
            width: '100%',
            maxWidth: 480,
            borderRadius: 4,
            bgcolor: isDark ? alpha(theme.palette.background.paper, 0.92) : 'background.paper',
            border: (t) => `1px solid ${t.palette.divider}`,
            boxShadow: (t) => t.palette.nym.nymWallet.shadows.strong,
            px: { xs: 3, sm: 4 },
            py: { xs: 3, sm: 4 },
            boxSizing: 'border-box',
          }}
        >
          <Stack spacing={2} sx={{ width: '100%', alignItems: 'stretch' }}>
            <Step />
            <Box sx={{ width: '100%' }}>{children}</Box>
          </Stack>
        </Box>
      </Stack>
    </Box>
  );
};
