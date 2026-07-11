---
name: verify
description: Build, launch, and drive Power Lab to verify a change at the browser surface.
---

# Verifying Power Lab

## Launch

`.claude/launch.json` defines the `power-lab` dev server (`npm run dev`, Vite, port 5173).
Start it with the Browser pane's `preview_start` tool (`name: "power-lab"`), then drive
`http://localhost:5173` in the returned tab.

## Flows worth driving

- **Design picker**: every design registered in `src/designs/index.ts` must appear as a
  button; selecting one must render without a blank screen.
- **New design checklist**: selecting a design that is missing from the `designSources`
  map in `src/components/AuditPanel.tsx` crashes the whole app (white page, an
  `<AuditPanel>` error in the console, no error boundary). Every new design needs a
  `?raw` import registered there.
- **Compute + solve**: read the power % from the main panel; click a "Solve for" button
  and check the solved value against a hand anchor from the design's test file.
- **Shareable URL**: cold-load `#design=<id>&<params>` (hash-only navigation does not
  remount — use `location.reload()` after setting the hash) and confirm the state
  restores.
- **Report**: the hidden print region at the bottom of the DOM holds the methods text,
  including the "exact settings:" reproducing URL — check it names the current design.
- **Failure path**: solve for a parameter at an unreachable target and confirm the
  "out of reach" message renders instead of a result.

## Gotchas

- The Browser pane `screenshot` action has been flaky here (30s timeouts) even while the
  page is healthy — verify via `read_page` / `get_page_text` / `javascript_tool` instead.
- No error boundary: any render throw blanks the entire app, and the console warning
  (`read_console_messages` without `onlyErrors`) is the only trace.
