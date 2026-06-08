/** @type {import('tailwindcss').Config} */
// Tokens mirror apps/zorgo_site/tailwind.config.ts so the KDS shares ztech's surface language.
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        primaryBg: '#1E1E24',
        lighterBg: '#32323C',
        darkerBg: '#151519',
      },
    },
  },
  plugins: [],
};
