(function () {
    'use strict';

    const TOTAL_DURATION = 20.0;

    const ICONS = {
        bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>',
        chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>',
        cup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/></svg>',
        timer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M12 2v3"/></svg>',
        drop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/></svg>',
        calc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="8" x2="8" y1="12" y2="12"/><line x1="12" x2="12" y1="12" y2="12"/><line x1="16" x2="16" y1="12" y2="12"/><line x1="8" x2="8" y1="16" y2="16"/><line x1="12" x2="12" y1="16" y2="16"/><line x1="16" x2="16" y1="16" y2="16"/></svg>',
        sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/></svg>',
        spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>',
        pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
        star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
        users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
        moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>'
    };

    const SCENES = [
        {
            start: 0.0,
            end: 3.4,
            eyebrow: '01 / DNES',
            titleHtml: 'Váš osobní <span class="accent-word">baristický</span> deník',
            subtitle: 'Otevřené balíčky zrn, týdenní statistiky i poslední šálky pohromadě.',
            features: [
                { icon: 'bag', text: 'Otevřená zrna', botanical: false },
                { icon: 'chart', text: 'Přehled statistik', botanical: true },
                { icon: 'cup', text: 'Historie šálků', botanical: false }
            ]
        },
        {
            start: 3.4,
            end: 8.2,
            eyebrow: '02 / PŘÍPRAVA',
            titleHtml: 'Stopky a <span class="accent-word">průvodce</span> nálevy',
            subtitle: 'Kalkulačka poměru, 10 základních metod i vlastní recepty a kroky nálevů se stopkami.',
            features: [
                { icon: 'timer', text: 'Kruhové stopky', botanical: false },
                { icon: 'drop', text: 'Kroky bloomingu a nálevů', botanical: true },
                { icon: 'calc', text: 'Automatický výpočet vody', botanical: false }
            ]
        },
        {
            start: 8.2,
            end: 12.2,
            eyebrow: '03 / CHUŤ A RADY',
            titleHtml: 'Vylaďte každý <span class="botanical-word">šálek</span> podle chuti',
            subtitle: 'Zapište chuťový profil šálku a podívejte se, co příště upravit v receptu.',
            features: [
                { icon: 'sliders', text: 'Chuťový profil', botanical: false },
                { icon: 'spark', text: 'Baristický tip', botanical: true },
                { icon: 'chart', text: 'Radarový graf chuti', botanical: false }
            ]
        },
        {
            start: 12.2,
            end: 16.2,
            eyebrow: '04 / ZÁSOBY A KAVÁRNY',
            titleHtml: 'Hlídá <span class="accent-word">zásoby zrn</span> i oblíbené kavárny',
            subtitle: 'Sledujte zbývající gramy, čerstvost pražení, české pražírny i mapu navštívených kaváren.',
            features: [
                { icon: 'bag', text: 'Čerstvost a gramáž', botanical: true },
                { icon: 'star', text: 'Hodnocení pražíren', botanical: false },
                { icon: 'pin', text: 'Mapa kaváren', botanical: true }
            ]
        },
        {
            start: 16.2,
            end: 20.0,
            eyebrow: '05 / KOMUNITA',
            titleHtml: 'Sdílejte šálky s <span class="botanical-word">komunitou</span>',
            subtitle: 'Prohlížejte recepty ostatních a zkoušejte je doma. Aplikace má světlý i tmavý režim.',
            features: [
                { icon: 'users', text: 'Recepty a hodnocení', botanical: true },
                { icon: 'cup', text: 'Opakování receptu jedním klikem', botanical: false },
                { icon: 'moon', text: 'Světlý i tmavý režim', botanical: true }
            ]
        }
    ];

    function clamp01(v) {
        return Math.max(0, Math.min(1, v));
    }

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function easeOutCubic(t) {
        const u = 1 - clamp01(t);
        return 1 - u * u * u;
    }

    function easeInOutCubic(t) {
        const x = clamp01(t);
        return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }

    function mixColor(hex1, hex2, t) {
        const c1 = hex1.replace('#', '');
        const c2 = hex2.replace('#', '');
        const r1 = parseInt(c1.slice(0, 2), 16);
        const g1 = parseInt(c1.slice(2, 4), 16);
        const b1 = parseInt(c1.slice(4, 6), 16);
        const r2 = parseInt(c2.slice(0, 2), 16);
        const g2 = parseInt(c2.slice(2, 4), 16);
        const b2 = parseInt(c2.slice(4, 6), 16);
        const r = Math.round(lerp(r1, r2, t));
        const g = Math.round(lerp(g1, g2, t));
        const b = Math.round(lerp(b1, b2, t));
        return `rgb(${r}, ${g}, ${b})`;
    }

    let lastSceneIndex = -1;

    function updateStageTheme(darkMix) {
        const root = document.documentElement.style;
        root.setProperty('--stage-bg', mixColor('#F7F5F0', '#14110F', darkMix));
        root.setProperty('--stage-surface', mixColor('#FFFFFF', '#1F1A17', darkMix));
        root.setProperty('--stage-surface-soft', mixColor('#EFECE5', '#2A231F', darkMix));
        root.setProperty('--stage-border', mixColor('#E6E0D5', '#362E28', darkMix));
        root.setProperty('--stage-text', mixColor('#1E1916', '#F2ECE4', darkMix));
        root.setProperty('--stage-muted', mixColor('#6B6058', '#A99C91', darkMix));
        root.setProperty('--stage-accent', mixColor('#B85D2B', '#E08A54', darkMix));
        root.setProperty('--stage-accent-soft', mixColor('#F6E6DC', '#3A251B', darkMix));
        root.setProperty('--stage-botanical', mixColor('#2D6A4F', '#52B788', darkMix));
        root.setProperty('--phone-screen-bg', mixColor('#F7F5F0', '#14110F', darkMix));
        root.setProperty('--phone-status-fg', mixColor('#1E1916', '#F2ECE4', darkMix));

        const badge = document.getElementById('themeBadge');
        if (badge) {
            badge.classList.toggle('hidden', darkMix < 0.5);
        }
    }

    function applySceneCopy(idx) {
        if (idx === lastSceneIndex) return;
        lastSceneIndex = idx;
        const sc = SCENES[idx];
        const eyebrow = document.getElementById('sceneEyebrow');
        const title = document.getElementById('sceneTitle');
        const subtitle = document.getElementById('sceneSubtitle');
        const features = document.getElementById('sceneFeatures');

        if (eyebrow) eyebrow.textContent = sc.eyebrow;
        if (title) title.innerHTML = sc.titleHtml;
        if (subtitle) subtitle.textContent = sc.subtitle;
        if (features) {
            features.innerHTML = sc.features.map(function (f) {
                return `<div class="feature-pill${f.botanical ? ' is-botanical' : ''}">${ICONS[f.icon] || ''}<span>${f.text}</span></div>`;
            }).join('');
        }

        document.querySelectorAll('.chapter-dot').forEach(function (dot, i) {
            dot.classList.toggle('active', i === idx);
            dot.classList.toggle('done', i < idx);
        });
    }

    function getDriver() {
        const frame = document.getElementById('appFrame');
        return frame && frame.contentWindow && frame.contentWindow.__PROMO_APP__
            ? frame.contentWindow.__PROMO_APP__
            : null;
    }

    window.isPromoReady = function () {
        const d = getDriver();
        return Boolean(d && typeof d.isReady === 'function' && d.isReady());
    };

    window.isPromoMapTilesLoaded = function () {
        const d = getDriver();
        return Boolean(d && typeof d.isMapTilesLoaded === 'function' && d.isMapTilesLoaded());
    };

    window.setPromoTime = function (rawT) {
        const t = Math.max(0, Math.min(TOTAL_DURATION, Number(rawT) || 0));

        // Progress bar
        const fill = document.getElementById('progressFill');
        if (fill) {
            fill.style.width = ((t / TOTAL_DURATION) * 100).toFixed(3) + '%';
        }

        // Find active scene
        let sceneIdx = SCENES.length - 1;
        for (let i = 0; i < SCENES.length; i++) {
            if (t >= SCENES[i].start && t < SCENES[i].end) {
                sceneIdx = i;
                break;
            }
        }
        applySceneCopy(sceneIdx);

        // Copy reveal motion (keep frame 0 fully readable, gentle settle on entry)
        const sc = SCENES[sceneIdx];
        const localT = t - sc.start;
        const copyEl = document.getElementById('sceneContent');
        if (copyEl) {
            let opacity = 1;
            let ty = 0;
            if (sceneIdx === 0) {
                const p = easeOutCubic(clamp01(localT / 0.45));
                opacity = 1;
                ty = lerp(12, 0, p);
            } else {
                const pIn = easeOutCubic(clamp01(localT / 0.35));
                opacity = lerp(0.15, 1, pIn);
                ty = lerp(22, 0, pIn);
            }
            copyEl.style.opacity = opacity.toFixed(4);
            copyEl.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0)`;
        }

        // Subtle deterministic phone motion
        const phoneRig = document.getElementById('phoneRig');
        if (phoneRig) {
            const floatY = Math.sin(t * 1.15) * 6;
            const tilt = Math.sin(t * 0.65) * 0.65;
            const introScale = t < 0.5 ? lerp(0.975, 1.0, easeOutCubic(t / 0.5)) : 1.0;
            phoneRig.style.transform = `translate3d(0, ${floatY.toFixed(2)}px, 0) rotate(${tilt.toFixed(3)}deg) scale(${introScale.toFixed(4)})`;
        }

        // Dark mode transition at t = 17.3 .. 17.65
        const darkMix = easeInOutCubic(clamp01((t - 17.3) / 0.35));
        updateStageTheme(darkMix);

        // Outro transition at t = 18.25 .. 18.75
        const outroOut = easeInOutCubic(clamp01((t - 18.2) / 0.4));
        const outroIn = easeOutCubic(clamp01((t - 18.45) / 0.55));
        const split = document.getElementById('splitLayout');
        const outro = document.getElementById('outroOverlay');
        if (split) {
            split.style.opacity = (1 - outroOut).toFixed(4);
            split.style.transform = `scale(${lerp(1, 0.96, outroOut).toFixed(4)})`;
        }
        if (outro) {
            outro.style.opacity = outroIn.toFixed(4);
            outro.style.transform = `translate3d(0, ${lerp(24, 0, outroIn).toFixed(2)}px, 0)`;
        }

        // Drive embedded Kávový Deník app
        const drv = getDriver();
        if (!drv) return;

        drv.setDark(t >= 17.35);

        if (t < 3.4) {
            // Scene 1: Dnes
            const p = easeInOutCubic(clamp01((t - 0.5) / 2.6));
            drv.showHome(Math.round(lerp(0, 175, p)));
        } else if (t < 8.2) {
            // Scene 2: Příprava (V60 timer 18s -> 66s, blooming -> 1. hlavní nálev)
            const p = clamp01((t - 3.4) / 4.8);
            const elapsedSec = lerp(18, 66, p);
            const scrollP = easeInOutCubic(clamp01((t - 4.1) / 3.2));
            drv.showPrep(elapsedSec, Math.round(lerp(0, 235, scrollP)));
        } else if (t < 12.2) {
            // Scene 3: Rating modal + barista advice
            const p = easeOutCubic(clamp01((t - 8.4) / 1.8));
            const vals = {
                bitter: lerp(5, 3, p),
                acid: lerp(5, 8, p),
                sweet: lerp(5, 8, p),
                body: lerp(5, 6, p),
                satisfaction: lerp(50, 92, p)
            };
            const modalScrollP = easeInOutCubic(clamp01((t - 9.8) / 1.8));
            drv.showRatingModal(vals, Math.round(lerp(0, 210, modalScrollP)));
        } else if (t < 14.2) {
            // Scene 4a: Zásoby
            const p = easeInOutCubic(clamp01((t - 12.4) / 1.6));
            drv.showCoffees(Math.round(lerp(0, 110, p)));
        } else if (t < 16.2) {
            // Scene 4b: Mapa kaváren
            drv.showCafeMap();
        } else {
            // Scene 5: Komunita + Dark mode
            const p = easeInOutCubic(clamp01((t - 16.3) / 2.0));
            drv.showCommunity(Math.round(lerp(0, 145, p)));
        }
    };

    // Optional live browser preview (?autoplay=1)
    const params = new URLSearchParams(window.location.search);
    if (params.get('autoplay') === '1') {
        let startTs = null;
        function tick(ts) {
            if (!window.isPromoReady()) {
                requestAnimationFrame(tick);
                return;
            }
            if (startTs === null) startTs = ts;
            const elapsed = ((ts - startTs) / 1000) % TOTAL_DURATION;
            window.setPromoTime(elapsed);
            requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
    }
})();
