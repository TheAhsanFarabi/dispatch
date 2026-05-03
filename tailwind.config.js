/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        mono: ["'JetBrains Mono'", "monospace"],
        sans: ["'IBM Plex Sans'", "sans-serif"],
      },
      colors: {
        bg: {
          1: "#0d0d0f",
          2: "#141416",
          3: "#1a1a1e",
          4: "#222228",
        },
        border: {
          1: "#2a2a32",
          2: "#383848",
        },
        tx: {
          1: "#e8e8f0",
          2: "#9090a8",
          3: "#5a5a70",
        },
        purple: {
          DEFAULT: "#7f77dd",
          dim: "#3c3489",
          bg: "#1a1830",
        },
        teal: {
          DEFAULT: "#1d9e75",
          dim: "#085041",
          bg: "#0a1f1a",
        },
        amber: {
          DEFAULT: "#ef9f27",
          bg: "#1e1608",
        },
        coral: {
          DEFAULT: "#e24b4a",
          bg: "#1f0d0d",
        },
      },
    },
  },
  plugins: [],
};
