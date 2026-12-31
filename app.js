/* ============================================================
   Yangi yil 2027 — Photorealistic Snow & Interactive Snowman
   ============================================================ */

(() => {
  'use strict';

  // ---- URL Personalization (?Bekjahon, ?ism=Bekjahon, or #Bekjahon) ----
  function parsePersonName() {
    const rawSearch = window.location.search.replace(/^\?/, '').trim();
    if (rawSearch) {
      const params = new URLSearchParams(window.location.search);
      const fromParam = (params.get('ism') || '').trim();
      if (fromParam) return fromParam;
      // Short compact format: ?Bekjahon (when there's no "=" key-value pair)
      if (!rawSearch.includes('=')) {
        try {
          return decodeURIComponent(rawSearch.replace(/\+/g, ' ')).trim();
        } catch {
          return rawSearch.trim();
        }
      }
    }
    const rawHash = window.location.hash.replace(/^#/, '').trim();
    if (rawHash) {
      try {
        return decodeURIComponent(rawHash.replace(/\+/g, ' ')).trim();
      } catch {
        return rawHash.trim();
      }
    }
    return '';
  }

  const personName = parsePersonName();
  const introTitleEl = document.getElementById('introTitle');
  if (personName) {
    introTitleEl.textContent = `${personName}, sizga sovg‘a bor`;
    document.title = `${personName} — Yangi yil 2027 sovg‘asi`;
  }

  // ---- DOM Elements ----
  const canvas = document.getElementById('sceneCanvas');
  const ctx = canvas.getContext('2d');
  const introView = document.getElementById('introView');
  const greetingView = document.getElementById('greetingView');
  const giftBtn = document.getElementById('giftBtn');
  const greetingTextEl = document.getElementById('greetingText');
  const snowLevelText = document.getElementById('snowLevelText');

  const musicBtn = document.getElementById('musicBtn');
  const musicOnIcon = document.getElementById('musicOnIcon');
  const musicOffIcon = document.getElementById('musicOffIcon');

  const shareBtn = document.getElementById('shareBtn');
  const shareModal = document.getElementById('shareModal');
  const recipientInput = document.getElementById('recipientInput');
  const shareLinkPreview = document.getElementById('shareLinkPreview');
  const copyRichBtn = document.getElementById('copyRichBtn');
  const copyLinkBtn = document.getElementById('copyLinkBtn');
  const closeShareBtn = document.getElementById('closeShareBtn');
  const copyFeedback = document.getElementById('copyFeedback');

  const toggleBuilderBtn = document.getElementById('toggleBuilderBtn');
  const toggleBuilderLabel = document.getElementById('toggleBuilderLabel');
  const builderPanel = document.getElementById('builderPanel');
  const closeBuilderBtn = document.getElementById('closeBuilderBtn');
  const stepBadge = document.getElementById('stepBadge');
  const stepPrompt = document.getElementById('stepPrompt');
  const rollControls = document.getElementById('rollControls');
  const meterFill = document.getElementById('meterFill');
  const meterLabel = document.getElementById('meterLabel');
  const quickScoopBtn = document.getElementById('quickScoopBtn');
  const decoControls = document.getElementById('decoControls');
  const dressAllBtn = document.getElementById('dressAllBtn');
  const saveSnapshotBtn = document.getElementById('saveSnapshotBtn');
  const resetSnowmanBtn = document.getElementById('resetSnowmanBtn');
  const hatChip = document.getElementById('hatChip');
  const toastEl = document.getElementById('toast');

  // ---- Background Image Reference (for crisp PNG snapshot export) ----
  const bgImage = new Image();
  bgImage.src = 'bg-winter.jpg';

  // ---- Viewport & High-DPI Setup ----
  let W = window.innerWidth;
  let H = window.innerHeight;
  let DPR = Math.min(window.devicePixelRatio || 1, 2);

  // Fallen snow pile heightfield (in px above bottom meadow baseline)
  const PILE_STEP = 4;
  let pile = null;
  let targetPileMax = 190;
  let snowAccumulatedTotal = 0; // total gathered snowfall indicator

  function meadowBaseHeight() {
    // Matches the foreground snowy meadow in bg-winter.jpg and stays clear of the bottom toolbar
    return Math.round(Math.max(132, Math.min(176, H * 0.21)));
  }

  function initPile(oldPile, oldW) {
    const cols = Math.max(2, Math.ceil(W / PILE_STEP) + 1);
    const next = new Float32Array(cols);
    const startDepth = Math.round(Math.max(132, Math.min(172, H * 0.205)));
    const hasRealOld = oldPile && oldPile.length > 4 && oldW > 0;
    for (let i = 0; i < cols; i++) {
      if (hasRealOld) {
        const idx = Math.min(oldPile.length - 1, Math.floor((i * PILE_STEP / W) * oldPile.length));
        next[i] = Math.max(92, oldPile[idx]);
      } else {
        // Gentle natural drift undulations across the foreground meadow
        const t = i / (cols - 1);
        const drift =
          Math.sin(t * Math.PI * 2.2 - 0.5) * 9 +
          Math.sin(t * Math.PI * 5.0 + 1.1) * 3.5;
        next[i] = Math.max(112, startDepth + drift);
      }
    }
    pile = next;
    targetPileMax = Math.round(Math.max(175, Math.min(240, H * 0.28)));
  }

  function resize() {
    const oldW = W;
    const oldPile = pile;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    initPile(oldPile, oldW);

    // Keep snowman nicely inside the viewport after resize
    if (snowman.x === null) {
      snowman.x = Math.round(W * 0.5);
    } else {
      snowman.x = Math.max(85, Math.min(W - 85, snowman.x * (W / Math.max(1, oldW))));
    }
    recomputeBallTargets();
  }

  // ---- Offscreen Procedural Packed-Snow Texture (for photorealistic snowballs) ----
  const snowTexSize = 256;
  const snowTexCanvas = document.createElement('canvas');
  snowTexCanvas.width = snowTexSize;
  snowTexCanvas.height = snowTexSize;

  function generateSnowTexture() {
    const tctx = snowTexCanvas.getContext('2d');
    const img = tctx.createImageData(snowTexSize, snowTexSize);
    const data = img.data;

    // Seeded pseudo-random for crisp deterministic snow grain
    let seed = 42027;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let y = 0; y < snowTexSize; y++) {
      for (let x = 0; x < snowTexSize; x++) {
        const i = (y * snowTexSize + x) * 4;
        // Soft multi-scale packed snow dimples
        const nx = (x / snowTexSize) * Math.PI * 2;
        const ny = (y / snowTexSize) * Math.PI * 2;
        const wave =
          Math.sin(nx * 3 + Math.cos(ny * 2)) * 8 +
          Math.cos(ny * 5 + Math.sin(nx * 4)) * 5 +
          Math.sin((nx + ny) * 8) * 3;
        const grain = (rand() - 0.5) * 20;
        const sparkle = rand() > 0.994 ? 32 : 0;
        const v = Math.max(205, Math.min(255, 238 + wave + grain + sparkle));
        data[i] = Math.min(255, v - 3);
        data[i + 1] = Math.min(255, v);
        data[i + 2] = Math.min(255, v + 5);
        data[i + 3] = 255;
      }
    }
    tctx.putImageData(img, 0, 0);

    // Subtle soft clumps for organic packed-snow depth
    for (let k = 0; k < 110; k++) {
      const cx = rand() * snowTexSize;
      const cy = rand() * snowTexSize;
      const cr = 5 + rand() * 14;
      const g = tctx.createRadialGradient(cx, cy, 0, cx, cy, cr);
      if (rand() > 0.5) {
        g.addColorStop(0, 'rgba(255,255,255,0.22)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
      } else {
        g.addColorStop(0, 'rgba(155,178,210,0.14)');
        g.addColorStop(1, 'rgba(155,178,210,0)');
      }
      tctx.fillStyle = g;
      tctx.beginPath();
      tctx.arc(cx, cy, cr, 0, Math.PI * 2);
      tctx.fill();
    }
  }
  generateSnowTexture();

  // ---- Subtle Fairy Light Shimmer Nodes (aligned with spruce trees in bg-winter.jpg) ----
  const treeLights = [
    // Left spruce tree warm champagne micro-lights
    { u: 0.145, v: 0.425, p: 0.1 }, { u: 0.125, v: 0.475, p: 1.4 }, { u: 0.168, v: 0.488, p: 2.3 },
    { u: 0.112, v: 0.545, p: 0.8 }, { u: 0.155, v: 0.562, p: 3.1 }, { u: 0.188, v: 0.585, p: 1.9 },
    { u: 0.132, v: 0.625, p: 2.7 }, { u: 0.172, v: 0.642, p: 0.4 },
    // Right spruce tree warm champagne micro-lights
    { u: 0.842, v: 0.395, p: 1.2 }, { u: 0.822, v: 0.468, p: 2.6 }, { u: 0.865, v: 0.478, p: 0.3 },
    { u: 0.808, v: 0.548, p: 3.4 }, { u: 0.848, v: 0.565, p: 1.6 }, { u: 0.882, v: 0.592, p: 2.9 },
    { u: 0.828, v: 0.635, p: 0.7 }, { u: 0.868, v: 0.648, p: 2.1 }
  ];

  // Subtle upper sky twinkling stars
  const twinkleStars = Array.from({ length: 48 }, () => ({
    u: Math.random(),
    v: 0.03 + Math.random() * 0.42,
    r: 0.45 + Math.random() * 1.15,
    phase: Math.random() * Math.PI * 2,
    speed: 0.8 + Math.random() * 1.4
  }));

  // ---- Realistic Multi-layer Snowfall ----
  const FLAKES_COUNT = 195;
  const snowflakes = Array.from({ length: FLAKES_COUNT }, (_, idx) => {
    const depth = idx < 85 ? Math.random() * 0.35 : (idx < 160 ? 0.35 + Math.random() * 0.4 : 0.75 + Math.random() * 0.25);
    return makeFlake(depth, Math.random() * window.innerHeight);
  });

  function makeFlake(depth, startY) {
    return {
      x: Math.random() * (W || 1200),
      y: startY !== undefined ? startY : (-8 - Math.random() * 35),
      r: 0.9 + depth * 3.1,
      vy: 24 + depth * 64,
      vx: (Math.random() - 0.5) * 14,
      swayAmp: 6 + depth * 18,
      swayFreq: 0.55 + Math.random() * 0.85,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.38 + depth * 0.52,
      depth
    };
  }

  // ---- Refined Gala Fireworks (Champagne / Gold / Pearl / Warm Amber) ----
  let sparks = [];
  const fireworkPalettes = [
    [42, 85, 72],   // Champagne gold
    [36, 92, 66],   // Warm amber gold
    [46, 45, 88],   // Soft pearl ivory
    [208, 48, 82],  // Crisp moonlit silver-ice
    [16, 75, 70]    // Subtle rose gold
  ];

  function launchFirework(px, py) {
    const pal = fireworkPalettes[Math.floor(Math.random() * fireworkPalettes.length)];
    const count = 68 + Math.floor(Math.random() * 28);
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
      const speed = 1.1 + Math.random() * 4.4;
      const life = 0.85 + Math.random() * 0.45;
      sparks.push({
        x: px,
        y: py,
        px,
        py,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        h: pal[0] + (Math.random() - 0.5) * 12,
        s: pal[1],
        l: pal[2],
        life,
        maxLife: life,
        size: 1.1 + Math.random() * 1.4
      });
    }
    // Delicate bright center flash spark
    sparks.push({
      x: px, y: py, px, py, vx: 0, vy: 0,
      h: pal[0], s: 30, l: 96, life: 0.24, maxLife: 0.24, size: 14, flash: true
    });
  }

  // ---- Snow Puff Particles (thrown up when rolling snow or packing balls!) ----
  let snowPuffs = [];
  function spawnSnowPuff(px, py, count, speedScale = 1) {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI + Math.random() * Math.PI;
      const sp = (0.7 + Math.random() * 2.4) * speedScale;
      snowPuffs.push({
        x: px + (Math.random() - 0.5) * 14,
        y: py + (Math.random() - 0.5) * 6,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 0.5,
        r: 1.2 + Math.random() * 2.4,
        life: 0.55 + Math.random() * 0.45,
        maxLife: 1.0
      });
    }
  }

  // ---- Snowman State & Physics ----
  const SCARF_COLORS = {
    burgundy: { base: '#8d1f2b', light: '#ba3a47', dark: '#540e17', stripe: '#d9b97c' },
    pine:     { base: '#1e513e', light: '#33755b', dark: '#102e23', stripe: '#d9c496' },
    navy:     { base: '#27436b', light: '#44689a', dark: '#142640', stripe: '#e0cfa9' },
    cream:    { base: '#cfc0a5', light: '#ece2ce', dark: '#96876d', stripe: '#7d2028' }
  };

  const snowman = {
    x: null,              // Horizontal position on the meadow
    balls: [],            // Up to 3 stacked snowballs: { r, targetR, x, y, targetX, targetY, rollAngle, snowDust }
    deco: {
      eyes: true,
      carrot: true,
      buttons: true,
      arms: true,
      scarf: true,
      hat: 'tophat'       // 'none' | 'tophat' | 'beanie'
    },
    scarfColor: 'burgundy',
    hatSnowDust: 0,       // Falling snow collects on hat brim!
    shoulderDust: 0
  };

  // Active rolling snowball being dragged right now from the fallen snow
  let activeRoll = null; // { x, y, r, minR, maxR, rollAngle, stageIdx, pointerId, lastX, lastY }
  let draggingSnowman = null; // { pointerId, offsetX }
  let isBuilderOpen = false;
  let giftOpened = false;
  let fireworkInterval = null;
  let toastTimer = null;

  // Slightly softer cool-blue ambient tint on the lower-right side of snowballs so they sit inside the photo naturally
  function idealBallRadius(stageIdx) {
    const scale = Math.max(0.68, Math.min(1.16, Math.min(W / 1020, H / 760)));
    const bases = [52, 39, 27];
    return Math.round(bases[stageIdx] * scale);
  }

  function getGroundY(px) {
    if (!pile || !pile.length) return H - meadowBaseHeight();
    const fx = Math.max(0, Math.min(pile.length - 1, px / PILE_STEP));
    const i0 = Math.floor(fx);
    const i1 = Math.min(pile.length - 1, i0 + 1);
    const t = fx - i0;
    const h = pile[i0] * (1 - t) + pile[i1] * t;
    return H - h;
  }

  function depositSnow(px, amount) {
    if (!pile || !pile.length) return;
    const center = Math.floor(px / PILE_STEP);
    const spread = 4;
    for (let d = -spread; d <= spread; d++) {
      const i = center + d;
      if (i >= 0 && i < pile.length) {
        const w = Math.exp(-(d * d) / 6.5);
        pile[i] = Math.min(targetPileMax, pile[i] + amount * w);
      }
    }
    snowAccumulatedTotal += amount;
  }

  function scoopSnow(px, widthPx, amount) {
    if (!pile || !pile.length) return 0;
    const center = Math.floor(px / PILE_STEP);
    const radiusIdx = Math.max(2, Math.ceil(widthPx / PILE_STEP));
    let taken = 0;
    const minRemaining = Math.max(108, Math.round(H * 0.145)); // keeps carved trench clearly above bottom panel
    for (let d = -radiusIdx; d <= radiusIdx; d++) {
      const i = center + d;
      if (i >= 0 && i < pile.length) {
        const w = Math.exp(-(d * d) / (radiusIdx * radiusIdx * 0.55));
        const delta = Math.min(Math.max(0, pile[i] - minRemaining), amount * w);
        pile[i] -= delta;
        taken += delta;
      }
    }
    return taken;
  }

  function relaxPile() {
    if (!pile || pile.length < 3) return;
    for (let i = 1; i < pile.length - 1; i++) {
      const avg = (pile[i - 1] + pile[i] * 2 + pile[i + 1]) * 0.25;
      pile[i] += (avg - pile[i]) * 0.045;
    }
  }

  function recomputeBallTargets() {
    if (!snowman.balls.length) return;
    const baseGround = getGroundY(snowman.x);
    let currentY = baseGround;
    snowman.balls.forEach((b, idx) => {
      b.targetX = snowman.x;
      if (idx === 0) {
        // Nest base ball slightly into soft fallen snow
        b.targetY = baseGround - b.r * 0.78;
        currentY = b.targetY;
      } else {
        const prev = snowman.balls[idx - 1];
        // Pack naturally into the ball beneath (slight overlap feels weighty & real)
        b.targetY = currentY - prev.r * 0.78 - b.r * 0.66;
        currentY = b.targetY;
      }
    });
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2600);
  }

  function updateBuilderUI() {
    const count = snowman.balls.length;
    if (count < 3) {
      rollControls.hidden = false;
      decoControls.hidden = true;
      stepBadge.textContent = `${count + 1} / 3`;
      const prompts = [
        'Pastdagi qor ustida sudrab pastki shar yasang',
        'Yana qor yig‘ib o‘rta shar (tana) yasang',
        'Oxirgi kichik shar (bosh) yasab qo‘ying'
      ];
      stepPrompt.textContent = prompts[count];
      const pct = activeRoll
        ? Math.min(100, Math.round(((activeRoll.r - activeRoll.minR) / (activeRoll.maxR - activeRoll.minR)) * 100))
        : 0;
      meterFill.style.width = `${pct}%`;
      meterLabel.textContent = `${pct}%`;
    } else {
      rollControls.hidden = true;
      decoControls.hidden = false;
      stepBadge.textContent = 'Tayyor';
      stepPrompt.textContent = 'Qorboboni bezang yoki sudrab joyini o‘zgartiring';
    }

    // Update launcher text when snowman is already built
    toggleBuilderLabel.textContent = count === 3 ? 'Qorboboni bezash' : 'Qorbobo yasash';

    // Sync deco chips
    document.querySelectorAll('.deco-chip[data-deco]').forEach(btn => {
      const key = btn.dataset.deco;
      if (key === 'hat') {
        btn.classList.toggle('active', snowman.deco.hat !== 'none');
        btn.textContent = snowman.deco.hat === 'tophat'
          ? 'Shlyapa'
          : (snowman.deco.hat === 'beanie' ? 'Qalpoq' : 'Bosh kiyim');
      } else {
        btn.classList.toggle('active', Boolean(snowman.deco[key]));
      }
    });
  }

  // ---- Start/Commit Snowball ----
  function beginRoll(pointerId, px, py) {
    const stageIdx = snowman.balls.length;
    if (stageIdx >= 3) return;
    const ideal = idealBallRadius(stageIdx);
    activeRoll = {
      pointerId,
      stageIdx,
      x: px,
      y: Math.max(getGroundY(px) - 10, py),
      r: Math.max(10, ideal * 0.24),
      minR: Math.max(10, ideal * 0.24),
      maxR: ideal,
      rollAngle: Math.random() * Math.PI * 2,
      lastX: px,
      lastY: py
    };
    const taken = scoopSnow(px, 24, 2.2);
    spawnSnowPuff(px, getGroundY(px), 8, 0.9 + (taken > 0 ? 0.3 : 0));
    updateBuilderUI();
  }

  function updateRoll(px, py) {
    if (!activeRoll) return;
    const dx = px - activeRoll.lastX;
    const dy = py - activeRoll.lastY;
    const dist = Math.hypot(dx, dy);

    activeRoll.x = Math.max(40, Math.min(W - 40, px));
    const groundY = getGroundY(activeRoll.x);
    activeRoll.y = groundY - activeRoll.r * 0.72;

    if (dist > 0.5) {
      // Physically rotate texture as ball rolls horizontally across the snow!
      activeRoll.rollAngle += dx / Math.max(12, activeRoll.r);

      // Literally scoop fallen snow from the pile beneath the rolling ball!
      const scooped = scoopSnow(activeRoll.x, Math.max(20, activeRoll.r * 0.95), dist * 0.22);
      const gain = dist * 0.14 + scooped * 0.11;
      activeRoll.r = Math.min(activeRoll.maxR, activeRoll.r + gain);

      if (Math.random() < 0.65) {
        spawnSnowPuff(activeRoll.x - Math.sign(dx) * activeRoll.r * 0.4, groundY, 2, 0.7);
      }
      updateBuilderUI();
    }

    activeRoll.lastX = px;
    activeRoll.lastY = py;
  }

  function finishRoll() {
    if (!activeRoll) return;
    const r = activeRoll;
    activeRoll = null;

    // Require at least a modest snowball size; if too tiny, grow gently to playable minimum
    const ratio = (r.r - r.minR) / Math.max(1, r.maxR - r.minR);
    const finalR = ratio < 0.25 ? r.maxR * 0.76 : r.r;

    if (snowman.balls.length === 0) {
      snowman.x = Math.max(95, Math.min(W - 95, r.x));
    }

    snowman.balls.push({
      r: finalR,
      x: r.x,
      y: r.y,
      targetX: snowman.x,
      targetY: r.y,
      rollAngle: r.rollAngle,
      snowDust: 0
    });
    recomputeBallTargets();
    spawnSnowPuff(snowman.x, getGroundY(snowman.x) - (snowman.balls.length - 1) * 40, 14, 1.15);

    if (snowman.balls.length === 3) {
      showToast('Ajoyib! Qorbobo tayyor — endi uni bezang!');
      // Celebrate with a classy champagne firework above
      setTimeout(() => launchFirework(snowman.x, Math.max(90, H * 0.24)), 250);
    }
    updateBuilderUI();
  }

  // Accessible quick-scoop button (gathers real fallen snow & builds/stacks smoothly)
  function quickScoopAction() {
    const stageIdx = snowman.balls.length;
    if (stageIdx >= 3) return;
    const ideal = idealBallRadius(stageIdx);
    const scoopX = snowman.x + (Math.random() - 0.5) * Math.min(220, W * 0.28);
    scoopSnow(scoopX, ideal * 1.1, 8.5);
    spawnSnowPuff(scoopX, getGroundY(scoopX), 18, 1.25);

    if (stageIdx === 0 && !snowman.x) {
      snowman.x = W * 0.5;
    }
    snowman.balls.push({
      r: ideal,
      x: scoopX,
      y: getGroundY(scoopX) - ideal * 0.7,
      targetX: snowman.x,
      targetY: getGroundY(snowman.x) - ideal * 0.7,
      rollAngle: Math.random() * Math.PI * 2,
      snowDust: 0
    });
    recomputeBallTargets();
    if (snowman.balls.length === 3) {
      showToast('Ajoyib! Qorbobo tayyor — endi uni bezang!');
      setTimeout(() => launchFirework(snowman.x, Math.max(90, H * 0.24)), 240);
    }
    updateBuilderUI();
  }

  // ---- Hit-test finished snowman (allows dragging horizontally along the meadow) ----
  function isPointOnSnowman(px, py) {
    for (const b of snowman.balls) {
      if (Math.hypot(px - b.x, py - b.y) <= b.r + 14) return true;
    }
    return false;
  }

  // ---- Pointer Events ----
  canvas.addEventListener('pointerdown', (e) => {
    const px = e.clientX;
    const py = e.clientY;
    const groundY = getGroundY(px);

    // Dragging existing snowman left/right along the meadow
    if (isBuilderOpen && snowman.balls.length === 3 && isPointOnSnowman(px, py)) {
      draggingSnowman = { pointerId: e.pointerId, offsetX: px - snowman.x };
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    // In build mode & fewer than 3 balls: scoop/roll from fallen snow in lower zone!
    const snowZoneTop = Math.min(groundY - 75, H * 0.62);
    if (isBuilderOpen && snowman.balls.length < 3 && py >= snowZoneTop) {
      beginRoll(e.pointerId, px, py);
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    // Otherwise, clicking the sky launches a refined gala firework!
    if (giftOpened || py < snowZoneTop) {
      launchFirework(px, py);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (draggingSnowman && e.pointerId === draggingSnowman.pointerId) {
      snowman.x = Math.max(85, Math.min(W - 85, e.clientX - draggingSnowman.offsetX));
      recomputeBallTargets();
      if (Math.random() < 0.35) {
        spawnSnowPuff(snowman.x, getGroundY(snowman.x), 2, 0.55);
      }
      return;
    }

    if (activeRoll && e.pointerId === activeRoll.pointerId) {
      updateRoll(e.clientX, e.clientY);
    }
  });

  const endPointer = (e) => {
    if (draggingSnowman && e.pointerId === draggingSnowman.pointerId) {
      draggingSnowman = null;
      return;
    }
    if (activeRoll && e.pointerId === activeRoll.pointerId) {
      finishRoll();
    }
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  // ---- Drawing Helpers: Photorealistic Snow, Shadows & Snowman ----
  function drawSkyTwinkles(c, now) {
    // Subtle stars augmenting the photo
    twinkleStars.forEach(s => {
      const a = 0.12 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(now * 0.0012 * s.speed + s.phase), 2);
      c.fillStyle = `rgba(255, 248, 228, ${a})`;
      c.beginPath();
      c.arc(s.u * W, s.v * H, s.r, 0, Math.PI * 2);
      c.fill();
    });

    // Subtle warm champagne fairy light twinkle aligned with background trees
    // Only accurate near default cover aspect; keep delicate and soft so it never floats badly on weird ratios
    const aspect = W / Math.max(1, H);
    if (aspect > 1.2 && aspect < 2.2) {
      treeLights.forEach(l => {
        const pulse = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(now * 0.0018 + l.p), 2);
        const lx = l.u * W;
        const ly = l.v * H;
        const g = c.createRadialGradient(lx, ly, 0, lx, ly, 12 + pulse * 6);
        g.addColorStop(0, `rgba(255, 232, 178, ${0.22 * pulse})`);
        g.addColorStop(1, 'rgba(255, 210, 130, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(lx, ly, 18, 0, Math.PI * 2);
        c.fill();
      });
    }
  }

  function drawFallenSnowPile(c, now) {
    if (!pile || !pile.length) return;

    c.save();
    // Create smooth curved snowbank path
    c.beginPath();
    c.moveTo(0, H);
    for (let i = 0; i < pile.length; i++) {
      const px = i * PILE_STEP;
      const py = H - pile[i];
      if (i === 0) c.lineTo(px, py);
      else {
        const prevX = (i - 1) * PILE_STEP;
        const prevY = H - pile[i - 1];
        c.quadraticCurveTo(prevX, prevY, (prevX + px) * 0.5, (prevY + py) * 0.5);
      }
    }
    c.lineTo(W, H - pile[pile.length - 1]);
    c.lineTo(W, H);
    c.closePath();

    // Seamlessly feathered cool-silver moonlit snow blending naturally into bg-winter.jpg meadow!
    const maxH = Math.max(90, ...pile);
    const grad = c.createLinearGradient(0, H - maxH - 12, 0, H);
    grad.addColorStop(0, 'rgba(210, 224, 242, 0.56)');
    grad.addColorStop(0.18, 'rgba(182, 198, 220, 0.36)');
    grad.addColorStop(0.55, 'rgba(130, 148, 178, 0.16)');
    grad.addColorStop(1, 'rgba(92, 112, 144, 0.08)');
    c.fillStyle = grad;
    c.fill();

    // Soft moonlit crest rim along top edge of freshly accumulated snow
    c.beginPath();
    for (let i = 0; i < pile.length; i++) {
      const px = i * PILE_STEP;
      const py = H - pile[i];
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.strokeStyle = 'rgba(244, 250, 255, 0.42)';
    c.lineWidth = 2;
    c.stroke();

    // Subtle secondary drift highlight just below crest for 3D depth
    c.beginPath();
    for (let i = 0; i < pile.length; i++) {
      const px = i * PILE_STEP;
      const py = H - pile[i] + 10 + Math.sin(i * 0.08) * 3;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.strokeStyle = 'rgba(116, 136, 168, 0.16)';
    c.lineWidth = 4;
    c.stroke();

    // Subtle crystalline glints across fallen snow surface
    for (let i = 4; i < pile.length; i += 14) {
      const glint = Math.pow(0.5 + 0.5 * Math.sin(now * 0.0014 + i * 1.9), 12);
      if (glint > 0.35) {
        const px = i * PILE_STEP;
        const py = H - pile[i] + 4 + ((i * 7) % 18);
        c.fillStyle = `rgba(255, 255, 255, ${glint * 0.78})`;
        c.beginPath();
        c.arc(px, py, 1.15, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Subtle prompt glow along the snow when builder is open and balls remain
    if (isBuilderOpen && snowman.balls.length < 3 && !activeRoll) {
      const pulse = 0.28 + 0.28 * Math.sin(now * 0.003);
      const guideY = getGroundY(W * 0.5) - 6;
      const gg = c.createRadialGradient(W * 0.5, guideY + 12, 10, W * 0.5, guideY + 12, Math.min(280, W * 0.38));
      gg.addColorStop(0, `rgba(240, 202, 123, ${pulse * 0.34})`);
      gg.addColorStop(1, 'rgba(240, 202, 123, 0)');
      c.fillStyle = gg;
      c.fillRect(0, guideY - 60, W, 120);
    }

    c.restore();
  }

  // Render a single photorealistic 3D-shaded snowball (moonlight from upper-right!)
  function drawRealisticSnowball(c, x, y, r, rollAngle, dustAmount = 0, isHead = false) {
    c.save();
    c.translate(x, y);

    // Clip to slightly organic hand-packed sphere silhouette
    c.beginPath();
    const steps = 32;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      // Tiny natural imperfection so it looks hand-rolled, not a sterile vector circle
      const wobble = 1 + Math.sin(a * 3 + rollAngle * 0.5) * 0.015 + Math.cos(a * 5 - rollAngle * 0.3) * 0.01;
      const px = Math.cos(a) * r * wobble;
      const py = Math.sin(a) * r * (0.955 * wobble); // slightly settled vertically by gravity
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.save();
    c.clip();

    // Base procedural packed-snow texture rotating physically as rolled
    c.save();
    c.rotate(rollAngle);
    c.drawImage(snowTexCanvas, -r * 1.15, -r * 1.15, r * 2.3, r * 2.3);
    c.restore();

    // Main 3D lunar lighting (light source upper-right, shadow lower-left matching moon!)
    const lightGrad = c.createRadialGradient(r * 0.42, -r * 0.44, r * 0.08, -r * 0.12, r * 0.12, r * 1.16);
    lightGrad.addColorStop(0, 'rgba(255, 255, 255, 0.58)');
    lightGrad.addColorStop(0.32, 'rgba(232, 240, 250, 0.12)');
    lightGrad.addColorStop(0.68, 'rgba(116, 138, 174, 0.42)');
    lightGrad.addColorStop(1, 'rgba(54, 72, 108, 0.72)');
    c.fillStyle = lightGrad;
    c.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);

    // Soft cool bounce reflection from snowy meadow beneath
    const bounce = c.createRadialGradient(0, r * 0.92, 0, 0, r * 0.85, r * 0.72);
    bounce.addColorStop(0, 'rgba(195, 215, 242, 0.24)');
    bounce.addColorStop(1, 'rgba(195, 215, 242, 0)');
    c.fillStyle = bounce;
    c.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);

    // Subtle warm fairy-light edge kiss on lower side
    const warmKiss = c.createRadialGradient(r * 0.82, r * 0.35, 0, r * 0.82, r * 0.35, r * 0.58);
    warmKiss.addColorStop(0, 'rgba(255, 216, 152, 0.10)');
    warmKiss.addColorStop(1, 'rgba(255, 216, 152, 0)');
    c.fillStyle = warmKiss;
    c.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);

    // Delicate freshly fallen frost cap on top shoulder
    if (dustAmount > 0 || isHead) {
      const topCap = c.createRadialGradient(r * 0.15, -r * 0.78, 0, 0, -r * 0.55, r * 0.82);
      topCap.addColorStop(0, `rgba(255, 255, 255, ${0.22 + dustAmount * 0.22})`);
      topCap.addColorStop(1, 'rgba(255, 255, 255, 0)');
      c.fillStyle = topCap;
      c.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
    }

    c.restore();

    // Fine crisp moonlit silver rim along upper-right silhouette
    c.beginPath();
    c.arc(0, 0, r * 0.96, -Math.PI * 0.65, Math.PI * 0.18);
    c.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    c.lineWidth = Math.max(1, r * 0.025);
    c.stroke();

    c.restore();
  }

  function drawTwigArm(c, x, y, len, side) {
    c.save();
    c.translate(x, y);
    const dir = side; // -1 left, +1 right
    c.rotate(dir * -0.44);

    // Subtle soft shadow behind twig
    c.strokeStyle = 'rgba(18, 28, 48, 0.34)';
    c.lineWidth = Math.max(3.5, len * 0.11);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, 2);
    c.quadraticCurveTo(dir * len * 0.5, -len * 0.06 + 2, dir * len, -len * 0.22 + 2);
    c.stroke();

    // Realistic bark gradient branch
    const bark = c.createLinearGradient(0, -6, 0, 6);
    bark.addColorStop(0, '#6a4b35');
    bark.addColorStop(0.5, '#463020');
    bark.addColorStop(1, '#2a1c12');
    c.strokeStyle = bark;
    c.lineWidth = Math.max(3, len * 0.095);
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(dir * len * 0.48, -len * 0.08, dir * len, -len * 0.22);
    c.stroke();

    // Secondary twig fingers
    const drawFork = (sx, sy, ex, ey, w) => {
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(ex, ey);
      c.stroke();
    };
    drawFork(dir * len * 0.68, -len * 0.14, dir * len * 0.9, -len * 0.38, Math.max(1.8, len * 0.052));
    drawFork(dir * len * 0.78, -len * 0.17, dir * len * 1.04, -len * 0.08, Math.max(1.6, len * 0.048));
    drawFork(dir * len * 0.46, -len * 0.07, dir * len * 0.58, -len * 0.24, Math.max(1.4, len * 0.04));

    // Tiny snow socket dimple where stick enters snow
    c.fillStyle = 'rgba(40, 56, 86, 0.35)';
    c.beginPath();
    c.ellipse(0, 0, 4.5, 6.5, 0, 0, Math.PI * 2);
    c.fill();

    c.restore();
  }

  function drawScarf(c, nx, ny, headR, now) {
    const pal = SCARF_COLORS[snowman.scarfColor] || SCARF_COLORS.burgundy;
    const sway = Math.sin(now * 0.0018) * 5;
    const w = headR * 1.88;
    const h = headR * 0.42;

    c.save();
    c.translate(nx, ny);

    // Contact shadow beneath scarf on torso
    c.fillStyle = 'rgba(20, 32, 54, 0.36)';
    c.beginPath();
    c.ellipse(0, h * 0.58, w * 0.52, h * 0.55, 0, 0, Math.PI * 2);
    c.fill();

    // Hanging scarf ends (drawn behind knot)
    const drawTail = (tx, tw, tlen, curve) => {
      c.save();
      c.beginPath();
      c.moveTo(tx - tw * 0.5, h * 0.15);
      c.quadraticCurveTo(tx + curve * 0.6, h + tlen * 0.5, tx + curve + sway * 0.7 - tw * 0.5, h + tlen);
      c.lineTo(tx + curve + sway * 0.7 + tw * 0.55, h + tlen - 3);
      c.quadraticCurveTo(tx + curve * 0.6 + tw * 0.5, h + tlen * 0.48, tx + tw * 0.5, h * 0.15);
      c.closePath();

      const tg = c.createLinearGradient(tx - tw, 0, tx + tw, h + tlen);
      tg.addColorStop(0, pal.light);
      tg.addColorStop(0.55, pal.base);
      tg.addColorStop(1, pal.dark);
      c.fillStyle = tg;
      c.fill();

      // Subtle knit stripe near tail tip
      const endX = tx + curve + sway * 0.65;
      const endY = h + tlen - 10;
      c.strokeStyle = pal.stripe;
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(endX - tw * 0.44, endY);
      c.lineTo(endX + tw * 0.48, endY - 2);
      c.stroke();

      // Wool fringe tassels
      c.strokeStyle = pal.dark;
      c.lineWidth = 1.6;
      for (let f = -2; f <= 2; f++) {
        const fx = endX + f * (tw * 0.21);
        c.beginPath();
        c.moveTo(fx, h + tlen - 2);
        c.lineTo(fx + sway * 0.25, h + tlen + 7);
        c.stroke();
      }
      c.restore();
    };

    drawTail(headR * 0.42, headR * 0.42, headR * 1.15, 7);
    drawTail(headR * 0.22, headR * 0.36, headR * 0.85, -3);

    // Main wrapped wool collar
    const collarGrad = c.createLinearGradient(-w * 0.5, 0, w * 0.5, h);
    collarGrad.addColorStop(0, pal.dark);
    collarGrad.addColorStop(0.55, pal.base);
    collarGrad.addColorStop(0.85, pal.light);
    collarGrad.addColorStop(1, pal.base);

    c.beginPath();
    c.moveTo(-w * 0.5, -h * 0.35);
    c.quadraticCurveTo(0, h * 0.48, w * 0.5, -h * 0.35);
    c.lineTo(w * 0.48, h * 0.45);
    c.quadraticCurveTo(0, h * 1.18, -w * 0.48, h * 0.45);
    c.closePath();
    c.fillStyle = collarGrad;
    c.fill();

    // Fine ribbed knit texture lines
    c.strokeStyle = 'rgba(255,255,255,0.1)';
    c.lineWidth = 1;
    for (let k = -0.4; k <= 0.41; k += 0.1) {
      c.beginPath();
      c.moveTo(w * k, -h * 0.08 + Math.abs(k) * -6);
      c.lineTo(w * k, h * 0.65 - Math.abs(k) * 4);
      c.stroke();
    }

    // Soft knot bump
    c.fillStyle = pal.light;
    c.beginPath();
    c.ellipse(headR * 0.32, h * 0.34, headR * 0.28, headR * 0.22, 0.18, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.22)';
    c.lineWidth = 1;
    c.stroke();

    c.restore();
  }

  function drawTopHat(c, hx, hy, headR, dust) {
    c.save();
    c.translate(hx, hy - headR * 0.82);
    c.rotate(-0.06);

    const brimW = headR * 1.38;
    const crownW = headR * 0.88;
    const crownH = headR * 1.15;

    // Shadow on forehead
    c.fillStyle = 'rgba(18, 30, 52, 0.36)';
    c.beginPath();
    c.ellipse(0, headR * 0.08, brimW * 0.72, headR * 0.18, 0, 0, Math.PI * 2);
    c.fill();

    // Crown
    const cg = c.createLinearGradient(-crownW, 0, crownW, 0);
    cg.addColorStop(0, '#141720');
    cg.addColorStop(0.55, '#252936');
    cg.addColorStop(0.85, '#3b4152');
    cg.addColorStop(1, '#1c202c');
    c.fillStyle = cg;
    c.beginPath();
    c.moveTo(-crownW * 0.9, 0);
    c.lineTo(-crownW, -crownH);
    c.quadraticCurveTo(0, -crownH - headR * 0.1, crownW, -crownH);
    c.lineTo(crownW * 0.9, 0);
    c.closePath();
    c.fill();

    // Satin ribbon band (matches scarf tone subtly!)
    const pal = SCARF_COLORS[snowman.scarfColor] || SCARF_COLORS.burgundy;
    c.fillStyle = pal.base;
    c.fillRect(-crownW * 0.91, -crownH * 0.24, crownW * 1.82, crownH * 0.2);

    // Brim
    const bg = c.createLinearGradient(-brimW, 0, brimW, 0);
    bg.addColorStop(0, '#12151e');
    bg.addColorStop(0.65, '#2b303f');
    bg.addColorStop(1, '#1c202c');
    c.fillStyle = bg;
    c.beginPath();
    c.ellipse(0, 0, brimW, headR * 0.22, 0, 0, Math.PI * 2);
    c.fill();

    // Subtle moonlight highlight rim on brim edge
    c.strokeStyle = 'rgba(220, 232, 250, 0.28)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.ellipse(0, -1, brimW * 0.96, headR * 0.19, 0, Math.PI * 1.05, Math.PI * 2.02);
    c.stroke();

    // Fresh fallen snow dusting on top of hat & brim!
    const dAlpha = Math.min(0.9, 0.35 + dust * 0.55);
    c.fillStyle = `rgba(242, 248, 255, ${dAlpha})`;
    c.beginPath();
    c.ellipse(headR * 0.08, -crownH - 1, crownW * 0.78, headR * 0.1, 0.04, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(-brimW * 0.42, -headR * 0.08, brimW * 0.34, headR * 0.075, -0.06, 0, Math.PI * 2);
    c.fill();

    c.restore();
  }

  function drawBeanie(c, hx, hy, headR, dust) {
    const pal = SCARF_COLORS[snowman.scarfColor] || SCARF_COLORS.burgundy;
    c.save();
    c.translate(hx, hy - headR * 0.65);
    c.rotate(-0.07);

    // Shadow on forehead
    c.fillStyle = 'rgba(18, 30, 52, 0.32)';
    c.beginPath();
    c.ellipse(0, headR * 0.14, headR * 0.98, headR * 0.22, 0, 0, Math.PI * 2);
    c.fill();

    // Knit dome
    const dg = c.createRadialGradient(headR * 0.35, -headR * 0.55, headR * 0.1, 0, -headR * 0.25, headR * 1.2);
    dg.addColorStop(0, pal.light);
    dg.addColorStop(0.55, pal.base);
    dg.addColorStop(1, pal.dark);
    c.fillStyle = dg;
    c.beginPath();
    c.moveTo(-headR * 0.98, 0);
    c.quadraticCurveTo(-headR * 0.95, -headR * 1.15, 0, -headR * 1.18);
    c.quadraticCurveTo(headR * 0.95, -headR * 1.15, headR * 0.98, 0);
    c.closePath();
    c.fill();

    // Ribbed cuff
    c.fillStyle = pal.stripe;
    c.beginPath();
    c.roundRect(-headR * 1.03, -headR * 0.16, headR * 2.06, headR * 0.36, headR * 0.14);
    c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.18)';
    c.lineWidth = 1;
    for (let x = -headR * 0.85; x <= headR * 0.85; x += headR * 0.22) {
      c.beginPath();
      c.moveTo(x, -headR * 0.14);
      c.lineTo(x, headR * 0.18);
      c.stroke();
    }

    // Fluffy snow-dusted pom-pom
    const pomG = c.createRadialGradient(4, -headR * 1.32, 2, 0, -headR * 1.26, headR * 0.32);
    pomG.addColorStop(0, '#ffffff');
    pomG.addColorStop(0.7, '#e2e9f2');
    pomG.addColorStop(1, '#9fb0c7');
    c.fillStyle = pomG;
    c.beginPath();
    c.arc(0, -headR * 1.28, headR * 0.28 + dust * 2, 0, Math.PI * 2);
    c.fill();

    c.restore();
  }

  function drawFace(c, hx, hy, headR) {
    // River pebble coal eyes + smile tucked into slight snow dimples
    if (snowman.deco.eyes) {
      const eyeY = hy - headR * 0.16;
      const eyeDX = headR * 0.32;
      const drawCoal = (ex, ey, er) => {
        // Dimple shadow
        c.fillStyle = 'rgba(42, 58, 86, 0.35)';
        c.beginPath();
        c.arc(ex - 0.8, ey + 1.2, er * 1.35, 0, Math.PI * 2);
        c.fill();
        // Pebble body
        const pg = c.createRadialGradient(ex + er * 0.35, ey - er * 0.35, 0.4, ex, ey, er);
        pg.addColorStop(0, '#5a606c');
        pg.addColorStop(0.45, '#1d2129');
        pg.addColorStop(1, '#0c0e13');
        c.fillStyle = pg;
        c.beginPath();
        c.arc(ex, ey, er, 0, Math.PI * 2);
        c.fill();
        // Tiny moonlit glint
        c.fillStyle = 'rgba(255,255,255,0.68)';
        c.beginPath();
        c.arc(ex + er * 0.3, ey - er * 0.3, er * 0.22, 0, Math.PI * 2);
        c.fill();
      };

      drawCoal(hx - eyeDX, eyeY, Math.max(2.6, headR * 0.115));
      drawCoal(hx + eyeDX, eyeY, Math.max(2.6, headR * 0.115));

      // Gentle smile made of 5 tiny pebbles
      for (let i = -2; i <= 2; i++) {
        const angle = Math.PI * 0.5 + i * 0.28;
        const sx = hx + Math.cos(angle) * headR * 0.42;
        const sy = hy + Math.sin(angle) * headR * 0.42 - headR * 0.01;
        drawCoal(sx, sy, Math.max(1.4, headR * 0.062));
      }
    }

    // Realistic textured carrot nose angled gently outward-left with shadow
    if (snowman.deco.carrot) {
      const ny = hy + headR * 0.06;
      const len = headR * 0.88;
      c.save();
      c.translate(hx, ny);

      // Soft cast shadow onto cheek (away from upper-right moon!)
      c.fillStyle = 'rgba(32, 46, 74, 0.32)';
      c.beginPath();
      c.moveTo(0, 2);
      c.lineTo(-len * 0.88, len * 0.28);
      c.lineTo(-2, headR * 0.18 + 3);
      c.closePath();
      c.fill();

      // Carrot cone
      const ng = c.createLinearGradient(0, -headR * 0.14, 0, headR * 0.15);
      ng.addColorStop(0, '#f2953a');
      ng.addColorStop(0.45, '#d6681c');
      ng.addColorStop(1, '#8c3b0e');
      c.fillStyle = ng;
      c.beginPath();
      c.moveTo(2, -headR * 0.14);
      c.quadraticCurveTo(-len * 0.55, -headR * 0.04, -len, headR * 0.09);
      c.quadraticCurveTo(-len * 0.55, headR * 0.13, 2, headR * 0.14);
      c.closePath();
      c.fill();

      // Fine root crease lines
      c.strokeStyle = 'rgba(92, 34, 6, 0.35)';
      c.lineWidth = 0.9;
      [-0.25, -0.48, -0.7].forEach(frac => {
        const cx = len * frac;
        c.beginPath();
        c.moveTo(cx, -headR * 0.07 * (1 + frac));
        c.lineTo(cx - 1, headR * 0.08 * (1 + frac));
        c.stroke();
      });

      // Tiny recessed snow socket around carrot base
      c.strokeStyle = 'rgba(72, 92, 126, 0.32)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(2, 0, headR * 0.13, -Math.PI * 0.5, Math.PI * 0.5);
      c.stroke();

      c.restore();
    }
  }

  function drawSnowman(c, now) {
    if (!snowman.balls.length) return;

    // Smoothly interpolate balls toward stacked target positions
    snowman.balls.forEach(b => {
      b.x += (b.targetX - b.x) * 0.16;
      b.y += (b.targetY - b.y) * 0.16;
    });

    const base = snowman.balls[0];
    const groundY = getGroundY(base.x);

    // 1. Long soft moonlit cast shadow stretching lower-left across the meadow
    c.save();
    const totalH = snowman.balls.reduce((acc, b) => acc + b.r * 1.4, 0);
    const shGrad = c.createRadialGradient(base.x - totalH * 0.28, groundY + 6, base.r * 0.2, base.x - totalH * 0.42, groundY + 12, totalH * 0.92);
    shGrad.addColorStop(0, 'rgba(20, 34, 62, 0.46)');
    shGrad.addColorStop(0.55, 'rgba(28, 44, 78, 0.22)');
    shGrad.addColorStop(1, 'rgba(28, 44, 78, 0)');
    c.fillStyle = shGrad;
    c.beginPath();
    c.ellipse(base.x - totalH * 0.34, groundY + 8, totalH * 0.78, Math.max(14, base.r * 0.36), -0.1, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // 2. Twig arms drawn behind torso if present
    if (snowman.balls.length >= 2 && snowman.deco.arms) {
      const torso = snowman.balls[1];
      drawTwigArm(c, torso.x - torso.r * 0.8, torso.y - torso.r * 0.12, torso.r * 1.48, -1);
      drawTwigArm(c, torso.x + torso.r * 0.8, torso.y - torso.r * 0.12, torso.r * 1.48, 1);
    }

    // 3. Draw stacked snowballs with realistic contact shadows between them
    snowman.balls.forEach((b, idx) => {
      if (idx > 0) {
        // Soft ambient occlusion collar between lower ball and this one
        const prev = snowman.balls[idx - 1];
        c.fillStyle = 'rgba(42, 60, 92, 0.36)';
        c.beginPath();
        c.ellipse(b.x - 1.5, prev.y - prev.r * 0.72, b.r * 0.76, b.r * 0.22, 0, 0, Math.PI * 2);
        c.fill();
      }
      drawRealisticSnowball(c, b.x, b.y, b.r, b.rollAngle, b.snowDust, idx === 2);
    });

    // Soft packed snow lip nestled around base ball meeting the meadow
    c.save();
    const lipGrad = c.createRadialGradient(base.x, groundY + 3, base.r * 0.35, base.x, groundY + 5, base.r * 1.25);
    lipGrad.addColorStop(0, 'rgba(220, 232, 248, 0.58)');
    lipGrad.addColorStop(0.55, 'rgba(182, 200, 224, 0.24)');
    lipGrad.addColorStop(1, 'rgba(182, 200, 224, 0)');
    c.fillStyle = lipGrad;
    c.beginPath();
    c.ellipse(base.x, groundY + 3, base.r * 1.18, base.r * 0.28, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // 4. Chest buttons (wood / coal)
    if (snowman.balls.length >= 2 && snowman.deco.buttons) {
      const torso = snowman.balls[1];
      [-0.28, 0.08, 0.44].forEach(frac => {
        const bx = torso.x;
        const by = torso.y + torso.r * frac;
        const br = Math.max(3, torso.r * 0.11);
        c.fillStyle = 'rgba(42, 58, 86, 0.34)';
        c.beginPath();
        c.arc(bx - 1, by + 1.4, br * 1.32, 0, Math.PI * 2);
        c.fill();
        const bg = c.createRadialGradient(bx + br * 0.3, by - br * 0.3, 0.5, bx, by, br);
        bg.addColorStop(0, '#5a606d');
        bg.addColorStop(0.5, '#1e222b');
        bg.addColorStop(1, '#0b0e14');
        c.fillStyle = bg;
        c.beginPath();
        c.arc(bx, by, br, 0, Math.PI * 2);
        c.fill();
      });
    }

    // 5. Scarf wrapped between torso and head
    if (snowman.balls.length >= 3 && snowman.deco.scarf) {
      const head = snowman.balls[2];
      drawScarf(c, head.x, head.y + head.r * 0.72, head.r, now);
    }

    // 6. Face & Headwear
    if (snowman.balls.length >= 3) {
      const head = snowman.balls[2];
      drawFace(c, head.x, head.y, head.r);
      if (snowman.deco.hat === 'tophat') {
        drawTopHat(c, head.x, head.y, head.r, snowman.hatSnowDust);
      } else if (snowman.deco.hat === 'beanie') {
        drawBeanie(c, head.x, head.y, head.r, snowman.hatSnowDust);
      }
    }

    // 7. Subtle translucent ghost ring guiding where the next snowball will snap
    if (isBuilderOpen && snowman.balls.length > 0 && snowman.balls.length < 3) {
      const prev = snowman.balls[snowman.balls.length - 1];
      const nextR = idealBallRadius(snowman.balls.length);
      const guideY = prev.targetY - prev.r * 0.78 - nextR * 0.66;
      const pulse = 0.25 + 0.18 * Math.sin(now * 0.004);
      c.save();
      c.setLineDash([5, 6]);
      c.strokeStyle = `rgba(240, 202, 123, ${pulse})`;
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(snowman.x, guideY, nextR * 0.96, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
  }

  function drawActiveRoll(c) {
    if (!activeRoll) return;
    const r = activeRoll;
    const groundY = getGroundY(r.x);
    // Ground contact shadow beneath rolling snowball
    c.save();
    c.fillStyle = 'rgba(20, 34, 62, 0.36)';
    c.beginPath();
    c.ellipse(r.x - 4, groundY + 4, r.r * 0.98, Math.max(8, r.r * 0.24), 0, 0, Math.PI * 2);
    c.fill();
    c.restore();

    drawRealisticSnowball(c, r.x, r.y, r.r, r.rollAngle, 0.2, false);
  }

  function drawSnowflakesAndPuffs(c, dt, now) {
    const wind = Math.sin(now * 0.00028) * 18;

    snowflakes.forEach(s => {
      s.y += s.vy * dt;
      s.x += (s.vx + wind * (0.35 + s.depth * 0.65) + Math.sin(now * 0.001 * s.swayFreq + s.phase) * s.swayAmp) * dt;

      if (s.x < -12) s.x += W + 24;
      if (s.x > W + 12) s.x -= W + 24;

      // Check collision with finished snowman shoulders/hat for gentle dusting
      if (snowman.balls.length >= 3 && s.depth > 0.35) {
        const head = snowman.balls[2];
        if (Math.abs(s.x - head.x) < head.r * 1.15 && Math.abs(s.y - (head.y - head.r)) < 8) {
          snowman.hatSnowDust = Math.min(1, snowman.hatSnowDust + 0.006);
          s.y = -10;
          s.x = Math.random() * W;
          return;
        }
      }

      const groundY = getGroundY(s.x);
      if (s.y >= groundY) {
        depositSnow(s.x, 0.11 + s.depth * 0.22);
        s.y = -8 - Math.random() * 28;
        s.x = Math.random() * W;
      }

      // Soft crisp bokeh snowflake render
      const rad = s.r * (s.depth > 0.78 ? 1.55 : 1.18);
      const g = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, rad);
      g.addColorStop(0, `rgba(255, 255, 255, ${s.alpha})`);
      g.addColorStop(0.55, `rgba(232, 242, 255, ${s.alpha * 0.45})`);
      g.addColorStop(1, 'rgba(232, 242, 255, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(s.x, s.y, rad, 0, Math.PI * 2);
      c.fill();
    });

    // Snow puffs from scooping/rolling
    snowPuffs = snowPuffs.filter(p => p.life > 0);
    snowPuffs.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.07;
      p.vx *= 0.96;
      p.life -= 0.025;
      const a = Math.max(0, p.life / p.maxLife) * 0.85;
      c.fillStyle = `rgba(244, 249, 255, ${a})`;
      c.beginPath();
      c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      c.fill();
    });
  }

  function drawFireworks(c) {
    sparks = sparks.filter(p => p.life > 0);
    c.save();
    c.globalCompositeOperation = 'lighter';
    sparks.forEach(p => {
      p.px = p.x;
      p.py = p.y;
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.965;
      p.vy = p.vy * 0.965 + 0.042;
      p.life -= 0.014;
      const alpha = Math.max(0, p.life / p.maxLife);

      if (p.flash) {
        const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2.2);
        g.addColorStop(0, `hsla(${p.h}, ${p.s}%, ${p.l}%, ${alpha * 0.7})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(p.x, p.y, p.size * 2.2, 0, Math.PI * 2);
        c.fill();
      } else {
        c.strokeStyle = `hsla(${p.h}, ${p.s}%, ${p.l}%, ${alpha * 0.88})`;
        c.lineWidth = p.size;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(p.px, p.py);
        c.lineTo(p.x, p.y);
        c.stroke();
      }
    });
    c.restore();
  }

  // ---- Snow Depth Chip Updater ----
  let lastChipUpdate = 0;
  function updateSnowDepthChip(now) {
    if (now - lastChipUpdate < 900) return;
    lastChipUpdate = now;
    if (!pile || !pile.length) return;
    let sum = 0;
    for (let i = 0; i < pile.length; i++) sum += pile[i];
    const avgBase = sum / pile.length;
    const cm = Math.max(8, Math.round((avgBase - 115) * 0.42 + 10));
    snowLevelText.textContent = `Qor qalinligi: ~${cm} sm`;
  }

  // ---- Main Render Loop ----
  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    ctx.clearRect(0, 0, W, H);

    drawSkyTwinkles(ctx, now);
    drawFireworks(ctx);
    relaxPile();
    drawFallenSnowPile(ctx, now);
    drawSnowman(ctx, now);
    drawActiveRoll(ctx);
    drawSnowflakesAndPuffs(ctx, dt, now);
    updateSnowDepthChip(now);

    requestAnimationFrame(frame);
  }

  // ---- Warm Music Box / Celesta Holiday Melody ----
  let audioCtx = null;
  let isMusicPlaying = false;
  let melodyTimer = null;

  function playNote(freq, start, duration, gainPeak) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const harm = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    harm.type = 'triangle';
    osc.frequency.value = freq;
    harm.frequency.value = freq * 2;

    const harmGain = audioCtx.createGain();
    harmGain.gain.value = 0.08;

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(gainPeak, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + duration);

    osc.connect(gain);
    harm.connect(harmGain).connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(start);
    harm.start(start);
    osc.stop(start + duration + 0.05);
    harm.stop(start + duration + 0.05);
  }

  function scheduleMelody() {
    if (!isMusicPlaying) return;
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    const E = 659.25, G = 783.99, C = 523.25, D = 587.33, F = 698.46;
    const seq = [
      [E,1],[E,1],[E,2],[E,1],[E,1],[E,2],[E,1],[G,1],[C,1.5],[D,0.5],[E,4],
      [F,1],[F,1],[F,1.5],[F,0.5],[F,1],[E,1],[E,1],[E,0.5],[E,0.5],[E,1],[D,1],[D,1],[E,1],[D,2],[G,2]
    ];
    let t = audioCtx.currentTime + 0.08;
    seq.forEach(([f, beats]) => {
      playNote(f, t, Math.max(0.5, beats * 0.44), 0.11);
      t += beats * 0.32;
    });
    const totalMs = (t - audioCtx.currentTime) * 1000 + 800;
    melodyTimer = setTimeout(scheduleMelody, totalMs);
  }

  function setMusic(enabled) {
    isMusicPlaying = enabled;
    musicBtn.setAttribute('aria-pressed', String(enabled));
    musicOnIcon.hidden = !enabled;
    musicOffIcon.hidden = enabled;
    clearTimeout(melodyTimer);
    if (enabled) {
      scheduleMelody();
    }
  }

  musicBtn.addEventListener('click', () => {
    setMusic(!isMusicPlaying);
  });

  // ---- Gift Opening Flow ----
  function openGift() {
    if (giftOpened) return;
    giftOpened = true;
    giftBtn.classList.add('opening');
    setMusic(true);

    // Elegant burst right above the box
    const rect = giftBtn.getBoundingClientRect();
    launchFirework(rect.left + rect.width / 2, rect.top + 30);

    setTimeout(() => {
      introView.hidden = true;
      greetingView.hidden = false;

      // Choreographed classy champagne fireworks
      [0, 320, 720, 1250].forEach(delay => {
        setTimeout(() => {
          launchFirework(W * (0.2 + Math.random() * 0.6), H * (0.14 + Math.random() * 0.28));
        }, delay);
      });

      fireworkInterval = setInterval(() => {
        if (!document.hidden && sparks.length < 260) {
          launchFirework(W * (0.12 + Math.random() * 0.76), H * (0.12 + Math.random() * 0.32));
        }
      }, 2400);

      // Smooth typewriter greeting
      const hello = personName ? `Assalomu alaykum, ${personName}!` : 'Assalomu alaykum!';
      const msg = `${hello} Yangi 2027-yilda sizga mustahkam sog‘liq, xotirjamlik va ulkan omad tilayman. Barcha ezgu orzularingiz ushalsin!`;
      let i = 0;
      const typer = setInterval(() => {
        greetingTextEl.textContent = msg.slice(0, ++i);
        if (i >= msg.length) clearInterval(typer);
      }, 36);
    }, 520);
  }
  giftBtn.addEventListener('click', openGift);

  // ---- Snowman Builder Controls ----
  function openBuilder() {
    isBuilderOpen = true;
    document.body.classList.add('builder-open');
    builderPanel.hidden = false;
    updateBuilderUI();
    if (snowman.balls.length === 0) {
      showToast('Pastdagi qor ustida sudrab birinchi shar yasang!');
    }
  }

  function closeBuilder() {
    isBuilderOpen = false;
    document.body.classList.remove('builder-open');
    builderPanel.hidden = true;
    activeRoll = null;
  }

  toggleBuilderBtn.addEventListener('click', openBuilder);
  closeBuilderBtn.addEventListener('click', closeBuilder);
  quickScoopBtn.addEventListener('click', quickScoopAction);

  // Decoration chips
  document.querySelectorAll('.deco-chip[data-deco]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.deco;
      if (key === 'hat') {
        const order = ['tophat', 'beanie', 'none'];
        snowman.deco.hat = order[(order.indexOf(snowman.deco.hat) + 1) % order.length];
      } else {
        snowman.deco[key] = !snowman.deco[key];
      }
      updateBuilderUI();
    });
  });

  // Scarf color swatches
  document.querySelectorAll('.swatch[data-scarf-color]').forEach(sw => {
    sw.addEventListener('click', () => {
      snowman.scarfColor = sw.dataset.scarfColor;
      snowman.deco.scarf = true;
      document.querySelectorAll('.swatch').forEach(x => x.classList.toggle('active', x === sw));
      updateBuilderUI();
    });
  });

  dressAllBtn.addEventListener('click', () => {
    snowman.deco = {
      eyes: true,
      carrot: true,
      buttons: true,
      arms: true,
      scarf: true,
      hat: snowman.deco.hat === 'none' ? 'tophat' : snowman.deco.hat
    };
    updateBuilderUI();
    showToast('Qorbobo to‘liq bezatildi');
  });

  resetSnowmanBtn.addEventListener('click', () => {
    snowman.balls = [];
    snowman.hatSnowDust = 0;
    snowman.x = W * 0.5;
    activeRoll = null;
    updateBuilderUI();
    showToast('Yangi qorbobo yasash uchun qor ustida sudrang');
  });

  // ---- Save Crisp Postcard PNG Snapshot ----
  saveSnapshotBtn.addEventListener('click', () => {
    try {
      const out = document.createElement('canvas');
      out.width = canvas.width;
      out.height = canvas.height;
      const oc = out.getContext('2d');
      oc.scale(DPR, DPR);

      // Draw cover-fitted background photograph matching CSS
      if (bgImage.complete && bgImage.naturalWidth) {
        const iw = bgImage.naturalWidth;
        const ih = bgImage.naturalHeight;
        const scale = Math.max(W / iw, H / ih);
        const dw = iw * scale;
        const dh = ih * scale;
        const dx = (W - dw) * 0.5;
        const dy = (H - dh) * 0.68;
        oc.drawImage(bgImage, dx, dy, dw, dh);
      } else {
        oc.fillStyle = '#071020';
        oc.fillRect(0, 0, W, H);
      }

      // Soft vignette
      const vg = oc.createLinearGradient(0, 0, 0, H);
      vg.addColorStop(0, 'rgba(4,10,24,0.36)');
      vg.addColorStop(0.5, 'rgba(5,12,26,0.06)');
      vg.addColorStop(1, 'rgba(5,11,24,0.22)');
      oc.fillStyle = vg;
      oc.fillRect(0, 0, W, H);

      // Composite live canvas (stars, snow, pile, snowman!)
      oc.drawImage(canvas, 0, 0, W, H);

      // Subtle tasteful postcard typography
      oc.textAlign = 'center';
      oc.fillStyle = '#f0ca7b';
      oc.shadowColor = 'rgba(0,0,0,0.6)';
      oc.shadowBlur = 18;
      oc.font = `700 ${Math.round(Math.min(W * 0.14, 96))}px Georgia, serif`;
      oc.fillText('2027', W / 2, Math.max(105, H * 0.18));

      oc.fillStyle = '#f8f5ee';
      oc.font = `italic 600 ${Math.round(Math.min(W * 0.055, 36))}px Georgia, serif`;
      oc.fillText('Yangi yilingiz muborak bo‘lsin!', W / 2, Math.max(145, H * 0.18 + 44));

      oc.font = `italic 500 ${Math.round(Math.min(W * 0.032, 20))}px Georgia, serif`;
      oc.fillStyle = 'rgba(240, 202, 123, 0.92)';
      const sign = personName ? `${personName} uchun — Behruzdan` : '— Behruzdan';
      oc.fillText(sign, W / 2, Math.max(175, H * 0.18 + 76));

      const url = out.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `yangi-yil-2027-qorbobo.png`;
      a.click();
      showToast('Tabrik rasmi saqlandi!');
    } catch (err) {
      showToast('Rasmni saqlashda xatolik yuz berdi');
    }
  });

  // ---- Share Personal Link Modal ----
  function buildShareUrl(name) {
    const base = window.location.href.split('?')[0].split('#')[0];
    const clean = name.trim();
    return clean ? `${base}?${encodeURIComponent(clean)}` : base;
  }

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function updateSharePreview() {
    shareLinkPreview.textContent = buildShareUrl(recipientInput.value);
    copyFeedback.textContent = '';
  }

  shareBtn.addEventListener('click', () => {
    recipientInput.value = personName;
    updateSharePreview();
    shareModal.hidden = false;
    setTimeout(() => recipientInput.focus(), 60);
  });

  recipientInput.addEventListener('input', updateSharePreview);
  closeShareBtn.addEventListener('click', () => { shareModal.hidden = true; });
  shareModal.addEventListener('click', (e) => {
    if (e.target === shareModal) shareModal.hidden = true;
  });

  copyRichBtn.addEventListener('click', async () => {
    const name = recipientInput.value.trim();
    const url = buildShareUrl(name);
    const label = name
      ? `${name}, sizga Yangi yil 2027 sovg‘asi bor — ochish uchun bosing`
      : 'Sizga Yangi yil 2027 sovg‘asi bor — ochish uchun bosing';
    try {
      if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
        const html = `<a href="${escapeHtml(url)}">${escapeHtml(label)}</a>`;
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': new Blob([html], { type: 'text/html' }),
            'text/plain': new Blob([`${label}\n${url}`], { type: 'text/plain' })
          })
        ]);
        copyFeedback.textContent = 'Matnli havola nusxalandi! Telegramga Ctrl+V qiling.';
        return;
      }
      await navigator.clipboard.writeText(`${label}\n${url}`);
      copyFeedback.textContent = 'Matn va havola nusxalandi!';
    } catch {
      copyFeedback.textContent = 'Nusxalashda xatolik — havolani qo‘lda belgilang';
    }
  });

  copyLinkBtn.addEventListener('click', async () => {
    const url = buildShareUrl(recipientInput.value);
    try {
      await navigator.clipboard.writeText(url);
      copyFeedback.textContent = 'Qisqa havola nusxalandi!';
    } catch {
      copyFeedback.textContent = 'Havolani qo‘lda belgilab nusxalang';
    }
  });

  // Escape closes modals / builder
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!shareModal.hidden) shareModal.hidden = true;
      else if (isBuilderOpen) closeBuilder();
    }
  });

  // Initialize & run
  resize();
  window.addEventListener('resize', resize);
  updateBuilderUI();
  requestAnimationFrame(frame);
})();
