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
## 2026-06-02 - OS-Specific Keyboard Shortcut Hints and Hydration
**Learning:** When displaying OS-specific UI elements or accessibility attributes (e.g., keyboard shortcut hints and `aria-keyshortcuts` derived from `navigator.platform`), relying solely on client-side detection during the initial render causes Next.js Server-Side Rendering (SSR) hydration mismatches.
**Action:** Initialize state with a default value (e.g., `mounted=false`, `isMac=false`) and dynamically update it inside a `useEffect` hook to ensure consistent initial rendering between server and client, conditionally rendering the OS-specific hints only after the component has mounted.
