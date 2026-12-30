import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1.25rem", md: "2rem", xl: "2.5rem" },
      screens: { "2xl": "1320px" },
    },
    extend: {
      colors: {
        emerald: {
          25: "#F4FAF7",
          50: "#ECFDF5",
          100: "#D1FAE5",
          200: "#A7F3D0",
          300: "#6EE7B7",
          400: "#34D399",
          500: "#10B981",
          600: "#059669",
          700: "#047857",
          800: "#065F46",
          900: "#064E3B",
          950: "#032B21",
        },
        brand: {
          DEFAULT: "#0B5A45",
          dark: "#063E30",
          deeper: "#04281F",
          mint: "#B9E8D2",
          soft: "#EAF6F0",
          lime: "#D7F171",
          sand: "#F5F1E8",
          cream: "#FAFAF7",
          ink: "#10231D",
          muted: "#64736D",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "sans-serif"],
      },
      borderRadius: {
        "4xl": "2rem",
        "5xl": "2.5rem",
      },
      boxShadow: {
        soft: "0 1px 2px rgba(6, 62, 48, 0.04), 0 8px 24px -12px rgba(6, 62, 48, 0.14)",
        card: "0 1px 3px rgba(6, 62, 48, 0.05), 0 18px 40px -24px rgba(6, 62, 48, 0.22)",
        float: "0 24px 70px -24px rgba(4, 40, 31, 0.35)",
        nav: "0 8px 30px -18px rgba(6, 62, 48, 0.25)",
      },
      backgroundImage: {
        "hero-glow":
          "radial-gradient(60% 60% at 70% 20%, rgba(185,232,210,0.55) 0%, rgba(185,232,210,0) 100%), radial-gradient(50% 50% at 10% 90%, rgba(215,241,113,0.28) 0%, rgba(215,241,113,0) 100%)",
        "grid-soft":
          "linear-gradient(rgba(6,78,59,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(6,78,59,0.05) 1px, transparent 1px)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.7s cubic-bezier(0.22, 1, 0.36, 1) both",
        "fade-in": "fade-in 0.5s ease both",
        float: "float 5s ease-in-out infinite",
        shimmer: "shimmer 1.6s infinite",
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
