# Design

## Branding identity

- **Product name:** Finote.
- **Personality:** Calm, helpful, focused, and approachable for learning.
- **Existing assets:** `public/Finote.png`, `public/Finnie.png`, `public/FinnieDark.svg`, and `public/FinnieLight.svg`; the client also has its own public brand assets.
- Reuse supplied assets and existing UI patterns rather than introducing a new logo, icon style, or brand voice without design approval.

## Theme

The interface supports light and dark modes. The selected theme is persisted in browser storage; theme initialization and preference handling live in the client theme context. New UI should remain legible and usable in both modes and must not assume a single hard-coded background.

## Colors

The Notes workspace defines a clear palette in `client/src/components/theme/Styling.jsx`:

| Token | Light | Dark |
| --- | --- | --- |
| Background | `#F4F1EA` | `#141311` |
| Surface | `#FFFFFF` | `#1A1816` |
| Secondary surface | `#F0EDE6` | `#221F1C` |
| Border | `#D5D0C6` | `#3A362F` |
| Primary text | `#26231F` | `#F2EEE6` |
| Body text | `#49453F` | `#D9D4CA` |
| Muted text | `#68635B` | `#A8A297` |
| Accent | `#28663E` | `#9CC9A8` |

Other parts of the app still use distinct blue, indigo, and neutral utility colors. Treat the values above as existing Notes design tokens, not a fully centralized application-wide palette. Prefer existing theme helpers and component conventions when working outside Notes.

## Typography

- **Figtree:** primary interface text (loaded by `client/src/index.css`).
- **Cormorant Garamond:** available display/serif typeface.
- **Fraunces:** used for selected note headings.
- Use a clear heading hierarchy and readable line lengths. Keep body text at a comfortable size and preserve responsive type changes already used by the page.
- Use system monospace stacks for code, not for general interface text.

## Spacing and layout

- Follow the existing Tailwind spacing utilities and the layout patterns in the relevant page or feature.
- Use consistent padding, gaps, and alignment within a component; avoid introducing one-off spacing values when a shared utility already fits.
- Preserve responsive behavior, including narrow-screen navigation and content overflow handling.
- There is no single documented, app-wide spacing-token scale. Do not claim arbitrary values are a formal design system.

## Animations and feedback

- Keep movement brief and functional: communicate state changes, progress, and interactive feedback.
- Use existing Motion and CSS animation patterns where appropriate.
- Respect `prefers-reduced-motion`; existing styles disable or reduce some transitions and animations for users who request reduced motion.
- Use the app's established loading, toast, empty-state, and error patterns rather than silently dropping feedback.

## Accessibility

- Use semantic HTML and accessible names for controls, inputs, and icon-only buttons.
- Ensure all interactive flows work with a keyboard and provide a visible focus indicator.
- Maintain sufficient text and control contrast in light and dark modes.
- Associate labels and validation messages with form fields; communicate errors in text, not color alone.
- Keep focus behavior predictable in dialogs and route transitions.
- Respect reduced-motion preferences and support zoom/reflow on small screens.
- Check assistive-technology output when adding complex controls. Accessibility is an implementation requirement; it should be verified during feature testing, not assumed from the palette alone.
