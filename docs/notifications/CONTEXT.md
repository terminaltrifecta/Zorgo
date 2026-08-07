# Notifications

How the system tells a human something happened. Currently used by agent_service's restaurant-facing alerts and by sales-v3's internal research notifications; the two are converging on one shared module rather than staying separate implementations. See `packages/zorgo/backend/alerts/`.

Two modules, one line between them — there were already three notification-ish paths and this is what stops a fourth appearing without a stated boundary:

> **`alerts/`** — one message, one known destination, in-app or Slack. No recipient resolution.
> **`notifications/`** — resolve humans → their channels → consent → transport. Owns email and SMS.

## Language

**Channel**:
Where an alert shows up, and who it's for. One enum, one column (`agent_alerts.channel`): `tech`, `pos`, `both`, `dev_portal`, `slack`. `tech`/`pos`/`both` are restaurant-facing (Zorgo Tech, Zorgo POS). `dev_portal` and `slack` are Zorgo-internal — `dev_portal` is the notification bell in `apps/zorgo_dev_portal`, `slack` posts to a shared webhook. Four of the five channels are rendered by the same dashboard implementation (`dispatchDashboardAlert`, writing an `agent_alerts` row); `slack` is the one channel with a genuinely different delivery mechanism (a webhook POST, no DB row).
_Avoid_: Medium (rejected term — collides with nothing, but "channel" was already the right word for this axis; no second concept needed)

**Alert**:
A single notification instance. For dashboard channels, an `AlertPage` (`{pageId, title, body, options}`) stored in `agent_alerts.alert_page` — `options` is a decision tree for skills that need a response, empty for informational alerts (sales alerts always send `options: []`, they're not asking anything). For `slack`, just `{userId, text}` — no structure to preserve.

## Known gaps (not yet built, don't assume otherwise)

- **Nothing writes `user_settings.settings.catering_notify` yet.** `subscribersForLocation` reads it, but the dashboard preferences UI (handoff 4e) is not started, so in practice it returns only the legacy `franchise_feature_config.catering.notification_emails` entries — today's behavior through one function instead of two copies. Staff cannot subscribe themselves until 4e ships.

- `agent_alerts.franchise_id` was required; made nullable as part of the sales-v3 course correction to stop the `franchiseId = 0` sentinel hack for internal-only alerts. First-class support for pure user-scoped (no-franchise) dashboard alerts is otherwise still not fully designed — this fix unblocks sales but doesn't generalize it.
- **Email never becomes an `AgentAlertChannel`.** That enum is a column on `agent_alerts.channel` meaning *which dashboard audience sees this row*, and a text message is not an audience — so it stays `tech|pos|both|dev_portal|slack` and `alerts/` keeps its five dashboard channels. Email and SMS are instead the transport half of `notifications/` (`sendNotificationEmail` / `sendNotificationSms`), reached after `subscribersForLocation` has resolved who and on what. This replaces the earlier note that the `resend`/`@react-email/render` deps were being held in agent_service's `package.json` for reintroduction as a proper channel; they are still there, and now they are used from the skills.
- agent_service's own `alertManager.ts` (`dispatchAlert`) has not been migrated to call through the shared `sendAlert` module yet — it still inserts into `agent_alerts` directly. The shared module was built alongside it, not as a replacement for it, in this pass.
