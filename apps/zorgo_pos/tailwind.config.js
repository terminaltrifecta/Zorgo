/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./app/**/*.{js,jsx,ts,tsx}",
        "./components/**/*.{js,jsx,ts,tsx}",
        "./app/components/**/*.{js,jsx,ts,tsx}",
        "../../packages/zorgo/native/**/*.{js,jsx,ts,tsx}",
    ],
    presets: [require("nativewind/preset")],
    theme: {
        extend: {
            colors: {
                zirple: {
                    100: "#9B7BD5",
                    200: "#9943E9",
                    300: "#6636BF",
                },
                faintWhite: "rgba(255,255,255,0.15)",
                primaryBg: "#32323C",
                darkerBg: "#292932",
                lighterBg: "#44444E",
                primary: "var(--primary)",
                primaryText: "var(--primary-text)",
                accent: "var(--accent)",
                accentText: "var(--accent-text)",
                background: "var(--background)",
                backgroundText: "var(--background-text)",
            },
        },
    },
    plugins: [],
};
