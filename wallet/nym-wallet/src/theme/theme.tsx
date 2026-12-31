import { PaletteMode, alpha, Theme } from '@mui/material';
import { PaletteOptions, ThemeOptions, createTheme, Components, darken } from '@mui/material/styles';
import type { ThemeName } from 'src/utils/look';

/**
 * The Rhenym palette, shared with the chat.
 *
 * IMPORTANT: do not export this constant, always use the MUI `useTheme` hook to get the correct
 * colours for dark/light mode.
 */
/** Calmer accent for light mode (less neon on pale backgrounds). Dark mode keeps `nymPalette.highlight`. */
const LIGHT_MODE_PRIMARY_GREEN = '#3C6A00';

/** White to lime to green, the same as the logo. */
const BRAND_GRADIENT = 'linear-gradient(120deg, #F1FFC0, #D7FF3E 45%, #8BFF5A)';
/** Text on the brand gradient, in both modes. */
const BRAND_INK = '#0F1606';

const nymPalette = {
  /** emphasises important elements */
  highlight: '#D7FF3E',
  success: '#6DFF8A',
  info: '#5F8F3A',
  red: '#FF6B5E',
  fee: '#8BFF5A',
  background: {
    light: '#161A14',
    dark: '#0C0E0C',
  },
  text: {
    light: '#F3F7EC',
    dark: '#FFFFFF',
    muted: '#A5B098',
    grey: '#87927A',
  },
  linkHover: '#D7FF3E',
  border: {
    menu: '#343D2C',
  },
};

const nightMode = {
  mode: 'dark' as const,
  background: {
    main: '#0C0E0C',
    paper: '#161A14',
    warn: '#F97316',
    grey: '#2A3224',
    greyStroke: '#343D2C',
    // New additions for depth and layering
    elevated: '#2A3224',
    subtle: '#21271D',
  },
  text: {
    main: '#F3F7EC',
    muted: '#A5B098',
    warn: '#F97316',
    contrast: '#0F1606',
    grey: '#87927A',
    blue: '#8BFF5A',
    subdued: '#B4BEA8',
  },
  topNav: {
    background: '#161A14',
  },
  nav: {
    background: '#161A14',
  },
  /** Panels that float over the page, the same as in the chat (`--gl`, `--gln`, `--gsh`, `--on` there). */
  float: {
    background: 'rgba(38, 45, 33, .95)',
    border: '#3A4431',
    shadow: '0 6px 20px rgba(0, 0, 0, .47)',
    selected: '#3B4A22',
  },
  hover: {
    background: '#21271D',
  },
  modal: {
    border: '#343D2C',
  },
  chart: {
    grey: '#343D2C',
  },
  // New additions for modern look
  gradients: {
    primary: BRAND_GRADIENT,
    subtle: 'linear-gradient(180deg, rgba(33, 39, 29, 0.9), rgba(22, 26, 20, 0.9))',
  },
  shadows: {
    light: '0 2px 8px rgba(0, 0, 0, 0.15)',
    medium: '0 4px 12px rgba(0, 0, 0, 0.2)',
    strong: '0 8px 24px rgba(0, 0, 0, 0.3)',
  },
};

/** The chat's gray theme: the dark one, lifted. */
const grayMode: typeof nightMode = {
  ...nightMode,
  background: {
    ...nightMode.background,
    main: '#33382F',
    paper: '#3E4439',
    grey: '#4B5245',
    greyStroke: '#636C5A',
    elevated: '#4B5245',
    subtle: '#474D41',
  },
  text: {
    ...nightMode.text,
    main: '#F7FAF2',
    muted: '#C9D1BE',
    grey: '#B0B9A5',
    blue: '#8DFFA3',
    subdued: '#C9D1BE',
  },
  topNav: { background: '#3E4439' },
  nav: { background: '#3E4439' },
  float: {
    background: 'rgba(75, 82, 69, .96)',
    border: '#6B7562',
    shadow: '0 6px 20px rgba(0, 0, 0, .33)',
    selected: '#5B6B3C',
  },
  hover: { background: '#4B5245' },
  modal: { border: '#636C5A' },
  chart: { grey: '#636C5A' },
  gradients: {
    ...nightMode.gradients,
    subtle: 'linear-gradient(180deg, rgba(75, 82, 69, 0.9), rgba(62, 68, 57, 0.9))',
  },
};

