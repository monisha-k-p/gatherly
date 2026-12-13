/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#EEF2FF",
          100: "#E0E7FF",
          500: "#6366F1",
          600: "#4338CA",
          700: "#3730A3",
        },
        violetBrand: {
          500: "#8B5CF6",
          600: "#7C3AED",
        },
        surface: {
          bg: "#F8FAFC",
          card: "#FFFFFF",
        },
        ink: {
          primary: "#172033",
          secondary: "#64748B",
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
};
