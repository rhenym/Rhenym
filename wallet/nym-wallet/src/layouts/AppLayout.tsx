import React, { useContext, useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { Box, Divider, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { AppContext } from 'src/context';
import { hexPattern } from 'src/theme/hexPattern';
import { AppBar, AppSessionLoadingOverlay, Nav, BottomNav, RhenymWordmark } from '../components';

export const ApplicationLayout: FCWithChildren = ({ children }) => {
  const { isLoading, loadingPresentation, loadingOverlayTitle, loadingOverlaySubtitle, appVersion } =
    useContext(AppContext);

  const { pathname } = useLocation();
  const page = useRef<HTMLDivElement>(null);
  const before = useRef(pathname);

  // the new page rises gently into place; the page itself is not mounted twice
  useLayoutEffect(() => {
    if (before.current === pathname) return;
    before.current = pathname;
    if (!page.current?.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    page.current.animate(
      [
        { opacity: 0, transform: 'translateY(10px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' },
    );
  }, [pathname]);

  const showAppOverlay = isLoading && loadingPresentation === 'app-overlay';

  return (
    <>
      {showAppOverlay && <AppSessionLoadingOverlay title={loadingOverlayTitle} subtitle={loadingOverlaySubtitle} />}
      <Box
        sx={(t) => ({
          height: '100vh',
          maxHeight: '100vh',
          width: '100%',
          maxWidth: '100vw',
          overflow: 'hidden',
          display: 'grid',
          ...hexPattern(t.palette.mode),
          gridTemplateColumns: { xs: '1fr', lg: '300px minmax(0, 1fr)' },
          bgcolor: 'background.default',
        })}
      >
        <Box
          sx={{
            display: { xs: 'none', lg: 'flex' },
            flexDirection: 'column',
            justifyContent: 'space-between',
            height: '100%',
            minHeight: 0,
            overflowY: 'auto',
            overflowX: 'hidden',
            scrollbarGutter: 'stable',
            px: 3,
            py: 3,
          }}
        >
          <Stack
            spacing={3}
            sx={{
              p: 3,
              borderRadius: 4,
              bgcolor: 'nym.nymWallet.nav.background',
              border: (t) =>
                t.palette.mode === 'light'
                  ? `1px solid ${alpha(t.palette.common.black, 0.08)}`
                  : `1px solid ${t.palette.divider}`,
              boxShadow: (t) => t.palette.nym.nymWallet.shadows.medium,
            }}
          >
            <Stack spacing={1.5}>
              <RhenymWordmark size={34} />
            </Stack>
            <Divider />
            <Nav />
          </Stack>
          <Stack spacing={1} sx={{ px: 1, pt: 3 }}>
            <Typography
              variant="caption"
              sx={{ color: 'nym.text.muted', textTransform: 'uppercase', letterSpacing: 1 }}
            >
              Rhenym
            </Typography>
            {appVersion ? (
              <Typography sx={{ color: 'text.secondary', fontSize: 14 }}>Version {appVersion}</Typography>
            ) : null}
          </Stack>
        </Box>
        <Box
          sx={{
            minWidth: 0,
            maxWidth: '100%',
            height: '100%',
            minHeight: 0,
            overflow: 'hidden',
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            px: { xs: 2, md: 3, xl: 4 },
            pb: { xs: 0, lg: 4 },
          }}
        >
          <AppBar />
          <Box
            ref={page}
            sx={{
              flex: '1 1 auto',
              minHeight: 0,
              overflowY: 'auto',
              overflowX: 'hidden',
              // room for the menu that floats over the end of the page
              pb: { xs: '104px', lg: 0 },
              pr: { xs: 0, md: 1 },
              scrollbarGutter: 'stable',
            }}
          >
            {children}
          </Box>
          <BottomNav />
        </Box>
      </Box>
    </>
  );
};