const lightMode = {
  mode: 'light' as const,
  background: {
    /** Full-window chrome: clearly off-white (no #fff). */
    main: '#F3F7EC',
    /** Cards / panels: a step lighter than main for depth. */
    paper: '#FFFFFF',
    warn: '#F97316',
    grey: '#E4ECD6',
    /** Dividers: visible but softer than body text. */
    greyStroke: '#C5D2B1',
    elevated: '#FFFFFF',
    subtle: '#E4ECD6',
  },
  text: {
    main: '#161D0E',
    muted: '#56634A',
    warn: '#F97316',
    contrast: '#FFFFFF',
    grey: '#66735A',
    blue: '#2F7D32',
    subdued: '#56634A',
  },
  topNav: {
    background: '#F3F7EC',
  },
  nav: {
    background: '#FFFFFF',
  },
  float: {
    background: 'rgba(255, 255, 255, .96)',
    border: '#C5D2B1',
    shadow: '0 5px 18px rgba(26, 36, 15, .15)',
    selected: '#DCEFB4',
  },
  hover: {
    background: '#E4ECD6',
  },
  modal: {
    border: '#C5D2B1',
  },
  chart: {
    grey: '#87927A',
  },
  // New modern additions
  gradients: {
    primary: 'linear-gradient(120deg, #E4FF8A, #C6F53C 45%, #86EA52)',
    subtle: 'linear-gradient(180deg, #FFFFFF 0%, #F3F7EC 100%)',
  },
  shadows: {
    light: '0 1px 3px rgba(15, 23, 42, 0.06)',
    medium: '0 2px 8px rgba(15, 23, 42, 0.08)',
    strong: '0 5px 16px rgba(15, 23, 42, 0.1)',
  },
};

// Type definition for variant to fix TS errors
type NymVariant = typeof nightMode | typeof lightMode;

const nymWalletPalette = (variant: NymVariant) => ({
  nymWallet: variant,
});

const variantToMUIPalette = (variant: NymVariant): PaletteOptions => ({
  text: {
    primary: variant.text.main,
    secondary: variant.text.subdued, // Using the new subdued color
    disabled: variant.text.grey,
  },
  primary: {
    main: nymPalette.highlight,
    light: alpha(nymPalette.highlight, 0.8),
    dark: darken(nymPalette.highlight, 0.22),
    contrastText: variant.text.contrast,
  },
  secondary: {
    main: variant.text.blue,
    contrastText: variant.text.contrast,
  },
  success: {
    main: nymPalette.success,
    light: alpha(nymPalette.success, 0.8),
    dark: darken(nymPalette.success, 0.22),
  },
  info: {
    main: variant.mode === 'light' ? nymPalette.info : '#A9D67C',
    light: alpha(nymPalette.info, 0.8),
    dark: darken(nymPalette.info, 0.22),
  },
  error: {
    main: nymPalette.red,
    light: alpha(nymPalette.red, 0.8),
    dark: darken(nymPalette.red, 0.22),
  },
  warning: {
    main: variant.background.warn,
    contrastText: '#FFFFFF',
  },
  background: {
    default: variant.background.main,
    paper: variant.background.paper,
  },
  divider: variant.background.greyStroke,
});

const createLightModePalette = (): PaletteOptions => {
  const primaryMain = LIGHT_MODE_PRIMARY_GREEN;
  return {
    nym: {
      ...nymPalette,
      ...nymWalletPalette(lightMode),
      highlight: primaryMain,
      success: primaryMain,
      linkHover: primaryMain,
      text: {
        ...nymPalette.text,
        muted: '#56634A',
      },
    },
    ...variantToMUIPalette(lightMode),
    primary: {
      main: primaryMain,
      light: alpha(primaryMain, 0.78),
      dark: '#2E5200',
      contrastText: lightMode.text.contrast,
    },
    success: {
      main: primaryMain,
      light: alpha(primaryMain, 0.8),
      dark: '#2E5200',
    },
  };
};

