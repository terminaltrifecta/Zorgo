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
      // KDS text runs 20% larger than default for legibility at a distance. Size + line-height
      // are both scaled 1.2× from Tailwind's defaults; only the sizes the KDS actually uses.
      fontSize: {
        xs: ['0.9rem', '1.2rem'],
        sm: ['1.05rem', '1.5rem'],
        base: ['1.2rem', '1.8rem'],
        lg: ['1.35rem', '2.1rem'],
        xl: ['1.5rem', '2.1rem'],
        '2xl': ['1.8rem', '2.4rem'],
        '3xl': ['2.25rem', '2.7rem'],
        '5xl': ['3.6rem', '1'],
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
