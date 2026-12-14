import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-newsreader)", "Georgia", "serif"],
      },
      colors: {
        canvas: "var(--bm-canvas)",
        surface: {
          DEFAULT: "var(--bm-surface)",
          raised: "var(--bm-surface-raised)",
          hover: "var(--bm-surface-hover)",
        },
        accent: {
          green: "var(--bm-accent-green)",
          orange: "var(--bm-accent-orange)",
          blue: "var(--bm-accent-blue)",
        },
        ink: {
          DEFAULT: "var(--bm-ink)",
          body: "var(--bm-ink-body)",
          muted: "var(--bm-ink-muted)",
        },
        hairline: "var(--bm-hairline)",
      },
      borderColor: {
        DEFAULT: "var(--bm-hairline)",
        hairline: "var(--bm-hairline)",
      },
      borderRadius: {
        sm: "var(--bm-radius-sm)",
        DEFAULT: "var(--bm-radius-md)",
        lg: "var(--bm-radius-lg)",
      },
      boxShadow: {
        card: "var(--bm-shadow-card)",
        modal: "var(--bm-shadow-modal)",
      },
      transitionDuration: {
        fast: "var(--bm-duration-fast)",
      },
      transitionTimingFunction: {
        bm: "var(--bm-ease)",
      },
    },
  },
  plugins: [],
};

export default config;