const createDarkModePalette = (darkMode: typeof nightMode): PaletteOptions => ({
  nym: {
    ...nymPalette,
    text: { ...nymPalette.text, muted: darkMode.text.muted, grey: darkMode.text.grey },
    ...nymWalletPalette(darkMode),
  },
  ...variantToMUIPalette(darkMode),
});

const accentForMode = (mode: PaletteMode): string =>
  mode === 'light' ? LIGHT_MODE_PRIMARY_GREEN : nymPalette.highlight;

// Define component overrides with proper types
const getComponentOverrides = (mode: PaletteMode, darkMode: typeof nightMode): Components<Theme> => ({
  MuiCssBaseline: {
    styleOverrides: {
      html: {
        WebkitFontSmoothing: 'auto',
      },
      body: ({ theme }: { theme: Theme }) => ({
        backgroundColor: theme.palette.background.default,
      }),
      // Hide scrollbars app-wide while keeping overflow scroll behavior (Firefox / legacy Edge).
      '*': {
        scrollbarWidth: 'none',
        msOverflowStyle: 'none',
      },
      // Chromium / WebKit: hide scrollbars on all scrollable elements.
      '*::-webkit-scrollbar': {
        display: 'none',
        width: 0,
        height: 0,
      },
    },
  },
  MuiButton: {
    styleOverrides: {
      root: {
        fontSize: 15,
        padding: '8px 20px',
        borderRadius: 26,
        boxShadow: 'none',
        fontWeight: 600,
        transition: '0.2s all ease-in-out',
        '&:hover': {
          transform: 'translateY(-1px)',
          boxShadow: mode === 'dark' ? darkMode.shadows.medium : lightMode.shadows.medium,
        },
      },
      contained: {
        '&:hover': {
          boxShadow: mode === 'dark' ? darkMode.shadows.medium : lightMode.shadows.medium,
        },
      },
      // Use different approach for overriding MUI styles that have type issues
      containedPrimary: () => ({
        background: mode === 'dark' ? darkMode.gradients.primary : lightMode.gradients.primary,
        '&&': { color: BRAND_INK },
        '&:hover': {
          background: mode === 'dark' ? darkMode.gradients.primary : lightMode.gradients.primary,
        },
        '&&.Mui-disabled': {
          opacity: 1,
          backgroundImage: 'none',
          backgroundColor: mode === 'dark' ? alpha(nymPalette.highlight, 0.35) : alpha(LIGHT_MODE_PRIMARY_GREEN, 0.35),
          color: mode === 'dark' ? alpha('#F3F7EC', 0.65) : alpha(BRAND_INK, 0.6),
        },
      }),
      outlined: {
        borderWidth: '2px',
        '&:hover': {
          borderWidth: '2px',
        },
      },
      sizeLarge: {
        height: 52,
        fontSize: 16,
        padding: '10px 24px',
      },
      sizeSmall: {
        height: 36,
        fontSize: 14,
        padding: '6px 16px',
      },
    },
  },
  MuiCard: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 28,
        backgroundColor: theme.palette.background.paper,
        boxShadow: mode === 'dark' ? darkMode.shadows.light : lightMode.shadows.light,
        transition: 'transform 0.3s, box-shadow 0.3s',
        '&:hover': {
          transform: 'translateY(-4px)',
          boxShadow: mode === 'dark' ? darkMode.shadows.medium : lightMode.shadows.medium,
        },
      }),
    },
  },
  MuiCardContent: {
    styleOverrides: {
      root: {
        padding: '24px',
        '&:last-child': {
          paddingBottom: '24px',
        },
      },
    },
  },
  MuiTextField: {
    styleOverrides: {
      root: {
        '& .MuiOutlinedInput-root': {
          borderRadius: 24,
          '& fieldset': {
            borderWidth: '2px',
          },
          '&:hover fieldset': {
            borderWidth: '2px',
          },
          '&.Mui-focused fieldset': {
            borderWidth: '2px',
          },
        },
      },
    },
  },
  MuiOutlinedInput: {
    styleOverrides: {
      root: {
        borderRadius: 24,
        '& fieldset': {
          borderWidth: '2px',
          transition: 'border-color 0.2s ease-in-out',
        },
        '&:hover .MuiOutlinedInput-notchedOutline': {
          borderWidth: '2px',
        },
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
          borderWidth: '2px',
        },
      },
      input: {
        padding: '14px 16px',
        '&.MuiInputBase-inputSizeSmall': {
          padding: '8.5px 14px',
        },
      },
    },
  },
  MuiSwitch: {
    styleOverrides: {
      root: ({ theme }) => ({
        width: 62,
        height: 34,
        padding: 0,
        margin: theme.spacing(1),
        overflow: 'visible',
        '& .MuiSwitch-switchBase': {
          padding: 3,
          border: '2px solid transparent',
          borderRadius: '50%',
          transition: theme.transitions.create(['transform', 'background-color'], {
            duration: 500,
          }),
          '&.Mui-checked': {
            transform: 'translateX(28px)',
            '& + .MuiSwitch-track': {
              backgroundColor: accentForMode(mode),
              opacity: 1,
              border: 0,
            },
            '& .MuiSwitch-thumb': {
              backgroundColor: '#fff',
              boxShadow: '0px 0px 8px rgba(0, 0, 0, 0.2)',
            },
            '&.Mui-disabled + .MuiSwitch-track': {
              opacity: 0.5,
            },
          },
          '&.Mui-disabled': {
            opacity: 0.5,
          },
          '&.Mui-disabled .MuiSwitch-thumb': {
            opacity: 0.8,
          },
        },
        '& .MuiSwitch-thumb': {
          boxSizing: 'border-box',
          width: 22,
          height: 22,
          backgroundColor: mode === 'dark' ? '#fff' : '#383838',
          borderRadius: '50%',
          transition: theme.transitions.create(['width', 'transform', 'background-color'], {
            duration: 500,
          }),
          boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.2)',
        },
        '& .MuiSwitch-track': {
          borderRadius: 17,
          backgroundColor: mode === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
          border: `1px solid ${mode === 'dark' ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.1)'}`,
          opacity: 1,
          transition: theme.transitions.create(['background-color', 'border'], {
            duration: 500,
          }),
          '&:before, &:after': {
            content: '""',
            position: 'absolute',
            top: '50%',
            transform: 'translateY(-50%)',
            width: 16,
            height: 16,
          },
          '&:before': {
            backgroundImage: `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" height="16" width="16" viewBox="0 0 24 24"><path fill="${encodeURIComponent(
              mode === 'dark' ? '#fff' : '#383838',
            )}" d="M20 8.69V4h-4.69L12 .69 8.69 4H4v4.69L.69 12 4 15.31V20h4.69L12 23.31 15.31 20H20v-4.69L23.31 12 20 8.69zm-2 5.79V18h-3.52L12 20.48 9.52 18H6v-3.52L3.52 12 6 9.52V6h3.52L12 3.52 14.48 6H18v3.52L20.48 12 18 14.48zM12 6.5c-3.03 0-5.5 2.47-5.5 5.5s2.47 5.5 5.5 5.5 5.5-2.47 5.5-5.5-2.47-5.5-5.5-5.5zm0 9c-1.93 0-3.5-1.57-3.5-3.5s1.57-3.5 3.5-3.5 3.5 1.57 3.5 3.5-1.57 3.5-3.5 3.5z"/></svg>')`,
            left: 8,
            opacity: mode === 'dark' ? 0 : 0.7,
            transition: 'opacity 0.3s',
          },
          '&:after': {
            backgroundImage: `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" height="16" width="16" viewBox="0 0 24 24"><path fill="${encodeURIComponent(
              '#fff',
            )}" d="M12,7c-2.76,0-5,2.24-5,5s2.24,5,5,5s5-2.24,5-5S14.76,7,12,7L12,7z M2,13l2,0c0.55,0,1-0.45,1-1s-0.45-1-1-1l-2,0 c-0.55,0-1,0.45-1,1S1.45,13,2,13z M20,13l2,0c0.55,0,1-0.45,1-1s-0.45-1-1-1l-2,0c-0.55,0-1,0.45-1,1S19.45,13,20,13z M11,2v2 c0,0.55,0.45,1,1,1s1-0.45,1-1V2c0-0.55-0.45-1-1-1S11,1.45,11,2z M11,20v2c0,0.55,0.45,1,1,1s1-0.45,1-1v-2c0-0.55-0.45-1-1-1 S11,19.45,11,20z M5.99,4.58c-0.39-0.39-1.03-0.39-1.41,0c-0.39,0.39-0.39,1.03,0,1.41l1.06,1.06c0.39,0.39,1.03,0.39,1.41,0 s0.39-1.03,0-1.41L5.99,4.58z M18.36,16.95c-0.39-0.39-1.03-0.39-1.41,0c-0.39,0.39-0.39,1.03,0,1.41l1.06,1.06 c0.39,0.39,1.03,0.39,1.41,0c0.39-0.39,0.39-1.03,0-1.41L18.36,16.95z M19.42,5.99c0.39-0.39,0.39-1.03,0-1.41 c-0.39-0.39-1.03-0.39-1.41,0l-1.06,1.06c-0.39,0.39-0.39,1.03,0,1.41s1.03,0.39,1.41,0L19.42,5.99z M7.05,18.36 c0.39-0.39,0.39-1.03,0-1.41c-0.39-0.39-1.03-0.39-1.41,0l-1.06,1.06c-0.39,0.39-0.39,1.03,0,1.41s1.03,0.39,1.41,0L7.05,18.36z"/></svg>')`,
            right: 8,
            opacity: mode === 'dark' ? 0.7 : 0,
            transition: 'opacity 0.3s',
          },
        },
      }),
    },
  },
  MuiTable: {
    styleOverrides: {
      root: {
        borderCollapse: 'separate',
        borderSpacing: '0 8px',
      },
    },
  },
  MuiTableRow: {
    styleOverrides: {
      root: {
        borderRadius: 12,
        '&.MuiTableRow-hover:hover': {
          backgroundColor:
            mode === 'dark' ? alpha(darkMode.hover.background, 0.5) : alpha(lightMode.hover.background, 0.5),
        },
      },
    },
  },
  MuiTableCell: {
    styleOverrides: {
      root: {
        padding: '12px 16px',
        lineHeight: 1.5,
        borderBottom: 'none',
        '&:first-of-type': {
          borderTopLeftRadius: 20,
          borderBottomLeftRadius: 20,
        },
        '&:last-of-type': {
          borderTopRightRadius: 20,
          borderBottomRightRadius: 20,
        },
      },
      // Using function format for styleOverrides to avoid type errors
      head: () => ({
        fontWeight: 600,
        color: mode === 'dark' ? darkMode.text.subdued : lightMode.text.subdued,
        backgroundColor: 'transparent',
      }),
      body: () => ({
        backgroundColor: mode === 'dark' ? darkMode.background.paper : lightMode.background.paper,
      }),
    },
  },
  MuiToolbar: {
    styleOverrides: {
      root: {
        minWidth: 0,
        padding: '8px 16px',
        '@media (min-width: 0px)': {
          minHeight: 'fit-content',
        },
      },
    },
  },
  MuiDialog: {
    styleOverrides: {
      // Using function format for styleOverrides to avoid type errors
      paper: () => ({
        borderRadius: 28,
        boxShadow: mode === 'dark' ? darkMode.shadows.strong : lightMode.shadows.strong,
        backgroundImage: mode === 'dark' ? darkMode.gradients.subtle : lightMode.gradients.subtle,
        backgroundSize: 'cover',
      }),
    },
  },
  MuiDialogTitle: {
    styleOverrides: {
      root: {
        fontSize: '1.5rem',
        fontWeight: 700,
        padding: '24px 24px 16px',
      },
    },
  },
  MuiDialogContent: {
    styleOverrides: {
      root: {
        padding: '16px 24px 24px',
      },
    },
  },
  MuiToggleButtonGroup: {
    styleOverrides: {
      root: ({ theme }) => ({
        padding: 4,
        gap: 2,
        borderRadius: 26,
        backgroundColor: theme.palette.nym.nymWallet.float.background,
        border: `1px solid ${theme.palette.nym.nymWallet.float.border}`,
        // tripled to win over the corners MUI squares off inside a group
        '& .MuiToggleButton-root.MuiToggleButton-root.MuiToggleButton-root': {
          border: 0,
          borderRadius: 21,
          margin: 0,
          '&.Mui-selected, &.Mui-selected:hover': {
            backgroundColor: theme.palette.nym.nymWallet.float.selected,
            color: accentForMode(mode),
          },
        },
      }),
    },
  },
  MuiAlert: {
    styleOverrides: {
      root: { borderRadius: 22 },
    },
  },
  MuiChip: {
    styleOverrides: {
      root: {
        borderRadius: 16,
        fontWeight: 500,
        '&.MuiChip-colorPrimary': {
          background: mode === 'dark' ? alpha(accentForMode(mode), 0.15) : alpha(accentForMode(mode), 0.12),
          color: accentForMode(mode),
        },
      },
      label: {
        padding: '0 12px',
      },
      sizeMedium: {
        height: 32,
      },
      sizeSmall: {
        height: 26,
      },
    },
  },
  MuiLink: {
    defaultProps: {
      underline: 'none',
    },
    styleOverrides: {
      root: {
        fontWeight: 500,
        transition: 'color 0.2s',
        '&:hover': {
          color: accentForMode(mode),
        },
      },
    },
  },
  MuiDivider: {
    styleOverrides: {
      root: {
        opacity: 0.6,
      },
    },
  },
  MuiTooltip: {
    styleOverrides: {
      // Using function format for styleOverrides to avoid type errors
      tooltip: () => ({
        borderRadius: 8,
        padding: '8px 16px',
        fontSize: '0.75rem',
        fontWeight: 500,
        boxShadow: mode === 'dark' ? darkMode.shadows.medium : lightMode.shadows.medium,
      }),
    },
  },
  MuiLinearProgress: {
    styleOverrides: {
      // Using function format for styleOverrides to avoid type errors
      root: () => ({
        borderRadius: 6,
        height: 8,
        backgroundColor:
          mode === 'dark' ? alpha(darkMode.background.greyStroke, 0.5) : alpha(lightMode.background.greyStroke, 0.5),
      }),
      bar: {
        borderRadius: 6,
      },
      colorPrimary: {
        '& .MuiLinearProgress-bar': {
          backgroundImage: mode === 'dark' ? darkMode.gradients.primary : lightMode.gradients.primary,
        },
      },
    },
  },
  MuiStepIcon: {
    styleOverrides: {
      root: {
        '&.Mui-completed': {
          color: nymPalette.success,
        },
        '&.Mui-active': {
          color: accentForMode(mode),
        },
      },
    },
  },
  MuiSelect: {
    defaultProps: {
      MenuProps: {
        PaperProps: {
          sx: {
            borderRadius: '22px',
            boxShadow: mode === 'dark' ? darkMode.shadows.medium : lightMode.shadows.medium,
            mt: 1,
            '&& .Mui-selected': {
              color: accentForMode(mode),
              backgroundColor:
                mode === 'dark' ? alpha(darkMode.background.main, 0.9) : alpha(lightMode.background.main, 0.9),
            },
            '&& .Mui-selected:hover': {
              backgroundColor: mode === 'dark' ? alpha(accentForMode(mode), 0.08) : alpha(accentForMode(mode), 0.08),
            },
            '& .MuiMenuItem-root': {
              borderRadius: '16px',
              margin: '2px 6px',
              padding: '8px 12px',
              '&:hover': {
                backgroundColor:
                  mode === 'dark' ? alpha(darkMode.hover.background, 0.7) : alpha(lightMode.hover.background, 0.7),
              },
            },
          },
        },
      },
    },
  },
  MuiMenu: {
    styleOverrides: {
      list: () => ({
        backgroundColor: mode === 'dark' ? darkMode.background.main : lightMode.background.main,
        border: `1px solid ${mode === 'dark' ? darkMode.background.greyStroke : lightMode.background.greyStroke}`,
        borderRadius: '22px',
        padding: '8px 0',
      }),
    },
  },
  MuiMenuItem: {
    styleOverrides: {
      root: {
        borderRadius: 16,
        margin: '2px 8px',
        padding: '8px 12px',
        '&:hover': {
          backgroundColor:
            mode === 'dark' ? alpha(darkMode.hover.background, 0.7) : alpha(lightMode.hover.background, 0.7),
        },
      },
    },
  },
  MuiAppBar: {
    styleOverrides: {
      // Using function format for styleOverrides to avoid type errors
      root: () => ({
        boxShadow: mode === 'dark' ? '0 4px 12px rgba(0, 0, 0, 0.1)' : '0 4px 12px rgba(0, 0, 0, 0.05)',
        backgroundImage: 'none',
      }),
    },
  },
  MuiPaper: {
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundImage: 'none',
        backgroundColor: theme.palette.background.paper,
      }),
      // Using function format for styleOverrides to avoid type errors
      elevation1: () => ({
        boxShadow: mode === 'dark' ? darkMode.shadows.light : lightMode.shadows.light,
      }),
      elevation4: () => ({
        boxShadow: mode === 'dark' ? darkMode.shadows.medium : lightMode.shadows.medium,
      }),
    },
  },
});

