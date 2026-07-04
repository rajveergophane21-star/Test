// Central tunables + data-driven definitions for Neon Horde.
import * as THREE from "three";

export const ARENA_R = 46;          // playfield radius (world units)
export const ENEMY_CAP = 70;        // max concurrent enemies (perf guard)
export const WAVE_SECONDS = 24;     // real seconds per wave before it escalates

// All GLB keys we load up front.
export const MODEL_KEYS = ["robot", "soldier", "fox", "xbot", "horse", "parrot", "flamingo", "stork"];

const col = (hex) => new THREE.Color(hex);

// ---------------------------------------------------------------------------
// ENEMY TYPES
//   model     : GLB key
//   anim      : move-animation clip name in that GLB
//   modelYaw  : rotation (rad) baked to make the asset face +Z (its "forward")
//   height    : target world height when instantiated
//   speed     : units/sec base move speed
//   hp,dmg,xp : base stats (scaled up per wave by the director)
//   tint      : multiplicative colour tint
//   emissive  : emissive colour (neon glow); emInt = intensity
//   fly       : hovers at `flyY`, ignores ground props
//   charge    : periodically lunges toward the player
//   minWave   : first wave this type may appear
//   weight    : relative spawn frequency once unlocked
// ---------------------------------------------------------------------------
export const ENEMY_TYPES = {
  spark: {
    name: "Spark", model: "fox", anim: "Run", modelYaw: 0, height: 1.1,
    speed: 6.6, hp: 8, dmg: 6, xp: 1, radius: 0.7,
    tint: col("#8ffcff"), emissive: col("#25e6ff"), emInt: 1.0,
    minWave: 1, weight: 5,
  },
  drone: {
    name: "Drone", model: "robot", anim: "Running", modelYaw: 0, height: 1.8,
    speed: 3.7, hp: 18, dmg: 9, xp: 2, radius: 0.75,
    tint: col("#ff8f9c"), emissive: col("#ff2c50"), emInt: 0.95,
    minWave: 1, weight: 5,
  },
  sentinel: {
    name: "Sentinel", model: "xbot", anim: "run", modelYaw: 0, height: 2.0,
    speed: 3.9, hp: 34, dmg: 12, xp: 3, radius: 0.8,
    tint: col("#b7c6ff"), emissive: col("#4d7bff"), emInt: 0.85,
    minWave: 3, weight: 4,
  },
  wisp: {
    name: "Wisp", model: "parrot", anim: "parrot_A_", modelYaw: Math.PI, height: 1.2,
    // spawns pick a random bird for variety (all share modelYaw = PI)
    variants: [
      { model: "parrot", anim: "parrot_A_" },
      { model: "flamingo", anim: "flamingo_flyA_" },
      { model: "stork", anim: "storkFly_B_" },
    ],
    speed: 5.4, hp: 14, dmg: 8, xp: 3, radius: 0.7,
    tint: col("#e6a3ff"), emissive: col("#c14dff"), emInt: 1.15,
    fly: true, flyY: 3.2, minWave: 4, weight: 3,
  },
  brute: {
    name: "Brute", model: "soldier", anim: "Run", modelYaw: 0, height: 2.6,
    speed: 3.0, hp: 90, dmg: 20, xp: 6, radius: 1.05,
    tint: col("#ffc27a"), emissive: col("#ff7a1c"), emInt: 0.85,
    minWave: 4, weight: 3,
  },
  charger: {
    name: "Charger", model: "horse", anim: "horse_A_", modelYaw: Math.PI, height: 2.2,
    speed: 4.2, hp: 55, dmg: 16, xp: 5, radius: 1.0,
    tint: col("#ff9edd"), emissive: col("#ff2ca8"), emInt: 1.0,
    charge: true, minWave: 5, weight: 3,
  },
};

// Boss uses the robot model, huge and gold. Spawned by the director.
export const BOSS_TYPE = {
  name: "OVERSEER", model: "robot", anim: "Running", deathAnim: "Death",
  punchAnim: "Punch", modelYaw: 0, height: 5.6,
  speed: 2.6, hp: 900, dmg: 34, xp: 120, radius: 2.4,
  tint: col("#ffe08a"), emissive: col("#ffb018"), emInt: 1.15,
};

