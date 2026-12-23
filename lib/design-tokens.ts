export const DESIGN_TOKENS = {
  colors: {
    primary: "#09090B",
    success: "#059669",
    warning: "#D97706",
    danger: "#E11D48",
    neutral: "#71717A",
    canvas: "#F7F8FA",
    surface: "#FFFFFF",
    border: "#E4E4E7",
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
  borderRadius: {
    sm: 6,
    md: 8,
    lg: 12,
    xl: 16,
  },
  shadows: {
    sm: "0 1px 2px rgba(9,9,11,0.03)",
    md: "0 4px 16px rgba(9,9,11,0.04)",
    lg: "0 12px 32px rgba(9,9,11,0.12)",
  },
  typography: {
    h1: 28,
    h2: 22,
    h3: 18,
    body: 14,
    caption: 12,
  },
} as const;
