# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## General Workflow Instructions

1. First think through the problem, read the codebase for relevant files, and write a plan to tasks/{feature-name}.md.
2. The plan should have a list of todo items that you can check off as you complete them.
3. This plan should be used to dictate the initial plan of what SHOULD be done, mark progress AS things are done, and help with bug fixing.
3. Before you begin working, check in with me and I will verify the plan.
4. Then, begin working on the todo items, marking them as complete as you go.
5. Please every step of the way just give me a high level explanation of what changes you made
6. Make every task and code change you do as simple as possible. We want to avoid making any massive or complex changes. Every change should impact as little code as possible. Everything is about simplicity.
7. Finally, add a review section to the [todo.md](http://todo.md/) file with a summary of the changes you made and any other relevant information.
8. It is preferable to utilize existing infrastructure over making new ones.

## Development Commands

### Database Management
```bash
pnpm run db:start          # Start Supabase locally
pnpm run db:reset          # Reset database with migrations  
pnpm run db:stop           # Stop local Supabase
```

### Application Development
```bash
pnpm dev                   # Start all apps in development
pnpm run app:start         # Start zorgo_app (POS mobile)
pnpm run kiosk:start       # Start zorgo_kiosk (customer mobile)
```

### Building & Type Checking
```bash
pnpm build                 # Build all apps
pnpm check-types           # Type check all packages
```

### Mobile Builds (Android)
```bash
EXPO_USE_COMMUNITY_AUTOLINKING=1 pnpm turbo run build --filter=zorgo_app
EXPO_USE_COMMUNITY_AUTOLINKING=1 pnpm turbo run build --filter=zorgo_kiosk
```

## Architecture Overview

**Zorgo** is a restaurant/POS platform built as a Turborepo monorepo with these core applications:

- **`zorgo_app`** - Staff POS interface (React Native + Expo, Redux)
- **`zorgo_kiosk`** - Customer self-service kiosk (React Native + Expo, Redux) 
- **`zorgo_site`** - Business dashboard & website (Next.js 15, Zustand)
- **`zorgo_backend`** - Serverless API layer (Vercel Functions)
- **`python_ml_api`** - ML recommendation engine (FastAPI + Python)

### Technology Stack
- **Frontend**: React Native 0.76.9 + Expo ~52.0, Next.js 15.3.2, TypeScript
- **Styling**: Tailwind CSS 3.4+ with NativeWind for mobile, Radix UI + Shadcn for web
- **State**: Redux Toolkit (mobile), Zustand (web)
- **Backend**: Supabase (PostgreSQL + Auth), Stripe payments, Vercel Functions
- **Package Manager**: pnpm with Turborepo

### Database Architecture
- **Supabase PostgreSQL** with two schemas:
  - `public` - Traditional modification-based orders
  - `staging` - Modern component-based inventory system
- Row Level Security (RLS) enabled with realtime subscriptions

### Key Patterns
- Shared types in `packages/shared/src/types/`
- Component-based architecture with reusable UI libraries
- Service layer pattern for API interactions
- Redux middleware for complex business logic (mobile)
- Route-based API organization with clear service separation