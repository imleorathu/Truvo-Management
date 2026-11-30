import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      screens: {
        "3xl": "1800px",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        brand: {
          DEFAULT: "#FA3002",
          hover: "#E22B02",
          dark: "#C42500",
          ink: "#C72400",
          soft: "rgb(var(--truvo-orange-soft) / <alpha-value>)",
        },
        truvo: {
          orange: "#FA3002",
          black: "#080808",
          offwhite: "#F4F4F2",
        },
        canvas: "rgb(var(--bg-canvas) / <alpha-value>)",
        surface: "rgb(var(--bg-surface) / <alpha-value>)",
        "surface-muted": "rgb(var(--bg-surface-muted) / <alpha-value>)",
        ink: "rgb(var(--text-primary) / <alpha-value>)",
        secondary: "rgb(var(--text-secondary) / <alpha-value>)",
        muted: "rgb(var(--text-muted) / <alpha-value>)",
        line: "rgb(var(--border-line) / <alpha-value>)",
        paper: "rgb(var(--bg-canvas) / <alpha-value>)",
        tooltip: "rgb(var(--bg-tooltip) / <alpha-value>)",
        "tooltip-ink": "rgb(var(--text-tooltip) / <alpha-value>)",
      },
      boxShadow: {
        soft: "0 1px 2px rgba(8, 8, 8, 0.05)",
        elevated: "0 8px 24px rgba(8, 8, 8, 0.08)",
      },
    },
  },
  plugins: [],
};

export default config;
