import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-conic':
          'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
      },
      colors: {
        zirple: {
          100: "#9B7BD5",
          200: "#946FD9",
          300: "#6636BF",
        },
        night: "#151313",
        light: "#F9F9F9",
        easter: {
          100: "#43D2D7",
          200: "#0EA8AD"
        },
        bittersweet: "#F66565"
      }
    },
  },
  plugins: [require("daisyui")],
  daisyui: {
    themes:[
      "light", 
      "dark",
      {
        mytheme: {
          "primary": "#6636BF",
          "secondary": "#946FD9",
          "accent": "#0EA8AD",
          "neutral": "#D6CFCB",
          "base-100": "#F9F9f9",
          "info": "#9b7bd5",
          "success": "#43d2d7",
          "warning": "#00ff00",
          "error": "#F66565",
        },
      }
    ]
  }
}
export default config
