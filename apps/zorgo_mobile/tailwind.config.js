/** @type {import('tailwindcss').Config} */
const { colors: palette } = require('./src/constants/colors.js');

module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // Dark shell palette (from zorgo_site)
        ...palette,

        zirple: {
          100: '#9B7BD5',
          200: '#9D43FF',
          300: '#6636BF',
        },
        fontColor: 'rgb(75,75,100)',
        secondaryBg: 'rgb(235,235,235)',
        night: '#151313',
        light: '#F9F9F9',
        easter: {
          100: '#43D2D7',
          200: '#0EA8AD',
        },
        bittersweet: '#F66565',

        // Semantic tokens — dark theme hex values (site uses CSS vars)
        background: palette.primaryBg,
        foreground: palette.foreground,
        card: {
          DEFAULT: palette.primaryBg,
          foreground: palette.foreground,
        },
        popover: {
          DEFAULT: palette.primaryBg,
          foreground: palette.foreground,
        },
        primary: {
          DEFAULT: '#9D43FF',
          foreground: '#ffffff',
        },
        secondary: {
          DEFAULT: palette.lighterBg,
          foreground: '#C4B5FD',
        },
        muted: {
          DEFAULT: palette.lighterBg,
          foreground: 'rgba(255,255,255,0.55)',
        },
        accent: {
          DEFAULT: palette.lighterBg,
          foreground: palette.foreground,
        },
        destructive: {
          DEFAULT: '#7F1D1D',
          foreground: '#FEE2E2',
        },
        success: {
          DEFAULT: '#166534',
          foreground: '#F0FDF4',
        },
        warning: {
          DEFAULT: '#92400E',
          foreground: '#FFFBEB',
        },
        border: palette.lighterBg,
        input: palette.lighterBg,
        ring: palette.lightestBg,
        chart: {
          1: '#7C3AED',
          2: '#C084FC',
          3: '#E9D5FF',
          4: '#FDE047',
          5: '#F87171',
        },
      },
      borderRadius: {
        lg: '0.75rem',
        md: 'calc(0.75rem - 2px)',
        sm: 'calc(0.75rem - 4px)',
      },
    },
  },
  plugins: [],
};
