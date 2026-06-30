/* =====================================================
   XXIX — A RETROSPECTIVE — Interaction & Motion Engine
   =====================================================
   Structure:
   0.  Reduced-motion + capability checks
   1.  Asset preloader
   2.  Lenis smooth scroll + GSAP ScrollTrigger sync (with
       a safe fallback if the CDN script fails to load)
   3.  Hero reveal, parallax + drifting particle canvas
   4.  Word-mask scroll reveals for headlines
   5.  Horizontal pinned timeline
   6.  Polaroid / gallery 3D tilt + stagger reveals
   7.  Statistics counter
   8.  Marquee ticker
   9.  Make-a-Wish candle interaction
   10. Real-time countdown (Asia/Kathmandu, targets Aug 15)
   11. Procedural ambient audio engine (Web Audio API)
   12. Custom magnetic cursor
   13. Confetti finale + easter egg
   ===================================================== */

(() => {
  "use strict";

  const PREFERS_REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const HAS_FINE_POINTER = window.matchMedia("(pointer: fine)").matches;

  /* ---------------------------------------------------
     1. ASSET PRELOADER
  --------------------------------------------------- */
  const loaderEl = document.getElementById("loader");
  const loaderBar = document.getElementById("loaderBar");
  const loaderPercent = document.getElementById("loaderPercent");

  function collectImageUrls() {
    const urls = new Set();
    document.querySelectorAll("[style*='background-image']").forEach(el => {
      const match = el.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/);
      if (match && match[1]) urls.add(match[1]);
    });
    return Array.from(urls);
  }

  function preloadImages(urls) {
    return new Promise(resolve => {
      if (!urls.length) return resolve();
      let loaded = 0;
      const total = urls.length;
      const tick = () => {
        loaded++;
        const pct = Math.min(100, Math.round((loaded / total) * 100));
        loaderBar.style.width = pct + "%";
        loaderPercent.textContent = String(pct).padStart(2, "0");
        if (loaded >= total) resolve();
      };
      urls.forEach(src => {
        const img = new Image();
        img.onload = tick;
        img.onerror = tick; // placeholder paths shouldn't block the experience
        img.src = src;
      });
      setTimeout(resolve, 4000); // hard safety ceiling
    });
  }

  function hideLoader() {
    loaderBar.style.width = "100%";
    loaderPercent.textContent = "100";
    setTimeout(() => {
      loaderEl.classList.add("is-hidden");
      document.body.style.overflow = "";
      initExperience();
    }, 350);
  }

  document.body.style.overflow = "hidden";
  preloadImages(collectImageUrls()).then(hideLoader);

  /* ---------------------------------------------------
     2. LENIS + SCROLLTRIGGER SYNC
     ---------------------------------------------------
     Lenis produces an eased scroll value; ScrollTrigger needs
     to be told about it on every tick or pins/scrubs drift out
     of sync with what's visually on screen. We:
       a) call ScrollTrigger.update() inside lenis.on('scroll')
       b) drive Lenis from gsap.ticker so both share one clock
       c) disable GSAP's own lag smoothing, since Lenis already
          supplies the easing curve
     If the Lenis script fails to load for any reason (CDN
     hiccup, network policy, etc.) we fall back to native
     scrolling rather than silently breaking every animation
     on the page — GSAP ScrollTrigger works fine without Lenis.
  --------------------------------------------------- */
  let lenis = null;

  function initSmoothScroll() {
    gsap.registerPlugin(ScrollTrigger);

    if (typeof Lenis === "undefined") {
      console.warn("[XXIX] Lenis failed to load — continuing with native scroll.");
      return;
    }

    try {
      lenis = new Lenis({
        duration: PREFERS_REDUCED_MOTION ? 0.1 : 1.15,
        easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        wheelMultiplier: 1,
        touchMultiplier: 1.4,
      });

      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((time) => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);

      const progressFill = document.getElementById("progressFill");
      lenis.on("scroll", ({ progress }) => {
        progressFill.style.transform = `scaleX(${progress})`;
      });
    } catch (err) {
      console.warn("[XXIX] Lenis init failed, falling back to native scroll.", err);
      lenis = null;
    }
  }

  // Native-scroll fallback for the progress rail if Lenis isn't available
  function initNativeProgressFallback() {
    if (lenis) return;
    const progressFill = document.getElementById("progressFill");
    window.addEventListener("scroll", () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? window.scrollY / max : 0;
      progressFill.style.transform = `scaleX(${p})`;
    }, { passive: true });
  }

  /* ---------------------------------------------------
     3. HERO — reveal, parallax, drifting particles
  --------------------------------------------------- */
  function initHero() {
    const lines = gsap.utils.toArray("[data-reveal]");
    gsap.set(lines, { yPercent: 110 });
    gsap.to(lines, {
      yPercent: 0,
      duration: 1.1,
      ease: "power4.out",
      stagger: 0.08,
      delay: 0.15,
    });

    gsap.to("#heroBg", {
      yPercent: 18,
      ease: "none",
      scrollTrigger: { trigger: "#hero", start: "top top", end: "bottom top", scrub: true },
    });

    gsap.to(".hero__content, .hero__nav", {
      yPercent: -12,
      opacity: 0,
      ease: "none",
      scrollTrigger: { trigger: "#hero", start: "top top", end: "bottom top", scrub: true },
    });

    // Subtle pointer-driven tilt — the headline drifts a few px toward
    // the cursor, background drifts the opposite way for parallax depth
    if (HAS_FINE_POINTER && !PREFERS_REDUCED_MOTION) {
      const hero = document.getElementById("hero");
      const content = document.querySelector(".hero__content");
      const bg = document.getElementById("heroBg");
      const xToContent = gsap.quickTo(content, "x", { duration: 0.8, ease: "power3.out" });
      const yToContent = gsap.quickTo(content, "y", { duration: 0.8, ease: "power3.out" });
      const xToBg = gsap.quickTo(bg, "x", { duration: 1.1, ease: "power3.out" });
      const yToBg = gsap.quickTo(bg, "y", { duration: 1.1, ease: "power3.out" });

      hero.addEventListener("mousemove", (e) => {
        const rect = hero.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        xToContent(nx * 18);
        yToContent(ny * 12);
        xToBg(nx * -14);
        yToBg(ny * -10);
      });
      hero.addEventListener("mouseleave", () => {
        xToContent(0); yToContent(0); xToBg(0); yToBg(0);
      });
    }

    initHeroParticles();
  }

  // Lightweight canvas of soft drifting gold motes — cheap, ambient,
  // paused entirely under reduced-motion preference.
  function initHeroParticles() {
    const canvas = document.getElementById("heroParticles");
    if (!canvas || PREFERS_REDUCED_MOTION) return;
    const ctx = canvas.getContext("2d");
    let w, h, particles, rafId;
    const COUNT = 46;

    function resize() {
      const hero = document.getElementById("hero");
      w = canvas.width = hero.offsetWidth;
      h = canvas.height = hero.offsetHeight;
    }

    function makeParticle() {
      return {
        x: Math.random() * w,
        y: h + Math.random() * h * 0.3,
        r: Math.random() * 1.6 + 0.4,
        speed: Math.random() * 0.35 + 0.08,
        drift: (Math.random() - 0.5) * 0.25,
        alpha: Math.random() * 0.5 + 0.15,
      };
    }

    function init() {
      resize();
      particles = Array.from({ length: COUNT }, makeParticle);
    }

    function frame() {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#F4EBE1";
      particles.forEach(p => {
        p.y -= p.speed;
        p.x += p.drift;
        if (p.y < -10) Object.assign(p, makeParticle(), { y: h + 10 });
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(frame);
    }

    init();
    frame();
    window.addEventListener("resize", () => { resize(); });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) cancelAnimationFrame(rafId);
      else frame();
    });
  }

  /* ---------------------------------------------------
     4. WORD-MASK SCROLL REVEALS
     Wraps every word of a heading in an overflow-hidden span,
     then animates the inner span up into place on scroll —
     reads as a deliberate editorial reveal rather than a plain fade.
  --------------------------------------------------- */
  function initSplitReveal() {
    const headings = document.querySelectorAll(".split-reveal");
    headings.forEach(h => {
      const words = h.textContent.trim().split(/\s+/);
      h.innerHTML = words
        .map(w => `<span class="word-mask"><span class="word-inner">${w}</span></span>`)
        .join(" ");
      const inners = h.querySelectorAll(".word-inner");
      gsap.set(inners, { yPercent: 110 });
      gsap.to(inners, {
        yPercent: 0,
        duration: 0.9,
        ease: "power4.out",
        stagger: 0.04,
        scrollTrigger: {
          trigger: h,
          start: "top 88%",
          toggleActions: "play none none reverse",
        },
      });
    });
  }

  /* ---------------------------------------------------
     GENERIC SECTION REVEALS
  --------------------------------------------------- */
  function initSectionReveals() {
    const targets = gsap.utils.toArray(
      ".intro__statement, .intro__body, .polaroids__heading > p, .gallery__heading, .stats__heading > p, .countdown__heading > p, .letter__paper, .wish__heading > p"
    );
    targets.forEach(el => {
      gsap.from(el, {
        y: 36,
        opacity: 0,
        duration: 1,
        ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 85%", toggleActions: "play none none reverse" },
      });
    });

    gsap.utils.toArray(".gallery__item").forEach((el, i) => {
      gsap.from(el, {
        y: 50,
        opacity: 0,
        duration: 0.9,
        ease: "power3.out",
        delay: (i % 4) * 0.05,
        scrollTrigger: { trigger: el, start: "top 92%", toggleActions: "play none none reverse" },
      });
    });

    gsap.utils.toArray(".polaroid").forEach((el, i) => {
      gsap.from(el, {
        y: 60,
        opacity: 0,
        duration: 0.8,
        ease: "back.out(1.4)",
        delay: (i % 6) * 0.06,
        scrollTrigger: { trigger: el, start: "top 95%", toggleActions: "play none none reverse" },
      });
    });
  }

  /* ---------------------------------------------------
     5. HORIZONTAL STORYTELLING TIMELINE (pinned)
  --------------------------------------------------- */
  function initHorizontalTimeline() {
    const track = document.getElementById("timelineTrack");
    const section = document.getElementById("timeline");
    if (!track || !section) return;

    function getScrollDistance() {
      const gutter = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--gutter")) || 64;
      return track.scrollWidth - window.innerWidth + gutter;
    }

    let st;
    function build() {
      if (st) st.kill();
      const distance = getScrollDistance();
      st = ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: () => `+=${distance}`,
        pin: true,
        scrub: 1,
        invalidateOnRefresh: true,
        animation: gsap.to(track, { x: () => -distance, ease: "none" }),
      });
    }
    build();
    window.addEventListener("resize", () => ScrollTrigger.refresh());
  }

  /* ---------------------------------------------------
     6. 3D TILT — polaroids & gallery plates
     Tracks pointer position within each card and applies a
     subtle perspective rotation, snapping back smoothly on
     mouseleave. Skipped on touch devices.
  --------------------------------------------------- */
  function initTilt() {
    if (!HAS_FINE_POINTER || PREFERS_REDUCED_MOTION) return;
    const cards = document.querySelectorAll(".polaroid, .gallery__item");
    cards.forEach(card => {
      const rotX = gsap.quickTo(card, "rotationX", { duration: 0.5, ease: "power3.out" });
      const rotY = gsap.quickTo(card, "rotationY", { duration: 0.5, ease: "power3.out" });
      gsap.set(card, { transformPerspective: 700, transformStyle: "preserve-3d" });

      card.addEventListener("mousemove", (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        rotY(px * 14);
        rotX(py * -14);
      });
      card.addEventListener("mouseleave", () => { rotX(0); rotY(0); });
    });
  }

  /* ---------------------------------------------------
     7. STATISTICS COUNTER
  --------------------------------------------------- */
  function initStatCounters() {
    gsap.utils.toArray(".stat__number").forEach(el => {
      const target = parseFloat(el.getAttribute("data-count-to"));
      const counter = { val: 0 };
      ScrollTrigger.create({
        trigger: el,
        start: "top 88%",
        once: true,
        onEnter: () => {
          gsap.to(counter, {
            val: target,
            duration: 2,
            ease: "power2.out",
            onUpdate: () => { el.textContent = Math.round(counter.val).toLocaleString("en-US"); },
          });
        },
      });
    });
  }

  /* ---------------------------------------------------
     8. INFINITE MARQUEE TICKER
  --------------------------------------------------- */
  function initTicker() {
    const track = document.getElementById("tickerTrack");
    if (!track || PREFERS_REDUCED_MOTION) return;
    gsap.to(track, { xPercent: -50, duration: 22, ease: "none", repeat: -1 });
  }

  /* ---------------------------------------------------
     9. MAKE A WISH — candle interaction
  --------------------------------------------------- */
  function initWishCandle() {
    const section = document.getElementById("wish");
    const btn = document.getElementById("candleBtn");
    if (!btn || !section) return;

    btn.addEventListener("click", () => {
      const isOut = btn.classList.toggle("is-out");
      section.classList.toggle("is-out", isOut);
      if (isOut) {
        confetti({
          particleCount: 60,
          spread: 70,
          startVelocity: 28,
          gravity: 0.6,
          origin: { x: 0.5, y: 0.65 },
          colors: ["#F4EBE1", "#B98B4E", "#A8542F"],
          scalar: 0.8,
        });
      }
    });
  }

  /* ---------------------------------------------------
     10. REAL-TIME COUNTDOWN — Asia/Kathmandu, targets Aug 15
     ---------------------------------------------------
     Nepal Standard Time is a fixed UTC+5:45 offset (no DST),
     so the target instant can be computed reliably with
     Date.UTC rather than relying on the visitor's local
     timezone. Aug 15 00:00 NPT = Aug 14 18:15 UTC.
  --------------------------------------------------- */
  function getNextKathmanduAug15() {
    const now = new Date();
    const NPT_OFFSET_MIN = 5 * 60 + 45; // UTC+5:45

    function targetForYear(year) {
      // Aug 15 00:00 in Kathmandu, expressed as a UTC instant
      return new Date(Date.UTC(year, 7, 15, 0, 0, 0) - NPT_OFFSET_MIN * 60 * 1000);
    }

    let year = now.getUTCFullYear();
    let target = targetForYear(year);
    if (target.getTime() <= now.getTime()) {
      target = targetForYear(year + 1);
    }
    return target;
  }

  function initCountdown() {
    const target = getNextKathmanduAug15();
    const els = {
      d: document.getElementById("cdDays"),
      h: document.getElementById("cdHours"),
      m: document.getElementById("cdMinutes"),
      s: document.getElementById("cdSeconds"),
    };
    const clockEl = document.getElementById("kathmanduClock");
    const prev = { d: null, h: null, m: null, s: null };

    function pad(n) { return String(n).padStart(2, "0"); }

    function setIfChanged(el, key, value) {
      const padded = pad(value);
      if (prev[key] !== padded) {
        el.textContent = padded;
        if (prev[key] !== null) {
          el.classList.remove("is-ticking");
          void el.offsetWidth; // force reflow so the animation restarts every change
          el.classList.add("is-ticking");
        }
        prev[key] = padded;
      }
    }

    function tick() {
      const diff = Math.max(0, target.getTime() - Date.now());
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setIfChanged(els.d, "d", d);
      setIfChanged(els.h, "h", h);
      setIfChanged(els.m, "m", m);
      setIfChanged(els.s, "s", s);

      if (clockEl) {
        clockEl.textContent = new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Kathmandu",
          hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
        }).format(new Date());
      }
    }

    tick();
    setInterval(tick, 1000);
  }

  /* ---------------------------------------------------
     11. PROCEDURAL AMBIENT AUDIO ENGINE (Web Audio API)
     ---------------------------------------------------
     No external audio file is required — a soft detuned pad
     is synthesized live: four slow sine/triangle oscillators
     through a lowpass filter with a gentle LFO sweep, plus a
     short feedback delay for ambience. An AnalyserNode reads
     the live signal so the four corner bars genuinely react
     to the sound rather than running a canned CSS loop.
     The AudioContext is created lazily on the first click,
     respecting browser autoplay-gesture requirements.
  --------------------------------------------------- */
  function initAudio() {
    const btn = document.getElementById("audioToggle");
    const bars = btn.querySelectorAll(".audio-toggle__bars i");
    let ctx, masterGain, analyser, dataArray, rafId;
    let isPlaying = false;
    let built = false;

    function buildGraph() {
      ctx = new (window.AudioContext || window.webkitAudioContext)();

      masterGain = ctx.createGain();
      masterGain.gain.value = 0;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 900;
      filter.Q.value = 0.7;

      // Slow LFO sweeping the filter cutoff for a breathing, ambient feel
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.05;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      // Short feedback delay for soft spatial ambience
      const delay = ctx.createDelay();
      delay.delayTime.value = 0.45;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.28;
      delay.connect(feedback);
      feedback.connect(delay);

      analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      dataArray = new Uint8Array(analyser.frequencyBinCount);

      // A calm, consonant chord stack (in Hz)
      const notes = [110, 164.81, 220, 277.18];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i % 2 === 0 ? "sine" : "triangle";
        osc.frequency.value = freq;
        osc.detune.value = (Math.random() - 0.5) * 6;

        const oscGain = ctx.createGain();
        oscGain.gain.value = 0.18 / notes.length;

        osc.connect(oscGain);
        oscGain.connect(filter);
        osc.start();
      });

      filter.connect(delay);
      filter.connect(masterGain);
      delay.connect(masterGain);
      masterGain.connect(analyser);
      analyser.connect(ctx.destination);

      built = true;
    }

    function visualize() {
      analyser.getByteFrequencyData(dataArray);
      const step = Math.floor(dataArray.length / bars.length);
      bars.forEach((bar, i) => {
        const v = dataArray[i * step] / 255;
        bar.style.height = `${Math.max(20, v * 100)}%`;
      });
      if (isPlaying) rafId = requestAnimationFrame(visualize);
    }

    function resetBars() {
      bars.forEach(bar => { bar.style.height = ""; });
    }

    btn.addEventListener("click", () => {
      if (!built) buildGraph();
      if (ctx.state === "suspended") ctx.resume();

      isPlaying = !isPlaying;
      btn.setAttribute("aria-pressed", String(isPlaying));

      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(isPlaying ? 0.5 : 0, now, 0.6);

      if (isPlaying) {
        visualize();
      } else {
        cancelAnimationFrame(rafId);
        resetBars();
      }
    });
  }

  /* ---------------------------------------------------
     12. CUSTOM MAGNETIC CURSOR
     A ring + dot follow the pointer with eased interpolation;
     the ring expands over interactive elements, and key CTAs
     get a gentle magnetic pull toward the cursor.
  --------------------------------------------------- */
  function initCustomCursor() {
    if (!HAS_FINE_POINTER || PREFERS_REDUCED_MOTION) return;
    document.body.classList.add("has-cursor");

    const dot = document.getElementById("cursorDot");
    const ring = document.getElementById("cursorRing");

    const xToDot = gsap.quickTo(dot, "x", { duration: 0.1, ease: "power3.out" });
    const yToDot = gsap.quickTo(dot, "y", { duration: 0.1, ease: "power3.out" });
    const xToRing = gsap.quickTo(ring, "x", { duration: 0.35, ease: "power3.out" });
    const yToRing = gsap.quickTo(ring, "y", { duration: 0.35, ease: "power3.out" });

    window.addEventListener("mousemove", (e) => {
      xToDot(e.clientX); yToDot(e.clientY);
      xToRing(e.clientX); yToRing(e.clientY);
    });

    const hoverables = document.querySelectorAll("a, button, .polaroid, .gallery__item");
    hoverables.forEach(el => {
      el.addEventListener("mouseenter", () => document.body.classList.add("cursor-hover"));
      el.addEventListener("mouseleave", () => document.body.classList.remove("cursor-hover"));
    });

    // Gentle magnetic pull for primary CTAs
    const magnets = document.querySelectorAll(".finale__btn, .intro__link, .audio-toggle");
    magnets.forEach(el => {
      const xTo = gsap.quickTo(el, "x", { duration: 0.4, ease: "power3.out" });
      const yTo = gsap.quickTo(el, "y", { duration: 0.4, ease: "power3.out" });
      el.addEventListener("mousemove", (e) => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * 0.3);
        yTo((e.clientY - r.top - r.height / 2) * 0.3);
      });
      el.addEventListener("mouseleave", () => { xTo(0); yTo(0); });
    });
  }

  /* ---------------------------------------------------
     13. GRAND FINALE — CONFETTI + EASTER EGG
  --------------------------------------------------- */
  function initFinale() {
    const btn = document.getElementById("celebrateBtn");
    if (!btn) return;

    const palette = ["#F4EBE1", "#B98B4E", "#A8542F", "#0A0A0A"];

    function burst() {
      const duration = 2200;
      const end = Date.now() + duration;
      (function frame() {
        confetti({ particleCount: 4, angle: 60, spread: 65, origin: { x: 0, y: 0.7 }, colors: palette, scalar: 1.1 });
        confetti({ particleCount: 4, angle: 120, spread: 65, origin: { x: 1, y: 0.7 }, colors: palette, scalar: 1.1 });
        if (Date.now() < end) requestAnimationFrame(frame);
      })();
      confetti({ particleCount: 140, spread: 100, startVelocity: 45, origin: { x: 0.5, y: 0.6 }, colors: palette });
    }

    btn.addEventListener("click", () => {
      burst();
      btn.querySelector("span").textContent = "Celebration Initiated";
      setTimeout(() => { btn.querySelector("span").textContent = "Initiate Celebration"; }, 3200);
    });

    console.log("%cXXIX — A Retrospective", "font-family: Georgia, serif; font-size: 20px; color: #B98B4E;");
    console.log("%cYou found the back page. Here's to volume thirty.", "font-family: -apple-system, sans-serif; font-size: 13px; color: #F4EBE1;");
  }

  /* ---------------------------------------------------
     MASTER INIT
  --------------------------------------------------- */
  function initExperience() {
    initSmoothScroll();
    initNativeProgressFallback();
    initHero();
    initSplitReveal();
    initSectionReveals();
    initHorizontalTimeline();
    initTilt();
    initStatCounters();
    initTicker();
    initWishCandle();
    initCountdown();
    initAudio();
    initCustomCursor();
    initFinale();

    ScrollTrigger.refresh();
  }
})();
