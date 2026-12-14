(function () {
    'use strict';

    const firebaseConfig = {
        apiKey: "AIzaSyChv204XR4CXW2lr-oE7YxVZUiOHHVXShE",
        authDomain: "jjcoffee-dd5e7.firebaseapp.com",
        databaseURL: "https://jjcoffee-dd5e7-default-rtdb.europe-west1.firebasedatabase.app",
        projectId: "jjcoffee-dd5e7",
        storageBucket: "jjcoffee-dd5e7.firebasestorage.app",
        messagingSenderId: "228055894949",
        appId: "1:228055894949:web:41c29d6b9f5b4b68ed764c",
        measurementId: "G-ZKW1XXPZMG"
    };

    if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
    }

    const auth = firebase.auth();
    const db = firebase.database();

    const defaultRoasters = [
        { id: 1, name: "Father's Coffee Roastery", location: "Ostrava", ratings: {} },
        { id: 2, name: "Cafe Eternity", location: "Havířov", ratings: {} },
        { id: 3, name: "Laura Coffee", location: "Ostrava / Havířov", ratings: {} },
        { id: 4, name: "Kikafe", location: "Ostrava", ratings: {} },
        { id: 5, name: "Belko Coffee Roasters", location: "Třinec", ratings: {} },
        { id: 6, name: "COFFEESPOT", location: "Babice", ratings: {} },
        { id: 7, name: "Dos Mundos", location: "Praha", ratings: {} },
        { id: 8, name: "Lázeňská káva", location: "Luhačovice", ratings: {} },
        { id: 9, name: "Aromaniac", location: "Praha", ratings: {} },
        { id: 10, name: "Mamacoffee", location: "Praha", ratings: {} }
    ];

    const VIEW_TITLES = {
        home: 'Kávový Deník',
        prep: 'Příprava kávy',
        coffees: 'Zásoby',
        roasters: 'Zásoby',
        archive: 'Deník',
        consumed: 'Káva venku',
        community: 'Komunita'
    };

    const DARK_STORAGE_KEY = 'kavovy_denik_dark';

    let currentUid = null;
    let isRegistering = false;
    let activeListeners = [];
    let isDbConnected = false;
    let hasDbPermissionError = false;
    let currentView = 'home';
    const sliderReadouts = {};

    const state = {
        coffees: [],
        brews: [],
        consumed: [],
        roasters: [],
        customMethods: [],
        following: [],
        communityBrews: [],
        communityConsumed: [],
        allUserProfiles: {},
        communityLikes: {},
        communityComments: {}
    };

    function getCurrentUser() {
        if (auth.currentUser && auth.currentUser.displayName) return auth.currentUser.displayName;
        return auth.currentUser && auth.currentUser.email
            ? auth.currentUser.email.split('@')[0].replace(/\./g, '_')
            : '';
    }

    function getUserInitials(name) {
        const clean = String(name || '').trim();
        if (!clean) return 'KD';
        const parts = clean.split(/[\s._-]+/).filter(Boolean);
        if (parts.length >= 2) {
            return (parts[0][0] + parts[1][0]).toUpperCase();
        }
        return clean.slice(0, 2).toUpperCase();
    }

    function getTimeGreeting() {
        const hour = new Date().getHours();
        if (hour >= 5 && hour < 11) return 'Dobré ráno';
        if (hour >= 11 && hour < 18) return 'Dobré odpoledne';
        return 'Dobrý večer';
    }

    function updateProfileUi() {
        const name = getCurrentUser();
        const loggedName = document.getElementById('loggedUserName');
        const homeName = document.getElementById('homeUserName');
        const greetingEl = document.getElementById('homeGreetingPrefix');
        const commaEl = document.getElementById('homeGreetingComma');
        const avatarEl = document.getElementById('profileAvatarInitials');
        if (loggedName) loggedName.innerText = name;
        if (homeName) homeName.innerText = name;
        if (commaEl) commaEl.classList.toggle('hidden', !name);
        if (greetingEl) greetingEl.innerText = getTimeGreeting();
        if (avatarEl) avatarEl.innerText = getUserInitials(name);
    }

    function escapeHtml(val) {
        return String(val ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function parseCzechDate(dateString, fallbackTs) {
        if (typeof dateString === 'number' && !isNaN(dateString)) return dateString;
        if (dateString) {
            const str = String(dateString).trim();
            const m = str.match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
            if (m) {
                return new Date(
                    parseInt(m[3], 10),
                    parseInt(m[2], 10) - 1,
                    parseInt(m[1], 10),
                    parseInt(m[4], 10),
                    parseInt(m[5], 10),
                    parseInt(m[6] || '0', 10)
                ).getTime();
            }
            const parsed = Date.parse(str);
            if (!isNaN(parsed)) return parsed;
        }
        return typeof fallbackTs === 'number' && !isNaN(fallbackTs) ? fallbackTs : 0;
    }

    function formatShortDate(dateString, fallbackTs) {
        if (dateString) {
            const m = String(dateString).trim().match(/^(\d{1,2}\.\s*\d{1,2}\.\s*\d{4})/);
            if (m) return m[1];
            return String(dateString);
        }
        if (typeof fallbackTs === 'number' && !isNaN(fallbackTs)) {
            return new Date(fallbackTs).toLocaleDateString('cs-CZ');
        }
        return '';
    }

    function compressImage(file, maxDim = 640, quality = 0.72) {
        return new Promise((resolve, reject) => {
            if (!file) {
                reject(new Error('Nebyl vybrán žádný soubor.'));
                return;
            }
            const reader = new FileReader();
            reader.onload = () => {
                const img = new Image();
                img.onload = () => {
                    try {
                        let w = img.naturalWidth || img.width;
                        let h = img.naturalHeight || img.height;
                        if (w > maxDim || h > maxDim) {
                            if (w >= h) {
                                h = Math.round((h * maxDim) / w);
                                w = maxDim;
                            } else {
                                w = Math.round((w * maxDim) / h);
                                h = maxDim;
                            }
                        }
                        const canvas = document.createElement('canvas');
                        canvas.width = Math.max(1, w);
                        canvas.height = Math.max(1, h);
                        const ctx = canvas.getContext('2d');
                        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                        resolve(canvas.toDataURL('image/jpeg', quality));
                    } catch (err) {
                        reject(err);
                    }
                };
                img.onerror = () => reject(new Error('Obrázek se nepodařilo načíst.'));
                img.src = reader.result;
            };
            reader.onerror = () => reject(new Error('Soubor se nepodařilo přečíst.'));
            reader.readAsDataURL(file);
        });
    }

    function syncSliderReadout(sliderId) {
        const reg = sliderReadouts[sliderId];
        const slider = document.getElementById(sliderId);
        if (!slider) return;
        if (reg) {
            const target = document.getElementById(reg.readoutId);
            if (target) target.textContent = `${slider.value}${reg.suffix}`;
        }
    }

    function bindSliderReadout(sliderId, readoutId, suffix = '') {
        sliderReadouts[sliderId] = { readoutId, suffix };
        const slider = document.getElementById(sliderId);
        if (!slider) return;
        if (!slider.dataset.kdReadoutBound) {
            slider.addEventListener('input', () => syncSliderReadout(sliderId));
            slider.dataset.kdReadoutBound = '1';
        }
        syncSliderReadout(sliderId);
    }

    function showToast(msg, type = 'info') {
        const container = document.getElementById('toastContainer');
        if (!container) {
            if (type === 'error') console.error(msg);
            return;
        }
        const styleMap = {
            success: 'background-color: var(--kd-positive); color: #FFFFFF; border-color: transparent;',
            error: 'background-color: var(--kd-danger); color: #FFFFFF; border-color: transparent;',
            warning: 'background-color: var(--kd-accent); color: #FFFFFF; border-color: transparent;',
            info: 'background-color: var(--kd-primary); color: var(--kd-primary-fg); border-color: var(--kd-border);'
        };
        const iconMap = {
            success: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
            error: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
            warning: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>',
            info: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/></svg>'
        };
        const toast = document.createElement('div');
        toast.className = 'kd-toast pointer-events-auto flex items-center gap-2 px-4 py-2.5 rounded-xl shadow-lg border kd-meta font-medium max-w-sm';
        toast.setAttribute('style', styleMap[type] || styleMap.info);
        toast.innerHTML = `<span class="shrink-0 flex items-center">${iconMap[type] || iconMap.info}</span><span class="leading-snug">${escapeHtml(msg)}</span>`;
        container.appendChild(toast);

        setTimeout(() => {
            toast.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(-6px)';
            setTimeout(() => toast.remove(), 260);
        }, 3400);
    }

    function getCacheKey(key) {
        if (key === 'roasters') return 'kavovy_denik_cache_roasters';
        return currentUid ? `kavovy_denik_cache_${currentUid}_${key}` : null;
    }

    function readLocalCache(key, fallback) {
        try {
            const ck = getCacheKey(key);
            if (!ck) return fallback;
            const raw = localStorage.getItem(ck);
            return raw ? JSON.parse(raw) : fallback;
        } catch {
            return fallback;
        }
    }

    function writeLocalCache(key, data) {
        try {
            const ck = getCacheKey(key);
            if (ck) localStorage.setItem(ck, JSON.stringify(data));
        } catch {}
    }

    function updateDbStatusBadge() {
        const badge = document.getElementById('dbStatusBadge');
        if (!badge) return;
        if (hasDbPermissionError) {
            badge.textContent = 'Chyba DB';
            badge.className = 'kd-meta font-medium kd-danger-text whitespace-nowrap';
        } else if (isDbConnected) {
            badge.textContent = '';
            badge.className = 'hidden';
        } else {
            badge.textContent = 'Offline';
            badge.className = 'kd-meta font-medium kd-muted whitespace-nowrap';
        }
    }

    function handleDbError(context, err, opts = {}) {
        console.error('[Firebase DB Error]', context, err);
        if (opts && opts.silentBanner) {
            return;
        }
        const code = err && err.code ? String(err.code) : '';
        const msg = err && err.message ? String(err.message) : String(err || 'Neznámá chyba');
        const isPermDenied = code === 'PERMISSION_DENIED' || /permission_denied|permission denied/i.test(msg);
        if (isPermDenied) {
            hasDbPermissionError = true;
        }
        updateDbStatusBadge();
        const banner = document.getElementById('dbErrorBanner');
        const textEl = document.getElementById('dbErrorText');
        if (banner && textEl) {
            if (isPermDenied) {
                textEl.innerHTML = '<strong>Chyba oprávnění Firebase DB (Permission denied):</strong> Pravidla Realtime Database v projektu <code>jjcoffee-dd5e7</code> zamítla přístup. Zobrazuji data z lokální mezipaměti. Nasazení souboru <code>database.rules.json</code> ve Firebase Console připojení obnoví.';
            } else {
                textEl.innerHTML = `<strong>Problém s připojením k databázi (${escapeHtml(context)}):</strong> ${escapeHtml(msg)}. Zobrazuji data z lokální mezipaměti.`;
            }
            banner.classList.remove('hidden');
        }
    }

    function clearDbError() {
        hasDbPermissionError = false;
        const banner = document.getElementById('dbErrorBanner');
        if (banner) banner.classList.add('hidden');
        updateDbStatusBadge();
    }

    function attachListener(ref, onVal, label, opts = {}) {
        const cb = ref.on(
            'value',
            snap => {
                if (!opts.silentBanner) clearDbError();
                onVal(snap);
            },
            err => handleDbError(label, err, opts)
        );
        activeListeners.push({ ref, cb });
    }

    function detachAllListeners() {
        activeListeners.forEach(({ ref, cb }) => {
            try { ref.off('value', cb); } catch {}
        });
        activeListeners = [];
    }

    function retryDbConnection() {
        clearDbError();
        if (currentUid) loadUserData();
    }

    function notifyChange() {
        KD.renderHomeFeed?.();
        KD.renderHomeStats?.();
        KD.refreshCoffeeSelect?.();
        KD.refreshMethodSelects?.();
        KD.updateRoasterSelects?.();
        KD.renderCoffees?.();
        KD.renderRoasters?.();
        KD.updateFilters?.();
        KD.renderBrews?.();
        KD.renderConsumed?.();
        KD.renderCommunity?.();
    }

    function saveDb(type) {
        if (!currentUid) return;
        const labelMap = {
            coffees: 'Uložení káv',
            brews: 'Uložení extrakce',
            consumed: 'Uložení kávy venku',
            following: 'Uložení sledování',
            customMethods: 'Uložení vlastních metod'
        };
        if (!(type in labelMap)) return;
        writeLocalCache(type, state[type]);
        return db
            .ref('users/' + currentUid + '/' + type)
            .set(state[type])
            .then(() => clearDbError())
            .catch(err => handleDbError(labelMap[type], err));
    }

    function loadUserData() {
        if (!currentUid) return;
        detachAllListeners();

        state.coffees = readLocalCache('coffees', []);
        state.brews = readLocalCache('brews', []);
        state.consumed = readLocalCache('consumed', []);
        state.customMethods = readLocalCache('customMethods', []);
        state.following = readLocalCache('following', []);
        state.roasters = readLocalCache('roasters', []);

        notifyChange();
        KD.triggerMethodUpdate?.();

        attachListener(
            db.ref('.info/connected'),
            snap => {
                isDbConnected = !!snap.val();
                updateDbStatusBadge();
            },
            'stav připojení'
        );

        db.ref('userProfiles/' + currentUid)
            .set({ username: getCurrentUser() })
            .catch(err => handleDbError('Uložení profilu', err));

        attachListener(
            db.ref('userProfiles'),
            snap => {
                state.allUserProfiles = snap.val() || {};
                KD.renderCommunity?.();
                KD.renderCommunitySearch?.();
            },
            'profily uživatelů'
        );

        attachListener(
            db.ref('users/' + currentUid + '/coffees'),
            snap => {
                const raw = snap.val();
                state.coffees = raw ? Object.values(raw).filter(Boolean) : [];
                writeLocalCache('coffees', state.coffees);
                KD.renderCoffees?.();
                KD.refreshCoffeeSelect?.();
                KD.updateFilters?.();
                KD.renderBrews?.();
                KD.renderHomeFeed?.();
                KD.renderHomeStats?.();
            },
            'načtení káv'
        );

        attachListener(
            db.ref('users/' + currentUid + '/brews'),
            snap => {
                const raw = snap.val();
                state.brews = raw
                    ? Object.values(raw)
                        .filter(Boolean)
                        .sort((a, b) => (b.timestamp || b.id || 0) - (a.timestamp || a.id || 0))
                    : [];
                writeLocalCache('brews', state.brews);
                KD.updateFilters?.();
                KD.renderBrews?.();
                KD.renderHomeFeed?.();
                KD.renderHomeStats?.();
            },
            'načtení extrakcí'
        );

        attachListener(
            db.ref('users/' + currentUid + '/consumed'),
            snap => {
                const raw = snap.val();
                state.consumed = raw
                    ? Object.values(raw)
                        .filter(Boolean)
                        .sort((a, b) => (b.timestamp || b.id || 0) - (a.timestamp || a.id || 0))
                    : [];
                writeLocalCache('consumed', state.consumed);
                KD.renderConsumed?.();
                KD.renderHomeFeed?.();
                KD.renderHomeStats?.();
            },
            'načtení kávy venku'
        );

        attachListener(
            db.ref('users/' + currentUid + '/following'),
            snap => {
                const raw = snap.val();
                state.following = raw ? Object.values(raw).filter(Boolean) : [];
                writeLocalCache('following', state.following);
                KD.renderCommunity?.();
                KD.renderCommunitySearch?.();
            },
            'načtení sledovaných'
        );

        attachListener(
            db.ref('users/' + currentUid + '/customMethods'),
            snap => {
                const raw = snap.val();
                state.customMethods = raw ? Object.values(raw).filter(Boolean) : [];
                writeLocalCache('customMethods', state.customMethods);
                KD.refreshMethodSelects?.();
                KD.triggerMethodUpdate?.();
                KD.updateFilters?.();
            },
            'vlastní metody'
        );

        attachListener(
            db.ref('community_brews'),
            snap => {
                const raw = snap.val() || {};
                state.communityBrews = Object.entries(raw)
                    .filter(([, v]) => v && typeof v === 'object')
                    .map(([k, v]) => ({ ...v, _fbKey: k }))
                    .sort((a, b) => (b.timestamp || b.id || 0) - (a.timestamp || a.id || 0));
                KD.renderCommunity?.();
            },
            'komunitní extrakce'
        );

        attachListener(
            db.ref('community_consumed'),
            snap => {
                const raw = snap.val() || {};
                state.communityConsumed = Object.entries(raw)
                    .filter(([, v]) => v && typeof v === 'object')
                    .map(([k, v]) => ({ ...v, _fbKey: k }))
                    .sort((a, b) => (b.timestamp || b.id || 0) - (a.timestamp || a.id || 0));
                KD.renderCommunity?.();
            },
            'komunitní káva venku'
        );

        attachListener(
            db.ref('community_likes'),
            snap => {
                state.communityLikes = snap.val() || {};
                KD.renderCommunity?.();
            },
            'lajky komunity'
        );

        attachListener(
            db.ref('community_comments'),
            snap => {
                state.communityComments = snap.val() || {};
                KD.renderCommunity?.();
                KD.renderCommunityComments?.();
            },
            'komentáře komunity',
            { silentBanner: true }
        );

        attachListener(
            db.ref('roasters'),
            snap => {
                const raw = snap.val();
                if (raw) {
                    state.roasters = Object.entries(raw)
                        .filter(([, v]) => v && typeof v === 'object')
                        .map(([k, v]) => ({ ...v, _fbKey: k }));
                } else {
                    const seedObj = {};
                    defaultRoasters.forEach(r => {
                        seedObj['r_' + r.id] = {
                            id: r.id,
                            name: r.name,
                            location: r.location,
                            ratings: r.ratings || {}
                        };
                    });
                    state.roasters = defaultRoasters.map(r => ({ ...r, _fbKey: 'r_' + r.id }));
                    if (Object.keys(seedObj).length) {
                        db.ref('roasters')
                            .set(seedObj)
                            .catch(err => handleDbError('Inicializace pražíren', err));
                    }
                }
                writeLocalCache('roasters', state.roasters);
                KD.renderRoasters?.();
                KD.updateRoasterSelects?.();
                KD.updateFilters?.();
            },
            'načtení pražíren'
        );
    }

    function applyDarkMode(isDark) {
        document.documentElement.classList.toggle('dark', !!isDark);
        const btn = document.getElementById('darkModeBtn');
        if (btn) {
            btn.innerHTML = isDark
                ? '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>'
                : '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
            btn.setAttribute('aria-label', isDark ? 'Přepnout na světlý režim' : 'Přepnout na tmavý režim');
            btn.title = isDark ? 'Světlý režim' : 'Tmavý režim';
        }
        const metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme) {
            metaTheme.setAttribute('content', isDark ? '#121211' : '#F6F6F3');
        }
    }

    function toggleDarkMode() {
        const next = !document.documentElement.classList.contains('dark');
        try {
            localStorage.setItem(DARK_STORAGE_KEY, next ? '1' : '0');
        } catch {}
        applyDarkMode(next);
    }

    function toggleMenu() {
        const menu = document.getElementById('mobileMenu');
        const overlay = document.getElementById('menuOverlay');
        if (!menu || !overlay) return;
        menu.classList.toggle('menu-hidden');
        overlay.classList.toggle('hidden');
    }

    function switchView(view) {
        if (!VIEW_TITLES[view]) return;
        currentView = view;
        Object.keys(VIEW_TITLES).forEach(key => {
            const cap = key.charAt(0).toUpperCase() + key.slice(1);
            const el = document.getElementById('view' + cap);
            if (!el) return;
            const active = key === view;
            el.classList.toggle('hidden', !active);
            el.style.display = active ? 'block' : 'none';
        });

        const headerTitle = document.getElementById('headerTitle');
        if (headerTitle) headerTitle.innerText = VIEW_TITLES[view];

        const navTarget = view === 'roasters' ? 'coffees' : (view === 'consumed' ? 'archive' : view);
        document.querySelectorAll('#desktopNav [data-view], #bottomNav [data-view]').forEach(btn => {
            btn.classList.toggle('nav-active', btn.dataset.view === navTarget);
        });

        if (view === 'home') {
            updateProfileUi();
            KD.renderHomeFeed?.();
            KD.renderHomeStats?.();
        } else if (view === 'prep') {
            KD.refreshCoffeeSelect?.();
            KD.refreshMethodSelects?.();
            KD.triggerMethodUpdate?.();
        } else if (view === 'coffees') {
            KD.updateRoasterSelects?.();
            KD.renderCoffees?.();
        } else if (view === 'roasters') {
            KD.renderRoasters?.();
        } else if (view === 'archive') {
            KD.updateFilters?.();
            KD.renderBrews?.();
            KD.renderConsumed?.();
            KD.invalidateConsumedMaps?.();
        } else if (view === 'consumed') {
            KD.invalidateConsumedMaps?.();
        } else if (view === 'community') {
            KD.renderCommunity?.();
        }

        try {
            window.scrollTo({ top: 0, behavior: 'auto' });
        } catch {}
    }

    function resetAuthFormToLogin() {
        document.getElementById('nicknameContainer')?.classList.add('hidden');
        document.getElementById('loginBtn')?.classList.remove('hidden');
        document.getElementById('cancelRegisterBtn')?.classList.add('hidden');
        document.getElementById('resetPasswordBtn')?.classList.remove('hidden');
        const regBtn = document.getElementById('registerBtn');
        if (regBtn) {
            regBtn.className = 'kd-meta font-medium kd-muted hover:kd-text transition-colors';
            regBtn.innerText = 'Nemáte účet? Založit účet';
        }
    }

    function submitLogin() {
        const email = (document.getElementById('loginEmail')?.value || '').trim();
        const pass = document.getElementById('loginPassword')?.value || '';
        if (!email || !pass) {
            showToast('Zadejte e-mail a heslo.', 'warning');
            return;
        }
        auth.signInWithEmailAndPassword(email, pass)
            .catch(err => showToast('Chyba přihlášení: ' + err.message, 'error'));
    }

    function submitRegister() {
        const nicknameContainer = document.getElementById('nicknameContainer');
        if (nicknameContainer && nicknameContainer.classList.contains('hidden')) {
            nicknameContainer.classList.remove('hidden');
            document.getElementById('loginBtn')?.classList.add('hidden');
            document.getElementById('resetPasswordBtn')?.classList.add('hidden');
            document.getElementById('cancelRegisterBtn')?.classList.remove('hidden');
            const regBtn = document.getElementById('registerBtn');
            if (regBtn) {
                regBtn.className = 'kd-btn kd-btn-primary w-full font-semibold py-3 rounded-xl kd-body';
                regBtn.innerText = 'Dokončit registraci';
            }
            document.getElementById('loginNickname')?.focus();
            return;
        }

        const email = (document.getElementById('loginEmail')?.value || '').trim();
        const pass = document.getElementById('loginPassword')?.value || '';
        const nick = (document.getElementById('loginNickname')?.value || '').trim();
        if (!email || !pass || !nick) {
            showToast('Zadejte přezdívku, e-mail a heslo.', 'warning');
            return;
        }

        isRegistering = true;
        auth.createUserWithEmailAndPassword(email, pass)
            .then(cred => {
                return cred.user.updateProfile({ displayName: nick }).then(() => {
                    return cred.user.sendEmailVerification().catch(() => {});
                }).then(() => {
                    alert('Účet je založený. Poslali jsme vám ověřovací e-mail, potvrďte v něm odkaz a pak se přihlaste.');
                    isRegistering = false;
                    return auth.signOut();
                }).then(() => {
                    resetAuthFormToLogin();
                });
            })
            .catch(err => {
                isRegistering = false;
                showToast('Chyba registrace: ' + err.message, 'error');
            });
    }

    function checkAuth() {
        auth.onAuthStateChanged(user => {
            if (isRegistering) return;
            if (user) {
                const emailBanner = document.getElementById('emailWarningBanner');
                if (emailBanner) emailBanner.classList.toggle('hidden', !!user.emailVerified);
                currentUid = user.uid;
                updateProfileUi();
                document.getElementById('viewLogin')?.classList.add('hidden');
                document.getElementById('appContainer')?.classList.remove('hidden');
                loadUserData();
                switchView('home');
            } else {
                detachAllListeners();
                KD.invalidateConsumedMaps?.();
                currentUid = null;
                isDbConnected = false;
                hasDbPermissionError = false;
                state.coffees = [];
                state.brews = [];
                state.consumed = [];
                state.roasters = [];
                state.customMethods = [];
                state.following = [];
                state.communityBrews = [];
                state.communityConsumed = [];
                state.allUserProfiles = {};
                state.communityLikes = {};
                state.communityComments = {};
                document.getElementById('dbErrorBanner')?.classList.add('hidden');
                updateDbStatusBadge();
                document.getElementById('viewLogin')?.classList.remove('hidden');
                document.getElementById('appContainer')?.classList.add('hidden');
            }
        });
    }

    function openSettingsModal() {
        if (!auth.currentUser) return;
        const nickEl = document.getElementById('setNickname');
        const emailEl = document.getElementById('setEmail');
        const passEl = document.getElementById('setPassword');
        if (nickEl) nickEl.value = getCurrentUser();
        if (emailEl) emailEl.value = auth.currentUser.email || '';
        if (passEl) passEl.value = '';
        document.getElementById('settingsModal')?.classList.replace('modal-hidden', 'modal-visible');
        const menu = document.getElementById('mobileMenu');
        if (menu && !menu.classList.contains('menu-hidden')) toggleMenu();
    }

    function closeSettingsModal() {
        document.getElementById('settingsModal')?.classList.replace('modal-visible', 'modal-hidden');
    }

    function handleSettingsError(err) {
        if (err && err.code === 'auth/requires-recent-login') {
            showToast('Pro tuto změnu se nejdřív odhlaste a znovu přihlaste.', 'warning');
        } else {
            showToast('Chyba: ' + (err && err.message ? err.message : err), 'error');
        }
    }

    function saveSettingsNickname() {
        if (!auth.currentUser || !currentUid) return;
        const n = (document.getElementById('setNickname')?.value || '').trim();
        if (!n) {
            showToast('Zadejte přezdívku.', 'warning');
            return;
        }
        auth.currentUser.updateProfile({ displayName: n }).then(() => {
            db.ref('userProfiles/' + currentUid).set({ username: n }).catch(err => handleDbError('Uložení přezdívky', err));
            updateProfileUi();
            showToast('Přezdívka byla změněna.', 'success');
        }).catch(handleSettingsError);
    }

    function saveSettingsEmail() {
        if (!auth.currentUser) return;
        const e = (document.getElementById('setEmail')?.value || '').trim();
        if (!e) {
            showToast('Zadejte e-mail.', 'warning');
            return;
        }
        auth.currentUser.updateEmail(e).then(() => {
            auth.currentUser.sendEmailVerification().catch(() => {});
            document.getElementById('emailWarningBanner')?.classList.remove('hidden');
            showToast('E-mail změněn. Potvrďte nový ověřovací odkaz v poště.', 'success');
        }).catch(handleSettingsError);
    }

    function saveSettingsPassword() {
        if (!auth.currentUser) return;
        const p = document.getElementById('setPassword')?.value || '';
        if (!p || p.length < 6) {
            showToast('Zadejte nové heslo (min. 6 znaků).', 'warning');
            return;
        }
        auth.currentUser.updatePassword(p).then(() => {
            const passEl = document.getElementById('setPassword');
            if (passEl) passEl.value = '';
            showToast('Heslo bylo změněno.', 'success');
        }).catch(handleSettingsError);
    }

    function triggerDownload(filename, content, mimeType) {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function exportDataJson() {
        const payload = {
            app: 'Kávový Deník',
            version: '16.0',
            exportedAt: new Date().toISOString(),
            coffees: state.coffees,
            brews: state.brews,
            consumed: state.consumed,
            customMethods: state.customMethods
        };
        const stamp = new Date().toISOString().slice(0, 10);
        triggerDownload(`kavovy-denik-zaloha-${stamp}.json`, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
        showToast('JSON záloha byla stažena.', 'success');
    }

    function csvCell(val) {
        const str = String(val ?? '').replace(/"/g, '""');
        return `"${str}"`;
    }

    function exportBrewsCsv() {
        const headers = [
            'Datum', 'Káva', 'Pražírna', 'Metoda', 'Dávka IN (g)', 'Poměr (1:X)',
            'Cíl OUT (g)', 'Skutečnost OUT (g)', 'Čas', 'Mletí', 'Teplota (°C)',
            'Hořkost', 'Acidita', 'Sladkost', 'Tělo', 'Spokojenost (%)', 'Sdílení', 'Poznámky'
        ];
        const rows = [headers.map(csvCell).join(',')];
        state.brews.forEach(b => {
            const c = state.coffees.find(x => x.id === b.coffeeId) || {};
            const targetOut = b.targetOut != null
                ? b.targetOut
                : (b.doseIn && b.ratio ? (Number(b.doseIn) * Number(b.ratio)).toFixed(1) : '');
            const row = [
                b.date || '',
                c.name || b.coffeeName || '',
                c.roaster || b.roasterName || '',
                b.method || '',
                b.doseIn ?? '',
                b.ratio ?? '',
                targetOut,
                b.actualOut ?? '',
                b.time || '',
                b.grind || '',
                b.waterTemp ?? '',
                b.bitter ?? '',
                b.acid ?? '',
                b.sweet ?? '',
                b.body ?? '',
                b.satisfaction ?? '',
                b.visibility || 'private',
                b.notes || ''
            ];
            rows.push(row.map(csvCell).join(','));
        });
        const stamp = new Date().toISOString().slice(0, 10);
        triggerDownload(`kavovy-denik-extrakce-${stamp}.csv`, '\uFEFF' + rows.join('\r\n'), 'text/csv;charset=utf-8');
        showToast('CSV export extrakcí byl stažen.', 'success');
    }

    function mergeById(targetArr, incomingArr) {
        if (!Array.isArray(incomingArr) || !incomingArr.length) return 0;
        const existingIds = new Set(targetArr.map(item => String(item && item.id)));
        let added = 0;
        incomingArr.forEach((item, idx) => {
            if (!item || typeof item !== 'object') return;
            const clean = { ...item };
            if (clean.id == null) {
                clean.id = Date.now() + idx;
            }
            const idKey = String(clean.id);
            if (!existingIds.has(idKey)) {
                existingIds.add(idKey);
                targetArr.push(clean);
                added += 1;
            }
        });
        return added;
    }

    function importDataJson(file) {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const parsed = JSON.parse(String(reader.result || '{}'));
                if (!parsed || typeof parsed !== 'object') {
                    throw new Error('Neplatný formát JSON souboru.');
                }
                const addedCoffees = mergeById(state.coffees, parsed.coffees);
                const addedBrews = mergeById(state.brews, parsed.brews);
                const addedConsumed = mergeById(state.consumed, parsed.consumed);
                const addedMethods = mergeById(state.customMethods, parsed.customMethods);

                state.brews.sort((a, b) => (b.timestamp || b.id || 0) - (a.timestamp || a.id || 0));
                state.consumed.sort((a, b) => (b.timestamp || b.id || 0) - (a.timestamp || a.id || 0));

                if (addedCoffees > 0) saveDb('coffees');
                if (addedBrews > 0) saveDb('brews');
                if (addedConsumed > 0) saveDb('consumed');
                if (addedMethods > 0) saveDb('customMethods');

                notifyChange();
                KD.triggerMethodUpdate?.();
                const totalAdded = addedCoffees + addedBrews + addedConsumed + addedMethods;
                if (totalAdded > 0) {
                    showToast(`Import dokončen: +${addedCoffees} káv, +${addedBrews} extrakcí, +${addedConsumed} káv venku, +${addedMethods} metod.`, 'success');
                } else {
                    showToast('Všechny záznamy ze zálohy už v účtu jsou.', 'info');
                }
            } catch (err) {
                showToast('Import selhal: ' + (err && err.message ? err.message : err), 'error');
            }
        };
        reader.onerror = () => showToast('Soubor se nepodařilo přečíst.', 'error');
        reader.readAsText(file);
    }

    async function deleteAccount() {
        const user = auth.currentUser;
        if (!user || !currentUid) return;
        if (!confirm('Opravdu chcete trvale smazat svůj účet a všechna svá data (kávy, extrakce, kavárny)?')) return;
        if (!confirm('Tato akce nejde vrátit. Opravdu chcete účet trvale smazat?')) return;

        const uid = currentUid;
        try {
            await db.ref('users/' + uid).remove();
            await db.ref('userProfiles/' + uid).remove();
            ['coffees', 'brews', 'consumed', 'following', 'customMethods'].forEach(k => {
                try { localStorage.removeItem(`kavovy_denik_cache_${uid}_${k}`); } catch {}
            });
            await user.delete();
            closeSettingsModal();
            showToast('Účet a osobní data byla trvale smazána.', 'success');
        } catch (err) {
            if (err && err.code === 'auth/requires-recent-login') {
                showToast('Z bezpečnostních důvodů se pro smazání účtu odhlaste, znovu přihlaste a akci opakujte.', 'warning');
            } else {
                showToast('Chyba při mazání účtu: ' + (err && err.message ? err.message : err), 'error');
            }
        }
    }

    function bindCoreListeners() {
        const resendBtn = document.getElementById('resendEmailBtn');
        if (resendBtn) {
            resendBtn.addEventListener('click', () => {
                if (!auth.currentUser) return;
                auth.currentUser.sendEmailVerification()
                    .then(() => showToast('Ověřovací e-mail jsme poslali znovu. Zkontrolujte schránku i spam.', 'success'))
                    .catch(err => showToast('Chyba odeslání e-mailu: ' + err.message, 'error'));
            });
        }

        document.getElementById('loginBtn')?.addEventListener('click', submitLogin);
        document.getElementById('registerBtn')?.addEventListener('click', submitRegister);
        document.getElementById('cancelRegisterBtn')?.addEventListener('click', resetAuthFormToLogin);

        document.getElementById('resetPasswordBtn')?.addEventListener('click', () => {
            const e = (document.getElementById('loginEmail')?.value || '').trim();
            if (!e) {
                showToast('Nejprve zadejte svůj e-mail do pole výše.', 'warning');
                return;
            }
            auth.sendPasswordResetEmail(e)
                .then(() => showToast('Odkaz na obnovení hesla jsme poslali na váš e-mail.', 'success'))
                .catch(err => showToast('Chyba při obnovení hesla: ' + err.message, 'error'));
        });

        ['loginNickname', 'loginEmail', 'loginPassword'].forEach(id => {
            document.getElementById(id)?.addEventListener('keydown', ev => {
                if (ev.key === 'Enter') {
                    ev.preventDefault();
                    const inRegister = !document.getElementById('nicknameContainer')?.classList.contains('hidden');
                    if (inRegister) submitRegister();
                    else submitLogin();
                }
            });
        });

        document.getElementById('logoutBtn')?.addEventListener('click', () => {
            closeSettingsModal();
            auth.signOut();
        });

        ['settingsModal', 'customMethodModal', 'editCoffeeModal', 'editBrewModal', 'editConsumedModal'].forEach(modalId => {
            const modalEl = document.getElementById(modalId);
            if (!modalEl) return;
            modalEl.addEventListener('click', ev => {
                if (ev.target === modalEl) {
                    modalEl.classList.replace('modal-visible', 'modal-hidden');
                }
            });
        });

        const darkBtn = document.getElementById('darkModeBtn');
        if (darkBtn && !darkBtn.getAttribute('onclick')) {
            darkBtn.addEventListener('click', toggleDarkMode);
        }

        document.querySelectorAll('#bottomNav [data-view]').forEach(btn => {
            if (!btn.getAttribute('onclick')) {
                btn.addEventListener('click', () => switchView(btn.dataset.view));
            }
        });

        document.getElementById('exportJsonBtn')?.addEventListener('click', exportDataJson);
        document.getElementById('exportCsvBtn')?.addEventListener('click', exportBrewsCsv);
        document.getElementById('importJsonInput')?.addEventListener('change', e => {
            const file = e.target.files && e.target.files[0];
            if (file) importDataJson(file);
            e.target.value = '';
        });
        document.getElementById('deleteAccountBtn')?.addEventListener('click', deleteAccount);
    }

    function init() {
        let savedDark = false;
        try {
            savedDark = localStorage.getItem(DARK_STORAGE_KEY) === '1';
        } catch {}
        applyDarkMode(savedDark);

        bindCoreListeners();

        KD.initPrep?.();
        KD.initBeans?.();
        KD.initArchive?.();
        KD.initCommunity?.();

        checkAuth();
    }

    const KD = {
        auth,
        db,
        defaultRoasters,
        state,
        getUid: () => currentUid,
        getCurrentUser,
        getCurrentView: () => currentView,
        saveDb,
        readLocalCache,
        writeLocalCache,
        handleDbError,
        clearDbError,
        retryDbConnection,
        escapeHtml,
        parseCzechDate,
        formatShortDate,
        compressImage,
        bindSliderReadout,
        syncSliderReadout,
        showToast,
        switchView,
        notifyChange,
        toggleDarkMode,
        toggleMenu,
        openSettingsModal,
        closeSettingsModal,
        saveSettingsNickname,
        saveSettingsEmail,
        saveSettingsPassword,
        exportDataJson,
        exportBrewsCsv,
        importDataJson,
        deleteAccount,
        init
    };

    window.KD = KD;
})();
