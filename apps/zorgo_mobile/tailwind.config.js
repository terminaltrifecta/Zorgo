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
                    100: "#9B7BD5",
                    200: "#9943E9",
                    300: "#6636BF",
                },
                faintWhite: "rgba(255,255,255,0.10)",
                primaryBg: "#1E1E24",
                lighterBg: "#32323C",
                lightestBg: "#515159",
                darkerBg: "#151519",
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