// ---------------------------------------------------------------------------
// BIOMES — the arena re-skins every few waves, giving the endless run variety.
// ---------------------------------------------------------------------------
export const BIOMES = [
  { name: "GRID ZERO",  fog: "#05060f", grid: "#1b3b66", gridHot: "#35f0ff", ground: "#070912", accent: "#35f0ff", hemi: "#22406e" },
  { name: "CRIMSON",    fog: "#11060c", grid: "#5a1030", gridHot: "#ff3caa", ground: "#120610", accent: "#ff3caa", hemi: "#5a1836" },
  { name: "TOXIC",      fog: "#07110a", grid: "#1c5a2a", gridHot: "#4dff8a", ground: "#08130c", accent: "#4dff8a", hemi: "#1d5a34" },
  { name: "VOID GOLD",  fog: "#0f0c05", grid: "#5a4410", gridHot: "#ffd23c", ground: "#100d06", accent: "#ffd23c", hemi: "#5a4a1c" },
  { name: "ULTRA",      fog: "#0a0616", grid: "#3a1c66", gridHot: "#b14dff", ground: "#0c0818", accent: "#b14dff", hemi: "#3a2464" },
];
export function biomeForWave(wave) {
  return BIOMES[Math.floor((wave - 1) / 3) % BIOMES.length];
}

// ---------------------------------------------------------------------------
// WEAPONS — auto-firing. Levels boost the numbers. See weapons.js for logic.
//   Each has base stats and a per-level growth applied in weapons.js.
// ---------------------------------------------------------------------------
export const WEAPONS = {
  bolt: {
    key: "bolt", name: "Plasma Bolt", icon: "⚡", max: 8,
    desc: "Auto-fires a fast bolt at the nearest foe.",
    up: "+damage, +fire rate, +1 bolt at higher levels.",
  },
  orb: {
    key: "orb", name: "Orbit Shield", icon: "🛡️", max: 8,
    desc: "Energy orbs circle you, shredding anything they touch.",
    up: "+orbs, +damage, +radius.",
  },
  nova: {
    key: "nova", name: "Frost Nova", icon: "❄️", max: 8,
    desc: "Pulses a freezing ring that damages and slows.",
    up: "+radius, +damage, faster pulse.",
  },
  chain: {
    key: "chain", name: "Chain Lightning", icon: "🔗", max: 8,
    desc: "Zaps a foe and arcs to others nearby.",
    up: "+jumps, +damage, faster.",
  },
  mortar: {
    key: "mortar", name: "Plasma Mortar", icon: "💥", max: 8,
    desc: "Lobs a shell that explodes in a blast radius.",
    up: "+blast, +damage, faster.",
  },
};

// ---------------------------------------------------------------------------
// PASSIVE STAT UPGRADES
// ---------------------------------------------------------------------------
export const STATS = {
  power:  { key: "power",  name: "Overclock",  icon: "🔺", max: 8, desc: "+15% weapon damage.", up: "All weapons hit harder." },
  haste:  { key: "haste",  name: "Coolant",    icon: "⏩", max: 8, desc: "+12% fire rate.",     up: "All weapons fire faster." },
  speed:  { key: "speed",  name: "Servo Boost",icon: "👟", max: 6, desc: "+10% move speed.",    up: "Outrun the horde." },
  vigor:  { key: "vigor",  name: "Plating",    icon: "❤️", max: 8, desc: "+25 max HP, heals 25.",up: "Tankier chassis." },
  regen:  { key: "regen",  name: "Nanobots",   icon: "🩹", max: 6, desc: "+0.6 HP/sec regen.",   up: "Passive self-repair." },
  magnet: { key: "magnet", name: "Magnet Core",icon: "🧲", max: 5, desc: "+35% pickup range.",   up: "Vacuum up XP." },
  greed:  { key: "greed",  name: "XP Siphon",  icon: "💠", max: 5, desc: "+18% XP gained.",       up: "Level faster." },
};
