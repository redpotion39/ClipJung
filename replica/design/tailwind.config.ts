import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/**/*.{ts,tsx}",
    "./replica/design/primitives/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "var(--color-bg)",
        "bg-rail": "var(--color-bg-rail)",
        surface: "var(--color-surface)",
        "surface-2": "var(--color-surface-2)",
        "surface-3": "var(--color-surface-3)",
        border: "var(--color-border)",
        "border-input": "var(--color-border-input)",
        text: "var(--color-text)",
        "text-muted": "var(--color-text-muted)",
        accent: "var(--color-accent)",
        "on-accent": "var(--color-on-accent)",
        danger: "var(--color-danger)",
        "on-danger": "var(--color-on-danger)",
        success: "var(--color-success)",
        "on-success": "var(--color-on-success)",
        warning: "var(--color-warning)",
        "on-warning": "var(--color-on-warning)",
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        display: ["var(--font-display)"],
        mono: ["var(--font-mono)"],
      },
      fontSize: {
        xs: ["var(--type-xs-size)", { lineHeight: "var(--type-xs-line)" }],
        sm: ["var(--type-sm-size)", { lineHeight: "var(--type-sm-line)" }],
        base: ["var(--type-base-size)", { lineHeight: "var(--type-base-line)" }],
        lg: ["var(--type-lg-size)", { lineHeight: "var(--type-lg-line)" }],
        xl: ["var(--type-xl-size)", { lineHeight: "var(--type-xl-line)" }],
        display: ["var(--type-display-size)", { lineHeight: "var(--type-display-line)" }],
      },
      borderRadius: {
        sm: "var(--radius-sm)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
        xl: "var(--radius-xl)",
        pill: "var(--radius-pill)",
      },
      boxShadow: {
        card: "var(--shadow-card)",
        pop: "var(--shadow-pop)",
        modal: "var(--shadow-modal)",
        focus: "var(--shadow-focus)",
      },
      spacing: {
        sidebar: "var(--layout-sidebar-w)",
        topbar: "var(--layout-topbar-h)",
      },
      transitionDuration: {
        fast: "120ms",
        base: "200ms",
        slow: "300ms",
      },
      transitionTimingFunction: {
        smooth: "cubic-bezier(.2, .8, .2, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
