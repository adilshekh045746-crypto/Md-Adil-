/**
 * MD ADIL — CINEMATIC PORTFOLIO & 240FPS SCROLL ANIMATION ENGINE
 * Complete interactive motion system: 24fps canvas frame scrubber,
 * smooth continuous flow, 3D tilt physics, interactive timeline & case studies.
 */

(function () {
  'use strict';

  // --- CONFIGURATION ---
  const TOTAL_FRAMES = 240;
  const FRAME_PREFIX = 'frames/frame_';
  const FRAME_EXTENSION = '.jpg';
  const IMAGE_NATURAL_WIDTH = 1280;
  const IMAGE_NATURAL_HEIGHT = 720;
  const LERP_FACTOR = 0.12; // Fluid inertial momentum

  // Project Case Study Data Store
  const PROJECTS_DATA = {
    veloce: {
      idx: '01',
      title: 'VELOCE BIKES',
      category: 'E-COMMERCE WEBSITE',
      img: 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=1200&q=80',
      desc: 'Engineered a cutting-edge digital flagship for high-performance aerodynamic road bikes. Featuring bespoke 3D configurators, custom frame geometry calculators, and instant headless checkout.',
      metrics: [
        { val: '+140%', label: 'CONVERSION RATE' },
        { val: '<0.8s', label: 'LCP PAGE LOAD' },
        { val: 'SOTD', label: 'AWWWARDS HONORS' }
      ],
      tags: ['Next.js', 'Three.js', 'GSAP', 'Shopify Plus', 'TailwindCSS'],
      url: 'https://velocebikes.com'
    },
    woodcraft: {
      idx: '02',
      title: 'WOODCRAFT FURNITURE',
      category: 'FURNITURE WEBSITE',
      img: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=1200&q=80',
      desc: 'Crafted an editorial luxury e-commerce experience for sustainable artisan timber furniture. Focused on tactile micro-interactions, rich typography, AR room placement, and seamless storytelling.',
      metrics: [
        { val: '+210%', label: 'CUSTOM INQUIRIES' },
        { val: '99/100', label: 'PERFORMANCE SCORE' },
        { val: 'WEBBY', label: 'NOMINEE 2026' }
      ],
      tags: ['Webflow', 'WebGL', 'Figma', 'Stripe API', 'GSAP ScrollTrigger'],
      url: 'https://woodcraftfurniture.com'
    },
    urbanic: {
      idx: '03',
      title: 'URBANIC FASHION',
      category: 'FASHION MAGAZINE',
      img: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1200&q=80',
      desc: 'Designed an avant-garde digital editorial platform for haute couture streetwear. Blending fluid typography, high-definition video lookbooks, interactive runway articles, and dynamic sound design.',
      metrics: [
        { val: '+350%', label: 'AVERAGE READ TIME' },
        { val: '60 FPS', label: 'CANVAS MOTION' },
        { val: 'FWA', label: 'FWA OF THE DAY' }
      ],
      tags: ['React', 'Lenis Scroll', 'Framer Motion', 'Web Audio API', 'Node.js'],
      url: 'https://urbanicmagazine.com'
    }
  };

  // --- DOM ELEMENTS ---
  const canvas = document.getElementById('canvas-frames');
  const ctx = canvas ? canvas.getContext('2d') : null;
  const heroWatermark = document.querySelector('.hero-big-watermark-container');
  const scrollPrompt = document.getElementById('scroll-prompt');

  const preloader = document.getElementById('preloader');
  const preloaderBar = document.getElementById('preloader-bar');
  const preloaderText = document.getElementById('preloader-text');
  const preloaderPercent = document.getElementById('preloader-percent');

  const hudFrameCounter = document.getElementById('hud-frame-counter');
  const hudTimeline = document.getElementById('hud-timeline');
  const hudTimelineProgress = document.getElementById('hud-timeline-progress');
  const hudProgressPct = document.getElementById('hud-progress-pct');
  const autoplayBtn = document.getElementById('autoplay-btn');
  const autoplayLabel = document.getElementById('autoplay-label');
  const playIcon = document.getElementById('play-icon');
  const pauseIcon = document.getElementById('pause-icon');

  const cursorDot = document.getElementById('cursor-dot');
  const cursorRing = document.getElementById('cursor-ring');
  const soundToggleBtn = document.getElementById('sound-toggle-btn');
  const soundLabel = document.getElementById('sound-label');

  // Modal elements
  const modalOverlay = document.getElementById('project-modal');
  const modalCloseBtn = document.getElementById('modal-close-btn');
  const modalImg = document.getElementById('modal-img');
  const modalIdx = document.getElementById('modal-idx');
  const modalCategory = document.getElementById('modal-category');
  const modalTitle = document.getElementById('modal-title');
  const modalDesc = document.getElementById('modal-desc');
  const modalActionBtn = document.getElementById('modal-action-btn');
  const modalTags = document.getElementById('modal-tags');
  const metricVal1 = document.getElementById('metric-1');
  const metricLabel1 = document.getElementById('metric-label-1');
  const metricVal2 = document.getElementById('metric-2');
  const metricLabel2 = document.getElementById('metric-label-2');
  const metricVal3 = document.getElementById('metric-3');
  const metricLabel3 = document.getElementById('metric-label-3');

  // --- ENGINE STATE ---
  const images = new Array(TOTAL_FRAMES);
  const imagesLoaded = new Array(TOTAL_FRAMES).fill(false);
  let loadedCount = 0;
  let targetFrame = 0;
  let currentFrame = 0;
  let lastDrawnFrame = -1;
  let isAutoplaying = false;
  let isScrubbing = false;
  let autoplayDirection = 1;
  let autoplayTimer = null;
  let soundEnabled = false;
  let audioCtx = null;
  let ambientOscillator = null;
  let ambientGain = null;

  // --- HELPER: FRAME PATH FORMATTER ---
  function getFramePath(index) {
    const frameNum = String(index + 1).padStart(4, '0');
    return `${FRAME_PREFIX}${frameNum}${FRAME_EXTENSION}`;
  }

  // --- CANVAS RESIZING (RETINA / HIGH-DPI AWARE) ---
  function resizeCanvas() {
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);

    if (images[lastDrawnFrame] && imagesLoaded[lastDrawnFrame]) {
      drawFrame(images[lastDrawnFrame]);
    } else {
      renderCurrentFrame();
    }
  }

  // --- CANVAS DRAW WITH "OBJECT-FIT: COVER" MATH ---
  function drawFrame(img) {
    if (!img || !ctx) return;
    const cw = window.innerWidth;
    const ch = window.innerHeight;

    const scale = Math.max(cw / IMAGE_NATURAL_WIDTH, ch / IMAGE_NATURAL_HEIGHT);
    const renderW = IMAGE_NATURAL_WIDTH * scale;
    const renderH = IMAGE_NATURAL_HEIGHT * scale;
    const offsetX = (cw - renderW) / 2;
    const offsetY = (ch - renderH) / 2;

    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(img, offsetX, offsetY, renderW, renderH);
  }

  // --- FIND NEAREST AVAILABLE LOADED FRAME ---
  function getNearestLoadedFrame(targetIdx) {
    if (imagesLoaded[targetIdx]) return targetIdx;

    for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
      const prev = targetIdx - offset;
      const next = targetIdx + offset;

      if (prev >= 0 && imagesLoaded[prev]) return prev;
      if (next < TOTAL_FRAMES && imagesLoaded[next]) return next;
    }
    return -1;
  }

  // --- RENDER CURRENT LERPED FRAME ---
  function renderCurrentFrame() {
    const idx = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(currentFrame)));
    const frameToDraw = getNearestLoadedFrame(idx);

    if (frameToDraw !== -1 && frameToDraw !== lastDrawnFrame) {
      drawFrame(images[frameToDraw]);
      lastDrawnFrame = frameToDraw;
    }

    // Update HUD frame display
    const displayNum = String(idx + 1).padStart(4, '0');
    if (hudFrameCounter) {
      hudFrameCounter.textContent = `FRAME: ${displayNum} / 0240`;
    }

    // Update HUD progress bar based on current frame
    const progress = idx / (TOTAL_FRAMES - 1);
    if (hudTimelineProgress) {
      hudTimelineProgress.style.width = (progress * 100).toFixed(1) + '%';
    }
    if (hudProgressPct) {
      hudProgressPct.textContent = `${Math.round(progress * 100).toString().padStart(3, '0')}%`;
    }
  }

  // --- SCROLL PROGRESS SYNC & PARALLAX ---
  function updateScrollProgress() {
    if (isAutoplaying || isScrubbing) return;

    const scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = Math.max(0, Math.min(1, scrollY / maxScroll));

    targetFrame = progress * (TOTAL_FRAMES - 1);

    // Parallax on Hero Watermark
    if (heroWatermark) {
      const moveY = scrollY * 0.18;
      heroWatermark.style.transform = `translate(-50%, calc(-50% + ${moveY}px))`;
    }

    // Fade scroll prompt as user starts scrolling
    if (scrollPrompt) {
      scrollPrompt.style.opacity = Math.max(0, 1 - (scrollY / 200)).toString();
    }

    // Update Work Process vertical timeline fill
    updateWorkProcessTimeline();
  }

  // --- ANIMATION / RENDER LOOP ---
  function animate() {
    const diff = targetFrame - currentFrame;
    if (Math.abs(diff) > 0.001) {
      currentFrame += diff * LERP_FACTOR;
      renderCurrentFrame();
    }

    requestAnimationFrame(animate);
  }

  // --- AUTOPLAY SEQUENCE TOGGLE ---
  function toggleAutoplay() {
    isAutoplaying = !isAutoplaying;

    if (isAutoplaying) {
      autoplayLabel.textContent = 'PAUSE';
      playIcon.classList.add('hidden');
      pauseIcon.classList.remove('hidden');

      const fpsInterval = 1000 / 24; // 24 FPS
      autoplayTimer = setInterval(() => {
        targetFrame += autoplayDirection;

        if (targetFrame >= TOTAL_FRAMES - 1) {
          targetFrame = TOTAL_FRAMES - 1;
          autoplayDirection = -1; // Reverse ping-pong
        } else if (targetFrame <= 0) {
          targetFrame = 0;
          autoplayDirection = 1;
        }

        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const targetScroll = (targetFrame / (TOTAL_FRAMES - 1)) * maxScroll;
        window.scrollTo({ top: targetScroll, behavior: 'instant' });
      }, fpsInterval);

      playSynthesizedSound('action');
      showToast('24 FPS Auto-Play sequence started');
    } else {
      stopAutoplay();
    }
  }

  function stopAutoplay() {
    isAutoplaying = false;
    if (autoplayLabel) autoplayLabel.textContent = 'AUTO PLAY';
    if (playIcon) playIcon.classList.remove('hidden');
    if (pauseIcon) pauseIcon.classList.add('hidden');
    if (autoplayTimer) {
      clearInterval(autoplayTimer);
      autoplayTimer = null;
    }
  }

  // --- TIMELINE INTERACTIVE SCRUBBING ---
  function initTimelineScrub() {
    if (!hudTimeline) return;

    function scrub(clientX) {
      const rect = hudTimeline.getBoundingClientRect();
      const clickX = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const scrubProgress = clickX / rect.width;

      targetFrame = scrubProgress * (TOTAL_FRAMES - 1);

      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const targetScroll = scrubProgress * maxScroll;
      window.scrollTo({ top: targetScroll, behavior: 'instant' });

      playSynthesizedSound('hover');
    }

    hudTimeline.addEventListener('mousedown', (e) => {
      isScrubbing = true;
      stopAutoplay();
      scrub(e.clientX);
    });

    window.addEventListener('mousemove', (e) => {
      if (isScrubbing) scrub(e.clientX);
    });

    window.addEventListener('mouseup', () => {
      isScrubbing = false;
    });

    hudTimeline.addEventListener('touchstart', (e) => {
      isScrubbing = true;
      stopAutoplay();
      if (e.touches.length > 0) scrub(e.touches[0].clientX);
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (isScrubbing && e.touches.length > 0) scrub(e.touches[0].clientX);
    }, { passive: true });

    window.addEventListener('touchend', () => {
      isScrubbing = false;
    });
  }

  // --- PRELOADER & ASSET STREAMING ---
  function loadAssets() {
    // 1. Immediately load frame 1 for instant display
    const firstImg = new Image();
    firstImg.src = getFramePath(0);
    firstImg.onload = () => {
      images[0] = firstImg;
      imagesLoaded[0] = true;
      loadedCount++;
      resizeCanvas();
      drawFrame(firstImg);
      updatePreloader(1);
    };

    // 2. Sample keyframes every 6th frame for responsive scrubbing
    const keyframes = [];
    for (let i = 1; i < TOTAL_FRAMES; i += 6) {
      keyframes.push(i);
    }
    const intermediateFrames = [];
    for (let i = 1; i < TOTAL_FRAMES; i++) {
      if (i % 6 !== 0) intermediateFrames.push(i);
    }

    const loadOrder = [...keyframes, ...intermediateFrames];

    loadOrder.forEach(index => {
      const img = new Image();
      img.src = getFramePath(index);
      img.onload = () => {
        images[index] = img;
        imagesLoaded[index] = true;
        loadedCount++;
        updatePreloader(loadedCount);
      };
      img.onerror = () => {
        loadedCount++;
        updatePreloader(loadedCount);
      };
    });
  }

  function updatePreloader(count) {
    const percent = Math.min(100, Math.round((count / TOTAL_FRAMES) * 100));
    if (preloaderBar) preloaderBar.style.width = percent + '%';
    if (preloaderText) preloaderText.textContent = `Loading video sequence: ${count} / ${TOTAL_FRAMES}`;
    if (preloaderPercent) preloaderPercent.textContent = percent + '%';

    // Remove preloader once 24 frames (1 second of motion) are loaded
    if (count >= 24 && preloader && !preloader.classList.contains('fade-out')) {
      setTimeout(() => {
        preloader.classList.add('fade-out');
        document.body.classList.remove('loading');
        animateStats();
      }, 400);
    }
  }

  // --- STATS NUMBER COUNTER ANIMATION ---
  let statsAnimated = false;
  function animateStats() {
    if (statsAnimated) return;
    statsAnimated = true;

    const statElements = document.querySelectorAll('.stat-number');
    statElements.forEach(el => {
      const target = parseInt(el.getAttribute('data-target'), 10);
      if (isNaN(target)) return;

      const duration = 1800; // 1.8s smooth count
      const startTime = performance.now();

      function updateNumber(now) {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / duration);
        // Easing: ease-out cubic
        const ease = 1 - Math.pow(1 - progress, 3);
        const current = Math.floor(ease * target);
        el.textContent = current + '+';

        if (progress < 1) {
          requestAnimationFrame(updateNumber);
        } else {
          el.textContent = target + '+';
        }
      }
      requestAnimationFrame(updateNumber);
    });
  }

  // --- SCROLL REVEAL (INTERSECTION OBSERVER) ---
  function initScrollReveal() {
    const revealElements = document.querySelectorAll('.scroll-reveal');

    // Immediately reveal elements that are already within view
    function checkInitialVisibility() {
      const windowH = window.innerHeight;
      revealElements.forEach(el => {
        const rect = el.getBoundingClientRect();
        if (rect.top < windowH * 0.95) {
          el.classList.add('is-revealed');
        }
      });
    }
    checkInitialVisibility();

    if (!('IntersectionObserver' in window)) {
      revealElements.forEach(el => el.classList.add('is-revealed'));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          if (entry.target.querySelector('.stat-number')) {
            animateStats();
          }
        }
      });
    }, {
      threshold: [0, 0.1, 0.2],
      rootMargin: '0px 0px -40px 0px'
    });

    revealElements.forEach(el => observer.observe(el));
  }

  // --- 3D MOUSE TILT PHYSICS ON PROJECT CARDS ---
  function init3DTilt() {
    const tiltCards = document.querySelectorAll('[data-tilt]');

    tiltCards.forEach(card => {
      let bounds = null;

      function onMouseEnter() {
        bounds = card.getBoundingClientRect();
      }

      function onMouseMove(e) {
        if (!bounds) bounds = card.getBoundingClientRect();
        const mouseX = e.clientX - bounds.left;
        const mouseY = e.clientY - bounds.top;

        // FIXED: divide by height, not bounds.top!
        const xPct = Math.max(0, Math.min(1, mouseX / bounds.width));
        const yPct = Math.max(0, Math.min(1, mouseY / bounds.height));

        const rotX = (0.5 - yPct) * 12;
        const rotY = (xPct - 0.5) * 12;

        card.style.transform = `perspective(1000px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale3d(1.025, 1.025, 1.025)`;
        card.style.setProperty('--glare-x', `${(xPct * 100).toFixed(1)}%`);
        card.style.setProperty('--glare-y', `${(yPct * 100).toFixed(1)}%`);
      }

      function onMouseLeave() {
        card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
        bounds = null;
      }

      card.addEventListener('mouseenter', onMouseEnter);
      card.addEventListener('mousemove', onMouseMove);
      card.addEventListener('mouseleave', onMouseLeave);
    });
  }

  // --- WORK PROCESS TIMELINE SCROLL ACTIVATION ---
  function updateWorkProcessTimeline() {
    const processWrapper = document.querySelector('.process-timeline-wrapper');
    const processFill = document.querySelector('.process-line-fill');
    const steps = document.querySelectorAll('.timeline-step');

    if (!processWrapper || !processFill || steps.length === 0) return;

    const rect = processWrapper.getBoundingClientRect();
    const windowH = window.innerHeight;

    // Line fills as process timeline scrolls through middle of screen
    const startOffset = windowH * 0.75;
    const progress = Math.max(0, Math.min(1, (startOffset - rect.top) / (rect.height + 60)));

    processFill.style.height = `${(progress * 100).toFixed(1)}%`;

    steps.forEach((step, idx) => {
      const stepRect = step.getBoundingClientRect();
      if (stepRect.top < windowH * 0.72) {
        if (!step.classList.contains('active')) {
          step.classList.add('active');
          playSynthesizedSound('hover');
        }
      } else {
        step.classList.remove('active');
      }
    });
  }

  // --- PROCEDURAL WEB AUDIO SYNTHESIS ---
  function initAudio() {
    if (audioCtx) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextClass();

      ambientOscillator = audioCtx.createOscillator();
      ambientGain = audioCtx.createGain();

      ambientOscillator.type = 'sine';
      ambientOscillator.frequency.setValueAtTime(55, audioCtx.currentTime); // 55Hz warm ambient drone
      ambientGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);

      ambientOscillator.connect(ambientGain);
      ambientGain.connect(audioCtx.destination);
      ambientOscillator.start();
    } catch (e) {
      console.warn('Web Audio not supported', e);
    }
  }

  function playSynthesizedSound(type) {
    if (!soundEnabled || !audioCtx) return;
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    if (type === 'hover') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.exponentialRampToValueAtTime(450, now + 0.04);

      gain.gain.setValueAtTime(0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
    } else if (type === 'action') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.exponentialRampToValueAtTime(850, now + 0.14);

      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    }
  }

  function toggleSound() {
    initAudio();
    soundEnabled = !soundEnabled;

    if (soundEnabled) {
      soundToggleBtn.classList.add('playing');
      soundLabel.textContent = 'SOUND: ON';
      if (ambientGain && audioCtx) {
        ambientGain.gain.setTargetAtTime(0.02, audioCtx.currentTime, 0.3);
      }
      playSynthesizedSound('action');
      showToast('Sound effects & ambient synthesizer active');
    } else {
      soundToggleBtn.classList.remove('playing');
      soundLabel.textContent = 'SOUND: OFF';
      if (ambientGain && audioCtx) {
        ambientGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.2);
      }
      showToast('Audio muted');
    }
  }

  // --- CUSTOM CURSOR ---
  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight / 2;
  let ringX = mouseX;
  let ringY = mouseY;

  function initCursor() {
    window.addEventListener('mousemove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (cursorDot) {
        cursorDot.style.transform = `translate(${mouseX}px, ${mouseY}px)`;
      }
    });

    function renderRing() {
      ringX += (mouseX - ringX) * 0.18;
      ringY += (mouseY - ringY) * 0.18;
      if (cursorRing) {
        cursorRing.style.transform = `translate(${ringX}px, ${ringY}px)`;
      }
      requestAnimationFrame(renderRing);
    }
    renderRing();

    const hoverables = document.querySelectorAll('a, button, .project-item-card, .pill-btn, .contact-pill-item, .card-glass, .timeline-step, .btn-start-project, .nav-start-btn');
    hoverables.forEach(el => {
      el.addEventListener('mouseenter', () => {
        document.body.classList.add('cursor-hover');
        playSynthesizedSound('hover');
      });
      el.addEventListener('mouseleave', () => {
        document.body.classList.remove('cursor-hover');
      });
    });
  }

  // --- TOAST NOTIFICATIONS ---
  function showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 3200);
  }

  // --- LIVE INDIA CLOCK (IST - ASIA/KOLKATA) ---
  function updateLiveClock() {
    const clockEl = document.getElementById('live-clock');
    if (!clockEl) return;

    function tick() {
      const now = new Date();
      const options = {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      };
      const timeStr = new Intl.DateTimeFormat('en-US', options).format(now);
      clockEl.textContent = `${timeStr} (IST)`;
    }

    tick();
    setInterval(tick, 1000);
  }

  // --- COPY EMAIL TO CLIPBOARD ---
  function initEmailCopy() {
    const copyBtn = document.getElementById('copy-email-btn');
    const emailEl = document.getElementById('email-address');

    if (copyBtn && emailEl) {
      copyBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const email = emailEl.textContent.trim();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(email).then(() => {
            showToast(`Copied to clipboard: ${email}`);
            playSynthesizedSound('action');
          }).catch(() => {
            showToast(`Contact: ${email}`);
          });
        } else {
          showToast(`Contact: ${email}`);
        }
      });
    }
  }

  // --- PROJECT CASE STUDY MODAL ---
  function initProjectModal() {
    if (!modalOverlay) return;

    function openModal(projectKey) {
      const data = PROJECTS_DATA[projectKey];
      if (!data) return;

      modalIdx.textContent = data.idx;
      modalCategory.textContent = data.category;
      modalTitle.textContent = data.title;
      modalDesc.textContent = data.desc;
      modalImg.src = data.img;
      modalImg.alt = data.title;

      metricVal1.textContent = data.metrics[0].val;
      metricLabel1.textContent = data.metrics[0].label;
      metricVal2.textContent = data.metrics[1].val;
      metricLabel2.textContent = data.metrics[1].label;
      metricVal3.textContent = data.metrics[2].val;
      metricLabel3.textContent = data.metrics[2].label;

      modalTags.innerHTML = '';
      data.tags.forEach(tag => {
        const span = document.createElement('span');
        span.className = 'modal-tag';
        span.textContent = tag;
        modalTags.appendChild(span);
      });

      modalActionBtn.href = data.url;

      modalOverlay.classList.add('active');
      modalOverlay.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      playSynthesizedSound('action');
    }

    function closeModal() {
      modalOverlay.classList.remove('active');
      modalOverlay.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      playSynthesizedSound('hover');
    }

    // Attach click handlers to project cards
    document.querySelectorAll('.project-item-card').forEach(card => {
      card.addEventListener('click', () => {
        const projectKey = card.getAttribute('data-project');
        if (projectKey && PROJECTS_DATA[projectKey]) {
          openModal(projectKey);
        } else {
          showToast(`Case Study: ${card.getAttribute('data-project-name') || 'Project'}`);
        }
      });
    });

    if (modalCloseBtn) {
      modalCloseBtn.addEventListener('click', closeModal);
    }

    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) closeModal();
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modalOverlay.classList.contains('active')) {
        closeModal();
      }
    });

    const viewAllBtn = document.getElementById('view-all-btn');
    if (viewAllBtn) {
      viewAllBtn.addEventListener('click', (e) => {
        e.preventDefault();
        showToast('Full portfolio archive (40+ projects) ready upon request');
        playSynthesizedSound('action');
      });
    }
  }

  // --- SKILLS PILL TOGGLE ---
  function initSkillsInteractions() {
    document.querySelectorAll('.pill-btn').forEach(pill => {
      pill.addEventListener('click', () => {
        pill.classList.toggle('active');
        playSynthesizedSound('hover');
        showToast(`Skill focused: ${pill.textContent.trim()}`);
      });
    });
  }

  // --- BACK TO TOP SMOOTH SCROLL ---
  function initBackToTop() {
    const backBtn = document.getElementById('back-to-top');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        playSynthesizedSound('action');
      });
    }
  }


  // --- TESTIMONIALS CAROUSEL (Interactive Slider) ---
  function initTestimonials() {
    const cards = document.querySelectorAll('.testimonial-card');
    const dots = document.querySelectorAll('.testimonial-dot');
    const prevBtn = document.getElementById('testimonial-prev-btn');
    const nextBtn = document.getElementById('testimonial-next-btn');
    if (!cards.length) return;

    let activeIdx = 2; // Default center card (Zahid Miles)

    function setActive(idx) {
      if (idx < 0) idx = cards.length - 1;
      if (idx >= cards.length) idx = 0;
      activeIdx = idx;

      cards.forEach((card, i) => {
        if (i === activeIdx) {
          card.classList.add('active');
        } else {
          card.classList.remove('active');
        }
      });

      dots.forEach((dot, i) => {
        if (i === activeIdx) {
          dot.classList.add('active');
        } else {
          dot.classList.remove('active');
        }
      });

      playSynthesizedSound('hover');
    }

    cards.forEach((card, i) => {
      card.addEventListener('click', () => {
        setActive(i);
      });
    });

    dots.forEach((dot, i) => {
      dot.addEventListener('click', () => {
        setActive(i);
      });
    });

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        setActive(activeIdx - 1);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        setActive(activeIdx + 1);
      });
    }
  }

  // --- INITIALIZE ALL SUBSYSTEMS ---
  function init() {
    window.addEventListener('resize', resizeCanvas, { passive: true });
    window.addEventListener('scroll', () => {
      updateScrollProgress();
    }, { passive: true });

    // Stop autoplay when user manually interacts
    window.addEventListener('wheel', () => {
      if (isAutoplaying) stopAutoplay();
    }, { passive: true });

    window.addEventListener('touchstart', () => {
      if (isAutoplaying) stopAutoplay();
    }, { passive: true });

    window.addEventListener('touchmove', () => {
      if (isAutoplaying) stopAutoplay();
    }, { passive: true });

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' '].includes(e.key)) {
        if (isAutoplaying) stopAutoplay();
      }
    });

    if (autoplayBtn) {
      autoplayBtn.addEventListener('click', toggleAutoplay);
    }

    if (soundToggleBtn) {
      soundToggleBtn.addEventListener('click', toggleSound);
    }

    // Launch all systems
    resizeCanvas();
    loadAssets();
    initTimelineScrub();
    initCursor();
    init3DTilt();
    initScrollReveal();
    initEmailCopy();
    initProjectModal();
    initSkillsInteractions();
    initBackToTop();
    initTestimonials();
    updateLiveClock();

    // Start render loop
    requestAnimationFrame(animate);
    updateScrollProgress();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();