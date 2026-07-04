// DOM overlay + touch/keyboard controls. Exposes an API to main.js.
export function createUI() {
  const $ = (id) => document.getElementById(id);
  const el = {
    hud: $("hud"), controls: $("controls"), mute: $("mute"),
    loading: $("loading"), bar: $("bar"), loadLabel: $("loadLabel"),
    start: $("start"), startBtn: $("startBtn"),
    over: $("over"), overRank: $("overRank"), overSub: $("overSub"),
    overStats: $("overStats"), overScore: $("overScore"), againBtn: $("againBtn"),
    hpFill: $("hpFill"), hpLabel: $("hpLabel"), xpFill: $("xpFill"), xpLabel: $("xpLabel"),
    waveChip: $("waveChip"), timeChip: $("timeChip"), killChip: $("killChip"), scoreChip: $("scoreChip"),
    banner: $("banner"), toast: $("toast"),
    joy: $("joy"), knob: $("knob"), dash: $("dash"),
    levelup: $("levelup"), cards: $("cards"), lvSub: $("lvSub"),
    dmgLayer: $("dmgLayer"), hurtFlash: $("hurtFlash"),
  };

  const input = { x: 0, z: 0, dashQueued: false };
  const handlers = { start: null, restart: null, dash: null, mute: null, pick: null };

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
    input.x = dx / R; input.z = -dy / R; // up = forward (-Z)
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

  // ---------- dash ----------
  function doDash(e) { if (e) e.preventDefault(); input.dashQueued = true; if (handlers.dash) handlers.dash(); }
  el.dash.addEventListener("touchstart", doDash, { passive: false });
  el.dash.addEventListener("mousedown", doDash);

  // ---------- keyboard ----------
  const keys = {};
  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (e.code === "Space" || e.code === "ShiftLeft") { e.preventDefault(); doDash(); }
    if (e.code === "Digit1") pickCard(0);
    if (e.code === "Digit2") pickCard(1);
    if (e.code === "Digit3") pickCard(2);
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

  // ---------- level-up cards ----------
  let currentOffers = null;
  function pickCard(i) {
    if (!currentOffers || i >= currentOffers.length) return;
    const off = currentOffers[i];
    currentOffers = null;
    el.levelup.classList.add("hidden");
    if (handlers.pick) handlers.pick(off);
  }

  let bannerTimer = 0, toastTimer = 0;
  return {
    input,
    onStart: (cb) => (handlers.start = cb),
    onRestart: (cb) => (handlers.restart = cb),
    onDash: (cb) => (handlers.dash = cb),
    onMute: (cb) => (handlers.mute = cb),
    onPick: (cb) => (handlers.pick = cb),

    setProgress(p, label) {
      el.bar.style.width = Math.round(p * 100) + "%";
      if (label) el.loadLabel.textContent = label;
    },
    showStart() { el.loading.classList.add("hidden"); el.start.classList.remove("hidden"); },
    startGame() {
      el.start.classList.add("hidden");
      el.over.classList.add("hidden");
      el.levelup.classList.add("hidden");
      el.loading.classList.add("hidden");
      el.hud.classList.remove("hidden");
      el.controls.classList.remove("hidden");
      el.mute.classList.remove("hidden");
    },

    setHP(hp, max) {
      el.hpFill.style.width = Math.max(0, (hp / max) * 100) + "%";
      el.hpLabel.textContent = Math.max(0, Math.ceil(hp)) + " / " + Math.round(max);
    },
    setXP(xp, need, level) {
      el.xpFill.style.width = Math.min(100, (xp / need) * 100) + "%";
      el.xpLabel.textContent = "LV " + level;
    },
    setStats(wave, time, kills, score) {
      el.waveChip.innerHTML = "WAVE <b>" + wave + "</b>";
      const m = Math.floor(time / 60), s = Math.floor(time % 60);
      el.timeChip.textContent = m + ":" + String(s).padStart(2, "0");
      el.killChip.innerHTML = "KILLS <b>" + kills + "</b>";
      el.scoreChip.innerHTML = "SCORE <b>" + score.toLocaleString() + "</b>";
    },
    setDashCooling(cooling) { el.dash.classList.toggle("cooling", cooling); },

    banner(text, color) {
      el.banner.textContent = text;
      el.banner.style.color = color || "var(--mag)";
      el.banner.style.opacity = "1";
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => (el.banner.style.opacity = "0"), 1700);
    },
    toast(text) {
      el.toast.textContent = text;
      el.toast.style.opacity = "1";
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => (el.toast.style.opacity = "0"), 1300);
    },

    showLevelUp(offers, level) {
      currentOffers = offers;
      el.lvSub.textContent = "REACHED LEVEL " + level + " — CHOOSE ONE";
      el.cards.innerHTML = "";
      offers.forEach((o, i) => {
        const c = document.createElement("div");
        c.className = "card " + (o.isNew ? "new" : "up");
        c.innerHTML =
          '<div class="ic">' + o.icon + "</div>" +
          '<div class="nm">' + o.name + "</div>" +
          '<div class="lv">' + (o.isNew ? "NEW" : "LV " + o.nextLevel) + "</div>" +
          '<div class="ds">' + o.desc + "</div>";
        c.addEventListener("click", () => pickCard(i));
        el.cards.appendChild(c);
      });
      el.levelup.classList.remove("hidden");
    },

    // world-space damage/xp numbers; caller passes projected screen coords
    floatNumber(text, sx, sy, kind) {
      const d = document.createElement("div");
      d.className = "dmg" + (kind ? " " + kind : "");
      d.textContent = text;
      d.style.left = sx + "px";
      d.style.top = sy + "px";
      el.dmgLayer.appendChild(d);
      setTimeout(() => d.remove(), 850);
    },
    hurtFlash() {
      el.hurtFlash.style.boxShadow = "inset 0 0 120px 24px rgba(255,40,90,0.55)";
      setTimeout(() => (el.hurtFlash.style.boxShadow = "inset 0 0 120px 20px rgba(255,40,90,0)"), 120);
    },

    setMuted(m) { el.mute.textContent = m ? "🔇" : "🔊"; },
    showOver(data) {
      el.overRank.textContent = data.rank;
      el.overRank.style.color = data.color || "#ff3caa";
      el.overSub.textContent = data.sub;
      el.overStats.innerHTML = data.rows
        .map((r) => '<div class="k">' + r[0] + '</div><div class="v">' + r[1] + "</div>")
        .join("");
      el.overScore.textContent = "SCORE " + data.score.toLocaleString();
      el.hud.classList.add("hidden");
      el.controls.classList.add("hidden");
      el.over.classList.remove("hidden");
    },
    hideOverlays() {
      el.over.classList.add("hidden");
      el.levelup.classList.add("hidden");
    },
  };
}
