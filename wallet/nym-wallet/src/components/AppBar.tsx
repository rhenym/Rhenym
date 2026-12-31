import React from 'react';
import { AppBar as MuiAppBar, Box, IconButton, Stack, Toolbar } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useLocation, useNavigate } from 'react-router-dom';
import { SettingsOutlined as SettingsIcon } from '@mui/icons-material';
import { CONTENT_RAIL_MAX_WIDTH_WIDE } from '../layouts/contentRail';
import { NetworkSelector } from './NetworkSelector';
import { MultiAccounts } from './Accounts';
import { LookButtons } from './LookButtons';
import { leaveForSettings } from '../utils/settingsReturn';

export const AppBar = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <MuiAppBar
      position="sticky"
      sx={{
        boxShadow: 'none',
        bgcolor: 'transparent',
        backgroundImage: 'none',
        pt: { xs: 1, md: 3 },
      }}
    >
      <Toolbar
        disableGutters
        sx={{
          display: 'flex',
          justifyContent: 'center',
          width: '100%',
          minHeight: { xs: 48, sm: 56 },
          '&&': { px: { xs: 0, sm: 2 } },
        }}
      >
        <Box
          sx={{
            width: '100%',
            maxWidth: CONTENT_RAIL_MAX_WIDTH_WIDE,
            mx: 'auto',
            display: 'flex',
            justifyContent: { xs: 'space-between', sm: 'flex-end' },
            alignItems: 'center',
            borderBottom: (theme) => `1px solid ${alpha(theme.palette.divider, 0.55)}`,
            pb: 1.25,
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            spacing={{ xs: 0.75, sm: 1.5 }}
            sx={{ py: 0.5, rowGap: 1, width: { xs: '100%', sm: 'auto' } }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <NetworkSelector />
            </Box>
            <Stack
              direction="row"
              spacing={0.25}
              alignItems="center"
              sx={{ ml: { xs: 'auto !important', sm: undefined } }}
            >
              <LookButtons />
              <MultiAccounts />
              <IconButton
                aria-label="Settings"
                size="small"
                onClick={() => {
                  leaveForSettings(pathname);
                  navigate('/settings');
                }}
                sx={{ color: 'text.primary' }}
              >
                <SettingsIcon fontSize="small" />
              </IconButton>
            </Stack>
          </Stack>
        </Box>
      </Toolbar>
    </MuiAppBar>
  );
};
