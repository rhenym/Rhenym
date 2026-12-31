import React, { useState, useContext } from 'react';
import {
  Box,
  Button,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Popover,
  Stack,
} from '@mui/material';
import { ArrowDropDown, Check, HubOutlined } from '@mui/icons-material';
import { Network } from 'src/types';
import { AppContext } from '../context/main';
import { formatNetworkSelectorLabel } from '../utils/networkSelectorLabel';
import { headerControlPillSx } from './headerControlPillSx';

const networks: { networkName: Network; name: string }[] = [
  { networkName: 'MAINNET', name: 'Nym Mainnet' },
  { networkName: 'SANDBOX', name: 'Testnet Sandbox' },
];

const NetworkItem: FCWithChildren<{ title: string; isSelected: boolean; onSelect: () => void }> = ({
  title,
  isSelected,
  onSelect,
}) => (
  <ListItemButton
    onClick={onSelect}
    sx={{
      minWidth: '180px',
      '&:hover': {
        backgroundColor: isSelected ? 'rgba(215, 255, 62, 0.08) !important' : undefined,
      },
    }}
  >
    <Stack direction="row" justifyContent="space-between" alignItems="center" gap={2} width="100%">
      <ListItemText
        primaryTypographyProps={{
          color: isSelected ? 'primary' : undefined,
        }}
        primary={title}
      />
      {isSelected && (
        <ListItemIcon sx={{ justifyContent: 'flex-end' }}>
          <Check color="primary" fontSize="small" />
        </ListItemIcon>
      )}
    </Stack>
  </ListItemButton>
);

export const NetworkSelector = () => {
  const { network, switchNetwork } = useContext(AppContext);

  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  return (
    <>
      <Button
        variant="text"
        color="inherit"
        aria-label="Network selection"
        sx={[headerControlPillSx as object, { minWidth: 0, '& .MuiButton-endIcon': { ml: { xs: 0, sm: 1 } } }]}
        onClick={handleClick}
        disableElevation
        endIcon={<ArrowDropDown sx={{ color: 'text.primary' }} />}
      >
        {/* next to the other controls a phone has room only for an icon; the test network stands out */}
        <HubOutlined
          fontSize="small"
          color={network === 'SANDBOX' ? 'warning' : 'inherit'}
          sx={{ display: { xs: 'block', sm: 'none' } }}
        />
        <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
          {formatNetworkSelectorLabel(network, networks)}
        </Box>
      </Button>
      <Popover
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'left',
        }}
        onClose={handleClose}
      >
        <List>
          <ListSubheader sx={{ backgroundColor: 'transparent' }}>Network selection</ListSubheader>
          {networks.map(({ name, networkName }) => (
            <NetworkItem
              key={networkName}
              title={name}
              isSelected={networkName === network}
              onSelect={() => {
                handleClose();
                switchNetwork(networkName);
              }}
            />
          ))}
        </List>
      </Popover>
    </>
  );
};
