/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./app/**/*.{js,jsx,ts,tsx}",
        "./components/**/*.{js,jsx,ts,tsx}",
        "./app/components/**/*.{js,jsx,ts,tsx}",
    ],
    presets: [require("nativewind/preset")],
    theme: {
        extend: {
            colors: {
                zirple: {
                    "100": "#9B7BD5",
                    "200": "#9943E9",
                    "300": "#6636BF",
                  },
                fontColor: "rgb(75,75,100)",
                secondaryBg: "rgb(235,235,235)",
                primary: "var(--primary)",
                accent: "var(--accent)",
                background: "white",
                primaryText: "var(--primary-text)",
                accentText: "var(--accent-text)",
            }
        },
    },
    plugins: [],
};