export const getDesignTokens = (name: ThemeName): ThemeOptions => {
  const mode: PaletteMode = name === 'light' ? 'light' : 'dark';
  const darkMode = name === 'gray' ? grayMode : nightMode;
  const { palette } = createTheme({
    palette: {
      mode,
      ...(mode === 'light' ? createLightModePalette() : createDarkModePalette(darkMode)),
    },
  });

  return {
    typography: {
      fontFamily: ['system-ui', 'Roboto', 'Segoe UI', 'Helvetica Neue', 'sans-serif'].join(','),
      fontSize: 14,
      fontWeightLight: 300,
      fontWeightRegular: 400,
      fontWeightMedium: 500,
      fontWeightBold: 700,
      h1: {
        fontSize: '2.5rem',
        fontWeight: 700,
        lineHeight: 1.2,
        letterSpacing: '-0.01em',
      },
      h2: {
        fontSize: '2rem',
        fontWeight: 700,
        lineHeight: 1.3,
        letterSpacing: '-0.005em',
      },
      h3: {
        fontSize: '1.75rem',
        fontWeight: 600,
        lineHeight: 1.3,
      },
      h4: {
        fontSize: '1.5rem',
        fontWeight: 600,
        lineHeight: 1.4,
      },
      h5: {
        fontSize: '1.25rem',
        fontWeight: 600,
        lineHeight: 1.4,
      },
      h6: {
        fontSize: '1rem',
        fontWeight: 600,
        lineHeight: 1.5,
      },
      subtitle1: {
        fontSize: '1rem',
        fontWeight: 500,
        lineHeight: 1.5,
        letterSpacing: '0.005em',
      },
      subtitle2: {
        fontSize: '0.875rem',
        fontWeight: 500,
        lineHeight: 1.5,
        letterSpacing: '0.005em',
      },
      body1: {
        fontSize: '1rem',
        lineHeight: 1.5,
        letterSpacing: '0.001em',
      },
      body2: {
        fontSize: '0.875rem',
        lineHeight: 1.6,
        letterSpacing: '0.001em',
      },
      button: {
        textTransform: 'none',
        fontWeight: 600,
        letterSpacing: '0.01em',
      },
      caption: {
        fontSize: '0.75rem',
        lineHeight: 1.5,
        letterSpacing: '0.02em',
      },
      overline: {
        fontSize: '0.75rem',
        fontWeight: 600,
        lineHeight: 1.5,
        letterSpacing: '0.05em',
        textTransform: 'uppercase',
      },
    },
    shape: {
      // multiplied by the number in `sx={{ borderRadius: n }}`
      borderRadius: 7,
    },
    transitions: {
      duration: {
        shortest: 120,
        shorter: 180,
        short: 220,
        standard: 280,
        complex: 350,
        enteringScreen: 225,
        leavingScreen: 195,
      },
      easing: {
        easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
        easeOut: 'cubic-bezier(0.0, 0, 0.2, 1)',
        easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
        sharp: 'cubic-bezier(0.4, 0, 0.6, 1)',
      },
    },
    components: getComponentOverrides(mode, darkMode),
    palette,
  };
};
