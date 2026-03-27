# Zorgo Agent

## Introduction

The zorgo agent is how we as a company handle using all the data and observations we generate about restaurants to provide them easy recommendations to run their restaurant better. The zorgo agent interacts with users primarily through

- Zorgo Tech (under apps/zorgo_site)
  - used for managerial notifications. things that a worker should not see and does not care about. these are things like low ingredient stock (so that the manager can put in an order) or a disputed order.
- Zorgo POS (under apps/zorgo_pos)
  - used for worker notification. things that a cashier or kitchen worker would care about. things like low component stock (so they can prep) or a complaint about an order

The zorgo agent system is comprised of three *subsystems*:

1. **Trigger**: What causes this skill to run?
2. **Alert/User Input**: What should we tell/ask the user once it runs, and how do we process their input?
3. **Action**: What do we do once the user gives us their response?

## Examples

So I'm discussing these *skills*, but what are they really? We already have a few examples, albeit they exist independently right now.

1. **Personal Marketer**: The system that determined when a restaurant hasn't reached out to customers in a while and automatically sends messages to remind customers to order is a golden example of something that would be a zorgo agent skill!
2. **Inventory Management Forecasting**: This has yet to be implemented, but since we are initializing the ingredient amounts in components using AI, there is naturally going to be some error. Coupled with the fact that we're going to want to alert users when their component stock / ingredient stock is running low, we can use the **zorgo agent** system to both improve our understanding of how much of each ingredient is in a component AND alert them when they're low.
  - The trigger would be our system thinking they are at or below a *dangerous amount* of a component/ingredient (think 10/20%)
  - The alert would tell them that they are running low, and when our confidence is particularly low, it would ask them how the system did and render UI that gets an answer on if the forecast was right or wrong. If they say the forecast was wrong, a second page of the model shows asking how much they have left and they get to answer whether they already ran out or have some left, then get to answer when it happened: *we ran out a 4+ days ago* / *4+ days left*, *we ran out a 1 day ago*/*1 day left*, or something like that.
  - The action would be our system adjusting the amount of each ingredient based on what the customer said, adjusting the confidence as fit.

1. **etc!**: Anything that fits this general flow should be made easy with the zorgo agent system.

## Creating a new skill
Under `apps/zorgo_backend/api/agent_service/src/skills/`, create a new folder with the name of the skill you want to make along with four entries:
- `skill.ts`: the high level definition of the skill. It contains the name, metadata, and references to each of the subsequent files to define the skill (adhering to type *SkillDefinition*).
- `trigger.ts`: exports the scheduling config (what CRON/events you want the check to run on) and the evaluation function (the function you want to be true in order to alert the user).
- `alert.ts`: exports the `buildAlert` function to determine what the user sees. It can return null for skills that don't need user interaction.
- `action.ts`: exports the function that you want to run based on the user's response. The function takes in a list of the user's choices.

After creating the skill folder, **you must add a static import** in `src/engine/registry.ts`

## Architecture

The agent service has **two entrypoints**:

1. **HTTP server** (`src/server.ts`) — Express API for fetching/responding/dismissing alerts and receiving internal events. Starts pg-boss and loads the skill registry.
2. **Worker process** (`src/workers/runAgentWorkers.ts`) — Starts pg-boss, loads the skill registry, creates pg-boss queues and cron schedules for each skill. This is the process that actually evaluates triggers.

Both must be running for the full system to work.

### Data model

- **`agent_skill_config`** — per-franchise, per-skill enable/disable + JSON config. The worker only evaluates triggers for franchises where `enabled = true`.
- **`agent_alerts`** — rows created by `alertManager.dispatchAlert` when a trigger fires and `buildAlert` returns non-null. Contains `alert_page` (the UI tree), `skill_data` (the original trigger data for use by `handleResponse`), `severity`, `channel`, and `status`.
- **Interactions** — telemetry events (`agent_trigger_fired`, `agent_alert_dispatched`, `agent_alert_responded`, `agent_alert_dismissed`, `agent_action_executed`) written to the `interactions` table via `trackServerInteraction`.

### Event triggers

Skills can subscribe to domain events via `trigger.events` in their `SkillTriggerConfig`. The canonical list of supported events is defined in `packages/zorgo/universal/zorgoEvents.ts` (`ZorgoEventNameSchema`). Events use dot notation (`order.placed`, `order.completed`) and are distinct from `interactions.event_name` (which uses underscores for analytics). Events are delivered to the agent service via `POST /internal/zorgo-events` (guarded by `ZORGO_INTERNAL_SERVICE_SECRET`).

### Environment variables

See `.env.example` for the full list. Key variables:
- `DATABASE_URL` — Postgres connection for pg-boss (schema `zorgo_agent`).
- `SUPABASE_URL`, `SUPABASE_SECRET_KEY` — Supabase service-role client.´\
- `ZORGO_INTERNAL_SERVICE_SECRET` — shared secret for service-to-service auth.
- `MAIN_SERVICE_URL` — URL of main_service (used by skills that need to call main_service, e.g. personal marketer creating blasts).