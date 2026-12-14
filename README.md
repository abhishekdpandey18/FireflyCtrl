# FireflyCtrl Web v2.4.0 — Browser-Based RGB Keyboard Customization Studio

**FireflyCtrl Web** is a 100% client-side, zero-backend RGB keyboard customization studio built for the **Cosmic Byte Firefly CB-GK-37** (Holtek USB HID `04D9:A1CD`, verified firmware `0x0401`). It runs entirely in Chromium browsers via the **WebHID API** with React, TypeScript, Vite, Tailwind CSS, Framer Motion, and IndexedDB—no Python, no desktop installer, no API keys, and no cloud backend required.

---

## Key Capabilities

- **Zero-Scroll 16:9 Studio Layout**: Every page fits cleanly in a single desktop viewport with a **resizable live keyboard preview dock** (`110px–340px`, drag handle + `S / M / L / XL` presets, persisted in IndexedDB).
- **Live Animated Mini-Keyboard Cards**: Every saved Theme/Profile and Effects Library template renders a real-time animated 87-key GK-37 miniature preview on a shared throttled animation clock.
- **Interactive Keyboard Studio**: Accurate 87-key ANSI TKL GK-37 physical layout (`18.25u × 6.25u`) with Select, Brush, Flood Fill, Eyedropper, Eraser, Horizontal Mirror Paint, Matrix Transforms (Flip H/V, Shift, Invert, Hue/Saturation shift), Gaming Zones (`WASD`, `MOBA`, `FPS Core`, `Vim Nav`, `Perimeter`), Live Keypress Tester, and 2× PNG snapshot export.
- **Smart Auto-Calibration Studio**: 4-tab calibration workflow with Hardware Sweep (press the lit physical key to map), Smart Row-Stride Auto-Predict, live 87-key status map, hands-free sweep timer, blank-index skip memory, collision auto-resolver, and opt-in Standard Holtek TKL template.
- **Lighting & Animation Studios**: Colour wheel, HEX/RGB inputs, 5-mode Harmony Generator, 10 Gradient Presets, 22 procedural animation templates, all 12 verified GK-37 MCU-native modes, 50-step Undo/Redo (`Ctrl+Z`/`Ctrl+Y`), Onion Skinning, Auto-Tween, Ping-Pong loop builder, and 1-click **"Send to HW MCU"** palette extraction.
- **Pro Workflow Tools**: **A/B Lighting Compare Slot** in TopBar, global **Quick Brightness** slider, live **5V USB LED Power Draw Estimator** (`mA`), 1-click **Load & Apply** on profiles, `Ctrl+K` Command Palette, `?` Shortcuts overlay, `Alt+1–7` tab hotkeys, and full JSON workspace backup/restore.

---

## Verified Hardware Protocol (Ported from Python FireflyCtrl)

All HID packet logic lives in `src/hardware/` with zero UI dependencies and preserves byte-for-byte parity with the verified Python implementation:

| Command | Report Type | Payload / Behavior |
| :--- | :--- | :--- |
| `0x80` Hello / Probe | 8B Feature (`0x00`) | `80 00 00 00 00 55 AA 00` → verifies firmware `0x0401` |
| `0x30` Palette Table | 8B Feature + 64B Output | Uploads 7-slot 6-bit RGB (`0..63`) hardware palette |
| `0x08` Hardware Mode | 8B Feature (`0x00`) | `08 MM BB SS DD CC C4 3B` (all 12 verified MCU modes; `swirl` forces `DD=0`) |
| `0x12` + `0x33` Per-Key | 4 × 128B Output + Mode | Flags `0x10`, R6, G6, B6 pages → switches to mode `0x33` (Per-Key Static) |

- **Target Device**: Vendor ID `0x04D9`, Product ID `0xA1CD`, Control Interface `0xFF01`, Status Interface `0xFF02`.
- **FlashGuard Safety**: Protects MCU flash with `2.0s` cooldown, `60 writes/hr` cap, and deterministic state-hash deduplication. Simulator writes and Calibration test pulses never consume hardware flash quota, and power users can toggle **Unlimited Writes** in **Settings → FlashGuard**.
- **Hardware Verification Note**: Automated Vitest suites verify HID packet bytes, FlashGuard, LED mapping, storage, and animations against `SimulatedFireflyDevice`. Physical USB HID behavior must be verified directly on a real CB-GK-37 keyboard.

