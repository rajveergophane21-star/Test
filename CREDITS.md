# Credits — Neon Horde

Neon Horde is built entirely from **free, open-source 3D models** and
**procedurally-synthesized audio**. Huge thanks to the creators below.

## 3D Models

All characters come from two well-known open-source collections: the
**[three.js examples](https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf)**
and the **[Khronos glTF Sample Models](https://github.com/KhronosGroup/glTF-Sample-Models)**.

| In-game | Model | Source | Author(s) | Licence |
|---------|-------|--------|-----------|---------|
| Player / Drone / **OVERSEER** boss | RobotExpressive | three.js examples | Tomás Laulhé, modified by Don McCurdy | CC0 |
| Spark | Fox | Khronos glTF Sample Models | Model: PixelMannen (CC0); rig & animation: Tom Kranis (CC-BY 4.0) | CC0 / CC-BY 4.0 |
| Sentinel | Xbot | three.js examples | Adobe [Mixamo](https://www.mixamo.com) | Mixamo licence |
| Brute | Soldier | three.js examples | Adobe [Mixamo](https://www.mixamo.com) | Mixamo licence |
| Charger | Horse | three.js examples | mirada for Google (*ROME / 3 Dreams of Black*) | Free for use in three.js examples |
| Wisp | Parrot / Flamingo / Stork | three.js examples | mirada for Google (*ROME / 3 Dreams of Black*) | Free for use in three.js examples |

### Attribution notes

- **Fox** — the CC-BY 4.0 animation rig by *Tom Kranis* is credited here as
  required; the base model by *PixelMannen* is CC0.
- **RobotExpressive** — CC0 by *Tomás Laulhé*, modified by *Don McCurdy*.
- **Horse, Parrot, Flamingo, Stork** — the classic morph-target models by
  *mirada* (Google, *3 Dreams of Black*), distributed with three.js examples.
- **Soldier, Xbot** — Adobe Mixamo characters, distributed with three.js examples.

All models were used as-is (re-scaled, and re-coloured via material tint/emissive
at runtime). No model geometry was modified.

## Audio

Every sound effect — shots, hits, kills, XP pickups, level-up, boss roar, hurt,
dash, game-over — is **synthesized live at runtime with the Web Audio API**. There
are no audio files and no audio licensing concerns.

## Engine & tooling

- **[three.js](https://threejs.org)** (MIT) — 3D rendering & animation
- **[Capacitor](https://capacitorjs.com)** (MIT) — native Android wrapper
- **[esbuild](https://esbuild.github.io)** (MIT) — bundler
