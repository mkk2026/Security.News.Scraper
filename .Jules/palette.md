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

## 2026-10-27 - Keyboard Shortcut Hints and Focus States
**Learning:** Visual elements overlaying input fields (like shortcut hints) must use `pointer-events-none` and absolute positioning to allow clicks to focus the underlying input. Also, interactive elements with keyboard shortcuts must dynamically set the `aria-keyshortcuts` attribute based on the OS modifier (e.g., `Meta+K` vs `Control+K` using `navigator.platform`) instead of being hardcoded, to correctly announce the shortcut to assistive technology. Furthermore, conditionally rendering these OS-specific visual hints should use an `isMounted` state pattern to prevent Server-Side Rendering (SSR) hydration mismatches.
**Action:** Always use `pointer-events-none` on visual input overlays, dynamically compute and apply `aria-keyshortcuts` for screen readers based on OS, and utilize the `isMounted` pattern for OS-specific conditional rendering.
