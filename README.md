# 🪿📈 Corporate Goose CEO

> You are a goose. You are also, somehow, the CEO. The Q3 earnings call is in 90
> seconds. **HONK** to terrify the interns, knock over everything that isn't
> bolted down, and pump **$GOOSE** to the moon. For the shareholders.

A low-poly 3D physics-comedy game for Android, built with **three.js** and
wrapped as a native APK with **Capacitor**. Every 3D model is a free,
open-source asset (CC0 / CC-BY) from [Poly Pizza](https://poly.pizza).

![gameplay](docs/screenshots/gameplay.png)

## The idea

Open-plan tech office. You waddle around as a goose in a power tie's spiritual
equivalent, and cause maximum corporate chaos before the board meeting timer
runs out:

- **HONK** unleashes a shockwave — nearby interns flee in terror or get bowled
  over, and coffee mugs, monitors, staplers, plants, printers and water coolers
  go flying.
- Every bit of mayhem pumps the **$GOOSE** stock price. Chain chaos fast for a
  **DISRUPTING ×N** combo multiplier.
- When the earnings call hits, your final valuation earns a rating — from
  **📉 BANKRUPT** to **🦄 UNICORN**.

![chaos](docs/screenshots/chaos.png)

## Controls

| | Touch | Keyboard |
|--|-------|----------|
| Move | Left joystick | WASD / Arrows |
| Honk | Big HONK button | Space |

## Tech

- **[three.js](https://threejs.org)** — WebGL 3D rendering, GLTF model loading,
  skeletal animation (the interns are fully rigged and animate: idle → run →
  collapse).
- **Custom lightweight physics** — props tumble, interns ragdoll, all with
  simple integrate-and-bounce bodies (no heavy physics engine).
- **Web Audio API** — the honk and every other sound effect is synthesised
  procedurally at runtime. No audio files.
- **[Capacitor](https://capacitorjs.com)** — wraps the web build into a native
  Android APK.
- **[esbuild](https://esbuild.github.io)** — bundles the game into a single JS file.

## 3D assets

All models are open-source, sourced from [Poly Pizza](https://poly.pizza).
Highlights: the **goose** (Poly by Google, CC-BY), the **Business Man** interns
(Quaternius, CC0, rigged with 24 animations), and the **desk** (Kenney, CC0).
Full attribution in **[CREDITS.md](CREDITS.md)**.

## Building it yourself

Prerequisites: Node 20+, JDK 21, Android SDK (platform 35, build-tools 35).

```bash
npm install               # deps: three, capacitor, esbuild
npm run build             # bundle the game -> www/bundle.js
npx cap sync android      # copy web build into the Android project
cd android
gradle assembleDebug      # -> app/build/outputs/apk/debug/app-debug.apk
```

Install the resulting `app-debug.apk` on any Android device (enable "install
from unknown sources").

### Project layout

```
src/            game source (ES modules, bundled by esbuild)
  main.js         scene, camera, game loop, scoring, states
  world.js        office, props, interns, physics, interactions
  goose.js        goose controller (waddle + honk animation)
  assets.js       GLTF loading + model normalisation
  audio.js        procedural Web Audio sound
  ui.js           DOM HUD + touch/keyboard controls
www/            web build output + GLB models (packaged into the APK)
android/        Capacitor-generated native Android project
```

## Licence

Game code: MIT. 3D models: CC0 / CC-BY per **[CREDITS.md](CREDITS.md)**.
