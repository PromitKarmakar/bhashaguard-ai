import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#04060F",
          900: "#070A17",
          850: "#090E20",
          800: "#0C1329",
          700: "#111B36",
          600: "#18244A",
        },
        brand: {
          blue: "#3B82F6",
          purple: "#8B5CF6",
          cyan: "#22D3EE",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        bengali: ["var(--font-bengali)", "var(--font-inter)", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 40px -12px rgba(59, 130, 246, 0.55)",
        "glow-purple": "0 0 40px -12px rgba(139, 92, 246, 0.55)",
        card: "0 18px 50px -24px rgba(0, 0, 0, 0.8)",
      },
      backgroundImage: {
        "hero-glow":
          "radial-gradient(60% 55% at 20% 0%, rgba(59,130,246,0.22) 0%, rgba(59,130,246,0) 70%), radial-gradient(55% 50% at 85% 5%, rgba(139,92,246,0.20) 0%, rgba(139,92,246,0) 70%)",
      },
      keyframes: {
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-8px)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        float: "float 6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
