# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Architecture Overview

**Zorgo** is the first agentic restaurant pos ecosystem. It is built as a Turborepo monorepo with these core applications:

- **`zorgo_app`** - Staff POS interface (React Native + Expo, Redux)
- **`zorgo_kiosk`** - Customer self-service kiosk (React Native + Expo, Redux)
- **`zorgo_site`** - Business dashboard & website (Next.js 15, Zustand)
- **`zorgo_backend`** - All backend functions

### Technology Stack

- **Frontend**: React Native 0.76.9 + Expo ~52.0, Next.js 15.3.2, TypeScript
- **Styling**: Tailwind for most things; Iconoir for icons; Headless ui for compatible components on web; BrandingStore for styling whenever on a user-specific platform
- **State**: Redux Toolkit (mobile), Zustand (web)
- **Backend**: Supabase (PostgreSQL + Auth), Stripe payments, express.js backend. Workers, pg-boss queues on supabase, and monolith for quick calls
- **Package Manager**: pnpm with Turborepo

### Database Architecture
- **Supabase PostgreSQL** 

## Design Context

### Users
Restaurant owners, franchise operators, and managers who need to run their business efficiently. They range from hands-on single-location owners to multi-unit franchise operators overseeing several restaurants. Their context is high-pressure — restaurants move fast, margins are thin, and they need tools that stay out of the way. On the customer side, kiosk users are in-store guests ordering food, so touch-friendliness and speed are paramount.

### Brand Personality
**Confident, Modern, Playful** — with an undercurrent of elegance. Zorgo knows what it's doing and isn't afraid to show personality, but never at the expense of clarity. Think of it as the friend who's both sharp and fun to be around. The "Zirple" purple identity is central — distinctive, memorable, and ownable.

### Aesthetic Direction
**Sleek and dark** — inspired by Linear, Vercel, and Raycast. Deep backgrounds with the Zirple purple as the signature accent. High contrast, generous whitespace, and deliberate use of color to draw attention where it matters. The dashboard should feel like a premium cockpit — powerful but never overwhelming.

- **Dynamic theming**: Colors are franchise-driven, not hardcoded. Each restaurant configures `primary_color`, `accent_color`, and `background_color` in the `franchise_branding` table. `BrandingStore` (`packages/zorgo/universal/store/BrandingStore.ts`) fetches these at runtime and auto-derives text colors (light/dark) using the `color` library. Zirple purple (#6636BF, #9943E9) is Zorgo's own default — the product itself is a white-label platform that adopts each restaurant's brand.
- **Zorgo-branded surfaces** (dashboard, marketing site, onboarding): Zirple purple palette with OKLCH-based semantic tokens for neutrals, success, error, and warning states
- **Restaurant-facing surfaces** (kiosk, POS, ordering sites): Fully themed by franchise branding — never assume purple
- **Typography**: Libre Baskerville (serif display), Open Sans (body), Outfit (mono/UI) on web; Inter for design tokens
- **Radius**: 0.75rem default — rounded but not bubbly
- **Components**: Shadcn (new-york style) + Radix primitives + Lucide icons
- **Motion**: Framer Motion and GSAP — purposeful animation, never decorative
- **Theming layers**: OKLCH CSS variables with dark mode on Zorgo surfaces; DB-driven franchise theming on restaurant surfaces

**References**: Linear (density + clarity), Vercel (dark polish), Raycast (speed + delight)

**Anti-references**: Cheap/generic template sites, cluttered enterprise dashboards, childish over-designed UIs. Zorgo should never look forgettable, overwhelming, or unserious.

### Design Principles

1. **Speed is respect** — Every interaction should feel instant. If it takes time, show progress elegantly. Restaurant operators don't have time to wait.
2. **Clarity over decoration** — Information hierarchy is everything. Use color, weight, and space to guide the eye — not ornament. Every element earns its place.
3. **Delight in the details** — Micro-interactions, smooth transitions, and thoughtful empty states make the difference between software people tolerate and software they love.
4. **Touch-first, responsive always** — The kiosk is a touchscreen, the POS is a tablet, the dashboard is a laptop. Every surface should feel native to its device.
5. **Theme-native, Zirple at heart** — Zorgo's own surfaces use Zirple purple boldly. But the platform is white-label: restaurant-facing apps (kiosk, POS, ordering sites) must honor the franchise's configured colors via `BrandingStore`. Never hardcode Zirple where franchise theming applies.

### Accessibility
- Basic best practices as a baseline — semantic HTML, sufficient color contrast, keyboard navigation
- Touch-friendly hit targets (minimum 44px) across kiosk and POS interfaces
- Reduced motion support via `prefers-reduced-motion` where animations are used
