import React, { useContext } from 'react';
import { Box, Button, Divider, Stack, Typography } from '@mui/material';
import { Logout } from '@mui/icons-material';
import { AppContext } from 'src/context';
import { canAutoLock } from 'src/utils/androidBridge';
import { AppVersion, AutoLock, DeleteProfile } from '../../components/Settings';

type RowProps = { title: string; note: string; children: React.ReactNode };

const Row = ({ title, note, children }: RowProps) => (
  <Stack
    direction="row"
    justifyContent="space-between"
    alignItems="center"
    gap={2}
    flexWrap="wrap"
    sx={{ padding: 2.25, py: 2.5 }}
  >
    <Stack gap={0.5} sx={{ minWidth: 0, flex: '1 1 180px' }}>
      <Typography variant="h6">{title}</Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {note}
      </Typography>
    </Stack>
    {children}
  </Stack>
);

const LogOutButton = () => {
  const { logOut } = useContext(AppContext);
  return (
    <Button variant="outlined" startIcon={<Logout />} onClick={() => logOut()}>
      Log out
    </Button>
  );
};

const GeneralSettings = () => (
  <Box pb={3}>
    <Row title="Session" note="Signs you out of the app">
      <LogOutButton />
    </Row>
    <Divider />
    {canAutoLock() && (
      <>
        <Row
          title="Close the app automatically"
          note="If the app stays minimised or closed longer than this, it asks for your password or recovery phrase again. Messages keep arriving."
        >
          <AutoLock />
        </Row>
        <Divider />
      </>
    )}
    <Row title="Delete the profile" note="Erases everything in the app from this phone">
      <DeleteProfile />
    </Row>
    <Divider />
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      justifyContent="space-between"
      alignItems="flex-start"
      gap={2}
      sx={{ padding: 2.25, py: 2.5 }}
    >
      <Stack direction="column" gap={1} sx={{ minWidth: 0 }}>
        <Typography variant="h6">Version</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Installed build and update checks
        </Typography>
      </Stack>
      <Box sx={{ flexShrink: 0 }}>
        <AppVersion />
      </Box>
    </Stack>
  </Box>
);

export default GeneralSettings;
