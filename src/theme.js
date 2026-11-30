import { alpha, createTheme } from '@mui/material/styles';

export const fd = {
  bg: '#FAF8F3',
  card: '#FFFFFF',
  sidebar: '#F5F2EC',
  sidebarFg: '#453E36',
  fg: '#231F1A',
  mutedFg: '#5E5750',
  subtle: '#736C65',
  border: '#CFC8BA',
  borderSoft: '#E4DFD5',
  muted: '#EBE7E0',
  primary: '#4B5D4F',
  accent: '#E2E9E3',
  success: '#12813B',
  successInk: '#17783A',
  warn: '#DB6E00',
  warnInk: '#AA470E',
  danger: '#BD2C1F',
  destructive: '#8A2E2E',
  info: '#1463B8',
  font: '"Ubuntu Sans", system-ui, -apple-system, "Segoe UI", sans-serif',
  mono: '"Ubuntu Sans Mono", ui-monospace, Menlo, Consolas, monospace',
  shadow: '0 8px 24px rgba(35, 31, 26, 0.12)',
};

const TONES = {
  danger: fd.danger,
  warn: fd.warnInk,
  info: fd.info,
  success: fd.successInk,
  destructive: fd.destructive,
  primary: fd.primary,
  muted: fd.mutedFg,
};

export const tone = (name) => {
  const fg = TONES[name] || TONES.muted;
  return { fg, bg: name === 'muted' ? fd.muted : alpha(fg, 0.09), border: alpha(fg, 0.25) };
};

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: fd.primary, contrastText: '#FFFFFF' },
    secondary: { main: '#A23E20' },
    error: { main: fd.danger },
    warning: { main: fd.warn, dark: fd.warnInk },
    success: { main: fd.success, dark: fd.successInk },
    info: { main: fd.info },
    background: { default: fd.bg, paper: fd.card },
    text: { primary: fd.fg, secondary: fd.mutedFg, disabled: fd.subtle },
    divider: fd.borderSoft,
    action: { hover: alpha(fd.fg, 0.04), selected: fd.accent },
  },
  typography: {
    fontFamily: fd.font,
    fontSize: 14,
    h1: { fontSize: 22, fontWeight: 600, lineHeight: 1.3 },
    h2: { fontSize: 18, fontWeight: 600, lineHeight: 1.35 },
    h3: { fontSize: 16, fontWeight: 600, lineHeight: 1.4 },
    h4: { fontSize: 22, fontWeight: 600, lineHeight: 1.3 },
    h5: { fontSize: 18, fontWeight: 600 },
    h6: { fontSize: 16, fontWeight: 600 },
    subtitle1: { fontSize: 14, fontWeight: 600 },
    subtitle2: { fontSize: 13, fontWeight: 600 },
    body1: { fontSize: 14 },
    body2: { fontSize: 13 },
    caption: { fontSize: 12 },
    overline: { fontSize: 11, fontWeight: 700, letterSpacing: 0.4, lineHeight: 1.6 },
    button: { textTransform: 'none', fontWeight: 600, fontSize: 13 },
  },
  shape: { borderRadius: 8 },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { backgroundColor: fd.bg, color: fd.fg, WebkitFontSmoothing: 'antialiased' },
        'code, kbd, pre': { fontFamily: fd.mono },
      },
    },
    MuiButtonBase: {
      styleOverrides: {
        root: { '&.Mui-focusVisible': { outline: `2px solid ${fd.primary}`, outlineOffset: 2 } },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 10, paddingInline: 14, minHeight: 32 },
        sizeSmall: { minHeight: 28, paddingInline: 10 },
        outlined: { borderColor: fd.border, color: fd.fg, backgroundColor: fd.card,
          '&:hover': { borderColor: fd.border, backgroundColor: fd.bg } },
        text: { color: fd.fg },
      },
    },
    MuiIconButton: { styleOverrides: { root: { borderRadius: 8 } } },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: { backgroundImage: 'none' },
        outlined: { borderColor: fd.borderSoft },
        elevation8: { boxShadow: fd.shadow, border: `1px solid ${fd.border}` },
        elevation16: { boxShadow: fd.shadow },
        elevation24: { boxShadow: fd.shadow },
      },
    },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: { root: { borderRadius: 12, borderColor: fd.borderSoft } },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 8, backgroundColor: fd.card,
          '& .MuiOutlinedInput-notchedOutline': { borderColor: fd.border },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: fd.primary, borderWidth: 1.5 } },
        input: { fontSize: 13 },
      },
    },
    MuiInputLabel: { styleOverrides: { root: { fontSize: 13 } } },
    MuiTableCell: {
      styleOverrides: {
        root: { borderColor: fd.borderSoft, fontSize: 13, paddingTop: 10, paddingBottom: 10, fontVariantNumeric: 'tabular-nums' },
        head: { backgroundColor: fd.sidebar, color: fd.mutedFg, fontSize: 11, fontWeight: 700,
          textTransform: 'uppercase', letterSpacing: 0.3, paddingTop: 8, paddingBottom: 8 },
      },
    },
    MuiTableRow: { styleOverrides: { root: { '&.MuiTableRow-hover:hover': { backgroundColor: fd.bg } } } },
    MuiTooltip: {
      defaultProps: { arrow: false, enterDelay: 300 },
      styleOverrides: { tooltip: { backgroundColor: fd.fg, fontSize: 12, borderRadius: 6, padding: '6px 10px' } },
    },
    MuiTabs: { styleOverrides: { root: { minHeight: 36 }, indicator: { backgroundColor: fd.primary, height: 2 } } },
    MuiTab: {
      styleOverrides: {
        root: { textTransform: 'none', minHeight: 36, fontSize: 13, fontWeight: 500, color: fd.mutedFg,
          paddingInline: 12, '&.Mui-selected': { color: fd.fg, fontWeight: 600 } },
      },
    },
    MuiChip: { styleOverrides: { root: { borderRadius: 6, fontWeight: 600, fontSize: 12 } } },
    MuiDrawer: { styleOverrides: { paper: { backgroundColor: fd.card, borderColor: fd.borderSoft } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 12, boxShadow: fd.shadow } } },
    MuiBackdrop: { styleOverrides: { root: { '&:not(.MuiBackdrop-invisible)': { backgroundColor: alpha(fd.fg, 0.28) } } } },
    MuiMenu: { styleOverrides: { paper: { borderRadius: 12 } } },
    MuiPopover: { styleOverrides: { paper: { borderRadius: 12 } } },
    MuiMenuItem: { styleOverrides: { root: { fontSize: 13, minHeight: 34 } } },
    MuiToggleButton: {
      styleOverrides: {
        root: { textTransform: 'none', fontSize: 12.5, paddingBlock: 4, paddingInline: 12, color: fd.mutedFg,
          borderColor: fd.border, '&.Mui-selected': { backgroundColor: fd.accent, color: fd.primary,
            '&:hover': { backgroundColor: fd.accent } } },
      },
    },
    MuiSwitch: { defaultProps: { color: 'primary' } },
    MuiCheckbox: { defaultProps: { size: 'small' } },
    MuiAlert: { styleOverrides: { root: { borderRadius: 12, fontSize: 13 } } },
    MuiLinearProgress: { styleOverrides: { root: { borderRadius: 4 } } },
  },
});

export default theme;