---

## Version History (Changelog)

### `v2.3.0` — Dedicated Static Lighting Design Studio (50 Curated Templates)
- **Dedicated `Static Studio` Workspace (`Alt+2`)**: Added a dedicated primary sidebar section separate from Animation Studio with a zero-scroll 16:9 3-pane layout (Categories & Filters left, Miniature-Keyboard Gallery center, Multi-Colour Palette / Single-Colour Editor right, and pinned resizable GK-37 preview on top).
- **Data-Driven 50-Template Static Design Engine (`src/effects/staticTemplates.ts`)**: Built 50 genuinely distinct GK-37 per-key templates across **Minimal (8)**, **Gaming (10)**, **Gradients (10)**, **Aesthetic (10)**, and **Advanced (12)**—strictly using verified 87-key physical geometry.
- **Static Miniature Keyboard Previews**: Every template card renders an accurate, static, watermark-free miniature GK-37 preview with live hover-preview on the main keyboard, ★ favourites, and 1-click **Apply**.
- **Global Palette & Single-Colour Editors**: Replace Primary/Secondary/Accent palette slots live (recoloring all assigned keys automatically), rotate/reverse/randomize palettes, switch gradient directions (`Horiz / Vert / Diag / Radial`), adjust saturation/brightness, paint individual keys (Brush, Fill, Eyedropper, Eraser, Select), apply single colours to the entire board/selection/rows/groups/zones, and save/duplicate/import/export custom designs in IndexedDB without overwriting built-in templates.

### `v2.2.0` — Hardware Per-Key Pacing, LED Color Calibration & 60 Static Templates
- **Fixed Partial-Row Per-Key Uploads (`0x12`)**: Increased WebHID inter-packet pacing (`25ms` after feature reports, `30ms` after 64-byte output reports) so the Holtek MCU reliably latches **both** `0..63` (top 4 rows) and `64..127` (bottom 2 rows) on every `0x12` page without dropping the first 64-byte chunk.
- **Hardware LED Color Calibration (`γ2.2` / `Vivid γ2.6` / `Raw`)**: Added perceptual sRGB-to-linear SMD LED gamma correction + green-die balance in **Settings → FlashGuard / LED Color Calibration** so screen purples, oranges, cyans, and blues render rich and saturated on physical GK-37 LEDs instead of washed-out pastel white.
- **60 Full-Keyboard Static Per-Key Art Templates**: Expanded Per-Key Art Templates from `36` to **`60`** full-board designs with live 3-color gradient preview bars on every template button.
- **MCU Mode Reliability & Diagnostics**:
  - Enforced `resolveModeDirection` (`DIRECTIONAL_MODE_IDS`: `wave`, `wave_diagonal`, `laser`, `raindrop`) so non-directional modes (`reactive`, `little_stars`, `breathe`, `ripple`, etc.) always receive `DD=0`.
  - Cleared stale FlashGuard dedupe hash on `connect()`/`reconnect()` when no unsolicited `0x04` status report is received.
  - Prevented solid-color presets from overwriting rainbow palette slots `0..5` and restored visible brightness automatically when switching to animated modes.
  - Added live **`0x04` Status (`MM BB SS DD CC`)** readout and **1-click Test All 128 LEDs (`0..127`)** diagnostic button in **Device Connection & Diagnostics** to verify all 6 physical rows immediately.

### `v2.1.0` — Pro Matte-Obsidian UI Overhaul & Power Telemetry
- **Design System & Surface Polish**: Upgraded global matte-obsidian surface hierarchy with specular hairline borders, subtle depth shadows, custom precision range sliders, tabular numerals (`tabular-nums`) for all live counters, and unified segmented controls.
- **Categorized Sidebar & Executive TopBar**: Grouped navigation (`Studio` / `Library` / `System`) with active left accent rail, hover `Alt+1–7` shortcut hints, page breadcrumbs, global **Quick Brightness** mini-slider, and **A/B Lighting Compare Slot** (`Pin A` / `A↔B` swap).
- **Live USB LED Power Draw Estimator**: Added real-time estimated `5V` USB current draw (`mA`) on the Dashboard based on active RGB channel intensity and brightness across all 87 keys.
- **1-Click Profile Apply & XL Preview**: Added `XL` (`330px`) preset to the resizable preview dock, 1-click **Apply** button alongside **Stage** on every Profile card, and clickable Footer/Sidebar FlashGuard telemetry badges.
- **Structured Changelog**: Added full release-by-release version history in `README.md`.

