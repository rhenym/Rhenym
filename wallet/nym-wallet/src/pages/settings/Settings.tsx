import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Box, Button, ButtonBase, IconButton, Portal, Stack, Typography } from '@mui/material';
import { Close } from '@mui/icons-material';
import { useOpenChat } from '../../hooks/useOpenChat';
import { canOpenChat } from '../../utils/androidBridge';
import { settingsReturn } from '../../utils/settingsReturn';
import GeneralSettings from './GeneralSettings';
import AdvancedSettings from './AdvancedSettings';
import SecuritySettings from './SecuritySettings';

/**
 * The settings of the wallet and of the chat are one window for the person. Its first tab is drawn by the chat, in its
 * own process, see `settings()` and `dialog.full` there: keep the header and the tabs of both alike.
 */
const TABS = ['Chat', 'General', 'Security', 'Advanced'] as const;
type SettingsTab = (typeof TABS)[number];

const ChatSettings = ({ fromChat }: { fromChat: boolean }) => {
  const { open } = useOpenChat();
  const show = () => open(undefined, fromChat ? 'settings' : `settings:${settingsReturn()}`);
  useEffect(() => {
    show();
  }, []);
  // stays under the chat's window; seen only if that one was closed by the system
  return (
    <Box sx={{ p: 2.25 }}>
      <Button variant="outlined" fullWidth onClick={show}>
        Chat settings
      </Button>
    </Box>
  );
};

const Settings = () => {
  const { search } = useLocation();
  const navigate = useNavigate();
  const [name, origin] = search.slice(1).split('&');
  const fromChat = origin === 'chat';
  const tabs = canOpenChat() ? TABS : TABS.slice(1);
  const current = tabs.find((tab) => name === tab.toLowerCase()) ?? tabs[0];
  const choose = (tab: SettingsTab) =>
    navigate(`/settings?${tab.toLowerCase()}${fromChat ? '&chat' : ''}`, { replace: true });

  return (
    <Portal>
      <Box
        role="dialog"
        aria-label="Settings"
        sx={{
          position: 'fixed',
          inset: 0,
          zIndex: 1200,
          overflowY: 'auto',
          bgcolor: 'background.paper',
          color: 'text.primary',
        }}
      >
        <Box sx={{ maxWidth: 600, mx: 'auto', pb: 3 }}>
          <Box sx={{ position: 'sticky', top: 0, zIndex: 2, bgcolor: 'background.paper' }}>
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              sx={{ height: 60, px: 2.25, fontFamily: 'system-ui, Roboto, sans-serif' }}
            >
              <Typography component="h1" sx={{ fontSize: 20, fontWeight: 700, fontFamily: 'inherit' }}>
                Settings
              </Typography>
              <IconButton
                aria-label="Close"
                onClick={() => navigate(fromChat ? '/chat' : settingsReturn())}
                sx={{ width: 44, height: 44, color: 'text.primary' }}
              >
                <Close />
              </IconButton>
            </Stack>
            <Stack
              direction="row"
              role="group"
              aria-label="Settings sections"
              sx={{
                gap: '2px',
                px: '10px',
                overflowX: 'auto',
                scrollbarWidth: 'none',
              }}
            >
              {tabs.map((tab) => (
                <ButtonBase
                  key={tab}
                  onClick={() => choose(tab)}
                  aria-current={tab === current ? 'page' : undefined}
                  sx={{
                    flex: 'none',
                    minHeight: 38,
                    my: '4px',
                    px: '11px',
                    borderRadius: '19px',
                    fontSize: 14,
                    fontFamily: 'system-ui, Roboto, sans-serif',
                    color: tab === current ? 'primary.main' : 'text.secondary',
                    bgcolor: tab === current ? (t) => t.palette.nym.nymWallet.float.selected : 'transparent',
                  }}
                >
                  {tab}
                </ButtonBase>
              ))}
            </Stack>
          </Box>
          {current === 'Chat' && <ChatSettings fromChat={fromChat} />}
          {current === 'General' && <GeneralSettings />}
          {current === 'Security' && <SecuritySettings />}
          {current === 'Advanced' && <AdvancedSettings />}
        </Box>
      </Box>
    </Portal>
  );
};

export default Settings;
