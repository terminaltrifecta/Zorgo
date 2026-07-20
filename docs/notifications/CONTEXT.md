# Notifications

How the system tells a human something happened. Currently used by agent_service's restaurant-facing alerts and by sales-v3's internal research notifications; the two are converging on one shared module rather than staying separate implementations. See `packages/zorgo/backend/alerts/`.

## Language

**Channel**:
Where an alert shows up, and who it's for. One enum, one column (`agent_alerts.channel`): `tech`, `pos`, `both`, `dev_portal`, `slack`. `tech`/`pos`/`both` are restaurant-facing (Zorgo Tech, Zorgo POS). `dev_portal` and `slack` are Zorgo-internal — `dev_portal` is the notification bell in `apps/zorgo_dev_portal`, `slack` posts to a shared webhook. Four of the five channels are rendered by the same dashboard implementation (`dispatchDashboardAlert`, writing an `agent_alerts` row); `slack` is the one channel with a genuinely different delivery mechanism (a webhook POST, no DB row).
_Avoid_: Medium (rejected term — collides with nothing, but "channel" was already the right word for this axis; no second concept needed)

**Alert**:
A single notification instance. For dashboard channels, an `AlertPage` (`{pageId, title, body, options}`) stored in `agent_alerts.alert_page` — `options` is a decision tree for skills that need a response, empty for informational alerts (sales alerts always send `options: []`, they're not asking anything). For `slack`, just `{userId, text}` — no structure to preserve.

## Known gaps (not yet built, don't assume otherwise)

- `agent_alerts.franchise_id` was required; made nullable as part of the sales-v3 course correction to stop the `franchiseId = 0` sentinel hack for internal-only alerts. First-class support for pure user-scoped (no-franchise) dashboard alerts is otherwise still not fully designed — this fix unblocks sales but doesn't generalize it.
- Email (Resend) is not currently a channel. It was removed from sales-v3's notification path in favor of Slack + dashboard; the `resend`/`@react-email/render` dependencies were deliberately left in agent_service's `package.json` for reintroduction as a proper channel later, not re-added ad hoc per feature.
- agent_service's own `alertManager.ts` (`dispatchAlert`) has not been migrated to call through the shared `sendAlert` module yet — it still inserts into `agent_alerts` directly. The shared module was built alongside it, not as a replacement for it, in this pass.
