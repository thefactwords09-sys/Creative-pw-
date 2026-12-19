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

        // Replace the broken "PRO OTT" sidebar item (it doesn't lead anywhere
        // functional) with a "My Favorites" entry, in the exact same spot.
        // We match by its visible text rather than a class/id since the
        // markup isn't ours to rely on.
        try {
            const allEls = sidebarElForPro() ? sidebarElForPro().querySelectorAll('*') : [];
            allEls.forEach(el => {
                if (el.children.length > 4) return; // skip big wrapper containers
                const txt = (el.textContent || '').trim();
                if (/PRO\s*OTT/i.test(txt) && txt.length < 60 && !el.dataset.cpwProHidden) {
                    let target = el;
                    // Walk up to a reasonably small row-like container (max 3 levels)
                    for (let i = 0; i < 3 && target.parentElement && target.parentElement.children.length <= 2; i++) {
                        target = target.parentElement;
                    }
                    target.dataset.cpwProHidden = '1';
                    target.innerHTML = '';
                    target.style.cssText = `
                        display: flex; align-items: center; gap: 12px;
                        padding: 14px 20px; cursor: pointer;
                        background: transparent; border-bottom: 1px solid rgba(124,58,237,0.12);
                    `;
                    target.textContent = '\u2B50 My Favorites';
                    target.style.fontWeight = '700';
                    target.style.fontSize = '15px';
                    target.style.color = '#2B2416';
                    target.onclick = function (e) {
                        e.stopPropagation();
                        showFavoritesList();
                    };
                }
            });
        } catch (e) { /* non-fatal, cosmetic only */ }

        renameBranding();
        replaceDrawerLogo();
    }

    // Swap the sidebar/drawer header's original website logo image (bird/feather icon)
    // for the Creative PW mark, without touching the rest of the header's layout.
    const CPW_LOGO_DATA_URI = 'data:image/png;base64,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';
    function replaceDrawerLogo() {
        try {
            const headerCandidates = document.querySelectorAll(
                '.sidebar img, .sidebar svg, header .logo img, .drawer-header img, .drawer-logo img, aside img'
            );
            headerCandidates.forEach(el => {
                if (el.tagName === 'IMG') {
                    if (el.dataset.cpwReplaced === '1') return;
                    el.src = CPW_LOGO_DATA_URI;
                    el.dataset.cpwReplaced = '1';
                } else if (el.tagName === 'svg') {
                    // Replace inline SVG logo marks with an <img> of our own mark,
                    // matching the original element's rendered size.
                    if (el.dataset && el.dataset.cpwReplaced === '1') return;
                    const rect = el.getBoundingClientRect();
                    const img = document.createElement('img');
                    img.src = CPW_LOGO_DATA_URI;
                    img.style.width = (rect.width || 32) + 'px';
                    img.style.height = (rect.height || 32) + 'px';
                    img.dataset.cpwReplaced = '1';
                    if (el.parentNode) el.parentNode.replaceChild(img, el);
                }
            });
        } catch (e) { /* non-fatal, cosmetic only */ }
    }

    // Replace visible "StudyParcham" / "PW DHYAN" branding text with "Creative PW"
    // without touching any element structure, classes, links or buttons.
    const BRAND_REPLACEMENTS = [
        [/PW\s*\|\s*StudyParcham/gi, 'Creative PW'],
        [/StudyParcham/gi, 'Creative PW'],
        [/PW\s*DHYAN/gi, 'CREATIVE PW'],
        [/Study\s*Panda/gi, 'Creative PW']
    ];
    function sidebarElForPro() {
        return document.querySelector('.sidebar, aside') || document.body;
    }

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

    // ── FAVORITES SYSTEM ────────────────────────────────────────────
    // Saves batch links locally in this WebView and exposes both card and
    // global Favorites controls. This runs on every SPA route change too.
    const FAV_KEY = 'cpw_favorite_batches';
    const BATCH_URL_RE = /(?:\/batch(?:es)?\/|[?&](?:batch|batchId|batch_id)=)/i;

    function getFavorites() {
        try {
            const value = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
            return Array.isArray(value) ? value.filter(x => x && typeof x.url === 'string') : [];
        } catch (_) { return []; }
    }
    function saveFavorites(list) {
        try { localStorage.setItem(FAV_KEY, JSON.stringify(list)); } catch (_) {}
    }
    function isFavorited(url) { return getFavorites().some(f => f.url === url); }
    function toggleFavorite(url, name) {
        let list = getFavorites();
        const idx = list.findIndex(f => f.url === url);
        if (idx >= 0) list.splice(idx, 1);
        else list.unshift({ url, name: String(name || 'Batch').slice(0, 100), savedAt: Date.now() });
        saveFavorites(list.slice(0, 100));
        updateFavButton();
        updateBatchCardButtons();
        return idx < 0;
    }
    function escapeFavText(value) {
        return String(value || 'Batch').replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));
    }
    function currentPageIsBatch() {
        const path = window.location.pathname || '';
        return BATCH_URL_RE.test(path + window.location.search);
    }
    function getCurrentBatchTitle() {
        const h = document.querySelector('h1, h2, .batch-title, [class*="batch-name" i]');
        if (h && h.textContent.trim()) return h.textContent.trim().slice(0, 100);
        return (document.title || 'Batch').replace(/ - (StudyParcham|Creative PW).*/i, '').trim();
    }

    let favBtn = null;
    function ensureFavButton() {
        if (!document.body) return;
        if (!currentPageIsBatch()) {
            if (favBtn) favBtn.style.display = 'none';
            return;
        }
        if (!favBtn) {
            favBtn = document.createElement('button');
            favBtn.id = 'cpw-fav-btn';
            favBtn.type = 'button';
            favBtn.setAttribute('aria-label', 'Save batch to Favorites');
            favBtn.style.cssText = 'position:fixed;bottom:118px;right:14px;z-index:99998;width:46px;height:46px;border-radius:50%;background:#FFFCF5;border:1.5px solid rgba(124,58,237,.4);display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(124,58,237,.28);cursor:pointer;font-size:21px;';
            favBtn.onclick = function (e) {
                e.preventDefault(); e.stopPropagation();
                const added = toggleFavorite(window.location.href, getCurrentBatchTitle());
                favBtn.textContent = added ? '❤️' : '🤍';
                if (window.showToast) window.showToast(added ? '❤️ Saved to Favorites' : 'Removed from Favorites');
            };
            document.body.appendChild(favBtn);
        }
        favBtn.style.display = 'flex';
        updateFavButton();
    }
    function updateFavButton() {
        if (!favBtn) return;
        const fav = isFavorited(window.location.href);
        favBtn.textContent = fav ? '❤️' : '🤍';
        favBtn.style.borderColor = fav ? '#DC2626' : 'rgba(124,58,237,.4)';
    }

    function updateBatchCardButtons() {
        if (!document.body) return;
        document.querySelectorAll('a[href]').forEach(a => {
            const raw = a.getAttribute('href') || '';
            if (!BATCH_URL_RE.test(raw) || a.closest('#cpw-fav-modal')) return;
            const card = a.closest('article, li, [class*="card" i], [class*="batch" i]') || a;
            if (card.querySelector(':scope > .cpw-card-fav')) return;
            if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
            const url = new URL(raw, window.location.href).href;
            const heading = card.querySelector('h1,h2,h3,h4,[class*=title i],[class*=name i]');
            const label = ((heading && heading.textContent) || a.getAttribute('title') || a.textContent || 'Batch').trim().replace(/\s+/g, ' ').slice(0, 100);
            const button = document.createElement('button');
            button.type = 'button'; button.className = 'cpw-card-fav';
            button.textContent = isFavorited(url) ? '❤️' : '🤍';
            button.setAttribute('aria-label', 'Toggle batch favorite');
            button.style.cssText = 'position:absolute;top:8px;right:8px;z-index:20;width:36px;height:36px;border:1px solid #ddd;border-radius:50%;background:#fff;color:#dc2626;font-size:17px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.15);';
            button.onclick = function (e) {
                e.preventDefault(); e.stopPropagation();
                const added = toggleFavorite(url, label || 'Batch');
                button.textContent = added ? '❤️' : '🤍';
            };
            card.appendChild(button);
        });
    }

    function showFavoritesList() {
        const old = document.getElementById('cpw-fav-modal');
        if (old) old.remove();
        const modal = document.createElement('div');
        modal.id = 'cpw-fav-modal';
        modal.style.cssText = 'position:fixed;inset:0;z-index:999999;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;padding:18px;';
        const list = getFavorites();
        const itemsHtml = list.length ? list.map(f => `
            <div class="cpw-fav-row" data-url="${encodeURIComponent(f.url)}" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-radius:12px;background:#FFFCF5;border:1px solid rgba(124,58,237,.18);margin-bottom:8px;cursor:pointer;">
                <span style="font-size:14px;font-weight:600;color:#2B2416;flex:1;overflow-wrap:anywhere;">${escapeFavText(f.name)}</span>
                <button type="button" class="cpw-fav-remove" data-url="${encodeURIComponent(f.url)}" style="border:0;background:transparent;color:#DC2626;font-size:13px;font-weight:700;padding:6px;">Remove</button>
            </div>`).join('') : '<div style="text-align:center;color:#6B6050;padding:28px 10px;">No favorites yet.<br><small>Tap the heart on a batch to save it here.</small></div>';
        modal.innerHTML = `<div style="background:#F5EFE3;border-radius:20px;max-width:420px;width:100%;max-height:80vh;overflow-y:auto;padding:20px;box-shadow:0 10px 40px rgba(0,0,0,.3);"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;"><strong style="font-size:18px;color:#2B2416;">⭐ My Favorites (${list.length})</strong><button type="button" id="cpw-fav-close" aria-label="Close Favorites" style="border:0;background:transparent;font-size:22px;color:#6B6050;">✕</button></div>${itemsHtml}</div>`;
        document.body.appendChild(modal);
        modal.querySelector('#cpw-fav-close').onclick = () => modal.remove();
        modal.onclick = e => { if (e.target === modal) modal.remove(); };
        modal.querySelectorAll('.cpw-fav-remove').forEach(btn => btn.onclick = e => {
            e.preventDefault(); e.stopPropagation();
            const url = decodeURIComponent(btn.getAttribute('data-url') || '');
            saveFavorites(getFavorites().filter(f => f.url !== url));
            showFavoritesList(); updateFavButton(); updateBatchCardButtons();
        });
        modal.querySelectorAll('.cpw-fav-row').forEach(row => row.addEventListener('click', e => {
            if (e.target.closest('.cpw-fav-remove')) return;
            const url = decodeURIComponent(row.getAttribute('data-url') || '');
            modal.remove(); if (url) window.location.href = url;
        }));
    }

    function ensureFavoritesMenuItem() {
        if (!document.body || document.getElementById('cpw-favorites-open')) return;
        const button = document.createElement('button');
        button.id = 'cpw-favorites-open'; button.type = 'button';
        button.textContent = '⭐ Favorites';
        button.style.cssText = 'position:fixed;right:14px;bottom:174px;z-index:99997;border:1px solid rgba(124,58,237,.35);border-radius:22px;padding:10px 14px;background:#FFFCF5;color:#2B2416;font-weight:700;font-size:13px;box-shadow:0 4px 14px rgba(124,58,237,.2);cursor:pointer;';
        button.onclick = e => { e.preventDefault(); e.stopPropagation(); showFavoritesList(); };
        document.body.appendChild(button);
    }
    // ─────────────────────────────────────────────────────────────

    function boot() {
        cleanPortalDom();
        injectThemePicker();
        ensureFavButton();
        ensureFavoritesMenuItem();
        updateBatchCardButtons();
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
                ensureFavButton();
                ensureFavoritesMenuItem();
                updateBatchCardButtons();
            }, 350);
        });
        observer.observe(document.documentElement, { childList: true, subtree: true });
    } catch (_) {}
})();
