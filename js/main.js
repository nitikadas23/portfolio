/* Nitika Das — portfolio landing page */
(function () {
  "use strict";

  const root = document.documentElement;
  root.classList.add("js");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  /* ---------------------------------------------------------
     1. Scaled stages
     Fixed-size compositions are laid out at their Figma size and
     scaled to fit narrower screens, so proportions never change.
       data-stage-w / data-stage-h : design size (px)
       data-stage-floor            : optional minimum scale (then centred + cropped)
  --------------------------------------------------------- */
  const stages = Array.from(document.querySelectorAll(".stage"));
  // Layout modes — stages switch to their data-stage-*-mob / *-tab sizes:
  //   mob  phones ≤ 600px                     (Figma "Mobile size", 390)
  //   tab  portrait tablets 601–1199px        (Figma "Ipad size", 768)
  //   desk everything else, incl. landscape tablets (desktop design, scaled)
  const MOB_MQ = window.matchMedia("(max-width: 600px)");
  const TAB_MQ = window.matchMedia("(min-width: 601px) and (max-width: 1199px) and (orientation: portrait)");
  const layoutMode = () => (MOB_MQ.matches ? "mob" : TAB_MQ.matches ? "tab" : "desk");
  // Width unit of the phone / tablet layers (matches --u in the CSS): 1 at the 390 / 768 frame
  const unit = () => {
    const vw = window.innerWidth, mode = layoutMode();
    return mode === "mob" ? clamp(vw / 390, 0.9, 1.15) : mode === "tab" ? clamp(vw / 768, 1, 1.45) : 1;
  };
  // data-stage-* values; a "u" suffix (e.g. "0.41u") scales the value with that unit
  const stageNum = (stage, key, fallback) => {
    const mode = layoutMode();
    const sfx = mode === "mob" ? "Mob" : mode === "tab" ? "Tab" : "";
    let v = sfx ? stage.dataset[key + sfx] : undefined;
    if (v === undefined) v = stage.dataset[key];
    if (v === undefined) return parseFloat(fallback);
    return /u$/.test(v) ? parseFloat(v) * unit() : parseFloat(v);
  };

  function layoutStages() {
    stages.forEach((stage) => {
      const inner = stage.querySelector(".stage__inner");
      const w = stageNum(stage, "stageW");
      const h = stageNum(stage, "stageH");
      const floor = stageNum(stage, "stageFloor", 0);
      const avail = stage.clientWidth;
      const max = stageNum(stage, "stageMax", 1);
      const k = Math.max(floor, Math.min(max, avail / w));
      // data-stage-fluid: at full size the composition stretches to the available width
      const innerW = stage.dataset.stageFluid !== undefined && k === 1 ? Math.max(w, avail) : w;
      stage._w = innerW;
      inner.style.width = innerW + "px";
      inner.style.height = h + "px";
      stage.style.setProperty("--k", k);
      stage.style.setProperty("--stage-x", (avail - innerW * k) / 2 + "px");
      stage.style.height = h * k + "px";
      stage._k = k;
    });
  }

  /* ---------------------------------------------------------
     2. Navigation — transparent at the top; slides down with a
        white 80% bar when scrolling down; hides when scrolling up.
  --------------------------------------------------------- */
  const nav = document.getElementById("nav");
  let lastY = window.scrollY;

  function updateNav() {
    const y = window.scrollY;
    const dy = y - lastY;
    const navH = nav.offsetHeight;

    if (y <= 2) {
      nav.classList.remove("is-solid", "is-hidden", "is-entering");
    } else if (Math.abs(dy) > 3) {
      if (dy > 0 && y > navH) {
        if (!nav.classList.contains("is-solid") || nav.classList.contains("is-hidden")) {
          nav.classList.remove("is-hidden", "is-entering");
          void nav.offsetWidth; // restart the slide-down
          nav.classList.add("is-solid", "is-entering");
        }
      } else if (dy < 0) {
        nav.classList.add("is-hidden");
        setMenu(false);
      }
    }
    if (Math.abs(dy) > 3 || y <= 2) lastY = y;
  }
  nav.addEventListener("animationend", () => nav.classList.remove("is-entering"));

  // Tablet hamburger menu
  const navToggle = nav.querySelector(".nav__toggle");
  const navMenu = nav.querySelector(".nav__menu");
  function setMenu(open) {
    nav.classList.toggle("is-menu-open", open);
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }
  navToggle.addEventListener("click", (ev) => { ev.stopPropagation(); setMenu(!nav.classList.contains("is-menu-open")); });
  navMenu.addEventListener("click", (ev) => { if (ev.target.closest("a")) setMenu(false); });
  document.addEventListener("click", (ev) => { if (!nav.contains(ev.target)) setMenu(false); });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") setMenu(false); });
  TAB_MQ.addEventListener("change", () => setMenu(false));
  MOB_MQ.addEventListener("change", () => setMenu(false));

  /* ---------------------------------------------------------
     3. Hero sequence  (Figma: Hero section with image)
        Default → stickers orbit clockwise around the name
        Content → after a delay they stick onto the phone
        Open    → scrolling spreads them around the portrait
     All coordinates are in the 1232 × 720 Figma frame.
  --------------------------------------------------------- */
  const hero = {
    wrap: document.getElementById("hero"),
    pin: document.querySelector(".hero-pin"),
    stage: document.querySelector(".hero-stage"),
    card: document.getElementById("heroCard"),
  };
  const H = {
    dark: hero.card.querySelector(".hero__dark"),
    sky: hero.card.querySelector(".hero__sky"),
    name: hero.card.querySelector(".hero__name"),
    bigs: hero.card.querySelectorAll(".hero__big"),
    story: hero.card.querySelector(".hero__story"),
    portrait: hero.card.querySelector(".hero__portrait"),
    intro: hero.card.querySelector(".hero__intro"),
    facts: hero.card.querySelector(".hero__facts"),
    cue: hero.card.querySelector(".scroll-cue"),
  };

  const ORBIT_MS = 1400;           // Default screen: time spent orbiting
  const STICK_MS = 1500;           // Default → Content transition
  const ORBIT_DEG_PER_MS = 360 / 14000; // one clockwise turn every 14s
  const SCROLL_BASE = 700;         // px of scroll that drives Content → Open (at full size)
  const HOLD_BASE = 520;           // px the Open screen stays pinned before the page moves on
  let SCROLL_DIST = SCROLL_BASE;
  let HOLD_DIST = HOLD_BASE;
  let DX = 0;                      // centre offset when the hero is wider than 1232
  const RING = { x: 616, y: 365 }; // centre of the sticker ring
  const IDLE_PERIOD = 3.4;         // s — Open screen float cycle
  const IDLE_FLOAT = 5;            // px up/down
  const IDLE_SWAY = 3;             // ° rotation either side

  // w = rendered width (px). A = Default centre. B = on the phone (Content). C = spread (Open).
  // [x, y, scale, rotation°]
  const STICKERS = {
    workhard:   { w: 73,  A: [740.5, 299.5], B: [775.7, 172,   0.21, 0],   C: [251, 235, 1.3, 0] },
    envelope:   { w: 88,  A: [618,   235.5], B: [776.5, 193,   0.25, -62], C: [252, 391, 1.35, -62] },
    laptop:     { w: 84,  A: [736,   429],   B: [801.6, 206,   0.28, -60], C: [987, 235, 1.45, -60] },
    hello:      { w: 113, A: [485.5, 304.5], B: [777,   218,   0.19, -64], C: [252, 559, 1.34, -64] },
    headphones: { w: 97,  A: [627.5, 495.5], B: [808,   229,   0.19, -69], C: [987, 397, 1.28, -69] },
    clapper:    { w: 93,  A: [492.5, 436],   B: [812.5, 249.5, 0.17, -78], C: [987, 559, 1.22, -78] },
  };
  const stickerEls = Array.from(hero.card.querySelectorAll(".hero__sticker")).map((el) => {
    const d = STICKERS[el.dataset.sticker];
    const img = el.querySelector("img");
    img.style.width = d.w + "px";
    const dx = d.A[0] - RING.x, dy = d.A[1] - RING.y;
    d.r = Math.hypot(dx, dy);
    d.theta = Math.atan2(dx, -dy) * 180 / Math.PI; // clockwise from 12 o'clock
    const hint = el.querySelector(".sticker-hint:not(.song-hint)");   // email / laptop hint pill
    if (hint && window.matchMedia("(hover: none)").matches) hint.textContent = "Tap " + hint.dataset.verbText;
    return { el, img, d, hint, phase: Math.random() * Math.PI * 2, idle: 0 };
  });

  // Portrait rectangles (left, top, width, height)
  const PORTRAIT_B = [495.52, 111, 420.12, 608.81];
  const PORTRAIT_C = [396.5, 255, 439, 636];

  // Active hero geometry for the layout mode, in that mode's Figma frame:
  //   desk  1232 × 720  (desktop "Hero section with image")
  //   tab    720 × Hd   ("Hero section with image ipad", 720 × 900)
  //   mob    358 × Hd   ("Hero section for mobile", 358 × 720)
  // On tab / mob the card height Hd follows the viewport (js layoutHero), so the hero
  // is the first screen: text and Open stickers are anchored to the top, the portrait
  // (and the Content stickers on its phone) to the bottom.
  const SMALL = {
    // C = Open-state sticker [centre x, centre y, size factor vs desktop], calibrated to the Figma ink boxes
    // ref = where the portrait area starts under the intro (Content); top = bottom of the Open headline
    tab: { W0: 720, H0: 900, ref: 330, top: 150, ring: 0.85, portraitB: [224, 357, 383, 556], portraitC: [174, 446, 372, 539],
           C: { workhard: [146, 210.5, 1.067], laptop: [566, 217.5, 0.896], envelope: [145.5, 342, 1.11],
                headphones: [566, 351, 1.048], hello: [146, 488.5, 1.112], clapper: [568, 483.5, 0.936] } },
    mob: { W0: 358, H0: 720, ref: 290, top: 100, ring: 0.6, portraitB: [41, 319, 277, 401], portraitC: [41, 383, 277, 401],
           C: { workhard: [98.5, 148, 0.702], laptop: [260, 148.5, 0.627], envelope: [98.5, 239, 0.764],
                headphones: [260.5, 240.5, 0.741], hello: [99, 340, 0.835], clapper: [261, 332, 0.679] } },
  };
  let G = null;
  function applyHeroGeometry(mode, Hd) {
    if (G && G.mode === mode && G.H === Hd) return;
    if (mode === "desk") {
      G = { mode, W0: 1232, H: 720, ring: RING, portraitB: PORTRAIT_B, portraitC: PORTRAIT_C };
      stickerEls.forEach(({ d }) => {
        const dx = d.A[0] - RING.x, dy = d.A[1] - RING.y;
        d.cur = { A: d.A, B: d.B, C: d.C, sA: 1, r: Math.hypot(dx, dy), theta: Math.atan2(dx, -dy) * 180 / Math.PI };
      });
      return;
    }
    const P = SMALL[mode];
    // Content: the portrait grows / shrinks with the room under the intro text (P.ref)
    const pc = clamp((Hd - P.ref) / (P.H0 - P.ref), 0.55, 1.2);
    // Open: stickers spread over the height, portrait scales with it
    const f = clamp(Hd / P.H0, 0.72, 1.15);
    const fit = (r, sc) => {                          // scale a design rect, keep its centre x and its bottom gap
      const cx = r[0] + r[2] / 2, gap = P.H0 - (r[1] + r[3]);
      const w = r[2] * sc, h = r[3] * sc;
      return [cx - w / 2, Hd - gap * sc - h, w, h];
    };
    G = { mode, W0: P.W0, H: Hd, ring: { x: P.W0 / 2, y: Hd / 2 }, portraitB: fit(P.portraitB, pc), portraitC: fit(P.portraitC, f) };
    const s = G.portraitB[2] / PORTRAIT_B[2];          // Content stickers ride on the (resized) portrait's phone
    stickerEls.forEach((st) => {
      const d = st.d, c = P.C[st.el.dataset.sticker];
      const A = [G.ring.x + (d.A[0] - RING.x) * P.ring, G.ring.y + (d.A[1] - RING.y) * P.ring];
      const B = [G.portraitB[0] + (d.B[0] - PORTRAIT_B[0]) * s, G.portraitB[1] + (d.B[1] - PORTRAIT_B[1]) * s, d.B[2] * s, d.B[3]];
      const C = [c[0], P.top + (c[1] - P.top) * f, d.C[2] * c[2] * clamp(f, 0.8, 1.08), d.C[3]];
      const dx = A[0] - G.ring.x, dy = A[1] - G.ring.y;
      d.cur = { A, B, C, sA: P.ring, r: Math.hypot(dx, dy), theta: Math.atan2(dx, -dy) * 180 / Math.PI };
    });
  }

  let t0 = performance.now();
  let introDone = reduceMotion;
  let introDoneAt = reduceMotion ? -1e9 : 0;
  let pShown = 0;
  let heroMetrics = { top: 0, pinTop: 0 };

  function layoutHero() {
    const mode = layoutMode();
    let k = hero.stage._k || 1;
    const navH = document.querySelector(".nav__bar").offsetHeight || 82;
    let Hd = 720, pinTop;
    if (mode === "desk") {
      applyHeroGeometry(mode, Hd);
    } else {
      // Phones / portrait tablets: the Figma frame is fitted to the card width (k), so the
      // name, text and stickers scale with the device. The card height Hd (design px)
      // fills the first screen; applyHeroGeometry() resizes the portrait and spreads the
      // stickers to that height, so nothing overlaps on short or tall screens.
      const P = SMALL[mode], u = unit();
      pinTop = navH + (mode === "mob" ? 8 * u : 0);
      const below = (mode === "mob" ? 56 : 64) * u;      // room for the skills strip
      const availW = hero.stage.clientWidth;
      const availH = window.innerHeight - pinTop - below;
      k = availW / P.W0;
      Hd = Math.round(clamp(availH / k, P.H0 * 0.72, P.H0 * 1.3));
      const inner = hero.stage.querySelector(".stage__inner");
      inner.style.width = P.W0 + "px";
      inner.style.height = Hd + "px";
      hero.stage.style.setProperty("--k", k);
      hero.stage.style.setProperty("--stage-x", "0px");
      hero.stage.style.height = Hd * k + "px";
      hero.stage._k = k;
      hero.stage._w = P.W0;
      applyHeroGeometry(mode, Hd);
    }
    hero.stage.style.setProperty("--hero-h", Hd + "px");
    const h = G.H * k;
    SCROLL_DIST = Math.round(SCROLL_BASE * Math.max(0.45, k));
    HOLD_DIST = Math.round(HOLD_BASE * Math.max(0.45, k));
    const W = hero.stage._w || G.W0;
    DX = (W - G.W0) / 2;
    hero.card.style.setProperty("--hero-w", W + "px");
    if (pinTop === undefined) pinTop = clamp((window.innerHeight - h) / 2, 0, navH);
    // the pinned block is the hero card + the skills strip under it (no empty gap while pinned)
    hero.wrap.style.height = hero.pin.offsetHeight + SCROLL_DIST + HOLD_DIST + "px";
    hero.pin.style.setProperty("--pin-top", pinTop + "px");
    heroMetrics.pinTop = pinTop;
    heroMetrics.top = hero.wrap.getBoundingClientRect().top + window.scrollY;
  }

  function scrollProgress() {
    // starts at 0 on load: nothing advances until the visitor actually scrolls
    return clamp((window.scrollY - Math.max(0, heroMetrics.top - heroMetrics.pinTop)) / SCROLL_DIST);
  }

  // Wrapper carries position + the Figma drop shadow (0 3px, blur 1σ, 15% black) so the
  // shadow always falls straight down; the img carries rotation + scale.
  function placeSticker(s, x, y, scale, rot, shadow) {
    s.el.style.transform = `translate(${x + DX}px, ${y}px)`;
    s.el.style.filter = shadow > 0.01 ? `drop-shadow(0 3px 2px rgba(0, 0, 0, ${(0.15 * shadow).toFixed(3)}))` : "none";
    s.img.style.transform = `translate(-50%, -50%) rotate(${rot}deg) scale(${scale})`;
  }

  function renderHero(now) {
    const t = now - t0;
    const pTarget = scrollProgress();

    // Scrolling during the intro fast-forwards it to the sticking step
    if (!introDone && pTarget > 0.01 && t < ORBIT_MS) t0 = now - ORBIT_MS;

    // u: progress of Default → Content (0..1)
    const u = reduceMotion ? 1 : clamp((t - ORBIT_MS) / STICK_MS);
    const e = easeInOut(u);
    if (!introDone && u >= 1) { introDone = true; introDoneAt = now; }

    // Smoothed scroll progress for Content → Open
    pShown = introDone ? lerp(pShown, pTarget, reduceMotion ? 1 : 0.14) : 0;
    const p = easeInOut(clamp(pShown));

    // Stickers
    const orbitT = Math.min(t, ORBIT_MS + STICK_MS);
    stickerEls.forEach((s) => {
      const d = s.d;
      const ang = (d.cur.theta + (reduceMotion ? 0 : orbitT * ORBIT_DEG_PER_MS)) * Math.PI / 180;
      const c = d.cur;
      const ax = G.ring.x + c.r * Math.sin(ang);
      const ay = G.ring.y - c.r * Math.cos(ang);
      let x = lerp(ax, c.B[0], e);
      let y = lerp(ay, c.B[1], e);
      let sc = lerp(c.sA, c.B[2], e);
      let rot = lerp(0, c.B[3], e);
      if (introDone) {
        x = lerp(c.B[0], c.C[0], p);
        y = lerp(c.B[1], c.C[1], p);
        sc = lerp(c.B[2], c.C[2], p);
        rot = lerp(c.B[3], c.C[3], p);
      }
      // Open screen idle motion: a gentle float + sway that hints the stickers are interactive.
      // Each sticker has its own phase; the one whose card is open settles so the card stays aligned.
      if (introDone && !reduceMotion) {
        const target = p * (cardEls[s.el.dataset.card] && cardEls[s.el.dataset.card].classList.contains("is-visible") ? 0 : 1);
        s.idle = lerp(s.idle || 0, target, 0.08);
        const ph = now / 1000 * (Math.PI * 2 / IDLE_PERIOD) + s.phase;
        y += Math.sin(ph) * IDLE_FLOAT * s.idle;
        rot += Math.sin(ph * 0.8 + 1.3) * IDLE_SWAY * s.idle;
      }
      placeSticker(s, x, y, sc, rot, introDone ? p : 0);
    });
    setHeroOpen(introDone && pShown > 0.92);

    // Default screen layers
    H.dark.style.opacity = 1 - e;
    H.name.style.opacity = 1 - clamp(u * 2.2);

    // Content screen layers
    const nameIn = easeOut(clamp((u - 0.35) / 0.65));
    H.bigs.forEach((b) => {
      b.style.opacity = nameIn * (1 - clamp(p * 1.8));
      b.style.setProperty("--ty", (1 - nameIn) * 40 - p * 60 + "px");
    });

    const portraitIn = easeOut(clamp((u - 0.15) / 0.7));
    const r = G.portraitB.map((v, i) => lerp(v, G.portraitC[i], p));
    H.portrait.style.left = r[0] + DX + "px";
    H.portrait.style.top = r[1] + (1 - portraitIn) * 90 + "px";
    H.portrait.style.width = r[2] + "px";
    H.portrait.style.height = r[3] + "px";
    H.portrait.style.opacity = portraitIn;

    const introIn = easeOut(clamp((u - 0.55) / 0.45));
    [H.intro, H.facts].forEach((el, i) => {
      el.style.opacity = introIn * (1 - clamp(p * 2.5));
      el.style.setProperty("--ty", (1 - introIn) * (20 + i * 10) - p * 30 + "px");
    });

    // Open screen layers
    const storyIn = easeOut(clamp((p - 0.35) / 0.55));
    H.story.style.opacity = storyIn;
    H.story.style.setProperty("--ty", (1 - storyIn) * 30 + "px");
    H.sky.style.transform = `translateY(${32 * p}px) scale(${1 + 0.0075 * p})`;

    // Scroll cue: appears once the stickers are on the phone, leaves as you scroll
    const cueIn = introDone ? clamp((now - introDoneAt) / 500) : 0;
    H.cue.style.opacity = cueIn * (1 - clamp(pShown * 5));
  }

  /* ---------------------------------------------------------
     3b. Sticker overlays (Open screen)
        hover / focus → show the sticker's card beside it
        click         → laptop: go to Experience · envelope: open mail
                        headphones: hover previews the song (from 0:15); click keeps it
                                    playing until clicked again ("Click to play / stop" hint)
        touch         → first tap shows the card, second tap runs the action
  --------------------------------------------------------- */
  const CONTACT_EMAIL = "nitika23111998@gmail.com";
  const SONG_START = 15;             // seconds — the song starts at 0:15
  const song = document.getElementById("heroSong");   // src: assets/audio/aaj-kal-zindagi.mp3
  const songHint = hero.card.querySelector(".song-hint");   // sits below the music sticker
  const VERB = window.matchMedia("(hover: none)").matches ? "Tap" : "Click";
  let songPinned = false;            // true after a click: keeps playing until clicked again

  function startSong() {
    if (!song.paused) return;
    const seek = () => { try { song.currentTime = SONG_START; } catch (e) { /* not seekable yet */ } };
    if (song.readyState >= 1) seek(); else song.addEventListener("loadedmetadata", seek, { once: true });
    song.play().catch(() => {});     // may be blocked until the visitor has clicked the page once
  }
  function stopSong() { if (!song.paused) song.pause(); }

  // "Click to play" while previewing on hover · "Click to stop" once pinned
  function showSongHint() {
    const s = stickerEls.find((x) => x.el.dataset.action === "song");
    if (!s) return;
    songHint.textContent = `${VERB} to ${songPinned ? "stop" : "play"}`;
    songHint.classList.add("is-visible");
  }
  function hideSongHint() { songHint.classList.remove("is-visible"); }
  song.addEventListener("ended", () => { songPinned = false; hideSongHint(); });

  /* Onboarding (once per session)
     step 1 — hero dims to 25%, only the music sticker is lit, with a tip
     step 2 — after the song is clicked on: "Now explore the other stickers!" */
  const ONBOARD_KEY = "nd-hero-onboarding-done";
  const onboardDim = hero.card.querySelector(".onboard-dim");
  const onboardToast = hero.card.querySelector(".onboard-toast");
  const onboardTip = hero.card.querySelector(".onboard-tip");
  let onboard = "pending";           // pending → step1 → done
  let onboardTimer = 0, toastTimer = 0;
  try { if (sessionStorage.getItem(ONBOARD_KEY)) onboard = "done"; } catch (e) { /* storage unavailable */ }
  if (window.matchMedia("(hover: none)").matches) onboardTip.textContent = "Psst! Tap me to play a tune ♪";

  function markOnboarded() {
    onboard = "done";
    try { sessionStorage.setItem(ONBOARD_KEY, "1"); } catch (e) { /* storage unavailable */ }
  }
  function startOnboarding() {
    if (onboard !== "pending" || !heroOpen) return;
    onboard = "step1";
    hero.card.classList.add("is-onboarding");
  }
  function pauseOnboarding() {          // hero scrolled away during step 1 → show it again next time
    clearTimeout(onboardTimer);
    if (onboard === "step1") { onboard = "pending"; hero.card.classList.remove("is-onboarding"); }
  }
  function advanceOnboarding() {        // step 1 → step 2
    hero.card.classList.remove("is-onboarding");
    markOnboarded();
    onboardToast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 4000);
  }
  function hideToast() { onboardToast.classList.remove("is-visible"); }
  function skipOnboarding() {           // click on the dimmed area or Esc
    hero.card.classList.remove("is-onboarding");
    markOnboarded();
  }
  onboardDim.addEventListener("click", (ev) => { ev.stopPropagation(); skipOnboarding(); });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && onboard === "step1") skipOnboarding(); });

  const cardEls = {};
  hero.card.querySelectorAll(".sticker-card").forEach((c) => { cardEls[c.dataset.card] = c; });
  let heroOpen = false;
  let lastPointer = "mouse";

  function cardSize(card) {
    const img = card.querySelector("img");
    // Each overlay SVG has a 20px shadow margin left/right, 13px on top
    return { w: img.naturalWidth || 240, h: img.naturalHeight || 120 };
  }

  function positionCard(sticker, card) {
    const k = hero.stage._k || 1;
    const heroRect = hero.card.getBoundingClientRect();
    const r = sticker.img.getBoundingClientRect();
    const left = (r.left - heroRect.left) / k, right = (r.right - heroRect.left) / k;
    const cy = ((r.top + r.bottom) / 2 - heroRect.top) / k;
    const { w, h } = cardSize(card);
    const boxW = w - 40, boxH = h - 40;       // visible card (without the shadow margin)
    const gap = 10;
    const onLeft = (left + right) / 2 < (hero.stage._w || G.W0) / 2;  // left column → card opens to the right
    const W = hero.stage._w || G.W0;
    const x = clamp(onLeft ? right + gap : left - gap - boxW, 6, W - boxW - 6) - 20;   // stay inside the card
    const y = clamp(cy - boxH / 2, 8, G.H - boxH - 8) - 13;
    card.style.left = x + "px";
    card.style.top = y + "px";
    card.style.setProperty("--origin", onLeft ? "left center" : "right center");
  }

  function showCard(sticker) {
    const card = cardEls[sticker.el.dataset.card];
    if (!card) return;
    Object.values(cardEls).forEach((c) => c !== card && c.classList.remove("is-visible"));
    positionCard(sticker, card);
    card.classList.add("is-visible");
    stickerEls.forEach((x) => x.hint && x.hint.classList.toggle("is-visible", x === sticker));
    if (sticker.el.dataset.action !== "song") hideToast();
    else if (onboard === "step1" && lastPointer === "touch") advanceOnboarding();
    if (sticker.el.dataset.action === "song") { startSong(); showSongHint(); }   // hover preview
    else if (!songPinned) { stopSong(); hideSongHint(); }
  }
  function hideCard(sticker) {
    const card = cardEls[sticker.el.dataset.card];
    if (card) card.classList.remove("is-visible");
    if (sticker.hint) sticker.hint.classList.remove("is-visible");
    if (sticker.el.dataset.action === "song" && !songPinned) { stopSong(); hideSongHint(); }
  }
  function hideAllCards() {
    Object.values(cardEls).forEach((c) => c.classList.remove("is-visible"));
    stickerEls.forEach((x) => x.hint && x.hint.classList.remove("is-visible"));
    if (!songPinned) { stopSong(); hideSongHint(); }
  }

  function runAction(sticker) {
    switch (sticker.el.dataset.action) {
      case "experience":
        document.getElementById("experience").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
        break;
      case "mail":
        window.location.href = "mailto:" + CONTACT_EMAIL;
        break;
      case "song":   // click pins the song on (keeps playing) or stops it
        songPinned = !songPinned;
        if (songPinned) startSong(); else stopSong();
        showSongHint();
        if (songPinned && onboard === "step1") advanceOnboarding();
        break;
      default:
        break;
    }
  }

  function setHeroOpen(open) {
    if (open === heroOpen) return;
    heroOpen = open;
    hero.card.classList.toggle("is-open", open);
    stickerEls.forEach((s) => { s.img.tabIndex = open ? 0 : -1; s.img.setAttribute("role", open ? "button" : "presentation"); });
    if (!open) { hideAllCards(); hideSongHint(); pauseOnboarding(); hideToast(); }
    else {
      if (songPinned) showSongHint();
      if (onboard === "pending") onboardTimer = setTimeout(startOnboarding, 450);
    }
  }

  stickerEls.forEach((s) => {
    const card = () => cardEls[s.el.dataset.card];
    s.img.addEventListener("pointerdown", (ev) => { lastPointer = ev.pointerType || "mouse"; });
    s.img.addEventListener("keydown", () => { lastPointer = "keyboard"; }, true);
    s.img.addEventListener("pointerenter", (ev) => {
      if (heroOpen && ev.pointerType !== "touch") showCard(s);
    });
    s.img.addEventListener("pointerleave", (ev) => {
      if (ev.pointerType !== "touch") hideCard(s);
    });
    s.img.addEventListener("focus", () => { if (heroOpen && lastPointer !== "touch") showCard(s); }); // touch taps are handled in "click"
    s.img.addEventListener("blur", () => hideCard(s));
    s.img.addEventListener("click", (ev) => {
      if (!heroOpen) return;
      ev.stopPropagation();
      const visible = card() && card().classList.contains("is-visible");
      if (s.el.dataset.action === "song" && lastPointer === "touch") {
        // tap 1: card + preview · tap 2: keep playing · tap 3: stop
        if (!songPinned && !visible) { showCard(s); return; }
        runAction(s);
        card().classList.remove("is-visible");
        if (!songPinned) hideSongHint();
        return;
      }
      if (lastPointer === "touch" && !visible) { showCard(s); return; }   // 1st tap: show
      if (!s.el.dataset.action && lastPointer === "touch") { hideAllCards(); return; } // 2nd tap: close
      showCard(s);
      runAction(s);
    });
    s.img.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); showCard(s); runAction(s); }
    });
  });
  document.addEventListener("pointerdown", (ev) => { lastPointer = ev.pointerType || "mouse"; }, true);
  document.addEventListener("click", () => { if (lastPointer === "touch") hideAllCards(); });

  /* ---------------------------------------------------------
     4. Projects — cards stack one by one; the covered card
        eases back slightly.
  --------------------------------------------------------- */
  const cards = Array.from(document.querySelectorAll(".project-card"));

  function renderCards() {
    const sticky = cards.length && getComputedStyle(cards[0]).position === "sticky";
    cards.forEach((card, i) => {
      if (!sticky || i === cards.length - 1) { card.style.transform = ""; return; }
      const next = cards[i + 1];
      const myTop = parseFloat(getComputedStyle(card).top) || 0;
      const h = card.offsetHeight;
      const covered = clamp((myTop + h - next.getBoundingClientRect().top) / (h - 20));
      card.style.transform = covered > 0 ? `scale(${1 - 0.05 * covered})` : "";
    });
  }

  /* ---------------------------------------------------------
     5. Continuous marquees — clone content for a seamless loop
  --------------------------------------------------------- */
  const skillsTrack = document.querySelector(".skills__track");
  const skillsSet = skillsTrack.querySelector(".skills__set");
  const skillsClone = skillsSet.cloneNode(true);
  skillsClone.setAttribute("aria-hidden", "true");
  skillsTrack.appendChild(skillsClone);

  const peekTrack = document.querySelector(".peek__track");
  const peekSet = peekTrack.querySelector(".peek__set");
  const LOOP = 1155.8;
  [-1, 1, 2].forEach((n) => {
    const c = peekSet.cloneNode(true);
    c.setAttribute("aria-hidden", "true");
    c.style.left = n * LOOP + "px";
    peekTrack.appendChild(c);
  });
  peekSet.style.left = "0px";

  /* ---------------------------------------------------------
     6. Experience folders — click a folder to expand it
        (Figma Cards variants: Goldenflitch / Awfis / Decode)
  --------------------------------------------------------- */
  const folders = document.getElementById("folders");
  const folderEls = folders.querySelectorAll(".folder[role='button']");

  function setOpen(n) {
    folders.dataset.open = String(n);
    folders.dataset.stageH = n ? "890" : "657";      // desktop Cards variants
    folders.dataset.stageHTab = n ? "837" : "621";   // tablet: open folder pushes the rest down 216px
    folders.dataset.stageHMob = n ? "890" : "597";   // mobile: open folder pushes the rest down 293px
    folderEls.forEach((f) => f.setAttribute("aria-expanded", String(f.dataset.folder === String(n))));
    layoutStages();
    layoutHero();
  }
  folderEls.forEach((f) => {
    const toggle = () => setOpen(folders.dataset.open === f.dataset.folder ? 0 : +f.dataset.folder);
    f.addEventListener("click", toggle);
    f.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); toggle(); }
    });
  });

  /* ---------------------------------------------------------
     7. Text reveal — subtle fade-in + upward move on scroll
  --------------------------------------------------------- */
  const items = document.querySelectorAll("[data-reveal]");
  if (reduceMotion || !("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("is-visible"));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });
    items.forEach((el) => io.observe(el));
  }

  /* ---------------------------------------------------------
     8. Hover cursor (Figma "Mouse hover State")
        Drawn as a page element so it can be full size everywhere — browsers
        drop large native cursor images near the window edges, which flickered.
        Shown over anything interactive; mouse / trackpad only.
  --------------------------------------------------------- */
  const INTERACTIVE = [
    "a[href]", "button:not([disabled])", '[role="button"]', ".project-card",
    ".hero.is-open .hero__sticker img",
  ].join(",");
  const HOTSPOT = { x: 6, y: 2 };    // arrow tip inside the 51 × 56 artwork

  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const cursor = document.createElement("img");
    cursor.className = "hover-cursor";
    cursor.src = "assets/img/cursor-hover.svg";
    cursor.alt = "";
    cursor.setAttribute("aria-hidden", "true");
    document.body.appendChild(cursor);

    let px = -100, py = -100, inside = false, active = false, frame = 0;
    const setActive = (on) => {
      if (on === active) return;
      active = on;
      root.classList.toggle("has-hover-cursor", on);
    };
    // what is under the pointer can change without the mouse moving
    // (scrolling, the floating stickers), so re-check it every few frames
    const check = () => {
      const el = inside ? document.elementFromPoint(px, py) : null;
      setActive(!!(el && el.closest(INTERACTIVE)));
    };
    const loop = () => {
      cursor.style.transform = `translate(${px - HOTSPOT.x}px, ${py - HOTSPOT.y}px)`;
      if (++frame % 4 === 0) check();
      requestAnimationFrame(loop);
    };
    document.addEventListener("pointermove", (ev) => {
      if (ev.pointerType !== "mouse" && ev.pointerType !== "pen") { inside = false; setActive(false); return; }
      px = ev.clientX; py = ev.clientY; inside = true;
      setActive(!!(ev.target.closest && ev.target.closest(INTERACTIVE)));
    }, { passive: true });
    document.documentElement.addEventListener("mouseleave", () => { inside = false; setActive(false); });
    window.addEventListener("blur", () => { inside = false; setActive(false); });
    requestAnimationFrame(loop);
  }

  /* ---------------------------------------------------------
     9. Flaunte — "coming soon" dialog
  --------------------------------------------------------- */
  const soon = document.getElementById("comingSoon");
  function openSoon() {
    if (typeof soon.showModal !== "function") { soon.setAttribute("open", ""); soon.classList.add("is-shown"); return; }
    soon.showModal();
    requestAnimationFrame(() => soon.classList.add("is-shown"));
  }
  function closeSoon() {
    soon.classList.remove("is-shown");
    setTimeout(() => { if (soon.open) soon.close(); }, reduceMotion ? 0 : 250);
  }
  document.querySelectorAll("[data-coming-soon]").forEach((b) => b.addEventListener("click", openSoon));
  soon.querySelector("[data-close-dialog]").addEventListener("click", closeSoon);
  soon.addEventListener("click", (ev) => {                                           // backdrop
    const r = soon.getBoundingClientRect();
    const outside = ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom;
    if (outside) closeSoon();
  });
  soon.addEventListener("cancel", (ev) => { ev.preventDefault(); closeSoon(); });     // Esc

  /* ---------------------------------------------------------
     Loop
  --------------------------------------------------------- */
  function layoutAll() {
    root.style.setProperty("--vw", root.clientWidth + "px");   // viewport width without the scrollbar
    layoutStages();
    layoutHero();
  }
  layoutAll();
  window.addEventListener("resize", layoutAll, { passive: true });
  window.addEventListener("load", layoutAll);
  window.addEventListener("scroll", updateNav, { passive: true });

  function frame(now) {
    renderHero(now);
    renderCards();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

})();
