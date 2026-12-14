# FireflyCtrl Web v2.0.1 — Browser-Based RGB Keyboard Customization Studio

**FireflyCtrl Web** is a 100% client-side, zero-backend RGB keyboard customization studio built for the **Cosmic Byte Firefly CB-GK-37** (Holtek USB HID `04D9:A1CD`, verified firmware `0x0401`) using the **WebHID API**, React, TypeScript, Vite, Tailwind CSS, Framer Motion, and IndexedDB.

## Key Studio Features

- **Guided LED Calibration Wizard**: Three flexible workflows—**Auto-Step Hardware Sweep** (pulses LEDs `0..127` and lets you press the lit physical key on your keyboard to auto-map it), **Key-by-Key Guided Walk** (`1..87`), and an **Opt-In Standard Holtek TKL Template** with single-key hardware Test Pulse and duplicate LED collision detection. Never silently guesses uncalibrated indices.
- **Interactive Keyboard Studio**: Accurate 87-key ANSI TKL GK-37 layout with Select, Brush, Flood Fill, Eyedropper, Eraser, Horizontal Symmetry Paint, Matrix Transforms (Flip H/V, Shift, Invert, Brightness scale), Quick Gaming Zones (`WASD`, `MOBA`, `FPS Core`, `Vim Nav`, `Perimeter`), Live Keypress Tester, and 2× PNG snapshot export.
- **Lighting & Animation Studios**: 5-mode Color Harmony Generator, 10 Gradient Presets, 50-step Undo/Redo (`Ctrl+Z`/`Ctrl+Y`), Onion Skinning, Auto-Tween, Ping-Pong loop builder, Animation JSON export/import, and 1-click **"To HW Wave"** palette extraction.
- **Beginner-Friendly UX & Power Shortcuts**: Interactive 4-step Onboarding Tour, `Ctrl+K` Command Palette, `?` Shortcuts Cheat Sheet, Staged vs. Last Applied HW diff preview, Night Mode / Lights Off quick toggles, drag-and-drop JSON import, Full Workspace Backup/Restore, UI Density (`Comfortable`/`Compact`), High-Contrast Legends, and Reduced Motion support.

## Verified Hardware Protocol (Ported from Python FireflyCtrl)

All HID packet logic lives in `src/hardware/` with zero UI dependencies and preserves exact byte parity with the verified Python implementation:

- **Target Device**: Vendor ID `0x04D9`, Product ID `0xA1CD` (WebHID requests **only** this device and its vendor-defined usage pages `0xFF01` and `0xFF02`).
- **0x80 Hello / Firmware Probe**: Read-only 8-byte feature report (`80 00 00 00 00 55 AA 00`) decoding firmware version (`0x0401`).
- **0x30 7-Slot Palette Table**: 8-byte feature start + 64-byte output report containing seven 6-bit RGB (`0..63`) slots.
- **0x08 Hardware Mode Command**: `08 MM BB SS DD CC C4 3B` supporting all 12 verified firmware-native modes (`static`, `breathe`, `fade`, `reactive`, `little_stars`, `laser`, `wave`, `neon`, `raindrop`, `ripple`, `wave_diagonal`, `swirl`).
- **0x12 + 0x33 Per-Key Static Upload**: 4 × 128-byte pages (flags `0x10`, R6, G6, B6) sent in 64-byte output chunks, followed by mode `0x33`.
- **FlashGuard Safety**: Enforces a `2.0s` minimum write cooldown, `60 writes/hr` rolling cap, deterministic state-hash deduplication, and zero USB writes during local preview or animation playback.
- **Hardware Verification Notice**: Automated tests verify packet bytes, FlashGuard limits, LED mapping, and UI flows against `SimulatedFireflyDevice`. Real-hardware WebHID functionality must be validated on a physical CB-GK-37 in a Chromium browser.

## Browser & OS Requirements

- **Supported Browsers**: Google Chrome, Microsoft Edge, Brave, or Opera (Desktop, over HTTPS or `localhost`).
- **Linux (`udev` permission)**: Copy directly from the Device Modal or run:
  ```bash
  echo 'SUBSYSTEM=="hidraw", ATTRS{idVendor}=="04d9", ATTRS{idProduct}=="a1cd", MODE="0666", TAG+="uaccess"' | sudo tee /etc/udev/rules.d/99-cosmic-byte-firefly.rules
  sudo udevadm control --reload-rules && sudo udevadm trigger
  ```
  Unplug and replug the keyboard after applying the rule.

## Local Development & Testing

```bash
npm install
npm test        # Run Vitest unit & integration test suite
npm run dev     # Start local Vite dev server
npm run build   # Type-check and build production bundle in dist/
```

## GitHub Pages Deployment

1. Push this repository to GitHub (default branch `main`).
2. In your repository **Settings → Pages**, set **Source** to **GitHub Actions**.
3. The included `.github/workflows/deploy.yml` automatically runs tests, builds `dist/` with relative asset paths (`base: './'`), and publishes to your GitHub Pages URL.
