# NHIC & ZED — Interactive 3D Sculptural Milestone Experience

A minimalist interactive 3D milestone experience built with **Next.js (App Router)**, **Three.js (WebGL PBR + Custom Craftsmanship & Evolution Shaders)**, **120Hz Hollow-Ring Rigid-Body Physics**, **TypeScript**, and **Tailwind CSS**, calibrated strictly to **`Asia/Manila` (`UTC+08:00`)**.

---

## Core Architecture

- **Solid Hollow-Ring Rigid-Body Physics & Smooth Drag ([`src/lib/sculpture-physics.ts`](./src/lib/sculpture-physics.ts)):**
  - Models both curved rings as closed 36-segment solid 3D capsule chains (never filling the hollow center) with 120Hz fixed-timestep narrow-phase segment-segment clearance enforcement and symmetric dihedral projection—guaranteeing zero surface penetration across ambient suspension, rapid dragging, and all 15 evolution styles.
  - Coordinated single-owner interaction state machine (`ambient`, `grabbed`, `dragging`, `released`, `evolution-prep`, `evolving`, `celebration`, `replay-rewind`, `returning-to-ambient`) with quaternion SLERP, progressive hydraulic rotational resistance, bounded inertial momentum, and zero boundary shaking.
- **Extensible 64-Edition Catalog + Indefinite Perceptual Generator ([`src/editions/catalog.ts`](./src/editions/catalog.ts)):**
  - 64 curated luxury material editions across Obsidian Chrome, Black Titanium, Graphite Platinum, Liquid Silver, Champagne & Imperial Gold, Brass, Bronze, Copper, Rose Platinum, Ruby/Garnet/Burgundy, Emerald/Malachite/Jade, Sapphire/Cobalt/Aquamarine, Amethyst/Quartz, Pearl/Opalescent/Iridescent, Meteorite, Carbon, Damascus, and Diamond Crystal.
  - Beyond the curated collection, synthesizes deterministic new editions indefinitely with a **CIELAB ΔE perceptual distance guard** ensuring consecutive months and consecutive years stay visibly distinct.
  - Upgrades micro-surface craftsmanship per edition (`brushed-anisotropic`, `machined-grooves`, `damascus-folded`, `engraved-fluting`, `crystalline-facet`, `carbon-weave`, `hammered-meteorite`, `mirror-liquid`), recessed metallic inlays, and a sovereign third inner ring on October 3 Anniversaries.
- **6-Phase Cinematic Evolution & 15 Unique Styles ([`src/editions/evolution-choreography.ts`](./src/editions/evolution-choreography.ts) & [`src/editions/pbr-evolution-shader.ts`](./src/editions/pbr-evolution-shader.ts)):**
  - Awakening → Energy Accumulation → Material Breakdown (with orbital metallic embers/shards) → Evolution & Reconstruction → Transformation Impact (isolated cinematic camera shake, 3D shockwave ring, directional light burst, subtle Web Audio chime) → Final Reveal.
- **Full `Celebrate Again` Reverse-Evolution Replay ([`src/components/timepiece/MilestoneExperience.tsx`](./src/components/timepiece/MilestoneExperience.tsx)):**
  - Smoothly rewinds the sculpture back to the previous month's exact material edition, pauses in anticipation, replays the full 6-phase evolution from previous → current edition, and launches the associated celebration module without mutating milestone dates, counters, or countdown state.

---

## Running Locally & Dev Studio

```powershell
npm.cmd run dev
```

- Press **`Shift + E`** (or open `http://localhost:3000/?studio=1`) while running locally in development to preview all **64 curated editions**, all **15 evolution styles**, and the full **`Celebrate Again` rewind → evolve** pipeline without affecting the production UI.
- Run automated tests: `npm.cmd test` (`18` tests verifying `Asia/Manila` timezone transitions, hollow-ring zero-penetration collision physics, drag stability, 64 editions, procedural ΔE distinctness, and all 15 evolution choreographies).
