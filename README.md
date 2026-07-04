# 🩸 NEON HORDE

> You are the last unit online. Rogue machines pour in from the dark — **they
> never stop coming**. Move, dash, and let your weapons auto-fire. Survive every
> wave, level up, and see how deep the horde goes.

A 3D **wave-survivor** (think *Vampire Survivors*, in true 3D) with **infinite,
procedurally-escalating levels**. Built with **three.js** and wrapped as a native
Android APK with **Capacitor**. Every 3D character is a free, open-source rigged
model; every sound is synthesized live in the browser.

![menu](docs/screenshots/menu.png)

## The idea

An endless neon arena. You pilot a combat robot; the horde is everything else.

- **Auto-combat.** You only move and **dash** — your weapons fire on their own,
  auto-targeting the nearest foe. Perfect for touch.
- **Infinite waves.** A wave director spawns foes continuously and escalates
  *forever*: more enemies, tougher types, higher stats. There is no "last level."
- **Level up → choose an upgrade.** Kills drop XP that streams to you. Fill the
  bar, the game pauses, and you pick 1 of 3 upgrades — a **new weapon**, a
  **weapon level-up**, or a **passive stat**.
- **Boss every 5th wave.** A giant golden **OVERSEER** crashes the party, showers
  XP and a heal when it falls.
- **The arena re-skins** every few waves (Grid Zero → Crimson → Toxic → Void Gold
  → Ultra), so the endless run keeps changing colour.

![gameplay](docs/screenshots/gameplay.png)

## The horde

Eight rigged/animated open-source models, colour-graded into a neon horde:

![enemies](docs/screenshots/enemies.png)

| Foe | Model | Behaviour |
|-----|-------|-----------|
| **Spark** | Fox | Fast, fragile swarmer — comes in packs |
| **Drone** | Robot | Basic all-rounder |
| **Sentinel** | Xbot | Tougher humanoid |
| **Wisp** | Parrot / Flamingo / Stork | Flying harasser (random bird each spawn) |
| **Brute** | Soldier | Slow tank, hits hard |
| **Charger** | Horse | Gallops, then **lunges** at you |
| **OVERSEER** | Robot (huge) | Boss — every 5th wave |

## Weapons & upgrades

Start with the **Plasma Bolt**; unlock more as you level:

- ⚡ **Plasma Bolt** — auto-fires at the nearest foe (+bolts at higher levels)
- 🛡️ **Orbit Shield** — energy orbs circle you, shredding on contact
- ❄️ **Frost Nova** — pulses a freezing ring that damages and slows
- 🔗 **Chain Lightning** — zaps a foe and arcs to others nearby
- 💥 **Plasma Mortar** — lobs a shell that explodes in a blast radius

Plus passives: Overclock (damage), Coolant (fire rate), Servo Boost (speed),
Plating (max HP), Nanobots (regen), Magnet Core (pickup range), XP Siphon.

![level up](docs/screenshots/levelup.png)

## Controls

| | Touch | Keyboard |
|--|-------|----------|
| Move | Left joystick | WASD / Arrows |
| Dash | DASH button | Space / Shift |
| Pick upgrade | Tap a card | 1 / 2 / 3 |

## Tech

- **[three.js](https://threejs.org)** — WebGL 3D, GLTF loading, skeletal **and**
  morph-target animation (humanoids are rigged; the birds/horse animate via morphs).
- **Pooled everything** — particles, rings, lightning beams, projectiles and XP
  orbs all reuse fixed pools; no per-hit allocation. Enemies use a capped pool
  with lightweight separation so the horde spreads instead of stacking.
- **Procedural arena** — neon grid, boundary ring, pillars, drifting motes and a
  player-following light, all re-skinnable per biome.
- **Web Audio API** — every SFX (shots, hits, kills, level-up, boss, game-over) is
  synthesized at runtime. No audio files.
- **[Capacitor](https://capacitorjs.com)** — wraps the web build into an Android APK.
- **[esbuild](https://esbuild.github.io)** — bundles the game to a single JS file.

## 3D assets

All models are free and open-source — from the **three.js examples** and the
**Khronos glTF Sample Models** (CC0 / permissive). Full attribution in
**[CREDITS.md](CREDITS.md)**.

## Building it yourself

Prerequisites: Node 20+. For the APK also: JDK 17+, Android SDK (platform 35).

```bash
npm install               # deps: three, capacitor, esbuild
npm run build             # bundle the game -> www/bundle.js
# play it: open www/index.html via any static server

# Android APK:
npx cap sync android      # copy web build into the Android project
cd android && ./gradlew assembleDebug
# -> app/build/outputs/apk/debug/app-debug.apk
```

### Project layout

```
src/            game source (ES modules, bundled by esbuild)
  main.js         bootstrap: scene, camera, states, main loop, scoring
  config.js       all tunables + enemy/weapon/upgrade/biome definitions
  arena.js        procedural neon arena, lighting, biome re-skin
  player.js       player controller (move, dash, animation, stats)
  enemies.js      enemy pool: spawn, AI (walk/fly/charge), death, queries
  weapons.js      auto-firing weapon system + projectile pools
  waves.js        infinite wave director + difficulty scaling
  pickups.js      XP orbs (magnet homing) + health drops
  upgrades.js     level-up offer generation + effects
  effects.js      pooled particles, rings, lightning, screen shake
  audio.js        procedural Web Audio SFX
  ui.js           DOM HUD, touch/keyboard controls, level-up cards
  assets.js       GLTF loading + normalisation + instancing
www/            web build output + GLB models (packaged into the APK)
android/        Capacitor-generated native Android project
```

## Licence

Game code: MIT. 3D models: CC0 / permissive per **[CREDITS.md](CREDITS.md)**.
