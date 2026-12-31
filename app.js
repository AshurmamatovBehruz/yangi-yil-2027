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

  const countdownChip = document.getElementById('countdownChip');
  const countdownText = document.getElementById('countdownText');
  const windBtn = document.getElementById('windBtn');
  const wishBtn = document.getElementById('wishBtn');
  const wishModal = document.getElementById('wishModal');
  const wishInput = document.getElementById('wishInput');
  const launchWishBtn = document.getElementById('launchWishBtn');
  const closeWishBtn = document.getElementById('closeWishBtn');
  const snowDrawBtn = document.getElementById('snowDrawBtn');
  const saveStoryBtn = document.getElementById('saveStoryBtn');
  const customMsgInput = document.getElementById('customMsgInput');
  const toggleQrBtn = document.getElementById('toggleQrBtn');
  const qrBox = document.getElementById('qrBox');
  const qrImg = document.getElementById('qrImg');
  const downloadQrCardBtn = document.getElementById('downloadQrCardBtn');

  // ---- Greeting Templates (?t=dost|oila|hamkasb or &m=custom) ----
  const GREETING_TEMPLATES = {
    dost: (hello) => `${hello} Do‘stim, yangi 2027-yilda senga mustahkam sog‘liq, cheksiz energiya va eng zo‘r g‘alabalar tilayman. Barcha rejalaring amalga oshsin!`,
    oila: (hello) => `${hello} Xonadoningizga tinchlik, fayzu baraka va mustahkam sog‘liq tilayman. Yangi 2027-yil barcha yaqinlaringizga baxt va quvonch olib kelsin!`,
    hamkasb: (hello) => `${hello} Yangi 2027-yilda ishlaringizga rivoj, ulkan muvaffaqiyatlar va yangi marralar tilayman. Hamkorligimiz doimo samarali bo‘lsin!`,
    default: (hello) => `${hello} Yangi 2027-yilda sizga mustahkam sog‘liq, xotirjamlik va ulkan omad tilayman. Barcha ezgu orzularingiz ushalsin!`
  };
  const urlParamsAll = new URLSearchParams(window.location.search);
  const activeTemplateKey = (urlParamsAll.get('t') || '').trim().toLowerCase();
  const customMessageParam = (urlParamsAll.get('m') || '').trim();

  const musicBtn = document.getElementById('musicBtn');
  const musicOnIcon = document.getElementById('musicOnIcon');
  const musicOffIcon = document.getElementById('musicOffIcon');
  const bgMusic = document.getElementById('bgMusic');
  const fourierCanvas = document.getElementById('fourierCanvas');
  const fCtx = fourierCanvas ? fourierCanvas.getContext('2d') : null;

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
          Math.sin(t * Math.PI * 2.2 - 0.5) * 10 +
          Math.sin(t * Math.PI * 5.0 + 1.1) * 4 +
          Math.sin(t * Math.PI * 11.0 + 0.3) * 1.8;
        next[i] = Math.max(112, startDepth + drift);
      }
    }
    pile = next;
    targetPileMax = Math.round(Math.max(175, Math.min(240, H * 0.28)));
    seedSurfaceFlakes();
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
    if (typeof resizeFourier === 'function') resizeFourier();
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

  // ---- Pre-rendered 6-Pointed Crystalline Snowflake Sprites ----
  const flakeSprites = [];
  function createFlakeSprites() {
    for (let v = 0; v < 4; v++) {
      const sz = 44;
      const fc = document.createElement('canvas');
      fc.width = sz;
      fc.height = sz;
      const g = fc.getContext('2d');
      g.translate(sz / 2, sz / 2);

      // Soft icy glow backing
      const bg = g.createRadialGradient(0, 0, 0, 0, 0, sz * 0.45);
      bg.addColorStop(0, 'rgba(255,255,255,0.45)');
      bg.addColorStop(0.5, 'rgba(220,236,255,0.14)');
      bg.addColorStop(1, 'rgba(220,236,255,0)');
      g.fillStyle = bg;
      g.beginPath();
      g.arc(0, 0, sz * 0.45, 0, Math.PI * 2);
      g.fill();

      g.strokeStyle = 'rgba(248,252,255,0.96)';
      g.lineCap = 'round';
      const armLen = 14 + (v % 2) * 2.2;
      const barbPos1 = 0.42 + (v * 0.04);
      const barbPos2 = 0.72;
      const barbAngle = 0.56 + (v % 3) * 0.08;

      for (let a = 0; a < 6; a++) {
        g.save();
        g.rotate((a * Math.PI) / 3);
        // Main spine
        g.lineWidth = v === 2 ? 1.7 : 1.35;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -armLen);
        g.stroke();

        // Inner pair of feathery crystal branches
        const y1 = -armLen * barbPos1;
        const b1 = armLen * (0.34 - (v % 2) * 0.05);
        g.lineWidth = 1.05;
        g.beginPath();
        g.moveTo(0, y1);
        g.lineTo(-Math.sin(barbAngle) * b1, y1 - Math.cos(barbAngle) * b1);
        g.moveTo(0, y1);
        g.lineTo(Math.sin(barbAngle) * b1, y1 - Math.cos(barbAngle) * b1);
        g.stroke();

        // Outer pair of delicate crystal branches
        const y2 = -armLen * barbPos2;
        const b2 = armLen * 0.22;
        g.lineWidth = 0.9;
        g.beginPath();
        g.moveTo(0, y2);
        g.lineTo(-Math.sin(barbAngle) * b2, y2 - Math.cos(barbAngle) * b2);
        g.moveTo(0, y2);
        g.lineTo(Math.sin(barbAngle) * b2, y2 - Math.cos(barbAngle) * b2);
        g.stroke();

        if (v === 1 || v === 3) {
          // Tiny hexagonal plate facet near center
          g.lineWidth = 0.85;
          g.beginPath();
          g.moveTo(-2.8, -3.2);
          g.lineTo(2.8, -3.2);
          g.stroke();
        }
        g.restore();
      }
      // Crisp bright star core
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(0, 0, 1.5, 0, Math.PI * 2);
      g.fill();
      flakeSprites.push(fc);
    }
  }
  createFlakeSprites();

  // ---- Visible Landed Snowflakes & Fluffy Powder Clumps on the Ground ----
  let surfaceFlakes = [];
  function seedSurfaceFlakes() {
    surfaceFlakes = [];
    const target = Math.min(220, Math.max(110, Math.round(W * 0.16)));
    for (let i = 0; i < target; i++) {
      const px = Math.random() * W;
      surfaceFlakes.push({
        x: px,
        depthOff: Math.pow(Math.random(), 1.45) * 68, // concentrated near fresh crest
        size: 1.8 + Math.random() * 5.2,
        sprite: Math.floor(Math.random() * 4),
        isCrystal: Math.random() < 0.48,
        rot: Math.random() * Math.PI * 2,
        alpha: 0.42 + Math.random() * 0.52,
        twinklePhase: Math.random() * Math.PI * 2
      });
    }
  }

  // ---- Realistic Multi-layer Snowfall (Crystals + Powder + Bokeh) ----
  const FLAKES_COUNT = 210;
  const snowflakes = Array.from({ length: FLAKES_COUNT }, (_, idx) => {
    const depth = idx < 80 ? Math.random() * 0.35 : (idx < 170 ? 0.35 + Math.random() * 0.4 : 0.75 + Math.random() * 0.25);
    return makeFlake(depth, Math.random() * window.innerHeight);
  });

  function makeFlake(depth, startY) {
    const kindRand = Math.random();
    const kind = depth > 0.78 && kindRand < 0.55
      ? 'bokeh'
      : (depth > 0.32 && kindRand < 0.62 ? 'crystal' : 'powder');
    return {
      x: Math.random() * (W || 1200),
      y: startY !== undefined ? startY : (-10 - Math.random() * 38),
      r: kind === 'crystal' ? (4.8 + depth * 5.6) : (1.0 + depth * 3.0),
      vy: 22 + depth * 60,
      vx: (Math.random() - 0.5) * 14,
      swayAmp: 7 + depth * 18,
      swayFreq: 0.55 + Math.random() * 0.85,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 1.4,
      sprite: Math.floor(Math.random() * 4),
      kind,
      alpha: 0.45 + depth * 0.5,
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
      hat: 'tophat',      // 'none' | 'tophat' | 'beanie'
      lantern: false,
      pine: false
    },
    scarfColor: 'burgundy',
    hatSnowDust: 0,       // Falling snow collects on hat brim!
    shoulderDust: 0
  };

  // Interactive snow drawing strokes, sky wish lanterns & opening sparkler ribbons
  let snowDrawMode = false;
  let snowDrawStrokes = []; // array of [{x, yOff}]
  let activeStroke = null;
  let wishLanterns = [];
  let openingRibbons = [];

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

      // Literally scoop fallen snow & resting snowflake crystals beneath the rolling ball!
      const scoopW = Math.max(22, activeRoll.r * 0.98);
      const scooped = scoopSnow(activeRoll.x, scoopW, dist * 0.22);
      const gain = dist * 0.14 + scooped * 0.11;
      activeRoll.r = Math.min(activeRoll.maxR, activeRoll.r + gain);

      // Remove surface snowflakes from the carved trench as they roll into the snowball!
      surfaceFlakes = surfaceFlakes.filter(sf => !(Math.abs(sf.x - activeRoll.x) < scoopW * 0.8 && sf.depthOff < 24));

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

    // Draw/write directly into the snow when Qorga yozish mode is active
    if (isBuilderOpen && snowDrawMode && py >= groundY - 12) {
      activeStroke = [{ x: px, yOff: Math.max(4, py - groundY) }];
      snowDrawStrokes.push(activeStroke);
      spawnSnowPuff(px, py, 3, 0.5);
      canvas.setPointerCapture(e.pointerId);
      return;
    }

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
    if (activeStroke) {
      const groundY = getGroundY(e.clientX);
      const yOff = Math.max(4, Math.min(H - groundY - 4, e.clientY - groundY));
      const last = activeStroke[activeStroke.length - 1];
      if (!last || Math.hypot(e.clientX - last.x, yOff - last.yOff) > 4) {
        activeStroke.push({ x: e.clientX, yOff });
        if (Math.random() < 0.4) spawnSnowPuff(e.clientX, groundY + yOff, 1, 0.35);
      }
      return;
    }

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
    if (activeStroke) {
      activeStroke = null;
      return;
    }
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

  // Seamless tiled snow powder pattern (built once from snowTexCanvas)
  let snowPattern = null;

  function drawFallenSnowPile(c, now) {
    if (!pile || !pile.length) return;
    if (!snowPattern) {
      snowPattern = c.createPattern(snowTexCanvas, 'repeat');
    }

    c.save();

    // Soft ambient fluffy shadow layer just BEHIND crest so drifts look piled high, not flat ice
    c.beginPath();
    c.moveTo(0, H);
    for (let i = 0; i < pile.length; i++) {
      const px = i * PILE_STEP;
      const py = H - pile[i] - 5;
      if (i === 0) c.lineTo(px, py);
      else {
        const prevX = (i - 1) * PILE_STEP;
        const prevY = H - pile[i - 1] - 5;
        c.quadraticCurveTo(prevX, prevY, (prevX + px) * 0.5, (prevY + py) * 0.5);
      }
    }
    c.lineTo(W, H - pile[pile.length - 1] - 5);
    c.lineTo(W, H);
    c.closePath();
    const backMist = c.createLinearGradient(0, H - 190, 0, H - 100);
    backMist.addColorStop(0, 'rgba(232, 240, 252, 0.34)');
    backMist.addColorStop(1, 'rgba(180, 198, 224, 0)');
    c.fillStyle = backMist;
    c.fill();

    // Main undulating powdery snowbank path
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

    // Clip and paint real grainy powder snow texture (no flat plastic/ice sheet!)
    c.save();
    c.clip();

    // Textured powder base
    c.fillStyle = snowPattern || '#dce6f4';
    c.globalAlpha = 0.72;
    c.fillRect(0, 0, W, H);
    c.globalAlpha = 1;

    // Sculpted cool-white moonlight shading + soft blue powder hollows fading into photo meadow
    const maxH = Math.max(120, ...pile);
    const shade = c.createLinearGradient(0, H - maxH - 6, 0, H);
    shade.addColorStop(0, 'rgba(246, 250, 255, 0.86)');   // Bright fresh powder crest
    shade.addColorStop(0.16, 'rgba(218, 229, 244, 0.66)'); // Fluffy mid-drift
    shade.addColorStop(0.42, 'rgba(164, 182, 210, 0.42)'); // Soft moonlit blue powder
    shade.addColorStop(0.85, 'rgba(116, 136, 168, 0.24)'); // Deep blend into real photo snow
    shade.addColorStop(1, 'rgba(92, 112, 146, 0.20)');
    c.fillStyle = shade;
    c.fillRect(0, 0, W, H);

    // Subtle soft rounded powder mounds scattered along the fresh drift surface
    for (let i = 0; i < pile.length; i += 18) {
      const mx = i * PILE_STEP;
      const my = H - pile[i] + 10 + (i % 5) * 4;
      const mr = 24 + (i % 3) * 14;
      const mg = c.createRadialGradient(mx + 4, my - 5, 2, mx, my, mr);
      mg.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
      mg.addColorStop(0.55, 'rgba(210, 224, 244, 0.14)');
      mg.addColorStop(1, 'rgba(130, 150, 182, 0)');
      c.fillStyle = mg;
      c.beginPath();
      c.ellipse(mx, my, mr * 1.4, mr * 0.42, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Real visible fallen snowflakes & tiny powder clumps resting ON the snow!
    for (let i = 0; i < surfaceFlakes.length; i++) {
      const sf = surfaceFlakes[i];
      const gy = getGroundY(sf.x);
      const fy = gy + sf.depthOff;
      if (fy > H) continue;
      const twinkle = 0.72 + 0.28 * Math.sin(now * 0.0022 + sf.twinklePhase);
      if (sf.isCrystal && flakeSprites.length) {
        c.save();
        c.translate(sf.x, fy);
        c.rotate(sf.rot);
        c.scale(1, 0.52); // foreshortened perspective lying flat on the snowy ground!
        c.globalAlpha = sf.alpha * twinkle;
        const s = sf.size * 2.4;
        c.drawImage(flakeSprites[sf.sprite], -s / 2, -s / 2, s, s);
        c.restore();
      } else {
        // Tiny fluffy snow clump speck sitting on ground
        c.fillStyle = `rgba(248, 252, 255, ${sf.alpha * twinkle * 0.85})`;
        c.beginPath();
        c.ellipse(sf.x, fy, sf.size * 0.9, sf.size * 0.45, 0, 0, Math.PI * 2);
        c.fill();
      }
    }

    c.restore(); // end snowbank clip

    // Soft puffy snowflake tufts right along the crest silhouette (breaks up any flat line!)
    for (let i = 1; i < pile.length - 1; i += 3) {
      const px = i * PILE_STEP;
      const py = H - pile[i];
      const tuftR = 2.6 + ((i * 13) % 7) * 0.52;
      const tg = c.createRadialGradient(px + 0.5, py - 0.6, 0, px, py, tuftR);
      tg.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
      tg.addColorStop(0.55, 'rgba(232, 242, 254, 0.34)');
      tg.addColorStop(1, 'rgba(232, 242, 254, 0)');
      c.fillStyle = tg;
      c.beginPath();
      c.arc(px, py, tuftR, 0, Math.PI * 2);
      c.fill();
    }

    // Crisp diamond sparkle glints across fresh snow surface
    for (let i = 5; i < pile.length; i += 16) {
      const glint = Math.pow(0.5 + 0.5 * Math.sin(now * 0.0018 + i * 2.1), 16);
      if (glint > 0.32) {
        const px = i * PILE_STEP;
        const py = H - pile[i] + 5 + ((i * 7) % 24);
        c.fillStyle = `rgba(255, 255, 255, ${glint * 0.92})`;
        c.beginPath();
        c.arc(px, py, 1.3, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Subtle warm prompt glow along the snow when builder is open and balls remain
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

    // 6. Face, Headwear, Pine Sprig & Warm Glowing Lantern
    if (snowman.balls.length >= 3) {
      const head = snowman.balls[2];
      drawFace(c, head.x, head.y, head.r);
      if (snowman.deco.hat === 'tophat') {
        drawTopHat(c, head.x, head.y, head.r, snowman.hatSnowDust);
      } else if (snowman.deco.hat === 'beanie') {
        drawBeanie(c, head.x, head.y, head.r, snowman.hatSnowDust);
      }

      // Fresh pine sprig accent tucked near hat/scarf
      if (snowman.deco.pine) {
        c.save();
        c.translate(head.x + head.r * 0.62, head.y - head.r * 0.72);
        c.rotate(0.42);
        c.strokeStyle = '#4e3522';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(0, 8);
        c.lineTo(0, -16);
        c.stroke();
        c.strokeStyle = '#2d6a4f';
        c.lineWidth = 1.6;
        for (let k = -14; k <= 2; k += 4) {
          c.beginPath();
          c.moveTo(0, k);
          c.lineTo(-9, k - 5);
          c.moveTo(0, k);
          c.lineTo(9, k - 5);
          c.stroke();
        }
        // Subtle red winter berries
        c.fillStyle = '#c1272d';
        [[-2, -2], [3, 0], [0, 3]].forEach(([bx, by]) => {
          c.beginPath();
          c.arc(bx, by, 2.2, 0, Math.PI * 2);
          c.fill();
        });
        c.restore();
      }
    }

    // Warm glowing lantern hanging from right hand (casts golden light on snow!)
    if (snowman.balls.length >= 2 && snowman.deco.lantern) {
      const torso = snowman.balls[1];
      const lx = torso.x + torso.r * 1.66;
      const ly = torso.y - torso.r * 0.42;
      const flick = 0.88 + 0.12 * Math.sin(now * 0.008) + 0.05 * Math.cos(now * 0.017);

      // Soft warm radial pool over snowman & fallen snow
      c.save();
      const pool = c.createRadialGradient(lx, ly + 12, 4, lx, ly + 18, torso.r * 3.1);
      pool.addColorStop(0, `rgba(255, 208, 118, ${0.42 * flick})`);
      pool.addColorStop(0.45, `rgba(255, 178, 76, ${0.14 * flick})`);
      pool.addColorStop(1, 'rgba(255, 165, 60, 0)');
      c.fillStyle = pool;
      c.beginPath();
      c.arc(lx, ly + 18, torso.r * 3.1, 0, Math.PI * 2);
      c.fill();

      // Lantern handle & iron frame
      c.strokeStyle = '#2b241d';
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(lx, ly - 10);
      c.lineTo(lx, ly + 2);
      c.stroke();

      c.fillStyle = '#26201a';
      c.beginPath();
      c.moveTo(lx - 9, ly + 4);
      c.lineTo(lx + 9, ly + 4);
      c.lineTo(lx + 6, ly - 1);
      c.lineTo(lx - 6, ly - 1);
      c.closePath();
      c.fill();

      // Glowing glass chamber
      const glass = c.createRadialGradient(lx, ly + 14, 1, lx, ly + 14, 11);
      glass.addColorStop(0, '#fff7dc');
      glass.addColorStop(0.55, '#ffc456');
      glass.addColorStop(1, '#d97a16');
      c.fillStyle = glass;
      c.fillRect(lx - 6.5, ly + 4, 13, 18);

      // Frame bars & base
      c.strokeStyle = '#2b241d';
      c.lineWidth = 1.5;
      c.strokeRect(lx - 6.5, ly + 4, 13, 18);
      c.fillStyle = '#26201a';
      c.fillRect(lx - 8, ly + 22, 16, 4);
      c.restore();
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
      s.rot += s.rotSpeed * dt;

      if (s.x < -16) s.x += W + 32;
      if (s.x > W + 16) s.x -= W + 32;

      // Check collision with finished snowman shoulders/hat for gentle dusting
      if (snowman.balls.length >= 3 && s.depth > 0.35) {
        const head = snowman.balls[2];
        if (Math.abs(s.x - head.x) < head.r * 1.15 && Math.abs(s.y - (head.y - head.r)) < 8) {
          snowman.hatSnowDust = Math.min(1, snowman.hatSnowDust + 0.006);
          spawnSnowPuff(s.x, s.y, 1, 0.35);
          Object.assign(s, makeFlake(s.depth));
          return;
        }
      }

      const groundY = getGroundY(s.x);
      if (s.y >= groundY) {
        depositSnow(s.x, 0.14 + s.depth * 0.28);
        // Visibly land the snowflake onto the snowy ground!
        if (Math.random() < 0.72) {
          surfaceFlakes.push({
            x: s.x,
            depthOff: Math.random() * 20,
            size: s.kind === 'crystal' ? Math.min(6.4, s.r * 0.65) : Math.max(1.8, s.r * 1.15),
            sprite: s.sprite,
            isCrystal: s.kind === 'crystal',
            rot: s.rot,
            alpha: 0.62 + Math.random() * 0.36,
            twinklePhase: Math.random() * Math.PI * 2
          });
          if (surfaceFlakes.length > 260) {
            surfaceFlakes.shift();
          }
          spawnSnowPuff(s.x, groundY, 1, 0.28);
        }
        Object.assign(s, makeFlake(s.depth));
        return;
      }

      // Compute soft snow-clear zone around greeting card so flakes never obscure text or '2027'
      let flakeFade = 1;
      if (giftOpened && !greetingView.hidden) {
        const card = greetingView.querySelector('.greeting-card');
        if (card) {
          const r = card.getBoundingClientRect();
          const padX = 28;
          const padY = 18;
          const dx = Math.max(r.left - padX - s.x, 0, s.x - (r.right + padX));
          const dy = Math.max(r.top - padY - s.y, 0, s.y - (r.bottom + padY));
          const dist = Math.hypot(dx, dy);
          if (dist < 42) {
            flakeFade = (dist / 42) * 0.08;
          }
        }
      }
      const effAlpha = s.alpha * flakeFade;
      if (effAlpha < 0.02) {
        return;
      }

      if (s.kind === 'crystal' && flakeSprites.length) {
        c.save();
        c.translate(s.x, s.y);
        c.rotate(s.rot);
        c.globalAlpha = effAlpha;
        const drawSz = s.r * 2.15;
        c.drawImage(flakeSprites[s.sprite], -drawSz / 2, -drawSz / 2, drawSz, drawSz);
        c.restore();
      } else if (s.kind === 'bokeh') {
        const rad = s.r * 1.7;
        const g = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, rad);
        g.addColorStop(0, `rgba(255, 255, 255, ${effAlpha * 0.75})`);
        g.addColorStop(0.5, `rgba(230, 242, 255, ${effAlpha * 0.28})`);
        g.addColorStop(1, 'rgba(230, 242, 255, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(s.x, s.y, rad, 0, Math.PI * 2);
        c.fill();
      } else {
        // Crisp fluffy powder flake
        c.fillStyle = `rgba(248, 252, 255, ${effAlpha * 0.9})`;
        c.beginPath();
        c.arc(s.x, s.y, Math.max(0.9, s.r * 0.75), 0, Math.PI * 2);
        c.fill();
      }
    });

    // Snow puffs from landing/scooping/rolling
    snowPuffs = snowPuffs.filter(p => p.life > 0);
    snowPuffs.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.06;
      p.vx *= 0.95;
      p.life -= 0.028;
      const a = Math.max(0, p.life / p.maxLife) * 0.85;
      c.fillStyle = `rgba(246, 251, 255, ${a})`;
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

  // ---- Snow Depth Chip Updater (no-op if chip removed) ----
  let lastChipUpdate = 0;
  function updateSnowDepthChip(now) {
    if (!snowLevelText || now - lastChipUpdate < 900) return;
    lastChipUpdate = now;
    if (!pile || !pile.length) return;
    let sum = 0;
    for (let i = 0; i < pile.length; i++) sum += pile[i];
    const avgBase = sum / pile.length;
    const cm = Math.max(8, Math.round((avgBase - 115) * 0.42 + 10));
    snowLevelText.textContent = `Qor qalinligi: ~${cm} sm`;
  }

  // ---- Exact Mathematical Fourier Epicycles Animation for '2027' ONLY ----
  const FOURIER_DURATION_MS = 6800; // synced cleanly with music.m4a drop around 7s!
  let fourierStartTime = null;
  let fourierDropFired = false;
  let fourierW = 560;
  let fourierH = 185;
  const fourierTrails = (window.FOURIER_2027 || []).map(() => []);

  function resizeFourier() {
    if (!fourierCanvas || !fCtx) return;
    const rect = fourierCanvas.parentElement.getBoundingClientRect();
    fourierW = Math.max(260, Math.round(rect.width || Math.min(560, W * 0.92)));
    fourierH = Math.max(100, Math.round(rect.height || 170));
    fourierCanvas.width = Math.round(fourierW * DPR);
    fourierCanvas.height = Math.round(fourierH * DPR);
    fCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function evalEpicycles(coeffs, t) {
    let x = 0, y = 0;
    const joints = [];
    for (let i = 0; i < coeffs.length; i++) {
      const [k, re, im] = coeffs[i];
      const ang = 2 * Math.PI * k * t;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const dx = re * ca - im * sa;
      const dy = re * sa + im * ca;
      const px = x, py = y;
      x += dx;
      y += dy;
      if (i > 0) {
        joints.push({ px, py, x, y, r: Math.hypot(dx, dy) });
      }
    }
    return { x, y, joints };
  }

  function drawFourier2027(now) {
    if (!fourierCanvas || !fCtx || !giftOpened || !window.FOURIER_2027) return;
    if (fourierStartTime === null) {
      fourierStartTime = now;
      resizeFourier();
    }
    const elapsed = now - fourierStartTime;
    const t = Math.min(1, elapsed / FOURIER_DURATION_MS);
    const fadeCircles = t < 1 ? 1 : Math.max(0, 1 - (elapsed - FOURIER_DURATION_MS) / 850);

    // Fire euphoric celebratory burst right as '2027' finishes drawing (synced to music drop!)
    if (t >= 1 && !fourierDropFired) {
      fourierDropFired = true;
      [0.24, 0.5, 0.76].forEach((xf, idx) => {
        setTimeout(() => launchFirework(W * xf, H * (0.16 + (idx % 2) * 0.08)), idx * 140);
      });
    }

    fCtx.clearRect(0, 0, fourierW, fourierH);

    // Fit all 4 digits cleanly inside fourierCanvas box
    const scale = Math.min(fourierW / 3.15, fourierH * 0.74);
    const cx = fourierW * 0.5;
    const cy = fourierH * 0.52;

    const contours = window.FOURIER_2027;
    const breath = t >= 1 ? (0.85 + 0.15 * Math.sin(now * 0.0028)) : 1;

    // 1. Draw each contour's progressive Fourier trail
    contours.forEach((item, idx) => {
      const trail = fourierTrails[idx];
      const maxSteps = 260;
      const targetSteps = Math.floor(t * maxSteps);
      while (trail.length <= targetSteps && trail.length <= maxSteps) {
        const st = Math.min(1, trail.length / maxSteps);
        const pt = evalEpicycles(item.coeffs, st);
        trail.push([pt.x, pt.y]);
      }

      if (trail.length > 1) {
        fCtx.save();
        fCtx.strokeStyle = item.color;
        fCtx.lineJoin = 'round';
        fCtx.lineCap = 'round';

        // Soft glowing outer halo
        fCtx.shadowColor = item.color;
        fCtx.shadowBlur = t >= 1 ? 14 * breath : 10;
        fCtx.lineWidth = Math.max(2, scale * 0.025);
        fCtx.beginPath();
        for (let i = 0; i < trail.length; i++) {
          const px = cx + trail[i][0] * scale;
          const py = cy + trail[i][1] * scale;
          if (i === 0) fCtx.moveTo(px, py);
          else fCtx.lineTo(px, py);
        }
        if (t >= 1) fCtx.closePath();
        fCtx.stroke();

        // Crisp bright inner core stroke
        fCtx.shadowBlur = 0;
        fCtx.globalAlpha = 0.85;
        fCtx.strokeStyle = '#ffffff';
        fCtx.lineWidth = Math.max(0.8, scale * 0.007);
        fCtx.stroke();
        fCtx.restore();
      }
    });

    // 2. Draw rotating Fourier epicycle circles & vector arms while tracing
    if (fadeCircles > 0.01) {
      fCtx.save();
      contours.forEach((item) => {
        const res = evalEpicycles(item.coeffs, t);
        const col = item.color;

        // Delicate rotating harmonic circles
        fCtx.strokeStyle = col;
        res.joints.forEach((j, ji) => {
          const rad = j.r * scale;
          if (rad < 1.2 || ji > 18) return;
          fCtx.globalAlpha = fadeCircles * (ji < 5 ? 0.34 : 0.18);
          fCtx.lineWidth = 0.9;
          fCtx.beginPath();
          fCtx.arc(cx + j.px * scale, cy + j.py * scale, rad, 0, Math.PI * 2);
          fCtx.stroke();
        });

        // Vector chain arm connecting circle centers to glowing drawing tip
        fCtx.globalAlpha = fadeCircles * 0.72;
        fCtx.lineWidth = 1.15;
        fCtx.strokeStyle = col === '#4de6e8' ? 'rgba(180,252,255,0.88)' : 'rgba(255,236,184,0.88)';
        fCtx.beginPath();
        let started = false;
        res.joints.forEach((j) => {
          const px = cx + j.px * scale, py = cy + j.py * scale;
          const nx = cx + j.x * scale, ny = cy + j.y * scale;
          if (!started) { fCtx.moveTo(px, py); started = true; }
          fCtx.lineTo(nx, ny);
        });
        fCtx.stroke();

        // Glowing spark pen tip!
        const tx = cx + res.x * scale;
        const ty = cy + res.y * scale;
        const tg = fCtx.createRadialGradient(tx, ty, 0, tx, ty, 9);
        tg.addColorStop(0, `rgba(255,255,255,${fadeCircles})`);
        tg.addColorStop(0.4, col);
        tg.addColorStop(1, 'rgba(255,255,255,0)');
        fCtx.globalAlpha = fadeCircles;
        fCtx.fillStyle = tg;
        fCtx.beginPath();
        fCtx.arc(tx, ty, 9, 0, Math.PI * 2);
        fCtx.fill();
      });
      fCtx.restore();
    }
  }

  // ---- Draw Embossed Writing / Doodles Carved Into Snow ----
  function drawSnowStrokes(c) {
    if (!snowDrawStrokes.length) return;
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    snowDrawStrokes.forEach(stroke => {
      if (stroke.length < 2) return;
      // Inner blue carved groove shadow
      c.strokeStyle = 'rgba(78, 102, 138, 0.52)';
      c.lineWidth = 5.5;
      c.beginPath();
      stroke.forEach((pt, idx) => {
        const y = getGroundY(pt.x) + pt.yOff;
        if (idx === 0) c.moveTo(pt.x, y + 1.5);
        else c.lineTo(pt.x, y + 1.5);
      });
      c.stroke();

      // Bright pushed-up snow rim
      c.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      c.lineWidth = 2.4;
      c.beginPath();
      stroke.forEach((pt, idx) => {
        const y = getGroundY(pt.x) + pt.yOff;
        if (idx === 0) c.moveTo(pt.x, y - 1);
        else c.lineTo(pt.x, y - 1);
      });
      c.stroke();
    });
    c.restore();
  }

  // ---- Draw Rising Sky Wish Lanterns ----
  function drawWishLanterns(c, dt, now) {
    if (!wishLanterns.length) return;
    wishLanterns = wishLanterns.filter(l => l.y > -120 && l.alpha > 0.02);
    wishLanterns.forEach(l => {
      l.y -= l.vy * dt;
      l.x += Math.sin(now * 0.001 + l.phase) * 14 * dt;
      if (l.y < H * 0.14) l.alpha = Math.max(0, l.alpha - dt * 0.35);

      const scale = Math.max(0.45, Math.min(1, 0.48 + (l.y / H) * 0.58));
      const rw = 26 * scale;
      const rh = 34 * scale;
      c.save();
      c.globalAlpha = l.alpha;

      // Soft warm halo
      const halo = c.createRadialGradient(l.x, l.y, 2, l.x, l.y, rh * 1.9);
      halo.addColorStop(0, 'rgba(255, 214, 128, 0.45)');
      halo.addColorStop(1, 'rgba(255, 165, 65, 0)');
      c.fillStyle = halo;
      c.beginPath();
      c.arc(l.x, l.y, rh * 1.9, 0, Math.PI * 2);
      c.fill();

      // Paper lantern silhouette
      const lg = c.createLinearGradient(l.x, l.y - rh / 2, l.x, l.y + rh / 2);
      lg.addColorStop(0, '#ffdfa0');
      lg.addColorStop(0.65, '#ffaa44');
      lg.addColorStop(1, '#cf5d1c');
      c.fillStyle = lg;
      c.beginPath();
      c.moveTo(l.x - rw * 0.42, l.y - rh * 0.45);
      c.quadraticCurveTo(l.x, l.y - rh * 0.62, l.x + rw * 0.42, l.y - rh * 0.45);
      c.lineTo(l.x + rw * 0.3, l.y + rh * 0.42);
      c.lineTo(l.x - rw * 0.3, l.y + rh * 0.42);
      c.closePath();
      c.fill();

      // Bright candle base
      c.fillStyle = '#fff9df';
      c.beginPath();
      c.arc(l.x, l.y + rh * 0.32, Math.max(2, 4 * scale), 0, Math.PI * 2);
      c.fill();

      // Wish text tag floating gracefully below lantern
      if (l.text) {
        c.font = `italic 500 ${Math.round(Math.max(12, 15 * scale))}px "Cormorant Garamond", Georgia, serif`;
        c.textAlign = 'center';
        c.fillStyle = `rgba(255, 240, 200, ${Math.min(1, l.alpha * 0.95)})`;
        c.shadowColor = 'rgba(0,0,0,0.65)';
        c.shadowBlur = 8;
        c.fillText(l.text, l.x, l.y + rh * 0.42 + 18);
      }
      c.restore();
    });
  }

  // ---- Draw Golden Sparkler Ribbons Rising from Gift Box to '2027' ----
  function drawOpeningRibbons(c, dt) {
    if (!openingRibbons.length) return;
    openingRibbons = openingRibbons.filter(r => r.t < 1);
    c.save();
    c.globalCompositeOperation = 'lighter';
    openingRibbons.forEach(r => {
      r.t = Math.min(1, r.t + dt * 1.15);
      const u = 1 - Math.pow(1 - r.t, 2.2);
      const inv = 1 - u;
      const x = inv * inv * r.x0 + 2 * inv * u * r.cx + u * u * r.x1;
      const y = inv * inv * r.y0 + 2 * inv * u * r.cy + u * u * r.y1;
      r.trail.push([x, y]);
      if (r.trail.length > 18) r.trail.shift();

      const fade = 1 - r.t * 0.85;
      c.strokeStyle = `rgba(255, 224, 150, ${fade * 0.72})`;
      c.lineWidth = 2.2;
      c.beginPath();
      r.trail.forEach((pt, idx) => {
        if (idx === 0) c.moveTo(pt[0], pt[1]);
        else c.lineTo(pt[0], pt[1]);
      });
      c.stroke();

      c.fillStyle = `rgba(255, 250, 232, ${fade})`;
      c.beginPath();
      c.arc(x, y, 3.2, 0, Math.PI * 2);
      c.fill();
    });
    c.restore();
  }

  // ---- Main Render Loop ----
  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    ctx.clearRect(0, 0, W, H);

    drawSkyTwinkles(ctx, now);
    drawWishLanterns(ctx, dt, now);
    drawFireworks(ctx);
    drawOpeningRibbons(ctx, dt);
    relaxPile();
    drawFallenSnowPile(ctx, now);
    drawSnowStrokes(ctx);
    drawSnowman(ctx, now);
    drawActiveRoll(ctx);
    drawSnowflakesAndPuffs(ctx, dt, now);
    drawFourier2027(now);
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

    if (bgMusic) {
      if (enabled) {
        bgMusic.volume = 0.78;
        const p = bgMusic.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            // Fallback to gentle Web Audio melody if audio file fails/blocks
            scheduleMelody();
          });
        }
      } else {
        bgMusic.pause();
      }
      return;
    }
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
    if (bgMusic) {
      try { bgMusic.currentTime = 0; } catch {}
    }
    setMusic(true);

    // Elegant burst + golden sparkler ribbons curving up into '2027'
    const rect = giftBtn.getBoundingClientRect();
    const gx = rect.left + rect.width / 2;
    const gy = rect.top + 30;
    launchFirework(gx, gy);
    for (let k = 0; k < 5; k++) {
      const targetX = W * (0.34 + k * 0.08);
      const targetY = Math.max(120, H * 0.24);
      openingRibbons.push({
        x0: gx + (k - 2) * 14,
        y0: gy,
        cx: gx + (k - 2) * 95,
        cy: H * 0.42 - k * 14,
        x1: targetX,
        y1: targetY,
        t: -k * 0.06,
        trail: []
      });
    }

    setTimeout(() => {
      introView.hidden = true;
      greetingView.hidden = false;
      fourierStartTime = null;
      fourierDropFired = false;
      fourierTrails.forEach(tr => { tr.length = 0; });
      resizeFourier();

      // Gentle ambient fireworks during buildup (big drop fires at t=1.0!)
      setTimeout(() => {
        launchFirework(W * 0.22, H * 0.20);
      }, 600);

      fireworkInterval = setInterval(() => {
        if (!document.hidden && sparks.length < 260) {
          launchFirework(W * (0.12 + Math.random() * 0.76), H * (0.12 + Math.random() * 0.32));
        }
      }, 2400);

      // Smooth typewriter greeting supporting templates (?t=) & custom message (?m=)
      const hello = personName ? `Assalomu alaykum, ${personName}!` : 'Assalomu alaykum!';
      const tplFn = GREETING_TEMPLATES[activeTemplateKey] || GREETING_TEMPLATES.default;
      const msg = customMessageParam
        ? `${hello} ${customMessageParam}`
        : tplFn(hello);
      let i = 0;
      const typer = setInterval(() => {
        greetingTextEl.textContent = msg.slice(0, ++i);
        if (i >= msg.length) clearInterval(typer);
      }, 36);
    }, 320);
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
      hat: snowman.deco.hat === 'none' ? 'tophat' : snowman.deco.hat,
      lantern: true,
      pine: true
    };
    updateBuilderUI();
    showToast('Qorbobo fonus va archa shoxi bilan bezatildi');
  });

  resetSnowmanBtn.addEventListener('click', () => {
    snowman.balls = [];
    snowman.hatSnowDust = 0;
    snowman.x = W * 0.5;
    activeRoll = null;
    snowDrawStrokes = [];
    snowDrawMode = false;
    if (snowDrawBtn) snowDrawBtn.classList.remove('active');
    updateBuilderUI();
    showToast('Yangi qorbobo yasash uchun qor ustida sudrang');
  });

  if (snowDrawBtn) {
    snowDrawBtn.addEventListener('click', () => {
      snowDrawMode = !snowDrawMode;
      snowDrawBtn.classList.toggle('active', snowDrawMode);
      showToast(snowDrawMode ? 'Endi qor ustida yozing yoki chizing!' : 'Qorga yozish o‘chirildi');
    });
  }

  // ---- Story (9:16 Vertical 1080x1920) PNG Snapshot Export ----
  if (saveStoryBtn) {
    saveStoryBtn.addEventListener('click', () => {
      try {
        const sw = 1080, sh = 1920;
        const out = document.createElement('canvas');
        out.width = sw;
        out.height = sh;
        const oc = out.getContext('2d');

        if (bgImage.complete && bgImage.naturalWidth) {
          const iw = bgImage.naturalWidth, ih = bgImage.naturalHeight;
          const sc = Math.max(sw / iw, sh / ih);
          const dw = iw * sc, dh = ih * sc;
          oc.drawImage(bgImage, (sw - dw) * 0.5, (sh - dh) * 0.58, dw, dh);
        } else {
          oc.fillStyle = '#071020';
          oc.fillRect(0, 0, sw, sh);
        }

        const vg = oc.createLinearGradient(0, 0, 0, sh);
        vg.addColorStop(0, 'rgba(4,10,24,0.45)');
        vg.addColorStop(0.5, 'rgba(5,12,26,0.12)');
        vg.addColorStop(1, 'rgba(5,11,24,0.38)');
        oc.fillStyle = vg;
        oc.fillRect(0, 0, sw, sh);

        // Draw live scene centered near bottom half
        const sceneScale = Math.min(sw / Math.max(1, W), (sh * 0.65) / Math.max(1, H));
        const dw = W * sceneScale, dh = H * sceneScale;
        oc.drawImage(canvas, (sw - dw) * 0.5, sh - dh, dw, dh);

        oc.textAlign = 'center';
        oc.fillStyle = '#4de6e8';
        oc.shadowColor = 'rgba(77,230,232,0.55)';
        oc.shadowBlur = 28;
        oc.font = '700 156px Georgia, serif';
        oc.fillText('2027', sw / 2, 340);

        oc.shadowColor = 'rgba(0,0,0,0.65)';
        oc.shadowBlur = 18;
        oc.fillStyle = '#f8f5ee';
        oc.font = 'italic 600 58px Georgia, serif';
        oc.fillText('Yangi yilingiz muborak!', sw / 2, 430);

        oc.font = 'italic 500 38px Georgia, serif';
        oc.fillStyle = '#f0ca7b';
        oc.fillText(personName ? `${personName} uchun, Behruzdan` : 'Behruzdan', sw / 2, 505);

        const a = document.createElement('a');
        a.href = out.toDataURL('image/png');
        a.download = 'yangi-yil-2027-story.png';
        a.click();
        showToast('Story (9:16) rasmi saqlandi!');
      } catch {
        showToast('Story rasmini saqlashda xatolik');
      }
    });
  }

  // ---- Winter Wind Ambience (Subtle Filtered Noise) ----
  let windCtx = null, windNode = null, windGain = null, isWindOn = false;
  function setWind(enabled) {
    isWindOn = enabled;
    if (windBtn) windBtn.setAttribute('aria-pressed', String(enabled));
    try {
      if (enabled) {
        if (!windCtx) {
          windCtx = new (window.AudioContext || window.webkitAudioContext)();
          const bufSize = windCtx.sampleRate * 3;
          const buf = windCtx.createBuffer(1, bufSize, windCtx.sampleRate);
          const data = buf.getChannelData(0);
          let last = 0;
          for (let i = 0; i < bufSize; i++) {
            const white = Math.random() * 2 - 1;
            last = (last + 0.02 * white) / 1.02;
            data[i] = last * 2.8;
          }
          windNode = windCtx.createBufferSource();
          windNode.buffer = buf;
          windNode.loop = true;
          const filter = windCtx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 340;
          windGain = windCtx.createGain();
          windGain.gain.value = 0.0;
          windNode.connect(filter).connect(windGain).connect(windCtx.destination);
          windNode.start();
        }
        if (windCtx.state === 'suspended') windCtx.resume().catch(() => {});
        windGain.gain.setTargetAtTime(0.16, windCtx.currentTime, 0.35);
      } else if (windGain && windCtx) {
        windGain.gain.setTargetAtTime(0.0, windCtx.currentTime, 0.25);
      }
    } catch {}
  }
  if (windBtn) {
    windBtn.addEventListener('click', () => setWind(!isWindOn));
  }

  // ---- Wish Sky Lantern Modal ----
  if (wishBtn && wishModal) {
    wishBtn.addEventListener('click', () => {
      wishModal.hidden = false;
      setTimeout(() => wishInput && wishInput.focus(), 60);
    });
    closeWishBtn.addEventListener('click', () => { wishModal.hidden = true; });
    wishModal.addEventListener('click', (e) => {
      if (e.target === wishModal) wishModal.hidden = true;
    });
    const sendWish = () => {
      const txt = (wishInput.value || '').trim();
      wishModal.hidden = true;
      wishInput.value = '';
      wishLanterns.push({
        x: W * (0.28 + Math.random() * 0.44),
        y: H - 90,
        vy: 38 + Math.random() * 16,
        phase: Math.random() * Math.PI * 2,
        alpha: 1,
        text: txt || '2027 — baxt va omad!'
      });
      showToast('Tilagingiz yulduzli osmonga uchirildi!');
    };
    launchWishBtn.addEventListener('click', sendWish);
    wishInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendWish();
    });
  }

  // ---- Live New Year 2027 Countdown (hides automatically after midnight) ----
  let midnightCelebrated = false;
  function updateCountdown() {
    if (!countdownChip || !countdownText) return;
    const target = new Date('2027-01-01T00:00:00').getTime();
    const diff = target - Date.now();
    if (diff > 0) {
      const hrs = Math.floor(diff / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      const pad = (n) => String(n).padStart(2, '0');
      countdownText.textContent = `2027 ga: ${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
      countdownChip.hidden = false;
    } else {
      countdownChip.hidden = true;
      if (!midnightCelebrated && diff > -60000) {
        midnightCelebrated = true;
        [0.2, 0.4, 0.55, 0.72, 0.85].forEach((xf, idx) => {
          setTimeout(() => launchFirework(W * xf, H * (0.14 + (idx % 2) * 0.12)), idx * 180);
        });
        showToast('2027-yil muborak bo‘lsin!');
      }
    }
  }
  updateCountdown();
  setInterval(updateCountdown, 1000);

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
      const sign = personName ? `${personName} uchun, Behruzdan` : 'Behruzdan';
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

  // ---- Share Personal Link Modal (Templates + Custom Msg + QR Card) ----
  let selectedTemplate = '';
  function buildShareUrl(name) {
    const base = window.location.href.split('?')[0].split('#')[0];
    const clean = name.trim();
    const custom = (customMsgInput && customMsgInput.value.trim()) || '';
    if (!selectedTemplate && !custom) {
      return clean ? `${base}?${encodeURIComponent(clean)}` : base;
    }
    const qs = new URLSearchParams();
    if (clean) qs.set('ism', clean);
    if (selectedTemplate) qs.set('t', selectedTemplate);
    if (custom) qs.set('m', custom);
    return `${base}?${qs.toString()}`;
  }

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function updateSharePreview() {
    const url = buildShareUrl(recipientInput.value);
    shareLinkPreview.textContent = url;
    copyFeedback.textContent = '';
    if (qrBox && !qrBox.hidden && qrImg) {
      qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=6&data=${encodeURIComponent(url)}`;
    }
  }

  shareBtn.addEventListener('click', () => {
    recipientInput.value = personName;
    updateSharePreview();
    shareModal.hidden = false;
    setTimeout(() => recipientInput.focus(), 60);
  });

  recipientInput.addEventListener('input', updateSharePreview);
  if (customMsgInput) customMsgInput.addEventListener('input', updateSharePreview);
  document.querySelectorAll('.tpl-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedTemplate = btn.dataset.tpl || '';
      document.querySelectorAll('.tpl-chip').forEach(x => x.classList.toggle('active', x === btn));
      updateSharePreview();
    });
  });

  if (toggleQrBtn && qrBox && qrImg) {
    toggleQrBtn.addEventListener('click', () => {
      qrBox.hidden = !qrBox.hidden;
      if (!qrBox.hidden) updateSharePreview();
    });
  }

  if (downloadQrCardBtn && qrImg) {
    downloadQrCardBtn.addEventListener('click', () => {
      try {
        const cw = 640, ch = 820;
        const c = document.createElement('canvas');
        c.width = cw; c.height = ch;
        const g = c.getContext('2d');
        const bg = g.createLinearGradient(0, 0, 0, ch);
        bg.addColorStop(0, '#091428');
        bg.addColorStop(1, '#122444');
        g.fillStyle = bg;
        g.fillRect(0, 0, cw, ch);

        g.textAlign = 'center';
        g.fillStyle = '#f0ca7b';
        g.font = '700 84px Georgia, serif';
        g.fillText('2027', cw / 2, 130);
        const nm = recipientInput.value.trim();
        g.fillStyle = '#f8f5ee';
        g.font = 'italic 600 34px Georgia, serif';
        g.fillText(nm ? `${nm}, sizga sovg‘a bor` : 'Sizga sovg‘a bor', cw / 2, 195);

        g.fillStyle = '#ffffff';
        g.fillRect(cw / 2 - 150, 250, 300, 300);
        g.drawImage(qrImg, cw / 2 - 134, 266, 268, 268);

        g.fillStyle = 'rgba(235,240,248,0.82)';
        g.font = '500 22px system-ui, sans-serif';
        g.fillText('Kamerani yo‘naltirib oching', cw / 2, 615);
        g.fillStyle = '#f0ca7b';
        g.font = 'italic 500 28px Georgia, serif';
        g.fillText('Behruzdan', cw / 2, 700);

        const a = document.createElement('a');
        a.href = c.toDataURL('image/png');
        a.download = `yangi-yil-2027-qr${nm ? '-' + nm.toLowerCase() : ''}.png`;
        a.click();
        showToast('QR karta saqlandi!');
      } catch {
        showToast('QR kartani saqlab bo‘lmadi — QR rasmni bosing');
      }
    });
  }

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
      if (wishModal && !wishModal.hidden) wishModal.hidden = true;
      else if (!shareModal.hidden) shareModal.hidden = true;
      else if (isBuilderOpen) closeBuilder();
    }
  });

  // Initialize & run
  resize();
  window.addEventListener('resize', resize);
  updateBuilderUI();
  requestAnimationFrame(frame);
})();
