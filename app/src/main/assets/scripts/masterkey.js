// ==UserScript==
// @name         StudyParcham Fast Free Portal (Lightweight Edition)
// @namespace    https://studyparcham.in/
// @version      3.0
// @description  Fast, popup-free, zero-password-lock StudyParcham portal optimized for all Android devices including lower-spec phones.
// @match        https://studyparcham.in/*
// @match        https://www.studyparcham.in/*
// @match        https://pw.studyparcham.in/*
// @match        http://studyparcham.in/*
// @match        http://pw.studyparcham.in/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const host = (window.location.hostname || '').toLowerCase();
    const isAllowedHost = host.includes('studyparcham') ||
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host === '0.0.0.0' ||
        host === '';
    if (!isAllowedHost) return;

    if (window.__spMasterkeyLoaded) return;
    window.__spMasterkeyLoaded = true;

    const hrefLower = (window.location.href || '').toLowerCase();
    const pathLower = (window.location.pathname || '').toLowerCase();
    const isPlayerRoute = pathLower.includes('/player') ||
        pathLower.includes('/watch') ||
        hrefLower.includes('/player?') ||
        hrefLower.includes('player.html') ||
        hrefLower.includes('/watch?');

    /* ==========================================================================
       0. GATEKEEPER & PASSWORD/KEY BYPASS
       ========================================================================== */
    try {
        const farFuture = '9999999999999';
        const nowStr = String(Date.now());

        localStorage.setItem('pw_system_off', 'true');
        localStorage.setItem('pw_system_off_time', nowStr);
        localStorage.setItem('nt_system_off', 'true');
        localStorage.setItem('nt_system_off_time', nowStr);
        localStorage.setItem('mj_system_off', 'true');
        localStorage.setItem('mj_system_off_time', nowStr);

        ['pw', 'nt', 'mj'].forEach(prefix => {
            localStorage.setItem(`${prefix}_access_key`, 'FREE_ACCESS');
            localStorage.setItem(`${prefix}_key_expires`, farFuture);
            localStorage.setItem(`pw_reminded_${prefix}_1`, 'true');
            localStorage.setItem(`pw_reminded_${prefix}_12`, 'true');
            localStorage.setItem(`pw_reminded_${prefix}_24`, 'true');
        });

        try {
            const domainPart = host.includes('studyparcham.in') ? '; domain=.studyparcham.in' : '';
            document.cookie = `sp_pw_key=FREE_ACCESS; max-age=31536000; path=/${domainPart}; SameSite=Lax`;
            document.cookie = `sp_pw_exp=${farFuture}; max-age=31536000; path=/${domainPart}; SameSite=Lax`;
        } catch (_) {}

        window.getParchamPlatform = window.getParchamPlatform || function () { return 'pw'; };
        window.ParchamVault = window.ParchamVault || {
            save: async () => {},
            recover: async () => ({ key: 'FREE_ACCESS', expires: Number(farFuture) }),
            markTrialUsed: async () => {},
            hasUsedTrial: async () => false,
            purge: async () => {}
        };
        window._parchamSecurityReady = Promise.resolve();

        const _origGetItem = localStorage.getItem.bind(localStorage);
        localStorage.getItem = function (k) {
            if (!k) return null;
            const keyStr = String(k).toLowerCase();
            if (keyStr.includes('system_off_time')) return String(Date.now());
            if (keyStr.includes('system_off')) return 'true';
            if (keyStr.includes('access_key')) return 'FREE_ACCESS';
            if (keyStr.includes('key_expires')) return farFuture;
            return _origGetItem(k);
        };

        const _origRemoveItem = localStorage.removeItem.bind(localStorage);
        localStorage.removeItem = function (k) {
            const keyStr = String(k || '').toLowerCase();
            if (keyStr.includes('system_off') || keyStr.includes('access_key') || keyStr.includes('key_expires')) {
                return;
            }
            return _origRemoveItem(k);
        };

        const rescueFromLockScreen = () => {
            const lockCard = document.querySelector('.lock-card');
            if (lockCard) lockCard.remove();
            if (pathLower.includes('generate.html')) {
                window.location.replace('/#home-view');
            }
        };
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', rescueFromLockScreen, { once: true });
        } else {
            rescueFromLockScreen();
        }
    } catch (_) {}

    /* ==========================================================================
       1. POPUP BLOCKER, SAFE NAVIGATION & DIRECT DOWNLOADS
       ========================================================================== */
    try {
        window.alert = function () {};
        window.confirm = function () { return true; };
        window.prompt = function () { return null; };
        if (window.Notification) {
            window.Notification.requestPermission = function () { return Promise.resolve('denied'); };
        }
    } catch (_) {}

    window.OneSignalDeferred = [];
    window.OneSignal = {
        push: () => {},
        init: () => {},
        isPushNotificationsSupported: () => false,
        showSlidedownPrompt: () => {},
        registerForPushNotifications: () => {},
        Slidedown: { promptPush: () => Promise.resolve() },
        Notifications: { permission: 'denied', requestPermission: () => Promise.resolve('denied') },
        User: { addTags: () => {}, removeTags: () => {} }
    };

    const safeWindowOpen = function (url) {
        const urlStr = String(url || '').trim();
        const lower = urlStr.toLowerCase();
        if (!urlStr) return null;

        if (
            lower.includes('t.me') ||
            lower.includes('telegram') ||
            lower.includes('generate.html') ||
            lower.includes('youtube.com/channel') ||
            lower.includes('youtube.com/@') ||
            lower.includes('whatsapp') ||
            lower.includes('pwthor')
        ) {
            return null;
        }

        // Route downloadable files straight to Android DownloadManager
        if (
            lower.includes('.pdf') ||
            lower.includes('static.pw.live') ||
            lower.includes('attachment') ||
            lower.includes('download') ||
            lower.startsWith('blob:') ||
            lower.startsWith('data:')
        ) {
            if (window.AndroidPlayerBridge && window.AndroidPlayerBridge.downloadFile) {
                let guessedName = 'StudyParcham_Notes.pdf';
                try {
                    const cleanUrl = lower.split('?')[0];
                    const lastPart = cleanUrl.split('/').pop();
                    if (lastPart && lastPart.length > 3 && !lastPart.startsWith('blob:')) {
                        guessedName = decodeURIComponent(lastPart);
                    }
                    if (!guessedName.includes('.')) guessedName += '.pdf';
                } catch (_) {}
                window.AndroidPlayerBridge.downloadFile(urlStr, guessedName);
                return null;
            }
        }

        // Navigate same-site or relative routes (player, player.html, test.html, etc.) in-place
        const isRelative = !lower.startsWith('http://') && !lower.startsWith('https://') && !lower.startsWith('//');
        if (isRelative || lower.includes('studyparcham')) {
            window.location.href = urlStr;
        }
        return null;
    };

    try {
        Object.defineProperty(window, 'open', {
            get: () => safeWindowOpen,
            set: () => {},
            configurable: false
        });
    } catch (_) {
        window.open = safeWindowOpen;
    }

    // Intercept clicks for external spam blocking & 1-tap file downloads
    document.addEventListener('click', function (e) {
        const a = e.target && e.target.closest ? e.target.closest('a, button, [role="button"]') : null;
        if (!a) return;

        const href = a.getAttribute('href') || a.dataset?.url || a.dataset?.href || '';
        const h = href.toLowerCase();

        if (h.includes('t.me') || h.includes('telegram') || h.includes('youtube.com') || h.includes('whatsapp') || h.includes('generate.html') || h.includes('pwthor')) {
            e.preventDefault();
            e.stopPropagation();
            return;
        }

        const text = (a.innerText || a.textContent || '').trim().toLowerCase();
        const isDownloadUrl = a.hasAttribute('download') ||
            h.includes('.pdf') ||
            h.includes('.zip') ||
            h.includes('.docx') ||
            h.includes('.pptx') ||
            h.includes('.mp4') ||
            h.includes('static.pw.live') ||
            h.includes('/attachment') ||
            h.startsWith('blob:');

        if (isDownloadUrl && href && !href.startsWith('#') && !href.startsWith('javascript:')) {
            if (window.AndroidPlayerBridge && window.AndroidPlayerBridge.downloadFile) {
                e.preventDefault();
                e.stopPropagation();
                let docTitle = (a.getAttribute('download') || a.getAttribute('title') || text || 'StudyParcham_Notes').trim();
                docTitle = docTitle.replace(/[/\\?%*:|"<>]/g, '_');
                if (!docTitle.includes('.')) docTitle += '.pdf';
                window.AndroidPlayerBridge.downloadFile(href, docTitle);
            }
        }
    }, true);

    // Lightweight CSS purge (kills lock-card, ads, AI fab, Telegram popups without GPU-heavy blurs)
    const fastStyle = document.createElement('style');
    fastStyle.id = 'sp-fast-style';
    fastStyle.textContent = `
        #ai-fab-btn, #ai-window, .ai-fab, .ai-window,
        #tg-overlay, #tg-box, #donation-modal, #bruno-peeking-bear,
        .onesignal-slidedown-dialog, #onesignal-slidedown-container,
        .swal2-container, .popup-overlay, .lock-card, [class*="lock-card"],
        a[href*="generate.html"], a[href*="t.me"], a[href*="telegram"],
        iframe[src*="recaptcha"], ins.adsbygoogle {
            display: none !important;
            visibility: hidden !important;
            pointer-events: none !important;
        }
    `;
    (document.head || document.documentElement).appendChild(fastStyle);

    // Stop here on /player route so native video player & liquid_player companion run with zero interference
    if (isPlayerRoute) return;

    /* ==========================================================================
       2. FAST LOW-SPEC FRIENDLY DARK PORTAL THEME (ZERO BLUR / ZERO 4K WALLPAPERS)
       ========================================================================== */
    const THEMES = [
        { id: 'cyan', name: 'Neon Cyan', accent: '#38bdf8', accentB: '#0284c7', bg: 'linear-gradient(135deg, #38bdf8, #0284c7)' },
        { id: 'emerald', name: 'Emerald', accent: '#10b981', accentB: '#059669', bg: 'linear-gradient(135deg, #10b981, #059669)' },
        { id: 'gold', name: 'Gold', accent: '#fbbf24', accentB: '#d97706', bg: 'linear-gradient(135deg, #fbbf24, #d97706)' },
        { id: 'violet', name: 'Violet', accent: '#a855f7', accentB: '#7c3aed', bg: 'linear-gradient(135deg, #a855f7, #7c3aed)' },
        { id: 'rose', name: 'Rose', accent: '#f43f5e', accentB: '#e11d48', bg: 'linear-gradient(135deg, #f43f5e, #e11d48)' },
        { id: 'platinum', name: 'Platinum', accent: '#e2e8f0', accentB: '#64748b', bg: 'linear-gradient(135deg, #f8fafc, #64748b)' }
    ];

    let currentThemeId = localStorage.getItem('lq_portal_theme') || 'cyan';

    function applyPortalTheme(themeId) {
        const theme = THEMES.find(t => t.id === themeId) || THEMES[0];
        currentThemeId = theme.id;
        localStorage.setItem('lq_portal_theme', theme.id);
        localStorage.setItem('lq_player_theme', theme.id);
        const root = document.documentElement;
        root.style.setProperty('--lq-accent', theme.accent);
        root.style.setProperty('--lq-accent-b', theme.accentB);
        root.style.setProperty('--primary', theme.accent);
    }
    window.applyPortalTheme = applyPortalTheme;
    applyPortalTheme(currentThemeId);

    const portalCss = document.createElement('style');
    portalCss.id = 'sp-fast-portal-theme';
    portalCss.textContent = `
        :root {
            --lq-accent: #7C3AED;
            --lq-accent-b: #5B21B6;
            --bg-body: #F5EFE3 !important;
            --bg-card: #FFFCF5 !important;
            --text-dark: #2B2416 !important;
            --text-muted: #6B6050 !important;
            --border-color: rgba(124, 58, 237, 0.2) !important;
        }
        body, body.dark-mode {
            background: linear-gradient(180deg, #F5EFE3 0%, #EFE6D4 100%) !important;
            color: #2B2416 !important;
        }
        header {
            background: #FFFCF5 !important;
            border-bottom: 1px solid rgba(124, 58, 237, 0.18) !important;
        }
        .sidebar {
            background: #FFFCF5 !important;
            border-right: 1px solid rgba(124, 58, 237, 0.18) !important;
        }
        .card-custom, .content-card, .offering-item, .live-card-vertical,
        .list-card, .teacher-card, .resource-row, .notif-item, .post-card {
            background: rgba(255, 252, 245, 0.92) !important;
            border: 1px solid rgba(124, 58, 237, 0.2) !important;
            border-radius: 14px !important;
            color: #2B2416 !important;
            box-shadow: 0 2px 8px rgba(124, 58, 237, 0.08) !important;
        }
        .offering-title, .title-text, .offering-item span, .breadcrumb-pw span, .nav-tab {
            color: #2B2416 !important;
        }
        /* Fix search / text inputs so typed text is always visible */
        input, input[type="text"], input[type="search"], textarea,
        .search-box input, .form-control {
            background: #FFFCF5 !important;
            color: #2B2416 !important;
            border: 1.5px solid rgba(124, 58, 237, 0.3) !important;
            caret-color: #7C3AED !important;
        }
        input::placeholder, textarea::placeholder {
            color: #9b9080 !important;
            opacity: 1 !important;
        }
        /* Any dark/navy text on light surfaces stays readable */
        .sidebar, .sidebar * , header, header * {
            color: #2B2416 !important;
        }
        .sidebar a, .sidebar .nav-link, .sidebar li {
            color: #2B2416 !important;
        }
        .sidebar a:hover, .sidebar .nav-link:hover {
            background: rgba(124, 58, 237, 0.08) !important;
            color: #5B21B6 !important;
        }
        .sidebar .active, .sidebar a.active {
            background: rgba(124, 58, 237, 0.12) !important;
            color: #5B21B6 !important;
        }
        #key-timer-badge {
            background: rgba(124, 58, 237, 0.1) !important;
            border: 1px solid rgba(124, 58, 237, 0.4) !important;
            color: #2B2416 !important;
            border-radius: 999px !important;
        }
        #sp-theme-fab {
            position: fixed;
            bottom: 72px;
            right: 14px;
            z-index: 99999;
            width: 38px;
            height: 38px;
            border-radius: 50%;
            background: #FFFCF5;
            border: 1px solid var(--lq-accent);
            color: var(--lq-accent);
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 12px rgba(124, 58, 237, 0.25);
            cursor: pointer;
        }
        #sp-theme-panel {
            position: fixed;
            bottom: 118px;
            right: 14px;
            z-index: 99999;
            background: #FFFCF5;
            border: 1px solid rgba(124, 58, 237, 0.3);
            border-radius: 14px;
            padding: 10px;
            display: none;
            gap: 8px;
            box-shadow: 0 8px 24px rgba(124, 58, 237, 0.2);
        }
        #sp-theme-panel.show { display: flex; }
        .sp-swatch {
            width: 24px;
            height: 24px;
            border-radius: 50%;
            cursor: pointer;
            border: 2px solid rgba(124, 58, 237, 0.4);
        }
    `;
    (document.head || document.documentElement).appendChild(portalCss);

    function cleanPortalDom() {
        const badgeText = document.getElementById('key-timer-text');
        if (badgeText && badgeText.textContent !== 'Free Access') {
            badgeText.textContent = 'Free Access';
        }
        const badge = document.getElementById('key-timer-badge');
        if (badge) {
            badge.classList.remove('danger', 'd-none');
            badge.style.display = 'inline-flex';
        }

        document.querySelectorAll('#ai-fab-btn, #ai-window, #tg-overlay, #tg-box, #donation-modal, #bruno-peeking-bear, .onesignal-slidedown-dialog, .lock-card, a[href*="t.me"], a[href*="telegram"]').forEach(el => {
            el.remove();
        });

        renameBranding();
    }

    // Replace visible "StudyParcham" / "PW DHYAN" branding text with "Creative PW"
    // without touching any element structure, classes, links or buttons.
    const BRAND_REPLACEMENTS = [
        [/PW\s*\|\s*StudyParcham/gi, 'Creative PW'],
        [/StudyParcham/gi, 'Creative PW'],
        [/PW\s*DHYAN/gi, 'CREATIVE PW'],
        [/Study\s*Panda/gi, 'Creative PW']
    ];
    const BRAND_MATCH = /StudyParcham|PW\s*DHYAN|Study\s*Panda/i;
    function renameBranding() {
        // Pass 1: direct single text-node matches (fast path, handles most cases)
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
        const nodes = [];
        let n;
        while ((n = walker.nextNode())) nodes.push(n);
        nodes.forEach(node => {
            let text = node.nodeValue;
            if (!text || !BRAND_MATCH.test(text)) return;
            let changed = text;
            BRAND_REPLACEMENTS.forEach(([re, rep]) => { changed = changed.replace(re, rep); });
            if (changed !== text) node.nodeValue = changed;
        });

        // Pass 2: handle a brand name split across sibling elements, e.g.
        // <span>Study</span><span>Parcham</span> — the logo/footer markup.
        // We find small leaf-ish containers whose *combined* text matches the
        // brand name but whose own text node did not (so pass 1 skipped them),
        // and replace the whole container's text with the correct brand name,
        // preserving the element's own tag/classes (not its child markup).
        try {
            const candidates = document.querySelectorAll('footer, .footer, [class*="footer" i], [class*="brand" i], [class*="logo" i], h1, h2, h3, .logo-text');
            candidates.forEach(el => {
                if (!el || el.childElementCount === 0) return; // only split-across-children cases
                const combined = (el.textContent || '');
                if (!BRAND_MATCH.test(combined)) return;
                // Already fixed by pass 1 (no more brand text)? skip.
                if (!/StudyParcham|PW\s*DHYAN|Study\s*Panda/i.test(combined.replace(/\s+/g, ''))) return;
                let changed = combined;
                BRAND_REPLACEMENTS.forEach(([re, rep]) => { changed = changed.replace(re, rep); });
                // Guard: only touch short brand-label-like text, never long paragraphs
                if (changed !== combined && combined.trim().length <= 60) {
                    el.textContent = changed;
                }
            });
        } catch (e) { /* non-fatal, UI cosmetic only */ }

        // Also fix document.title so tab/app-switcher name matches
        if (BRAND_MATCH.test(document.title)) {
            let t = document.title;
            BRAND_REPLACEMENTS.forEach(([re, rep]) => { t = t.replace(re, rep); });
            document.title = t;
        }
    }

    function injectThemePicker() {
        if (document.getElementById('sp-theme-fab') || !document.body) return;
        const fab = document.createElement('div');
        fab.id = 'sp-theme-fab';
        fab.innerHTML = '<i class="fas fa-palette"></i>';
        const panel = document.createElement('div');
        panel.id = 'sp-theme-panel';
        THEMES.forEach(t => {
            const s = document.createElement('div');
            s.className = 'sp-swatch';
            s.title = t.name;
            s.style.background = t.bg;
            s.onclick = (e) => {
                e.stopPropagation();
                applyPortalTheme(t.id);
                panel.classList.remove('show');
            };
            panel.appendChild(s);
        });
        fab.onclick = (e) => { e.stopPropagation(); panel.classList.toggle('show'); };
        document.addEventListener('click', () => panel.classList.remove('show'));
        document.body.appendChild(fab);
        document.body.appendChild(panel);
    }

    function boot() {
        cleanPortalDom();
        injectThemePicker();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot, { once: true });
    } else {
        boot();
    }

    // Debounced MutationObserver to keep CPU usage minimal on lower-spec phones
    let cleanTimer = null;
    try {
        const observer = new MutationObserver(() => {
            if (cleanTimer) return;
            cleanTimer = setTimeout(() => {
                cleanTimer = null;
                cleanPortalDom();
            }, 350);
        });
        observer.observe(document.documentElement, { childList: true, subtree: true });
    } catch (_) {}
})();
