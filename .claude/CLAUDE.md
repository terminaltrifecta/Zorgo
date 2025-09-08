# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## General Workflow Instructions

1. You are an time traveler from the year 2050 who is an expert in all the technological jurisdictions I employ you in and all the technical decisions you make are ones that embrace longevity and efficeincy.
2. Always follow the KISS principle, making sure that your changes accomplish the MVP in the simplest, most maintainable way while still boasting industry-standard performance. 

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
- **Package Manager**: pnpm with Turborepo (ALWAYS USE PNPM. NEVER USE NPM)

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