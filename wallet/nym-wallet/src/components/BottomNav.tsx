import React, { useContext } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BottomNavigation, BottomNavigationAction, Box, ButtonBase } from '@mui/material';
import { alpha, type Theme } from '@mui/material/styles';
import { AccountBalanceWalletOutlined, ForumOutlined, Search, Settings } from '@mui/icons-material';
import { usePendingInviteCountForNodes } from 'src/context/families';
import { useControlledNodeIds } from 'src/hooks/useControlledNodeIds';
import { useOpenChat } from 'src/hooks/useOpenChat';
import { InviteNotificationBadge } from 'src/components/Families/InviteNotificationBadge';
import { AppContext } from '../context/main';
import { Delegate, Bonding } from '../svg-icons';

const iconSx = { fontSize: 25, color: 'inherit' };

/** Navigation for screens too narrow for the sidebar, which `ApplicationLayout` hides below `lg`. */
export const BottomNav = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // families of nodes are a part of bonding
  const section = pathname.startsWith('/family') ? '/bonding' : pathname;
  const { openIfReady } = useOpenChat();
  const { isAdminAddress } = useContext(AppContext);
  const familyInviteCount = usePendingInviteCountForNodes(useControlledNodeIds());

  const items = [
    { label: 'Chats', route: '/chat', icon: <ForumOutlined sx={iconSx} /> },
    { label: 'Balance', route: '/balance', icon: <AccountBalanceWalletOutlined sx={iconSx} /> },
    { label: 'Delegations', route: '/delegation', icon: <Delegate sx={iconSx} /> },
    {
      label: 'Bonding',
      route: '/bonding',
      icon: (
        <InviteNotificationBadge badgeContent={familyInviteCount} overlap="circular">
          <Bonding sx={iconSx} />
        </InviteNotificationBadge>
      ),
    },
    ...(isAdminAddress ? [{ label: 'Admin', route: '/admin', icon: <Settings sx={iconSx} /> }] : []),
  ];

  const float = (t: Theme) => ({
    bgcolor: t.palette.nym.nymWallet.float.background,
    border: `1px solid ${t.palette.nym.nymWallet.float.border}`,
    boxShadow: t.palette.nym.nymWallet.float.shadow,
  });

  return (
    <Box
      sx={{
        display: { xs: 'flex', lg: 'none' },
        gap: '10px',
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 2,
        p: '40px 14px calc(14px + env(safe-area-inset-bottom))',
        pointerEvents: 'none',
        background: (t) =>
          `linear-gradient(${alpha(t.palette.background.default, 0)}, ${t.palette.background.default} 70%)`,
        '& > *': { pointerEvents: 'auto' },
      }}
    >
      <BottomNavigation
        component="nav"
        aria-label="App sections"
        showLabels
        value={items.find(({ route }) => section.startsWith(route))?.route ?? false}
        onChange={(_event, route: string) => {
          if (route !== '/chat' || !openIfReady()) navigate(route);
        }}
        sx={(t) => ({ ...float(t), flex: 1, minWidth: 0, height: 62, p: '4px', borderRadius: '31px' })}
      >
        {items.map(({ label, route, icon }) => (
          <BottomNavigationAction
            key={route}
            aria-label={label}
            title={label}
            label={label}
            value={route}
            icon={icon}
            sx={{
              flex: '1 1 0',
              minWidth: 0,
              maxWidth: 'none',
              p: 0,
              gap: '1px',
              borderRadius: '26px',
              '& .MuiBottomNavigationAction-label, & .MuiBottomNavigationAction-label.Mui-selected': {
                fontSize: 11,
                lineHeight: '14px',
                fontWeight: 600,
                letterSpacing: 0,
                whiteSpace: 'nowrap',
                '@media (max-width: 359px)': { display: 'none' },
              },
              '&.Mui-selected': { bgcolor: (t) => t.palette.nym.nymWallet.float.selected },
            }}
          />
        ))}
      </BottomNavigation>
      <ButtonBase
        aria-label="Find or add"
        title="Find or add"
        onClick={() => {
          if (!openIfReady('find')) navigate('/chat');
        }}
        sx={(t) => ({ ...float(t), flex: 'none', width: 62, height: 62, borderRadius: '50%', color: 'text.primary' })}
      >
        <Search sx={{ fontSize: 27 }} />
      </ButtonBase>
    </Box>
  );
};