### `v2.0.3` — Resizable Preview, Animated Theme Thumbnails & Unlimited Writes
- **Resizable Live Keyboard Preview**: Added drag-to-resize bottom handle and `S / M / L` height presets (`110px–340px`, persisted in IndexedDB) across Dashboard, Keyboard Studio, Lighting Studio, and Animation Studio.
- **Live Animated Mini-Keyboard Previews**: Added shared-clock HTML5 Canvas 87-key miniature previews to every card in **Profiles & Themes** and **Effects Library** (rendering hardware modes, per-key layouts, and simulated animations live).
- **Unlimited Writes Mode**: Added **Unlimited Writes (Disable 60/hr Cap)** toggle in **Settings → FlashGuard** to remove hourly cap and cooldown lockouts while preserving duplicate-write deduplication.

### `v2.0.2` — FlashGuard Simulator & Calibration Fix
- Fixed Simulator mode and LED Calibration single-LED test pulses counting against the physical `60/hr` FlashGuard cap and persisting to IndexedDB.
- Added 1-click **Reset Write Counter** button in **Settings → FlashGuard** alongside **Reset Dedupe Hash**.

### `v2.0.1` — Clean Matte-Dark Refinement
- Removed verbose onboarding copy, beginner popups/banners by default, ambient neon glow bleed, and keyboard chassis text/watermarks for a cleaner professional aesthetic.
- Added single-file standalone interactive HTML preview build support.

### `v2.0.0` — Smart Auto-Calibration Studio, 16:9 Zero-Scroll Layout & Power Tools
- Rebuilt all 7 studio pages into a zero-scroll 16:9 desktop viewport with a compact pinned keyboard preview.
- Upgraded Calibration Wizard into a 4-tab **Smart Auto-Calibration Studio** (Smart Row-Stride Auto-Predict, live 87-key status map, hands-free sweep timer, blank-index skip memory, collision auto-resolver).
- Expanded Animation Studio to 22 procedural animation templates + all 12 verified MCU-native modes.
- Hardened reliability with React `ErrorBoundary`, `3500ms` WebHID watchdog timeout + retry, autosaved staged drafts, Studio Health Check, hue/saturation shifts, layer copy/paste, tool hotkeys (`1–5`/`M`), Spacebar/Arrow animation controls, and `Alt+1–7` navigation.

### `v1.0.0` — Initial FireflyCtrl Web Release
- Ported verified Python `FireflyCtrl` Holtek `04D9:A1CD` WebHID protocol into TypeScript (`src/hardware/`).
- Built Dashboard, Interactive 87-key GK-37 Keyboard Studio, Lighting Studio, frame-based Animation Studio, Effects Library, IndexedDB Profile Manager, FlashGuard write protection, Simulated GK-37 device, Vitest test suite, and GitHub Pages CI/CD workflow.

---

## Browser & OS Setup

- **Supported Browsers**: Desktop Google Chrome, Microsoft Edge, Brave, or Opera over `HTTPS` or `localhost`.
- **Linux (`udev` rule for WebHID access)**:
  ```bash
  echo 'SUBSYSTEM=="hidraw", ATTRS{idVendor}=="04d9", ATTRS{idProduct}=="a1cd", MODE="0666", TAG+="uaccess"' | sudo tee /etc/udev/rules.d/99-cosmic-byte-firefly.rules
  sudo udevadm control --reload-rules && sudo udevadm trigger
  ```
  Unplug and replug your GK-37 after applying the rule.

## Local Development & Testing

```bash
npm install
npm test        # Run Vitest unit & integration suite (31 tests)
npm run dev     # Start local Vite dev server
npm run build   # Type-check (tsc) and build production dist/
```

## GitHub Pages Deployment

1. Push this repository to GitHub (`main` branch).
2. Go to **Repository Settings → Pages** and set **Source** to **GitHub Actions**.
3. The included `.github/workflows/deploy.yml` runs tests, builds `dist/` with relative paths (`base: './'`), and publishes automatically to your GitHub Pages URL.
