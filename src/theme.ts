import { Platform, ViewStyle } from "react-native";

export const colors = {
  primary: "#0d9488",
  primaryDark: "#0f766e",
  primarySoft: "#f0fdfa",
  primaryBorder: "#ccfbf1",
  primaryTint: "#99f6e4",

  ink: "#0f172a",
  text: "#334155",
  muted: "#64748b",
  subtle: "#94a3b8",

  border: "#e2e8f0",
  divider: "#f1f5f9",
  bg: "#f5f7fa",
  surface: "#ffffff",
  surfaceAlt: "#f8fafc",

  danger: "#dc2626",
  dangerSoft: "#fef2f2",
  success: "#059669",
  successSoft: "#ecfdf5",
  warning: "#d97706",
  warningSoft: "#fffbeb",
  gold: "#b45309",
  goldSoft: "#fef3c7",
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
};

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};

export const shadow = (level: 1 | 2 | 3 = 1): ViewStyle =>
  Platform.select({
    ios: {
      shadowColor: colors.ink,
      shadowOffset: { width: 0, height: level * 2 },
      shadowOpacity: 0.04 + level * 0.02,
      shadowRadius: level * 5,
    },
    default: { elevation: level * 2 },
  }) as ViewStyle;

export const SLOT_FEE = 50;
