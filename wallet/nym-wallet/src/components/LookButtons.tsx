import React, { useContext, useState } from 'react';
import { IconButton, ListItemText, Menu, MenuItem } from '@mui/material';
import { Check, DarkModeOutlined, LightModeOutlined, TonalityOutlined } from '@mui/icons-material';
import { AppContext } from 'src/context/main';
import { type Language, languages, readLook, type ThemeName } from 'src/utils/look';
import { setLanguage } from 'src/utils/renderPage';

const themes: Record<ThemeName, { label: string; Icon: typeof DarkModeOutlined }> = {
  dark: { label: 'Dark theme', Icon: DarkModeOutlined },
  gray: { label: 'Gray theme', Icon: TonalityOutlined },
  light: { label: 'Light theme', Icon: LightModeOutlined },
};

/** The theme and the language, for the wallet and the chat at once. */
export const LookButtons = () => {
  const { theme, handleSwitchMode } = useContext(AppContext);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const { label, Icon } = themes[theme];
  const { lang } = readLook();

  return (
    <>
      <IconButton
        aria-label={label}
        title={label}
        size="small"
        onClick={handleSwitchMode}
        sx={{ color: 'text.primary' }}
      >
        <Icon fontSize="small" />
      </IconButton>
      <IconButton
        aria-label="Language"
        title="Language"
        aria-haspopup="menu"
        size="small"
        onClick={(e) => setAnchor(e.currentTarget)}
        sx={{ color: 'text.primary', fontSize: 13, fontWeight: 700, minWidth: 30, height: 30 }}
      >
        {lang.toUpperCase()}
      </IconButton>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        {(Object.keys(languages) as Language[]).map((code) => (
          <MenuItem
            key={code}
            lang={code}
            selected={code === lang}
            onClick={() => {
              setAnchor(null);
              setLanguage(code);
            }}
          >
            <ListItemText>{languages[code]}</ListItemText>
            {code === lang && <Check fontSize="small" color="primary" sx={{ ml: 2 }} />}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};
