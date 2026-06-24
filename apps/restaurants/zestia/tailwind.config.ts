import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    '../../../packages/website-core/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        gotham: ['GothamSSm', 'sans-serif'],
      },
      colors: {
        zestiaRed: {
          400: '#e84a4e',
          500: '#D91418',
          600: '#A30F12',
        },
        zestia: {
          red: {
            400: '#e84a4e', // lighter red for hover states / accents
            500: '#D91418', // primary brand red
            600: '#A30F12', // dark red (hover / active)
          },
          gray: {
            500: "#595959"
          }
        },
      },
    },
  },
  plugins: [],
}

export default config