# Palette's Journal

## 2026-02-02 - Accessible Shadcn Forms
**Learning:** Shadcn/ui form components (Input, SelectTrigger) often rely on placeholders which are not accessible labels. When a visible `<label>` is omitted for design reasons, `aria-label` passes through correctly to the underlying elements.
**Action:** Always verify "naked" inputs and selects in this design system have `aria-label` or `aria-labelledby`.

## 2026-10-18 - Actionable Empty States
**Learning:** Static empty states (text only) leave users stranded, especially when filters are applied.
**Action:** Enhance empty states with direct actions (e.g., "Clear Filters", "Refresh") using the `Alert` component's description area to house buttons.

## 2026-10-24 - Skip Links for Keyboard Navigation
**Learning:** Single-page applications with sticky headers often trap keyboard users or force repetitive tabbing. A "Skip to main content" link is a critical, invisible-until-needed pattern.
**Action:** Always ensure `layout.tsx` includes a skip link targeting the main content area (`<main id="main-content">`).

## 2026-02-05 - Skeleton Loading States
**Learning:** Replacing text-based loading states (e.g., "Loading analytics...") with layout-mimicking skeletons significantly improves perceived performance and visual continuity.
**Action:** When implementing dashboards or data-heavy views, always create a corresponding `<ComponentSkeleton />` that matches the component's layout structure.

## 2026-10-25 - Context for External Links & Focus Styles
**Learning:** Links opening in new tabs (`target="_blank"`) lack context for screen readers, and custom components often miss focus styles.
**Action:** Add `<span className="sr-only">(opens in new tab)</span>` inside the link and ensure `focus-visible` styles are applied, especially when `outline` is removed.

## 2026-10-26 - Clearable Search Inputs
**Learning:** Search inputs without a quick reset mechanism force users to manually delete text, which is tedious on mobile.
**Action:** Always include a conditional "Clear" button (X icon) inside the input wrapper when text is present, ensuring `aria-label` is set for screen readers.

## 2025-04-03 - Added Search Keyboard Shortcut and Handled SSR Hydration Mismatches
**Learning:** When conditionally rendering OS-specific UI elements (like `<kbd>⌘K</kbd>` vs `<kbd>Ctrl K</kbd>` shortcuts using `navigator.platform`), the initial server-side render does not have access to the client's `navigator` object. This causes a React hydration mismatch if the server renders one thing and the client immediately renders another based on the OS.
**Action:** Use an `isMounted` state pattern (delaying rendering until `useEffect` sets `isMounted` to true) for OS-specific UI hints. Also apply this to accessibility attributes like `aria-keyshortcuts` to ensure the correct OS modifier (e.g., `Meta+K` vs `Control+K`) is dynamically set and announced by screen readers without hydration errors. Explicit `typeof window !== 'undefined'` checks are redundant when placed inside `useEffect` or conditionally rendered with `isMounted`.
