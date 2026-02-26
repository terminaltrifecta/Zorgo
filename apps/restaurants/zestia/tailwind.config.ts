import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        gotham: ['GothamSSm', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

export default config