import type { Config } from "tailwindcss";

const config: Config = {
    darkMode: ["class"],
    content: [
        "./pages/**/*.{js,ts,jsx,tsx,mdx}",
        "./components/**/*.{js,ts,jsx,tsx,mdx}",
        "./app/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            backgroundImage: {
                "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
                "gradient-conic":
                    "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
            },
            colors: {
                // new dark theme colors
                primaryBg: "#1E1E24",
                lighterBg: "#32323C",
                lightestBg: "#515159",
                darkerBg: "#151519",
                /** Same as darkerBg — shell background used across marketing + dashboard layout */
                backgroundBlack: "#151519",
                faintWhite: "rgba(255,255,255,0.3)",

                // dev portal — severity / health / source palettes
                sev: {
                    debug: "rgba(255,255,255,0.4)",
                    info: "#60A5FA",
                    warn: "#FBBF24",
                    error: "#FB7185",
                },
                health: {
                    healthy: "#34D399",
                    degraded: "#FBBF24",
                    unhealthy: "#FB7185",
                    offline: "rgba(255,255,255,0.4)",
                },
                source: {
                    gateway: "#818CF8",
                    main_service: "#2DD4BF",
                    agent_service: "#A78BFA",
                    background_workers: "#A8A29E",
                    pos: "#FB923C",
                    kds: "#34D399",
                    kiosk: "#F472B6",
                    site: "#38BDF8",
                },

                // old light theme colors
                zirple: {
                    "100": "#9B7BD5",
                    "200": "#9D43FF",
                    "300": "#6636BF",
                },
                fontColor: "rgb(75,75,100)",
                secondaryBg: "rgb(235,235,235)",
                night: "#151313",
                light: "#F9F9F9",
                easter: {
                    "100": "#43D2D7",
                    "200": "#0EA8AD",
                },
                bittersweet: "#F66565",
                background: "var(--background)",
                foreground: "var(--foreground)",
                card: {
                    DEFAULT: "var(--card)",
                    foreground: "var(--card-foreground)",
                },
                popover: {
                    DEFAULT: "var(--popover)",
                    foreground: "var(--popover-foreground)",
                },
                primary: {
                    DEFAULT: "var(--primary)",
                    foreground: "var(--primary-foreground)",
                },
                secondary: {
                    DEFAULT: "var(--secondary)",
                    foreground: "var(--secondary-foreground)",
                },
                muted: {
                    DEFAULT: "var(--muted)",
                    foreground: "var(--muted-foreground)",
                },
                accent: {
                    DEFAULT: "var(--accent)",
                    foreground: "var(--accent-foreground)",
                },
                destructive: {
                    DEFAULT: "var(--destructive)",
                    foreground: "var(--destructive-foreground)",
                },
                success: {
                    DEFAULT: "var(--success)",
                    foreground: "var(--success-foreground)",
                },
                warning: {
                    DEFAULT: "var(--warning)",
                    foreground: "var(--warning-foreground)",
                },
                border: "var(--border)",
                input: "var(--input)",
                ring: "var(--ring)",
                chart: {
                    "1": "var(--chart-1)",
                    "2": "var(--chart-2)",
                    "3": "var(--chart-3)",
                    "4": "var(--chart-4)",
                    "5": "var(--chart-5)",
                },
            },
            borderRadius: {
                lg: "var(--radius)",
                md: "calc(var(--radius) - 2px)",
                sm: "calc(var(--radius) - 4px)",
            },
        },
    },
    plugins: [require("tailwindcss-animate")],
};
export default config;
