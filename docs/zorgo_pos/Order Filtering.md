# Order Filtering

## How It Works

The home screen displays orders from a single Zustand store (`useOrderFilters`) that holds two filter dimensions:

- **Statuses** — one or more of: Active, Completed, Voided, Refunded. Defaults to Active only.
- **Date** — a single calendar day. Defaults to today.

`useFilteredOrders` (a lightweight hook in the same file) derives the visible order list from `useOrderFilters` + the raw orders in `OrderStore`. Orders are sorted by status priority first, then by `time_placed` descending within each group.

The filter button lives in `BottomNavbar`. When the active filters deviate from the default (Active + Today), a "Reset" affordance appears to the left of the button. The filter panel itself is a compact `ModalStore` dialog containing a status dropdown and a date button. Tapping the date button pushes `ORDER_FILTER_CALENDAR` onto the modal stack; selecting a date calls `goBack()`, returning to the filter panel.

### Status options by date

When viewing a past date, "Active" is removed from the status dropdown and the selection automatically switches to "Completed." Active orders cannot exist on past dates. When the date resets to today, Active reappears and becomes the selection again.

---

## Decisions

### Why a filter system instead of fixing the sort order

The immediate bug (voided orders appearing before completed orders) could have been fixed with a secondary sort in `useOrderSections`. We chose not to because more order statuses are expected over time. A sort patch would need to be extended with each new status, and there was no UI mechanism for staff to look up orders by status. A filter system solves the bug and provides the right foundation for future statuses.

### Why useOrderFilters is a Zustand store (not component state)

The filter state is consumed in two places — `BottomNavbar` (controls) and `index.tsx` (order list) — which are siblings in the tree. Lifting state up would require threading props through the layout. A small Zustand store is the established pattern in this codebase for exactly this kind of shared cross-component state.

### Why CalendarModal was migrated into ModalStore

The filter panel needs to open a calendar picker on top of itself. `ModalStore`'s stack model handles nested modals cleanly via `goBack()`. Keeping `CalendarModal` as a raw RN `Modal` with local `useState` would have required a separate visibility flag and prop-threading that the rest of the modal system doesn't need. The migration also removes the last holdout from the `ModalStore` pattern.

### Why Active/Past toggle was retired

The toggle was a binary split that couldn't accommodate more than two states. Replacing it with a multi-select status filter costs one extra tap to reach "past orders" but gives staff the ability to isolate any combination of statuses — a trade worth making as the status space grows.
