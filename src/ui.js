// DOM overlay + touch/keyboard controls. Exposes a small API to main.js.
export function createUI() {
  const $ = (id) => document.getElementById(id);
  const el = {
    hud: $("hud"), controls: $("controls"), mute: $("mute"),
    loading: $("loading"), bar: $("bar"), loadLabel: $("loadLabel"),
    start: $("start"), startBtn: $("startBtn"),
    over: $("over"), overEmoji: $("overEmoji"), overRank: $("overRank"),
    overStock: $("overStock"), overSub: $("overSub"), overStats: $("overStats"), againBtn: $("againBtn"),
    stock: $("stock"), stockPct: $("stockPct"), timer: $("timer"),
    combo: $("combo"), eventLine: $("eventLine"), popups: $("popups"),
    joy: $("joy"), knob: $("knob"), honk: $("honk"),
  };

  const input = { x: 0, z: 0, honkQueued: false };
  const handlers = { start: null, restart: null, honk: null, mute: null };

  // ---------- joystick ----------
  let joyId = null, joyCX = 0, joyCY = 0;
  const R = 52;
  function joyStart(e) {
    const t = e.changedTouches ? e.changedTouches[0] : e;
    joyId = t.identifier != null ? t.identifier : "mouse";
    const r = el.joy.getBoundingClientRect();
    joyCX = r.left + r.width / 2; joyCY = r.top + r.height / 2;
    joyMove(e);
  }
  function joyMove(e) {
    if (joyId == null) return;
    const t = getTouch(e, joyId); if (!t) return;
    let dx = t.clientX - joyCX, dy = t.clientY - joyCY;
    const len = Math.hypot(dx, dy);
    if (len > R) { dx = dx / len * R; dy = dy / len * R; }
    el.knob.style.transform = `translate(${dx}px,${dy}px)`;
    input.x = dx / R; input.z = -dy / R; // up = forward
  }
  function joyEnd(e) {
    if (joyId == null) return;
    const t = getTouch(e, joyId, true);
    if (e.changedTouches && !t) return;
    joyId = null; input.x = 0; input.z = 0;
    el.knob.style.transform = "translate(0,0)";
  }
  function getTouch(e, id, ended) {
    if (!e.changedTouches) return e;
    const list = ended ? e.changedTouches : (e.touches || e.changedTouches);
    for (const t of list) if (t.identifier === id) return t;
    return null;
  }
  el.joy.addEventListener("touchstart", (e) => { e.preventDefault(); joyStart(e); }, { passive: false });
  el.joy.addEventListener("touchmove", (e) => { e.preventDefault(); joyMove(e); }, { passive: false });
  el.joy.addEventListener("touchend", (e) => { e.preventDefault(); joyEnd(e); }, { passive: false });
  el.joy.addEventListener("touchcancel", (e) => { e.preventDefault(); joyEnd(e); }, { passive: false });
  el.joy.addEventListener("mousedown", joyStart);
  window.addEventListener("mousemove", (e) => { if (joyId === "mouse") joyMove(e); });
  window.addEventListener("mouseup", (e) => { if (joyId === "mouse") joyEnd(e); });

  // ---------- honk ----------
  function doHonk(e) { if (e) e.preventDefault(); input.honkQueued = true; if (handlers.honk) handlers.honk(); }
  el.honk.addEventListener("touchstart", doHonk, { passive: false });
  el.honk.addEventListener("mousedown", doHonk);

  // ---------- keyboard (desktop testing) ----------
  const keys = {};
  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (e.code === "Space") { e.preventDefault(); doHonk(); }
    updateKeyMove();
  });
  window.addEventListener("keyup", (e) => { keys[e.code] = false; updateKeyMove(); });
  function updateKeyMove() {
    let x = 0, z = 0;
    if (keys.KeyW || keys.ArrowUp) z += 1;
    if (keys.KeyS || keys.ArrowDown) z -= 1;
    if (keys.KeyA || keys.ArrowLeft) x -= 1;
    if (keys.KeyD || keys.ArrowRight) x += 1;
    if (joyId == null) { input.x = x; input.z = z; }
  }

  // ---------- buttons ----------
  el.startBtn.addEventListener("click", () => handlers.start && handlers.start());
  el.againBtn.addEventListener("click", () => handlers.restart && handlers.restart());
  el.mute.addEventListener("click", () => handlers.mute && handlers.mute());

  // ---------- API ----------
  let lastEvent = 0;
  return {
    input,
    onStart: (cb) => (handlers.start = cb),
    onRestart: (cb) => (handlers.restart = cb),
    onHonk: (cb) => (handlers.honk = cb),
    onMute: (cb) => (handlers.mute = cb),

    setProgress(p, label) {
      el.bar.style.width = Math.round(p * 100) + "%";
      if (label) el.loadLabel.textContent = label;
    },
    showStart() { el.loading.classList.add("hidden"); el.start.classList.remove("hidden"); },
    startGame() {
      el.start.classList.add("hidden");
      el.over.classList.add("hidden");
      el.loading.classList.add("hidden");
      el.hud.classList.remove("hidden");
      el.controls.classList.remove("hidden");
      el.mute.classList.remove("hidden");
    },
    setStock(v, pct) {
      el.stock.textContent = "$" + Math.round(v).toLocaleString();
      const up = pct >= 0;
      el.stockPct.textContent = (up ? "▲ +" : "▼ ") + pct.toFixed(0) + "%";
      el.stockPct.classList.toggle("dn", !up);
    },
    setTimer(sec) {
      const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
      el.timer.textContent = m + ":" + String(s).padStart(2, "0");
      el.timer.classList.toggle("warn", sec <= 10);
    },
    setCombo(mult) {
      if (mult >= 2) { el.combo.textContent = "DISRUPTING ×" + mult; el.combo.style.opacity = "1"; }
      else el.combo.style.opacity = "0";
    },
    event(text) {
      el.eventLine.textContent = text;
      el.eventLine.style.opacity = "1";
      clearTimeout(lastEvent);
      lastEvent = setTimeout(() => (el.eventLine.style.opacity = "0"), 1400);
    },
    popup(text, x, y) {
      const d = document.createElement("div");
      d.className = "pop";
      d.textContent = text;
      d.style.left = x + "px"; d.style.top = y + "px";
      el.popups.appendChild(d);
      setTimeout(() => d.remove(), 1100);
    },
    setMuted(m) { el.mute.textContent = m ? "🔇" : "🔊"; },
    showOver(data) {
      el.overEmoji.textContent = data.emoji;
      el.overRank.textContent = data.rank;
      el.overStock.textContent = "$" + Math.round(data.stock).toLocaleString();
      el.overSub.textContent = data.sub;
      el.overStats.innerHTML = data.stats;
      el.hud.classList.add("hidden");
      el.controls.classList.add("hidden");
      el.over.classList.remove("hidden");
    },
  };
}
