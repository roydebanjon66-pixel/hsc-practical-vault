/**
 * HSC 2027 Science Practical Vault — Static Frontend Controller (GitHub Pages + Supabase)
 */
(function () {
  'use strict';

  const CONFIG = window.VAULT_CONFIG || {
    supabaseUrl: '',
    supabaseAnonKey: '',
    downloadsEnabled: false
  };

  const STORAGE_TOKEN_KEY = 'hsc2027_vault_session_token';
  const STORAGE_LAST4_KEY = 'hsc2027_vault_code_last4';
  const STORAGE_BUYER_NAME_KEY = 'hsc2027_vault_buyer_name';
  const STORAGE_DEVICE_KEY = 'hsc2027_vault_device_key';
  const STORAGE_PROGRESS_KEY = 'hsc2027_vault_progress_v1';
  const STORAGE_BOT_DISMISSED_KEY = 'hsc2027_labbot_dismissed';
  const STORAGE_SFX_KEY = 'hsc2027_sfx_enabled';

  const LAB_BOT_TIPS = [
    'চিত্রে label দিতে ভুলো না!',
    'প্রতিটি পরীক্ষার আগে তারিখ ও শিরোনাম পরিষ্কার করে লিখো।',
    'গ্রাফ পেপারে X ও Y অক্ষের স্কেল অবশ্যই উল্লেখ করবে।',
    'Viva-র আগে পরীক্ষার মূল সূত্র ও এককগুলো একবার দেখে নাও।',
    'খাতার বাম দিকে পরিষ্কার মার্জিন রেখে লিখবে।'
  ];

  const SUBJECT_ICONS = {
    chemistry: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 3h6M10 3v5l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7.5 14h9"/></svg>`,
    physics: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M2 12h3l2.5-6 4 12 3.5-9 2 3H22"/></svg>`,
    biology: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M7 3c0 5 10 5 10 9s-10 4-10 9"/><path d="M17 3c0 5-10 5-10 9s10 4 10 9"/><path d="M8 6h8M8 18h8"/></svg>`,
    'higher-math': `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 4H6l6 8-6 8h12"/></svg>`,
    ict: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="4" width="18" height="16"/><path d="M7 9l3 3-3 3M12 15h5"/></svg>`
  };

  /**
   * Resolves backend endpoint URL:
   * - If VAULT_CONFIG.supabaseUrl is set -> Supabase Edge Function `/functions/v1/<name>`
   * - Otherwise -> local preview `/api/<name>`
   */
  function getFunctionUrl(name) {
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const base = String(CONFIG.supabaseUrl || '').trim().replace(/\/+$/, '');
    return !isLocal && base ? `${base}/functions/v1/${name}` : `/api/${name}`;
  }

  function getOrCreateDeviceId() {
    let key = safeStore.get(STORAGE_DEVICE_KEY, '');
    if (!key || key.length < 12) {
      if (window.crypto && window.crypto.getRandomValues) {
        const bytes = new Uint8Array(12);
        window.crypto.getRandomValues(bytes);
        key = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      } else {
        key = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
      }
      safeStore.set(STORAGE_DEVICE_KEY, key);
    }
    const sw = window.screen?.width || 0;
    const sh = window.screen?.height || 0;
    const traits = [
      navigator.platform || 'na',
      `${Math.min(sw, sh)}x${Math.max(sw, sh)}`,
      navigator.language || 'en',
      String(navigator.hardwareConcurrency || 0)
    ].join('|');
    return `${key}:${traits}`;
  }

  function buildHeaders(extra = {}) {
    const headers = {
      'Content-Type': 'application/json',
      'X-Device-Id': getOrCreateDeviceId(),
      ...extra
    };
    if (CONFIG.supabaseAnonKey) {
      headers.apikey = CONFIG.supabaseAnonKey;
    }
    return headers;
  }

  const memoryStore = new Map();

  const safeStore = {
    get(key, fallback = null) {
      try {
        const val = window.localStorage.getItem(key);
        if (val !== null) return val;
      } catch {
        // Ignore storage restrictions safely
      }
      return memoryStore.has(key) ? memoryStore.get(key) : fallback;
    },
    set(key, val) {
      memoryStore.set(key, String(val));
      try {
        window.localStorage.setItem(key, val);
      } catch {
        // Ignore storage restrictions safely
      }
    },
    remove(key) {
      memoryStore.delete(key);
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore
      }
    }
  };

  function loadProgress() {
    try {
      const raw = safeStore.get(STORAGE_PROGRESS_KEY, '');
      if (!raw) return { completedStages: {}, bossesDefeated: {}, visitedSubjects: {} };
      const parsed = JSON.parse(raw);
      return {
        completedStages: parsed?.completedStages || {},
        bossesDefeated: parsed?.bossesDefeated || {},
        visitedSubjects: parsed?.visitedSubjects || {}
      };
    } catch {
      return { completedStages: {}, bossesDefeated: {}, visitedSubjects: {} };
    }
  }

  function saveProgress(progress) {
    safeStore.set(STORAGE_PROGRESS_KEY, JSON.stringify(progress));
  }

  // DOM References
  const statusPill = document.getElementById('os-status-pill');
  const sfxToggleBtn = document.getElementById('sfx-toggle-btn');
  const confettiLayer = document.getElementById('confetti-layer');
  const vaultUnlockFx = document.getElementById('vault-unlock-fx');

  const viewBoot = document.getElementById('view-boot');
  const viewGate = document.getElementById('view-gate');
  const viewDashboard = document.getElementById('view-dashboard');
  const viewStages = document.getElementById('view-stages');
  const viewKhata = document.getElementById('view-khata');

  const gateCard = document.getElementById('gate-card');
  const inappBanner = document.getElementById('inapp-browser-banner');
  const inappCopyBtn = document.getElementById('inapp-copy-btn');
  const inappDismissBtn = document.getElementById('inapp-dismiss-btn');
  const promoForm = document.getElementById('promo-form');
  const buyerNameInput = document.getElementById('buyer-name-input');
  const slot1 = document.getElementById('slot-1');
  const slot2 = document.getElementById('slot-2');
  const unlockBtn = document.getElementById('unlock-btn');
  const gateFeedback = document.getElementById('gate-feedback');
  const playerNameBadge = document.getElementById('player-name-badge');

  const consoleDock = document.getElementById('console-dock');
  const consoleInsertedCart = document.getElementById('console-inserted-cart');
  const cartridgeGrid = document.getElementById('cartridge-grid');
  const lockVaultBtn = document.getElementById('lock-vault-btn');

  const stagesBackBtn = document.getElementById('stages-back-btn');
  const stageCartBadge = document.getElementById('stage-cart-badge');
  const stageSubjectTitle = document.getElementById('stage-subject-title');
  const stageXpReadout = document.getElementById('stage-xp-readout');
  const stageXpFill = document.getElementById('stage-xp-fill');
  const paperSections = document.getElementById('paper-sections');

  const khataBackSubjectsBtn = document.getElementById('khata-back-subjects-btn');
  const khataBackStagesBtn = document.getElementById('khata-back-stages-btn');
  const khataToggleFiguresBtn = document.getElementById('khata-toggle-figures-btn');
  const backToPagesBtn = document.getElementById('back-to-pages-btn');
  const figuresBar = document.getElementById('figures-bar');
  const countFigures = document.getElementById('count-figures');
  const khataBody = document.getElementById('khata-body');
  const khataLoading = document.getElementById('khata-loading');
  const khataLoadingMsg = document.getElementById('khata-loading-msg');
  const khataNotebookLayout = document.getElementById('khata-notebook-layout');
  const notebookFrame = document.getElementById('notebook-frame');
  const nbPageSkeleton = document.getElementById('nb-page-skeleton');
  const nbSkeletonLabel = document.getElementById('nb-skeleton-label');
  const nbPageError = document.getElementById('nb-page-error');
  const nbRetryBtn = document.getElementById('nb-retry-btn');
  const notebookPageStage = document.getElementById('notebook-page-stage');
  const notebookPageImg = document.getElementById('notebook-page-img');
  const nbPageBadge = document.getElementById('nb-page-badge');
  const nbPageCaption = document.getElementById('nb-page-caption');
  const nbCounter = document.getElementById('nb-counter');
  const nbPageSelect = document.getElementById('nb-page-select');
  const nbPrevBtn = document.getElementById('nb-prev-btn');
  const nbNextBtn = document.getElementById('nb-next-btn');
  const nbOpenLightboxBtn = document.getElementById('nb-open-lightbox-btn');
  const tapedFigureAside = document.getElementById('taped-figure-aside');
  const tapedStickerCard = document.getElementById('taped-sticker-card');
  const tapedFigureImg = document.getElementById('taped-figure-img');
  const tapedFigureCaption = document.getElementById('taped-figure-caption');
  const figuresGrid = document.getElementById('figures-grid');
  const khataDoneBtn = document.getElementById('khata-done-btn');

  const transitionOverlay = document.getElementById('transition-overlay');
  const transitionCart = document.getElementById('transition-cart');
  const transitionSubject = document.getElementById('transition-subject');
  const transitionStage = document.getElementById('transition-stage');
  const transitionStatusText = document.getElementById('transition-status-text');
  const transitionProgressFill = document.getElementById('transition-progress-fill');
  const transitionSkipBtn = document.getElementById('transition-skip-btn');

  const lightboxOverlay = document.getElementById('lightbox-overlay');
  const lightboxStage = document.getElementById('lightbox-stage');
  const lightboxImageWrapper = document.getElementById('lightbox-image-wrapper');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxItemBadge = document.getElementById('lightbox-item-badge');
  const lightboxTitle = document.getElementById('lightbox-title');
  const lightboxSubtitle = document.getElementById('lightbox-subtitle');
  const lightboxCounter = document.getElementById('lightbox-counter');
  const lbZoomReadout = document.getElementById('lb-zoom-readout');
  const lbZoomIn = document.getElementById('lb-zoom-in');
  const lbZoomOut = document.getElementById('lb-zoom-out');
  const lbReset = document.getElementById('lb-reset');
  const lbDownload = document.getElementById('lb-download');
  const lbPrev = document.getElementById('lb-prev');
  const lbNext = document.getElementById('lb-next');
  const lbClose = document.getElementById('lb-close');

  const labBotWidget = document.getElementById('lab-bot-widget');
  const labBotTip = document.getElementById('lab-bot-tip');
  const labBotNext = document.getElementById('lab-bot-next');
  const labBotDismiss = document.getElementById('lab-bot-dismiss');
  const labBotSpriteBtn = document.getElementById('lab-bot-sprite-btn');
  const labBotRestore = document.getElementById('lab-bot-restore');

  const state = {
    codeLast4: safeStore.get(STORAGE_LAST4_KEY, 'XXXX'),
    buyerName: safeStore.get(STORAGE_BUYER_NAME_KEY, ''),
    progress: loadProgress(),
    currentSubjectId: null,
    currentPaperId: null,
    currentPracticalId: null,
    currentTab: 'text',
    currentPageIndex: 0,
    currentPageCount: 0,
    pageRenderSeq: 0,
    historyDepth: 0,
    signedCache: new Map(),
    preloadedImages: new Map(),
    activeTransitionTimer: null,
    activeAnimationFrame: null,
    pendingTransitionComplete: null,
    botTipIndex: 0,
    sfxEnabled: safeStore.get(STORAGE_SFX_KEY, '1') !== '0',
    audioCtx: null,
    viva: { questions: [], qIndex: 0, bossHp: 5, score: 0 },
    lightbox: {
      items: [],
      index: 0,
      zoom: 1,
      panX: 0,
      panY: 0,
      rafId: 0,
      lastTapTime: 0,
      isDragging: false,
      dragStartX: 0,
      dragStartY: 0,
      pinchStartDist: 0,
      pinchStartZoom: 1,
      swipeStartX: 0,
      swipeStartY: 0
    }
  };

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function setSubjectTint(primary, secondary) {
    const root = document.documentElement.style;
    root.setProperty('--subject-primary', primary);
    root.setProperty('--subject-secondary', secondary);
  }

  function resetDefaultTint() {
    setSubjectTint('#BAE6FD', '#C4B5FD');
  }

  function escapeXml(str) {
    return String(str).replace(/[<>&'"]/g, (ch) => (
      { '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[ch]
    ));
  }

  function updateWatermarkOverlay(codeLast4, buyerName) {
    state.codeLast4 = String(codeLast4 || 'XXXX').slice(-4).toUpperCase();
    safeStore.set(STORAGE_LAST4_KEY, state.codeLast4);

    if (buyerName) {
      state.buyerName = String(buyerName).replace(/\s+/g, ' ').trim();
      safeStore.set(STORAGE_BUYER_NAME_KEY, state.buyerName);
    }

    const shortName = state.buyerName ? state.buyerName.toUpperCase().slice(0, 16) : 'ROY';
    const text = `HSC 2027 • ${escapeXml(shortName)} • ${state.codeLast4}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="175"><g transform="rotate(-26 160 88)"><text x="14" y="92" fill="#141414" fill-opacity="0.55" stroke="#ffffff" stroke-opacity="0.65" stroke-width="0.6" font-family="monospace" font-weight="bold" font-size="15" letter-spacing="1.2">${text}</text></g></svg>`;
    const bgUrl = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

    document.querySelectorAll('[data-watermark="true"]').forEach((el) => {
      el.style.backgroundImage = bgUrl;
    });

    if (playerNameBadge) {
      playerNameBadge.textContent = state.buyerName
        ? `PLAYER: ${state.buyerName.toUpperCase()}`
        : 'PLAYER READY';
    }
  }

  function pushRoute(hash, routeState) {
    if (window.location.hash === hash && window.history.state?.view === routeState.view) return;
    window.history.pushState(routeState, '', hash);
    state.historyDepth += 1;
  }

  function replaceRoute(hash, routeState) {
    window.history.replaceState(routeState, '', hash);
  }

  function clearRouteHash() {
    state.historyDepth = 0;
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function parseHashRoute() {
    const raw = (window.location.hash || '').replace(/^#/, '');
    if (!raw || raw === 'subjects') return { view: 'subjects' };
    const parts = raw.split('/').map((p) => decodeURIComponent(p));
    if (parts[0] === 'stage' && parts[1]) {
      return { view: 'stage', subjectId: parts[1] };
    }
    if ((parts[0] === 'khata' || parts[0] === 'lightbox') && parts[1] && parts[2] && parts[3]) {
      return { view: parts[0], subjectId: parts[1], paperId: parts[2], practicalId: parts[3] };
    }
    return { view: 'subjects' };
  }

  function restoreFromCurrentHash() {
    const parsed = parseHashRoute();
    const data = window.PRACTICALS_DATA || {};
    if ((parsed.view === 'khata' || parsed.view === 'lightbox') && data[parsed.subjectId]) {
      const prac = data[parsed.subjectId].practicals?.find(
        (p) => p.id === parsed.practicalId && p.paper === parsed.paperId
      );
      if (prac) {
        state.currentSubjectId = parsed.subjectId;
        openKhataMode(prac.id, prac.paper, { replaceHistory: true });
        return;
      }
    }
    if (parsed.view === 'stage' && data[parsed.subjectId]) {
      openStageMap(parsed.subjectId, { replaceHistory: true });
      return;
    }
    enterDashboard({ replaceHistory: true });
  }

  function showView(viewEl, pillText) {
    [viewBoot, viewGate, viewDashboard, viewStages, viewKhata].forEach((el) => {
      if (!el) return;
      el.hidden = el !== viewEl;
      el.classList.toggle('active', el === viewEl);
    });
    document.body.classList.toggle('is-reading-khata', viewEl === viewKhata);
    if (pillText) statusPill.textContent = pillText;
    const unlocked = viewEl !== viewBoot && viewEl !== viewGate;
    syncLabBotVisibility(unlocked);
  }

  function installContentDeterrents() {
    document.addEventListener('contextmenu', (e) => {
      if (
        e.target.closest('.notebook-frame') ||
        e.target.closest('.taped-img-wrap') ||
        e.target.closest('.practical-thumb-wrap') ||
        e.target.closest('.lightbox-stage') ||
        e.target.tagName === 'IMG'
      ) {
        e.preventDefault();
      }
    });

    document.addEventListener('dragstart', (e) => {
      if (e.target.tagName === 'IMG') e.preventDefault();
    });
  }

  /* ==========================================================================
     Screen 1: Insert-Coin Slots & Unlock
     ========================================================================== */

  function playSfx(kind) {
    if (!state.sfxEnabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      if (!state.audioCtx) state.audioCtx = new AudioCtx();
      if (state.audioCtx.state === 'suspended') state.audioCtx.resume();
      const ctx = state.audioCtx;
      const now = ctx.currentTime;

      const tone = (freq, startOffset, dur, type = 'square', gainVal = 0.05) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(gainVal, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + dur);
      };

      if (kind === 'coin') {
        tone(987, 0, 0.08);
        tone(1318, 0.08, 0.22);
      } else if (kind === 'cartridge') {
        tone(440, 0, 0.06);
        tone(660, 0.06, 0.09);
      } else if (kind === 'flip') {
        tone(520, 0, 0.05, 'triangle', 0.04);
      } else if (kind === 'hit') {
        tone(660, 0, 0.06);
        tone(880, 0.06, 0.11);
      } else if (kind === 'miss' || kind === 'error') {
        tone(220, 0, 0.12, 'sawtooth', 0.05);
        tone(160, 0.11, 0.14, 'sawtooth', 0.05);
      } else if (kind === 'victory') {
        tone(523, 0, 0.08);
        tone(659, 0.08, 0.08);
        tone(784, 0.16, 0.08);
        tone(1046, 0.24, 0.25);
      }
    } catch {
      // Ignore Web Audio restrictions safely
    }
  }

  function updateSfxButton() {
    if (!sfxToggleBtn) return;
    sfxToggleBtn.setAttribute('aria-pressed', String(state.sfxEnabled));
    sfxToggleBtn.textContent = state.sfxEnabled ? '♪ SFX: ON' : '♪ SFX: OFF';
  }

  function launchConfettiBurst() {
    if (!confettiLayer || prefersReducedMotion()) return;
    const colors = ['#C4B5FD', '#99F6E4', '#BAE6FD', '#F9A8D4', '#FFFDF9'];
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight * 0.45;

    for (let i = 0; i < 24; i += 1) {
      const bit = document.createElement('span');
      bit.className = 'confetti-bit';
      const angle = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.35;
      const dist = 70 + Math.random() * 140;
      bit.style.left = `${cx}px`;
      bit.style.top = `${cy}px`;
      bit.style.background = colors[i % colors.length];
      bit.style.setProperty('--tx', `${Math.round(Math.cos(angle) * dist)}px`);
      bit.style.setProperty('--ty', `${Math.round(Math.sin(angle) * dist - 40)}px`);
      bit.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 520)}deg`);
      confettiLayer.appendChild(bit);
      setTimeout(() => bit.remove(), 1700);
    }
  }

  function setupCodeSlots() {
    function fillFromText(raw) {
      const upper = raw.toUpperCase().trim();
      const parts = upper.split(/[^A-Z0-9]+/).filter(Boolean);
      if (parts.length >= 3 && parts[0] === 'ROY') {
        slot1.value = parts[1].slice(0, 6);
        slot2.value = parts[2].slice(0, 4);
      } else if (parts.length === 2 && parts[0] !== 'ROY') {
        slot1.value = parts[0].slice(0, 6);
        slot2.value = parts[1].slice(0, 4);
      } else {
        const cleaned = upper.replace(/[^A-Z0-9]/g, '');
        const withoutPrefix = cleaned.startsWith('ROY') && cleaned.length >= 7 ? cleaned.slice(3) : cleaned;
        if (withoutPrefix.length > 4) {
          slot2.value = withoutPrefix.slice(-4);
          slot1.value = withoutPrefix.slice(0, withoutPrefix.length - 4).slice(0, 6);
        } else {
          slot1.value = withoutPrefix;
          slot2.value = '';
        }
      }
      if (slot2.value.length > 0) slot2.focus();
    }

    [slot1, slot2].forEach((input, idx) => {
      input.addEventListener('paste', (e) => {
        const pasted = (e.clipboardData || window.clipboardData).getData('text');
        if (pasted && (pasted.includes('-') || pasted.length > 6)) {
          e.preventDefault();
          fillFromText(pasted);
        }
      });

      input.addEventListener('input', () => {
        if (input.value.includes('-')) {
          const split = input.value.split('-');
          if (idx === 0 && split.length >= 2) {
            slot1.value = split[0].toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
            slot2.focus();
            return;
          }
        }
        const maxLen = idx === 0 ? 6 : 4;
        const clean = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (idx === 0 && clean.length > 6) {
          fillFromText(clean);
          return;
        }
        input.value = clean.slice(0, maxLen);
        if (idx === 0 && input.value.length === 6) slot2.focus();
      });

      input.addEventListener('keydown', (e) => {
        if (idx === 0 && e.key === '-') {
          e.preventDefault();
          slot2.focus();
        } else if (idx === 1 && e.key === 'Backspace' && input.value.length === 0) {
          slot1.focus();
        }
      });
    });
  }

  function setGateFeedback(msg, isError) {
    gateFeedback.textContent = msg;
    gateFeedback.classList.toggle('is-error', Boolean(isError));
    gateFeedback.classList.toggle('is-success', !isError && Boolean(msg));
  }

  function triggerGateShake() {
    gateCard.classList.remove('shake');
    void gateCard.offsetWidth;
    gateCard.classList.add('shake');
  }

  function playVaultUnlockAnimation(onDone) {
    if (prefersReducedMotion()) {
      onDone();
      return;
    }

    vaultUnlockFx.hidden = false;
    vaultUnlockFx.classList.remove('is-playing');
    void vaultUnlockFx.offsetWidth;
    vaultUnlockFx.classList.add('is-playing');

    setTimeout(() => {
      vaultUnlockFx.hidden = true;
      vaultUnlockFx.classList.remove('is-playing');
      onDone();
    }, 520);
  }

  async function checkExistingSession() {
    const token = safeStore.get(STORAGE_TOKEN_KEY);
    if (!token) {
      resetDefaultTint();
      showView(viewGate, 'LOCKED');
      return;
    }

    try {
      const response = await fetch(getFunctionUrl('check-session'), {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({ token })
      });
      const data = await response.json();

      if (response.ok && data.valid) {
        updateWatermarkOverlay(data.codeLast4 || state.codeLast4, data.buyerName || state.buyerName);
        restoreFromCurrentHash();
      } else {
        safeStore.remove(STORAGE_TOKEN_KEY);
        safeStore.remove(STORAGE_BUYER_NAME_KEY);
        clearRouteHash();
        resetDefaultTint();
        showView(viewGate, 'LOCKED');
        if (data.message && (data.message.includes('DEVICE MISMATCH') || data.message.includes('SESSION'))) {
          setGateFeedback(data.message, true);
        }
      }
    } catch {
      resetDefaultTint();
      showView(viewGate, 'OFFLINE');
      setGateFeedback('AUTH SERVER UNREACHABLE. CHECK CONNECTION.', true);
    }
  }

  async function handlePromoSubmit(e) {
    e.preventDefault();
    const buyerName = String(buyerNameInput?.value || '').replace(/\s+/g, ' ').trim();
    const part1 = slot1.value.trim().toUpperCase();
    const part2 = slot2.value.trim().toUpperCase();

    if (buyerName.length < 2 || buyerName.length > 40) {
      setGateFeedback('PLEASE ENTER YOUR NAME (2-40 CHARS)!', true);
      triggerGateShake();
      playSfx('error');
      buyerNameInput?.focus();
      return;
    }

    if (part1.length < 3 || part1.length > 6 || part2.length !== 4) {
      setGateFeedback('INVALID PROMO CODE!', true);
      triggerGateShake();
      playSfx('error');
      (part1.length < 3 ? slot1 : slot2).focus();
      return;
    }

    const fullCode = `ROY-${part1}-${part2}`;
    unlockBtn.disabled = true;
    unlockBtn.querySelector('.btn-label').textContent = 'VERIFYING...';
    setGateFeedback('CHECKING KEY...', false);

    try {
      const response = await fetch(getFunctionUrl('verify-code'), {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({
          code: fullCode,
          buyerName,
          deviceId: getOrCreateDeviceId()
        })
      });
      const data = await response.json();

      if (response.ok && data.success && data.token) {
        safeStore.set(STORAGE_TOKEN_KEY, data.token);
        updateWatermarkOverlay(data.codeLast4 || part2, data.buyerName || buyerName);
        setGateFeedback(data.message || 'VAULT UNLOCKED!', false);
        playSfx('coin');
        playVaultUnlockAnimation(() => {
          if (buyerNameInput) buyerNameInput.value = '';
          slot1.value = '';
          slot2.value = '';
          enterDashboard({ replaceHistory: true });
        });
      } else {
        setGateFeedback(data.message || 'INVALID PROMO CODE!', true);
        triggerGateShake();
        playSfx('error');
      }
    } catch {
      setGateFeedback('NETWORK ERROR! PLEASE RETRY.', true);
      triggerGateShake();
    } finally {
      unlockBtn.disabled = false;
      unlockBtn.querySelector('.btn-label').textContent = 'INSERT COIN & UNLOCK ▶';
    }
  }

  /* ==========================================================================
     Screen 2: Subject Select & Cartridge Transitions
     ========================================================================== */

  function enterDashboard(opts = {}) {
    if (lightboxOverlay && !lightboxOverlay.hidden) closeLightbox();
    if (transitionOverlay) transitionOverlay.hidden = true;
    resetDefaultTint();
    if (consoleInsertedCart) consoleInsertedCart.textContent = 'READY';
    if (consoleDock) consoleDock.classList.remove('is-inserting');
    renderSubjectCards();
    showView(viewDashboard, 'UNLOCKED');
    if (!opts.fromHistory) {
      const route = { view: 'subjects' };
      if (opts.replaceHistory) replaceRoute('#subjects', route);
      else pushRoute('#subjects', route);
    }
  }

  function renderSubjectCards() {
    const subjects = Object.values(window.PRACTICALS_DATA || {});
    cartridgeGrid.innerHTML = '';

    subjects.forEach((subject) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'cartridge-card';
      card.dataset.cartCode = subject.cartridgeCode;
      card.style.setProperty('--card-accent', subject.accentPrimary);

      const clearedCount = subject.practicals.filter(
        (p) => state.progress.completedStages[`${subject.id}:${p.paper}:${p.id}`]
      ).length;
      const earnedXp = clearedCount * 100;
      const maxXp = subject.practicals.length * 100;
      const pct = maxXp > 0 ? Math.round((earnedXp / maxXp) * 100) : 0;

      card.innerHTML = `
        <div class="cartridge-top">
          <span class="cartridge-accent-pill">${subject.nameEn}</span>
          <span class="cartridge-icon" aria-hidden="true">${SUBJECT_ICONS[subject.id] || ''}</span>
        </div>
        <div>
          <h3 class="cartridge-title-en">${subject.nameEn}</h3>
          <p class="cartridge-title-bn">${subject.nameBn}</p>
        </div>
        <p class="cartridge-desc">${subject.shortDesc}</p>
        <div class="mini-xp-wrap">
          <div class="mini-xp-head">
            <span>XP ${earnedXp}/${maxXp}</span>
            <span>${pct}%</span>
          </div>
          <div class="mini-xp-track">
            <div class="mini-xp-fill" style="width:${pct}%;"></div>
          </div>
        </div>
        <div class="cartridge-footer">
          <span>${clearedCount}/${subject.practicals.length} STAGES CLEARED</span>
          <span class="cartridge-cta">INSERT ▶</span>
        </div>
      `;

      card.addEventListener('click', () => handleCartridgeTap(subject.id));
      cartridgeGrid.appendChild(card);
    });
  }

  function stopTransitionAnimations() {
    if (state.activeTransitionTimer) {
      clearTimeout(state.activeTransitionTimer);
      state.activeTransitionTimer = null;
    }
    if (state.activeAnimationFrame) {
      cancelAnimationFrame(state.activeAnimationFrame);
      state.activeAnimationFrame = null;
    }
  }

  function finishActiveTransition() {
    stopTransitionAnimations();
    transitionOverlay.hidden = true;
    transitionStage.innerHTML = '';
    if (typeof state.pendingTransitionComplete === 'function') {
      const cb = state.pendingTransitionComplete;
      state.pendingTransitionComplete = null;
      cb();
    }
  }

  function buildChemistryAnim(stage) {
    const bubbles = Array.from({ length: 10 }, (_, idx) => {
      const left = 58 + ((idx * 17) % 64);
      const size = 8 + (idx % 4) * 3;
      const delay = (idx * 0.08).toFixed(2);
      return `<span class="chem-bubble" style="left:${left}px;width:${size}px;height:${size}px;animation-delay:${delay}s;"></span>`;
    }).join('');
    stage.innerHTML = `
      <div class="chem-scene">
        <svg width="136" height="146" viewBox="0 0 120 130" fill="none">
          <rect x="44" y="8" width="32" height="8" fill="#FFD400" />
          <path d="M48 16v30L20 106a10 10 0 0 0 9 14h62a10 10 0 0 0 9-14L72 46V16" stroke="#FFD400" stroke-width="5" fill="#141414"/>
          <path d="M30 86h60l9 20a6 6 0 0 1-5.5 8H26.5a6 6 0 0 1-5.5-8l9-20z" fill="#38B000" fill-opacity="0.88"/>
        </svg>
        ${bubbles}
      </div>
    `;
  }

  function buildPhysicsAnim(stage) {
    stage.innerHTML = `<canvas class="phys-canvas" width="560" height="200"></canvas><div class="phys-spark-flash"></div>`;
    const canvas = stage.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    let phase = 0;

    function draw() {
      ctx.fillStyle = '#141414';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#00C2D1';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let x = 0; x <= canvas.width; x += 5) {
        const y = canvas.height / 2 + Math.sin(x * 0.035 + phase) * 50;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      phase += 0.14;
      state.activeAnimationFrame = requestAnimationFrame(draw);
    }
    draw();
  }

  function buildBiologyAnim(stage) {
    const rungs = Array.from({ length: 8 }, (_, idx) => `
      <div class="bio-rung" style="animation-delay:${(idx * 0.08).toFixed(2)}s;">
        <span class="bio-node bio-node-left"></span>
        <span class="bio-bridge"></span>
        <span class="bio-node bio-node-right"></span>
      </div>
    `).join('');
    stage.innerHTML = `<div class="bio-helix">${rungs}</div><div class="bio-scanline"></div>`;
  }

  function buildMathAnim(stage) {
    const syms = [
      { c: '∑', l: '16%', t: '20%', d: '0.15s' },
      { c: 'π', l: '72%', t: '18%', d: '0.38s' },
      { c: '∫', l: '24%', t: '62%', d: '0.62s' },
      { c: 'Δ', l: '70%', t: '60%', d: '0.85s' }
    ]
      .map((s) => `<span class="math-symbol" style="left:${s.l};top:${s.t};animation-delay:${s.d};">${s.c}</span>`)
      .join('');
    stage.innerHTML = `<div class="math-grid-stage"><div class="math-axis-x"></div><div class="math-axis-y"></div>${syms}</div>`;
  }

  function buildIctAnim(stage) {
    stage.innerHTML = `<canvas class="ict-canvas" width="560" height="200"></canvas><div class="ict-terminal-badge">&gt; MOUNTING /dev/ict_lab [OK]</div>`;
    const canvas = stage.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const cols = Math.floor(canvas.width / 18);
    const drops = Array.from({ length: cols }, () => Math.floor(Math.random() * 8));

    let frame = 0;
    function draw() {
      frame += 1;
      if (frame % 2 === 0) {
        ctx.fillStyle = 'rgba(20, 20, 20, 0.22)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.font = 'bold 16px monospace';
        for (let i = 0; i < drops.length; i += 1) {
          ctx.fillStyle = i % 4 === 0 ? '#FFD400' : '#38B000';
          ctx.fillText(Math.random() > 0.5 ? '1' : '0', i * 18 + 4, drops[i] * 18);
          drops[i] = drops[i] * 18 > canvas.height ? 0 : drops[i] + 1;
        }
      }
      state.activeAnimationFrame = requestAnimationFrame(draw);
    }
    draw();
  }

  function handleCartridgeTap(subjectId) {
    const subject = window.PRACTICALS_DATA[subjectId];
    if (!subject) return;

    playSfx('cartridge');
    setSubjectTint(subject.accentPrimary, subject.accentSecondary);

    if (consoleInsertedCart) consoleInsertedCart.textContent = `${subject.cartridgeCode}: ${subject.nameEn}`;
    state.progress.visitedSubjects[subjectId] = true;
    saveProgress(state.progress);

    // Go directly to 1st / 2nd Paper selection with zero exaggerated wait
    openStageMap(subjectId);
  }

  /* ==========================================================================
     Screen 3: Stage Map (DONE WRITING, STAGE CLEARED, Subject XP Bar)
     ========================================================================== */

  function getStageKey(prac) {
    return `${state.currentSubjectId}:${prac.paper}:${prac.id}`;
  }

  function getActivePractical() {
    const subject = window.PRACTICALS_DATA[state.currentSubjectId];
    return subject?.practicals.find(
      (p) => p.id === state.currentPracticalId && p.paper === state.currentPaperId
    );
  }

  function openStageMap(subjectId, opts = {}) {
    const subject = window.PRACTICALS_DATA[subjectId];
    if (!subject) return;

    if (lightboxOverlay && !lightboxOverlay.hidden) closeLightbox();
    if (transitionOverlay) transitionOverlay.hidden = true;

    state.currentSubjectId = subjectId;
    setSubjectTint(subject.accentPrimary, subject.accentSecondary);

    if (stageCartBadge) stageCartBadge.textContent = subject.cartridgeCode;
    if (stageSubjectTitle) stageSubjectTitle.innerHTML = `${subject.nameEn} <span class="bn-inline">${subject.nameBn}</span>`;

    renderStageMap();
    showView(viewStages, `${subject.nameEn}`);
    if (!opts.fromHistory) {
      const route = { view: 'stage', subjectId };
      const hash = `#stage/${encodeURIComponent(subjectId)}`;
      if (opts.replaceHistory) replaceRoute(hash, route);
      else pushRoute(hash, route);
    }
  }

  function renderStageMap() {
    const subject = window.PRACTICALS_DATA[state.currentSubjectId];
    if (!subject || !paperSections) return;

    const papers = subject.papers || [];
    paperSections.innerHTML = '';

    papers.forEach((paper) => {
      const prac = subject.practicals.find((p) => p.paper === paper.id);
      if (!prac) return;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'paper-choice-btn';
      const labelEn = paper.id === 'main-paper'
        ? `${subject.nameEn} Practical`
        : `${subject.nameEn} ${paper.label}`;
      btn.innerHTML = `
        <span class="paper-choice-title">${labelEn} ▶</span>
        <span class="paper-choice-bn">${subject.nameBn} ${paper.labelBn}</span>
      `;
      btn.addEventListener('click', () => openKhataMode(prac.id, prac.paper));
      paperSections.appendChild(btn);
    });
  }

  function toggleStageCleared(stageKey) {
    if (state.progress.completedStages[stageKey]) {
      delete state.progress.completedStages[stageKey];
    } else {
      state.progress.completedStages[stageKey] = true;
      playSfx('victory');
      launchConfettiBurst();
    }
    saveProgress(state.progress);
  }

  /* ==========================================================================
     Screen 4: Khata Mode (5-Min Signed URLs, Page Flip, Taped Sticker, Swipe)
     ========================================================================== */

  async function fetchSignedPracticalUrls(subjectId, paperId, practicalId, forceRefresh = false) {
    const cacheKey = `${subjectId}:${paperId}:${practicalId}`;
    const cached = state.signedCache.get(cacheKey);
    if (!forceRefresh && cached && cached.expiresAt - Date.now() > 30_000) {
      return cached;
    }

    const token = safeStore.get(STORAGE_TOKEN_KEY);
    const response = await fetch(getFunctionUrl('get-practical'), {
      method: 'POST',
      headers: buildHeaders({ Authorization: `Bearer ${token}` }),
      body: JSON.stringify({ subject: subjectId, paper: paperId, practicalId })
    });

    if (response.status === 401) {
      const errData = await response.json().catch(() => ({}));
      safeStore.remove(STORAGE_TOKEN_KEY);
      safeStore.remove(STORAGE_BUYER_NAME_KEY);
      clearRouteHash();
      showView(viewGate, 'LOCKED');
      setGateFeedback(errData.message || 'SESSION EXPIRED OR RESET. PLEASE ENTER CODE AGAIN.', true);
      throw new Error('Unauthorized');
    }

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Failed to load signed URLs');
    }

    if (data.codeLast4 || data.buyerName) {
      updateWatermarkOverlay(data.codeLast4 || state.codeLast4, data.buyerName || state.buyerName);
    }

    const entry = {
      expiresAt: data.expiresAt || Date.now() + 270_000,
      textUrls: data.textUrls || [],
      figureUrls: data.figureUrls || []
    };
    state.signedCache.set(cacheKey, entry);
    return entry;
  }

  function preloadUrl(src) {
    if (!src) return null;
    const existing = state.preloadedImages.get(src);
    if (existing) {
      if (existing.complete && existing.naturalWidth === 0) {
        state.preloadedImages.delete(src);
      } else {
        return existing;
      }
    }
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    state.preloadedImages.set(src, img);
    return img;
  }

  function preloadAdjacentPages(items, centerIdx) {
    [centerIdx + 1, centerIdx - 1].forEach((i) => {
      if (i >= 0 && i < items.length && items[i]?.src) {
        preloadUrl(items[i].src);
      }
    });
  }

  async function openKhataMode(practicalId, paperId = state.currentPaperId, opts = {}) {
    const subject = window.PRACTICALS_DATA[state.currentSubjectId];
    const prac = subject?.practicals.find((p) => p.id === practicalId && p.paper === paperId);
    if (!subject || !prac) return;

    if (lightboxOverlay && !lightboxOverlay.hidden) closeLightbox();
    if (transitionOverlay) transitionOverlay.hidden = true;

    state.currentPaperId = prac.paper;
    state.currentPracticalId = practicalId;
    state.currentTab = 'text';
    state.currentPageIndex = 0;
    state.currentPageCount = prac.textCount || 0;
    state.preloadedImages.clear();

    if (countFigures) countFigures.textContent = String(prac.figureCount || 0);
    if (khataToggleFiguresBtn) khataToggleFiguresBtn.hidden = !(prac.figureCount > 0);

    updateKhataDoneButton();
    updateKhataTabButtons();
    showView(viewKhata, `${subject.nameEn} // ${prac.stageNo}`);

    if (!opts.fromHistory) {
      const route = { view: 'khata', subjectId: subject.id, paperId: prac.paper, practicalId: prac.id };
      const hash = `#khata/${encodeURIComponent(subject.id)}/${encodeURIComponent(prac.paper)}/${encodeURIComponent(prac.id)}`;
      if (opts.replaceHistory) replaceRoute(hash, route);
      else pushRoute(hash, route);
    }

    khataLoading.hidden = false;
    if (khataLoadingMsg) khataLoadingMsg.textContent = 'Loading Practical Pages...';
    khataNotebookLayout.hidden = true;
    figuresGrid.hidden = true;
    if (figuresBar) figuresBar.hidden = true;

    try {
      await fetchSignedPracticalUrls(subject.id, prac.paper, prac.id);
      khataLoading.hidden = true;
      await renderKhataContent();
    } catch (err) {
      if (err.message !== 'Unauthorized' && khataLoadingMsg) {
        khataLoadingMsg.textContent = `Error loading practical: ${err.message}`;
      }
    }
  }

  function updateKhataDoneButton() {
    if (!khataDoneBtn) return;
    const prac = getActivePractical();
    const cleared = prac ? Boolean(state.progress.completedStages[getStageKey(prac)]) : false;
    khataDoneBtn.textContent = cleared ? 'STAGE CLEARED ✓' : 'DONE WRITING ✓';
  }

  function updateKhataTabButtons() {
    if (khataToggleFiguresBtn) {
      khataToggleFiguresBtn.setAttribute('aria-pressed', String(state.currentTab === 'figures'));
    }
  }

  function buildPracticalItems(prac, signed) {
    const textItems = (signed.textUrls || []).map((u, idx) => ({
      label: `Page ${String(idx + 1).padStart(2, '0')}`,
      title: prac.pageTitles[idx] || `${prac.title} — Page ${idx + 1}`,
      titleBn: prac.titleBn,
      src: u.url
    }));

    const figureItems = (signed.figureUrls || []).map((u, idx) => ({
      label: `Figure ${String(idx + 1).padStart(2, '0')}`,
      title: prac.figureTitles[idx] || `${prac.title} — Figure ${idx + 1}`,
      titleBn: prac.titleBn,
      src: u.url
    }));

    return { textItems, figureItems };
  }

  async function renderKhataContent(direction = 0) {
    const subject = window.PRACTICALS_DATA[state.currentSubjectId];
    const prac = getActivePractical();
    if (!subject || !prac) return;

    const seq = ++state.pageRenderSeq;
    const signed = await fetchSignedPracticalUrls(subject.id, prac.paper, prac.id);
    if (seq !== state.pageRenderSeq) return;

    const { textItems, figureItems } = buildPracticalItems(prac, signed);
    state.currentPageCount = textItems.length;

    if (state.currentTab === 'text') {
      khataNotebookLayout.hidden = false;
      figuresGrid.hidden = true;
      if (figuresBar) figuresBar.hidden = true;

      const idx = Math.max(0, Math.min(state.currentPageIndex, textItems.length - 1));
      state.currentPageIndex = idx;
      const page = textItems[idx];

      if (nbPageSelect) {
        if (nbPageSelect.options.length !== textItems.length) {
          nbPageSelect.innerHTML = textItems
            .map((item, i) => `<option value="${i}">${item.label}</option>`)
            .join('');
        }
        nbPageSelect.value = String(idx);
      }

      nbPrevBtn.disabled = idx === 0;
      nbNextBtn.disabled = idx >= textItems.length - 1;

      if (page) {
        // Immediate 0ms header & counter feedback
        if (nbPageBadge) nbPageBadge.textContent = page.label.toUpperCase();
        if (nbPageCaption) nbPageCaption.textContent = page.title;
        if (nbCounter) nbCounter.textContent = `${idx + 1} / ${textItems.length}`;
        notebookPageImg.alt = `${page.label} — ${page.title}`;

        if (!page.src) {
          if (nbPageSkeleton) nbPageSkeleton.hidden = true;
          notebookPageStage.hidden = true;
          if (nbPageError) nbPageError.hidden = false;
        } else {
          const existing = state.preloadedImages.get(page.src);
          const alreadyReady = Boolean(existing && existing.complete && existing.naturalWidth > 0);

          if (nbPageError) nbPageError.hidden = true;

          const showLoadedImage = () => {
            if (seq !== state.pageRenderSeq) return;
            if (nbPageSkeleton) nbPageSkeleton.hidden = true;
            if (nbPageError) nbPageError.hidden = true;
            notebookPageStage.hidden = false;
            notebookPageImg.src = page.src;
            if (direction !== 0 && !prefersReducedMotion()) {
              const cls = direction < 0 ? 'is-flipping-back' : 'is-flipping';
              notebookPageStage.classList.add(cls);
              requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                  notebookPageStage.classList.remove('is-flipping', 'is-flipping-back');
                });
              });
            } else {
              notebookPageStage.classList.remove('is-flipping', 'is-flipping-back');
            }
            preloadAdjacentPages(textItems, idx);
          };

          if (alreadyReady) {
            showLoadedImage();
          } else {
            // Show clean loading skeleton immediately while slow mobile network fetches
            if (nbSkeletonLabel) nbSkeletonLabel.textContent = `LOADING ${page.label.toUpperCase()}...`;
            if (nbPageSkeleton) nbPageSkeleton.hidden = false;
            notebookPageStage.hidden = true;

            // Always attach handlers BEFORE setting src on a fresh Image so load/error can never be missed
            const loader = new Image();
            loader.decoding = 'async';
            let settled = false;
            const timeoutId = window.setTimeout(() => {
              if (settled || seq !== state.pageRenderSeq) return;
              settled = true;
              if (nbPageSkeleton) nbPageSkeleton.hidden = true;
              notebookPageStage.hidden = true;
              if (nbPageError) nbPageError.hidden = false;
            }, 12000);

            loader.onload = () => {
              if (settled) return;
              settled = true;
              window.clearTimeout(timeoutId);
              state.preloadedImages.set(page.src, loader);
              showLoadedImage();
            };

            loader.onerror = async () => {
              if (settled) return;
              settled = true;
              window.clearTimeout(timeoutId);
              state.preloadedImages.delete(page.src);
              if (seq !== state.pageRenderSeq) return;
              if (!state.pageRefreshTried) {
                state.pageRefreshTried = true;
                const refreshed = await refreshExpiredPracticalImages();
                if (refreshed && seq === state.pageRenderSeq) return;
              }
              if (nbPageSkeleton) nbPageSkeleton.hidden = true;
              notebookPageStage.hidden = true;
              if (nbPageError) nbPageError.hidden = false;
            };

            loader.src = page.src;
            preloadAdjacentPages(textItems, idx);
          }
        }
      }

      const relatedFig = figureItems[0];
      if (tapedFigureAside) {
        tapedFigureAside.hidden = !relatedFig;
      }
      khataNotebookLayout.classList.toggle('no-figures', !relatedFig);
      if (relatedFig) {
        tapedFigureImg.src = relatedFig.src;
        tapedFigureImg.alt = relatedFig.title;
        tapedFigureCaption.textContent = relatedFig.title;
      }
    } else {
      khataNotebookLayout.hidden = true;
      if (figuresBar) figuresBar.hidden = false;
      figuresGrid.hidden = false;
      figuresGrid.innerHTML = '';

      if (figureItems.length === 0) {
        figuresGrid.innerHTML = `
          <div class="retro-card empty-figures-card">
            <h3 class="ui-heading">No Separate HD Figures Added Yet</h3>
            <p class="bn-subtext">এই খাতার সব চিত্র মূল পাতাগুলোতেই রয়েছে।</p>
          </div>
        `;
      }

      figureItems.forEach((fig, idx) => {
        const card = document.createElement('article');
        card.className = 'practical-card';
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.innerHTML = `
          <div class="practical-thumb-wrap">
            <span class="practical-thumb-tag">${fig.label}</span>
            <img class="protected-img" src="${fig.src}" alt="${fig.title}" loading="lazy" decoding="async" draggable="false" />
            <div class="watermark-overlay" data-watermark="true" aria-hidden="true"></div>
          </div>
          <div class="practical-card-body">
            <h3 class="practical-card-title">${fig.title}</h3>
          </div>
        `;

        const open = () => openLightbox(figureItems, idx);
        card.addEventListener('click', open);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            open();
          }
        });
        figuresGrid.appendChild(card);
      });
      updateWatermarkOverlay(state.codeLast4, state.buyerName);
    }
  }

  let refreshInFlight = false;
  async function refreshExpiredPracticalImages() {
    if (refreshInFlight || !state.currentSubjectId || !state.currentPaperId || !state.currentPracticalId) return false;
    refreshInFlight = true;
    try {
      state.preloadedImages.clear();
      await fetchSignedPracticalUrls(state.currentSubjectId, state.currentPaperId, state.currentPracticalId, true);
      await renderKhataContent();
      return true;
    } catch {
      return false;
    } finally {
      refreshInFlight = false;
    }
  }

  function goToNotebookPage(targetIndex) {
    const maxIdx = Math.max(0, (state.currentPageCount || 1) - 1);
    const clamped = Math.max(0, Math.min(targetIndex, maxIdx));
    if (clamped === state.currentPageIndex) return;
    const direction = clamped > state.currentPageIndex ? 1 : -1;
    state.currentPageIndex = clamped;
    state.pageRefreshTried = false;
    playSfx('flip');
    renderKhataContent(direction);
  }

  function flipNotebookPage(delta) {
    goToNotebookPage(state.currentPageIndex + delta);
  }

  /* ==========================================================================
     Screen 5: Lightbox (Zoom, Pinch, Swipe, Controlled Download Toggle)
     ========================================================================== */

  function openLightbox(items, index, opts = {}) {
    state.lightbox.items = items;
    state.lightbox.index = index;
    lbDownload.hidden = !Boolean(CONFIG.downloadsEnabled);
    resetLightboxTransform();
    renderLightboxItem();
    lightboxOverlay.hidden = false;
    document.body.style.overflow = 'hidden';
    if (!opts.fromHistory && state.currentSubjectId && state.currentPaperId && state.currentPracticalId) {
      const route = {
        view: 'lightbox',
        subjectId: state.currentSubjectId,
        paperId: state.currentPaperId,
        practicalId: state.currentPracticalId
      };
      const hash = `#lightbox/${encodeURIComponent(state.currentSubjectId)}/${encodeURIComponent(state.currentPaperId)}/${encodeURIComponent(state.currentPracticalId)}`;
      pushRoute(hash, route);
    }
  }

  function closeLightbox() {
    lightboxOverlay.hidden = true;
    document.body.style.overflow = '';
    state.lightbox.isDragging = false;
    lightboxStage.classList.remove('is-dragging');
  }

  function requestCloseLightbox() {
    if (window.history.state?.view === 'lightbox' && state.historyDepth > 0) {
      window.history.back();
      return;
    }
    closeLightbox();
    if (window.location.hash.startsWith('#lightbox/') && state.currentSubjectId && state.currentPaperId && state.currentPracticalId) {
      replaceRoute(
        `#khata/${encodeURIComponent(state.currentSubjectId)}/${encodeURIComponent(state.currentPaperId)}/${encodeURIComponent(state.currentPracticalId)}`,
        { view: 'khata', subjectId: state.currentSubjectId, paperId: state.currentPaperId, practicalId: state.currentPracticalId }
      );
    }
  }

  function renderLightboxItem() {
    const item = state.lightbox.items[state.lightbox.index];
    if (!item) return;
    lightboxItemBadge.textContent = item.label;
    lightboxTitle.textContent = item.title;
    lightboxSubtitle.textContent = item.titleBn || '';
    lightboxImg.src = item.src;
    lightboxImg.alt = `${item.label} — ${item.title}`;
    lightboxCounter.textContent = `${state.lightbox.index + 1} / ${state.lightbox.items.length}`;

    // Preload next & previous lightbox image for instant swipes
    const len = state.lightbox.items.length;
    if (len > 1) {
      const nextItem = state.lightbox.items[(state.lightbox.index + 1) % len];
      const prevItem = state.lightbox.items[(state.lightbox.index - 1 + len) % len];
      if (nextItem?.src) preloadUrl(nextItem.src);
      if (prevItem?.src) preloadUrl(prevItem.src);
    }
  }

  async function downloadCurrentLightboxImage() {
    if (!CONFIG.downloadsEnabled) return;
    const item = state.lightbox.items[state.lightbox.index];
    if (!item || !item.src) return;

    const safeName = `${state.currentPracticalId || 'practical'}-${item.label.toLowerCase().replace(/\s+/g, '-')}.jpg`;
    try {
      const resp = await fetch(item.src);
      const blob = await resp.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = safeName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(item.src, '_blank', 'noopener');
    }
  }

  function applyLightboxTransform() {
    if (state.lightbox.rafId) return;
    state.lightbox.rafId = requestAnimationFrame(() => {
      state.lightbox.rafId = 0;
      const lb = state.lightbox;
      lightboxImageWrapper.style.transform = `translate3d(${lb.panX}px, ${lb.panY}px, 0) scale(${lb.zoom})`;
      lbZoomReadout.textContent = `${Math.round(lb.zoom * 100)}%`;
    });
  }

  function resetLightboxTransform() {
    state.lightbox.zoom = 1;
    state.lightbox.panX = 0;
    state.lightbox.panY = 0;
    applyLightboxTransform();
  }

  function adjustZoom(delta) {
    const next = Math.min(3.5, Math.max(0.5, Number((state.lightbox.zoom + delta).toFixed(2))));
    state.lightbox.zoom = next;
    if (next <= 1) {
      state.lightbox.panX = 0;
      state.lightbox.panY = 0;
    }
    applyLightboxTransform();
  }

  function stepLightbox(dir) {
    const len = state.lightbox.items.length;
    if (!len) return;
    state.lightbox.index = (state.lightbox.index + dir + len) % len;
    resetLightboxTransform();
    renderLightboxItem();
  }

  /* ==========================================================================
     Screen 6: Lab-Bot Mascot
     ========================================================================== */

  function syncLabBotVisibility() {
    if (labBotWidget) labBotWidget.hidden = true;
    if (labBotRestore) labBotRestore.hidden = true;
  }

  function cycleLabBotTip() {
    if (!labBotTip) return;
    state.botTipIndex = (state.botTipIndex + 1) % LAB_BOT_TIPS.length;
    labBotTip.textContent = LAB_BOT_TIPS[state.botTipIndex];
  }

  /* ==========================================================================
     Event Bindings
     ========================================================================== */

  function bindEvents() {
    updateSfxButton();
    if (sfxToggleBtn) {
      sfxToggleBtn.addEventListener('click', () => {
        state.sfxEnabled = !state.sfxEnabled;
        safeStore.set(STORAGE_SFX_KEY, state.sfxEnabled ? '1' : '0');
        updateSfxButton();
        if (state.sfxEnabled) playSfx('coin');
      });
    }

    setupCodeSlots();
    promoForm.addEventListener('submit', handlePromoSubmit);

    lockVaultBtn.addEventListener('click', () => {
      if (!window.confirm('Log out on this browser? You can re-enter your same Name + Code (up to 3 switches) on Chrome or another device.')) {
        return;
      }
      safeStore.remove(STORAGE_TOKEN_KEY);
      safeStore.remove(STORAGE_LAST4_KEY);
      safeStore.remove(STORAGE_BUYER_NAME_KEY);
      if (lightboxOverlay && !lightboxOverlay.hidden) closeLightbox();
      clearRouteHash();
      resetDefaultTint();
      setGateFeedback('', false);
      showView(viewGate, 'LOCKED');
    });

    transitionSkipBtn.addEventListener('click', finishActiveTransition);
    stagesBackBtn.addEventListener('click', () => {
      if (state.historyDepth > 0 && window.history.state?.view === 'stage') {
        window.history.back();
      } else {
        enterDashboard();
      }
    });
    khataBackSubjectsBtn.addEventListener('click', () => enterDashboard());
    khataBackStagesBtn.addEventListener('click', () => {
      if (state.historyDepth > 0 && window.history.state?.view === 'khata') {
        window.history.back();
      } else {
        openStageMap(state.currentSubjectId);
      }
    });

    khataToggleFiguresBtn?.addEventListener('click', async () => {
      state.currentTab = 'figures';
      updateKhataTabButtons();
      await renderKhataContent();
    });

    backToPagesBtn?.addEventListener('click', async () => {
      state.currentTab = 'text';
      updateKhataTabButtons();
      await renderKhataContent();
    });

    nbRetryBtn?.addEventListener('click', () => {
      state.preloadedImages.clear();
      renderKhataContent();
    });

    let nbSwipeX = 0;
    let nbSwipeY = 0;
    notebookFrame?.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        nbSwipeX = e.touches[0].clientX;
        nbSwipeY = e.touches[0].clientY;
      }
    }, { passive: true });

    notebookFrame?.addEventListener('touchend', (e) => {
      if (e.changedTouches.length !== 1 || state.currentTab !== 'text') return;
      const dx = e.changedTouches[0].clientX - nbSwipeX;
      const dy = e.changedTouches[0].clientY - nbSwipeY;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        flipNotebookPage(dx < 0 ? 1 : -1);
      }
    }, { passive: true });

    nbPrevBtn.addEventListener('click', () => flipNotebookPage(-1));
    nbNextBtn.addEventListener('click', () => flipNotebookPage(1));
    if (nbPageSelect) {
      nbPageSelect.addEventListener('change', () => {
        const targetIndex = Number(nbPageSelect.value);
        if (!Number.isNaN(targetIndex)) {
          goToNotebookPage(targetIndex);
        }
      });
    }

    nbOpenLightboxBtn.addEventListener('click', async () => {
      const subject = window.PRACTICALS_DATA[state.currentSubjectId];
      const prac = getActivePractical();
      if (!subject || !prac) return;
      const signed = await fetchSignedPracticalUrls(subject.id, prac.paper, prac.id);
      const { textItems } = buildPracticalItems(prac, signed);
      openLightbox(textItems, state.currentPageIndex);
    });

    const openTapedFigure = async () => {
      const subject = window.PRACTICALS_DATA[state.currentSubjectId];
      const prac = getActivePractical();
      if (!subject || !prac) return;
      const signed = await fetchSignedPracticalUrls(subject.id, prac.paper, prac.id);
      const { figureItems } = buildPracticalItems(prac, signed);
      openLightbox(figureItems, 0);
    };
    tapedStickerCard.addEventListener('click', openTapedFigure);
    tapedStickerCard.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openTapedFigure();
      }
    });

    khataDoneBtn?.addEventListener('click', () => {
      const prac = getActivePractical();
      if (!prac) return;
      toggleStageCleared(getStageKey(prac));
      updateKhataDoneButton();
    });

    labBotNext?.addEventListener('click', cycleLabBotTip);
    labBotSpriteBtn?.addEventListener('click', cycleLabBotTip);
    labBotDismiss?.addEventListener('click', () => {
      safeStore.set(STORAGE_BOT_DISMISSED_KEY, '1');
      syncLabBotVisibility(true);
    });
    labBotRestore?.addEventListener('click', () => {
      safeStore.set(STORAGE_BOT_DISMISSED_KEY, '0');
      syncLabBotVisibility(true);
    });

    lbZoomIn.addEventListener('click', () => adjustZoom(0.25));
    lbZoomOut.addEventListener('click', () => adjustZoom(-0.25));
    lbReset.addEventListener('click', resetLightboxTransform);
    lbDownload.addEventListener('click', downloadCurrentLightboxImage);
    lbPrev.addEventListener('click', () => stepLightbox(-1));
    lbNext.addEventListener('click', () => stepLightbox(1));
    lbClose.addEventListener('click', requestCloseLightbox);

    lightboxOverlay.addEventListener('click', (e) => {
      if (e.target === lightboxOverlay) requestCloseLightbox();
    });

    function handleHistoryNavigation(histState) {
      if (!safeStore.get(STORAGE_TOKEN_KEY)) return;
      if (transitionOverlay) transitionOverlay.hidden = true;
      const target = histState && histState.view ? histState : parseHashRoute();

      if (target.view !== 'lightbox' && lightboxOverlay && !lightboxOverlay.hidden) {
        closeLightbox();
      }

      if (target.view === 'lightbox') {
        // Restore khata underneath if lightbox items exist, otherwise settle safely on khata
        if (state.lightbox.items.length > 0 && state.currentPracticalId === target.practicalId) {
          openLightbox(state.lightbox.items, state.lightbox.index, { fromHistory: true });
        } else if (target.subjectId && target.paperId && target.practicalId) {
          state.currentSubjectId = target.subjectId;
          openKhataMode(target.practicalId, target.paperId, { fromHistory: true, replaceHistory: true });
        } else {
          enterDashboard({ fromHistory: true });
        }
        return;
      }

      if (target.view === 'khata' && target.subjectId && target.paperId && target.practicalId) {
        if (
          viewKhata &&
          !viewKhata.hidden &&
          state.currentSubjectId === target.subjectId &&
          state.currentPaperId === target.paperId &&
          state.currentPracticalId === target.practicalId
        ) {
          return;
        }
        state.currentSubjectId = target.subjectId;
        openKhataMode(target.practicalId, target.paperId, { fromHistory: true });
        return;
      }

      if (target.view === 'stage' && target.subjectId) {
        openStageMap(target.subjectId, { fromHistory: true });
        return;
      }

      enterDashboard({ fromHistory: true });
    }

    window.addEventListener('popstate', (e) => {
      state.historyDepth = Math.max(0, state.historyDepth - 1);
      handleHistoryNavigation(e.state);
    });

    window.addEventListener('hashchange', () => {
      handleHistoryNavigation(window.history.state);
    });

    lightboxStage.addEventListener('wheel', (e) => {
      if (lightboxOverlay.hidden) return;
      e.preventDefault();
      adjustZoom(e.deltaY < 0 ? 0.2 : -0.2);
    }, { passive: false });

    lightboxStage.addEventListener('mousedown', (e) => {
      if (state.lightbox.zoom <= 1) return;
      state.lightbox.isDragging = true;
      state.lightbox.dragStartX = e.clientX - state.lightbox.panX;
      state.lightbox.dragStartY = e.clientY - state.lightbox.panY;
      lightboxStage.classList.add('is-dragging');
    });

    window.addEventListener('mousemove', (e) => {
      if (!state.lightbox.isDragging) return;
      state.lightbox.panX = e.clientX - state.lightbox.dragStartX;
      state.lightbox.panY = e.clientY - state.lightbox.dragStartY;
      applyLightboxTransform();
    });

    window.addEventListener('mouseup', () => {
      if (!state.lightbox.isDragging) return;
      state.lightbox.isDragging = false;
      lightboxStage.classList.remove('is-dragging');
    });

    function touchDist(touches) {
      return Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
    }

    lightboxStage.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) {
        state.lightbox.pinchStartDist = touchDist(e.touches);
        state.lightbox.pinchStartZoom = state.lightbox.zoom;
      } else if (e.touches.length === 1) {
        state.lightbox.swipeStartX = e.touches[0].clientX;
        state.lightbox.swipeStartY = e.touches[0].clientY;
        if (state.lightbox.zoom > 1) {
          state.lightbox.isDragging = true;
          state.lightbox.dragStartX = e.touches[0].clientX - state.lightbox.panX;
          state.lightbox.dragStartY = e.touches[0].clientY - state.lightbox.panY;
        }
      }
    }, { passive: true });

    lightboxStage.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2 && state.lightbox.pinchStartDist > 0) {
        e.preventDefault();
        const ratio = touchDist(e.touches) / state.lightbox.pinchStartDist;
        state.lightbox.zoom = Math.min(3.5, Math.max(0.5, Number((state.lightbox.pinchStartZoom * ratio).toFixed(2))));
        applyLightboxTransform();
      } else if (e.touches.length === 1 && state.lightbox.isDragging && state.lightbox.zoom > 1) {
        e.preventDefault();
        state.lightbox.panX = e.touches[0].clientX - state.lightbox.dragStartX;
        state.lightbox.panY = e.touches[0].clientY - state.lightbox.dragStartY;
        applyLightboxTransform();
      }
    }, { passive: false });

    lightboxStage.addEventListener('touchend', (e) => {
      if (e.touches.length === 0) {
        state.lightbox.isDragging = false;
        state.lightbox.pinchStartDist = 0;
        if (e.changedTouches.length === 1) {
          const dx = e.changedTouches[0].clientX - state.lightbox.swipeStartX;
          const dy = e.changedTouches[0].clientY - state.lightbox.swipeStartY;
          const now = Date.now();
          if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {
            if (now - state.lightbox.lastTapTime < 280) {
              if (state.lightbox.zoom > 1.1) {
                resetLightboxTransform();
              } else {
                state.lightbox.zoom = 2;
                applyLightboxTransform();
              }
              state.lightbox.lastTapTime = 0;
              return;
            }
            state.lightbox.lastTapTime = now;
          } else if (state.lightbox.zoom <= 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            stepLightbox(dx < 0 ? 1 : -1);
          }
        }
      }
    }, { passive: true });

    document.addEventListener('keydown', (e) => {
      if (!lightboxOverlay.hidden) {
        if (e.key === 'Escape') requestCloseLightbox();
        else if (e.key === 'ArrowRight') stepLightbox(1);
        else if (e.key === 'ArrowLeft') stepLightbox(-1);
        else if (e.key === '+' || e.key === '=') adjustZoom(0.25);
        else if (e.key === '-' || e.key === '_') adjustZoom(-0.25);
        else if (e.key === '0') resetLightboxTransform();
      } else if (!transitionOverlay.hidden && e.key === 'Escape') {
        finishActiveTransition();
      }
    });
  }

  function initInAppBrowserHint() {
    if (!inappBanner) return;
    const ua = navigator.userAgent || '';
    const isInApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|WhatsApp/i.test(ua);
    if (!isInApp) return;

    inappBanner.hidden = false;
    inappCopyBtn?.addEventListener('click', async () => {
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(window.location.href);
        } else {
          window.prompt('Copy this link and open it in Chrome:', window.location.href);
        }
        if (inappCopyBtn) inappCopyBtn.textContent = 'COPIED!';
        window.setTimeout(() => {
          if (inappCopyBtn) inappCopyBtn.textContent = 'COPY LINK';
        }, 2000);
      } catch {
        window.prompt('Copy this link and open it in Chrome:', window.location.href);
      }
    });
    inappDismissBtn?.addEventListener('click', () => {
      inappBanner.hidden = true;
    });
  }

  updateWatermarkOverlay(state.codeLast4, state.buyerName);
  initInAppBrowserHint();
  installContentDeterrents();
  bindEvents();
  checkExistingSession();
})();
