---
name: lumina-design-system
description: Visual design tokens, frosted glass components, custom form controls, scrollbars, dialogs, and accessibility rules for Lumina Tab.
---

# Lumina Design System & UI/UX Skill

## Authoritative Files
- `styles.css` (`:root` tokens and shared component rules)
- `engine.css` (aligned tokens for 3D Wallpaper Engine)
- `js/ui-dialog.js` (`uiConfirm`, `uiAlert`, `uiPrompt`)
- `js/settings-ui.js` (declarative settings schema & info-tooltip popovers)
- `js/app.js` (`createGlassSelect`, `wallEditorDialog`, `presetUndoToast`)

## Design Tokens
Reuse `:root` tokens: `--surface`, `--surface-hover`, `--stroke`, `--stroke-strong`, `--glass`, `--glass-strong`, `--text`, `--muted`, `--accent`, `--focus-ring`, `--danger`, `--radius-sm/md/lg/xl`, `--scrollbar-thumb`, `--scrollbar-track`, `--ease`.

## Prohibited Patterns
- Do not render browser-default `<select>` dropdowns in Lumina UI — use `createGlassSelect()`.
- Do not ship unstyled native checkboxes in new settings/editor panels — use `.toggle` or `.lum-check`.
- Do not suppress `:focus-visible` outlines without a high-contrast replacement (≥3:1).
- Do not add `scrollbar-width` rules without aligning thumb/track to `--scrollbar-thumb` / `--scrollbar-track` and keeping `@supports not (scrollbar-color: auto)` WebKit fallbacks.
- Do not add unescaped `innerHTML` with user-controlled strings; always assign via `.textContent`.
- Never reintroduce `Chill picks`, `Work picks`, or `Popular apps` headings; keep app categories cleanly separate from Lumina modes.
- Keep Settings supplementary descriptions inside the shared `ⓘ` popover (`info: true` in `js/settings-ui.js`) while leaving essential instructions and warnings visible.
- Maintain clear button hierarchy in Settings → Widgets: one primary action (`Save current`), clear secondary (`+ Add widget`, `Apply`, `Rename`), and unmistakable destructive (`Delete`).
- Always give swatch rows (`.cc-row`), thumbnail grids (`.wall-grid`), and scrollable pill strips internal padding ≥4–6px so box-shadow selection rings and `:focus-visible` outlines on first and last items are never clipped by `overflow`.
- Never add permanent decorative `::after` dots on labels that can wrap onto a second line or impersonate unread indicators.
- In confirmation dialogs with 3 actions (Cancel, additive, destructive), keep Cancel separated on the left and pair the additive/destructive actions cleanly on the right (stacking cleanly on narrow screens).

## Verification Checklist
- [ ] Dialogs use native `<dialog>` + `showModal()` + `overscroll-behavior: contain`.
- [ ] Controls wrap/reflow cleanly on narrow viewports (≤780px and ≤380px settings width).
- [ ] Reduced motion respected via `@media (prefers-reduced-motion: reduce)`.
