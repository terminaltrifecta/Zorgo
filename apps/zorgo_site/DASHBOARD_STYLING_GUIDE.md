# Dashboard Styling Guide

This document captures the **shared styling practices** used across dashboard pages and popup/modal UI in `apps/zorgo_site`.

It is intentionally focused on common patterns. One-off exceptions are excluded so new work can converge on a consistent style language.

## Scope

- Dashboard route group pages in `app/(dashboard)/*`
- Shared dashboard shell components like `components/sidebar.tsx`
- Modal/popup patterns mounted via `components/ModalMounter.tsx`
- In-page popups like Radix dialog usage in dashboard flows

## Core Visual Language

### Color usage

- **Primary surfaces:** `bg-primaryBg`
- **Secondary/deeper surfaces:** `bg-darkerBg`, `bg-lighterBg`, `bg-lightestBg`
- **Text on dark backgrounds:** `text-white` with supporting copy at reduced opacity (`text-white/60`, `text-white/50`, `text-white/40`)
- **Borders:** subtle white alpha or tokenized faint border (`border-faintWhite`, `border-white/10`, `border-white/15`)
- **Strong action emphasis:** high contrast white-on-dark or dark-on-white buttons (`bg-white text-primaryBg`)

### Border radius and shape

- Large cards/containers: `rounded-2xl`
- Controls/fields: `rounded-xl`
- Pill/button patterns: `rounded-full`
- Circular icon toggles/actions: `rounded-full` with square dimensions

### Shadows and depth

- Panels and elevated actions typically use `shadow-lg` or `shadow-xl`
- Depth is subtle; hierarchy is mostly driven by contrast + border + spacing

## Layout Rules for Dashboard Pages

### Page shell

- Use full-height page wrappers with dark theme context:
  - `w-full min-h-screen bg-primaryBg text-white`
- Horizontal and vertical rhythm:
  - `px-4 sm:px-6 lg:px-8`
  - `py-6` (or equivalent section vertical spacing)
- Section spacing is generous, commonly `gap-16` at top-level page stacks

### Header structure

- Header area usually includes:
  - Left: title + short descriptive subtitle
  - Right: filters/actions (stacked on small screens, inline on larger screens)
- Responsive direction pattern:
  - `flex flex-col lg:flex-row` or similar
- Primary page titles are strong and large:
  - `text-3xl sm:text-4xl font-semibold tracking-tight`

### Content grids and cards

- Card collections generally use:
  - `grid grid-cols-1 ... gap-4`
  - Multi-column breakpoints at `md`/`lg` depending on density needs
- Empty states are shown as bordered, low-contrast panels:
  - `rounded-xl border ... bg-darkerBg/60 p-5 text-white/60`
- Interactive cards use subtle motion + border affordance:
  - `border-2 border-transparent`
  - `hover:border-faintWhite`
  - Optional `hover:-translate-y-[2px]`

## Typography and Copy Hierarchy

- **Primary titles:** `font-semibold` with `tracking-tight`
- **Section titles:** often `font-bold text-xl` or `font-semibold text-xl/text-2xl`
- **Supporting/help text:** `text-white/60`
- **Low-priority metadata:** `text-sm text-white/50` to `text-white/60`

Keep copy concise and task-oriented in management views.

## Form and Control Standards

### Inputs (text/number/date/time)

Preferred input pattern:

- `rounded-xl`
- `bg-lighterBg`
- `border-2 border-transparent`
- `text-white placeholder:text-white/40`
- `outline-none`
- `focus:border-faintWhite`
- `transition-colors`
- Standard comfortable padding (`p-4`, with icon variants adding `pl-12`)

### Select/listbox/combobox menus

- Trigger style should visually match text inputs
- Popup panel style:
  - `rounded-xl`
  - `border-2 border-faintWhite`
  - `bg-primaryBg`
  - `shadow-xl`
- Option states use soft contrast fills:
  - `data-[focus]:bg-lighterBg/70`
  - `data-[selected]:bg-lighterBg`

### Toggle/switch patterns

- Track: rounded pill with subtle border
- Thumb: high-contrast circular knob
- State shift is communicated by both position and contrast change

### Buttons

- **Primary CTA:** `rounded-full bg-white text-primaryBg ... font-semibold`
- **Secondary ghost/icon actions:** `text-white` with inverse hover (`hover:bg-white hover:text-primaryBg`)
- **Disabled state:** opacity + cursor lock (`opacity-50 cursor-not-allowed`)

## Modal and Popup Conventions

### Overlay and entrance behavior

- Full-screen dim overlay uses black alpha (`bg-black/50` to `bg-black/80`)
- Enter/exit animations are short and subtle:
  - Fade on backdrop
  - Slight scale + fade on panel (`duration-200`)

### Modal panel container

Standard mounted modal panel characteristics:

- `max-h-[90vh]`
- `w-full` with responsive max-width (`sm:max-w-3xl` for management modals)
- `rounded-2xl`
- `p-4 sm:p-8` (sometimes wider horizontal padding on large screens)
- `flex flex-col`
- `overflow-hidden`

Default visual style for management modals:

- `bg-primaryBg text-white border-2 border-faintWhite`

### Modal internal structure

Use a consistent 3-part layout:

1. **Header**
   - Prominent title (`text-2xl sm:text-4xl font-bold`)
   - Short explanatory description (`text-sm sm:text-lg text-white/60`)
2. **Body**
   - Scrollable when long: `overflow-y-auto no-scrollbar flex-1`
   - Internal groups commonly use `gap-8` with subsection titles
3. **Footer**
   - Top divider: `border-t border-white/10`
   - Left/back action if nested stack exists
   - Primary save/confirm action aligned as main emphasis

### Mobile/in-page detail dialogs

For lightweight in-page dialogs (e.g., mobile dashboard detail view), use:

- `rounded-lg`
- subtle border (`border-white/15`)
- dark surface (`bg-backgroundBlack`)
- capped height with scroll (`max-h-[90vh] overflow-y-auto`)

## Responsive Behavior Expectations

- Base-first mobile layout, then expand at `sm`, `md`, and `lg`
- Action rows often collapse to vertical stacks on small screens
- Dense detail panes move into modal/dialog patterns on mobile
- Keep horizontal overflow avoided in shell containers (`min-w-0`, `overflow-x-hidden`)

## State and Feedback Patterns

- Hover feedback is lightweight and mostly color/border based
- Loading/processing states keep context visible (spinners/label swaps) instead of hard context switches
- Empty states are informative but brief; they should preserve the same visual container language as populated content

## Implementation Checklist for New Dashboard Work

When building a new dashboard page or popup, verify:

- Uses dark tokenized surfaces (`primaryBg`/`darkerBg`/`lighterBg`) and white text hierarchy
- Reuses spacing rhythm (`px-4 sm:px-6 lg:px-8`, `gap-*`, padded cards)
- Uses the standard input/select/button styles and focus states
- Preserves responsive stack-to-row behavior for headers/actions
- Follows modal 3-part structure (header/body/footer) with scroll-safe body
- Applies subtle borders and alpha text for hierarchy instead of introducing new visual systems

## Non-goals for This Guide

- Capturing temporary experiments or one-off page-level styling
- Defining brand-new token names
- Replacing component-level UX decisions where behavior differs by product need

Use this guide as the default baseline. If a new style is necessary, prefer first adding/reusing a shared token or component pattern so consistency improves over time.
