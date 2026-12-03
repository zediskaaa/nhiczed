# NHIC & ZED — Interactive 3D Kinetic & Monthly Evolution Sculpture

A minimalist interactive 3D milestone experience built with **Next.js (App Router)**, **Three.js (WebGL PBR + Custom GLSL Evolution Shaders)**, **TypeScript**, and **Tailwind CSS**, calibrated internally to **`Asia/Manila` (`UTC+08:00`)**.

---

## Core Architecture

- **Interactive 3D Kinetic Sculpture ([`src/components/three/IntertwinedRingsScene.tsx`](./src/components/three/IntertwinedRingsScene.tsx)):**
  - Continuous multi-axis orbital suspension and independent counter-harmonic ring motion.
  - Cursor-responsive parallax and directional specular reflections.
  - Mouse and touch **drag-to-inspect** with momentum, inertia, rotational soft-limits, and seamless return to ambient suspension.
  - Real `PCFSoftShadowMap` self-shadowing between interlocked components, dynamic floor contact shadows, and studio `PMREMGenerator` reflections.
- **Monthly Material Edition System ([`src/editions/catalog.ts`](./src/editions/catalog.ts)):**
  - 12 handcrafted luxury PBR archetypes (`Brushed Titanium`, `Obsidian Chrome`, `Pearl Platinum`, `Champagne Silver-Gold`, `Rose-Gold Titanium`, `Sapphire Titanium`, `Emerald Metal`, `Amethyst Titanium`, `Crimson Chrome`, `Smoked Bronze`, `Iridescent Titanium`, and `Sovereign Platinum & Diamond Crystal`).
  - Explicit `YYYY-MM` overrides in `EXPLICIT_MILESTONE_EDITIONS` plus a non-repeating quasi-random generator for future years.
  - **October 3 Annual Anniversary Edition** activates a sovereign third inner filigree crystal ring and dedicated grand choreography.
- **8 Modular 5-Phase Evolution Choreographies ([`src/editions/evolution-choreography.ts`](./src/editions/evolution-choreography.ts) & [`src/editions/pbr-evolution-shader.ts`](./src/editions/pbr-evolution-shader.ts)):**
  - `liquid-mercury`, `crystalline-growth`, `thermal-oxidation`, `dissolve-reconstruct`, `precision-assembly`, `iridescent-wave`, `obsidian-core-reveal`, and `sovereign-anniversary`.
  - Plays automatically at midnight on the 3rd (`Asia/Manila`) or once on a visitor's first visit to a new monthly edition without forcing replays on refresh, while keeping the newly evolved sculpture throughout the entire relationship month.
- **Modular Celebrations ([`src/celebrations/`](./src/celebrations/)):**
  - Exclusively triggered by the `Celebrate` button during the 24-hour celebration window (`12:00 AM` on the 3rd → `12:00 AM` on the 4th).

---

## Running Locally

```powershell
npm.cmd run dev
```

### Development-Only Preview Studio (Separate from Production UI)

While running locally in development (`npm.cmd run dev`):
- Press **`Shift + E`** (or open `http://localhost:3000/?studio=1`) to open the **Dev Sculpture Studio** and test any material edition or 5-phase evolution choreography on demand.
- URL preview flags:
  - `/?edition=obsidian-chrome&evolve=1` — Trigger live 5-phase evolution into a specific edition.
  - `/?edition=2026-10&evolve=1` — Trigger the October 3 Sovereign Anniversary 3-ring evolution.
  - `/?simulate=normal` / `/?simulate=pre-monthsary` / `/?simulate=pre-anniversary` / `/?simulate=pre-end` — Test `Asia/Manila` countdown mode transitions.
