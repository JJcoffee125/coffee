(function () {
    'use strict';

    // Hide scrollbars inside phone preview and make scroll/transitions deterministic
    const style = document.createElement('style');
    style.textContent = `
        html, body {
            scrollbar-width: none !important;
            -ms-overflow-style: none !important;
            scroll-behavior: auto !important;
        }
        html::-webkit-scrollbar,
        body::-webkit-scrollbar,
        *::-webkit-scrollbar {
            display: none !important;
            width: 0 !important;
            height: 0 !important;
        }
        html.promo-no-transition *,
        html.promo-no-transition *::before,
        html.promo-no-transition *::after {
            transition: none !important;
            animation: none !important;
        }
    `;
    document.head.appendChild(style);
    document.documentElement.classList.add('promo-no-transition');

    let activeScene = '';
    let activeDark = false;
    let mapInitialized = false;

    const V60_STEPS = [
        { startSec: 0, endSec: 45 },
        { startSec: 45, endSec: 90 },
        { startSec: 90, endSec: 150 },
        { startSec: 150, endSec: 210 }
    ];

    function closeAllModals() {
        ['ratingModal', 'customMethodModal', 'editCoffeeModal', 'editBrewModal', 'editConsumedModal', 'communityDetailModal', 'settingsModal'].forEach(function (id) {
            const m = document.getElementById(id);
            if (m && m.classList.contains('modal-visible')) {
                m.classList.replace('modal-visible', 'modal-hidden');
            }
        });
    }

    function setDark(isDark) {
        const want = Boolean(isDark);
        if (activeDark === want && document.documentElement.classList.contains('dark') === want) return;
        activeDark = want;
        document.documentElement.classList.toggle('dark', want);
        const btn = document.getElementById('darkModeBtn');
        if (btn) {
            btn.innerHTML = want
                ? '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>'
                : '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
        }
        const metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme) {
            metaTheme.setAttribute('content', want ? '#14110F' : '#F7F5F0');
        }
    }

    function formatTimer(sec) {
        const totalMs = Math.max(0, sec * 1000);
        const m = Math.floor((totalMs % (1000 * 60 * 60)) / (1000 * 60));
        const s = Math.floor((totalMs % (1000 * 60)) / 1000);
        const tenths = Math.floor((totalMs % 1000) / 100);
        return (m < 10 ? '0' + m : String(m)) + ':' + (s < 10 ? '0' + s : String(s)) + '.' + tenths;
    }

    function updatePrepVisuals(elapsedSec) {
        const display = document.getElementById('display');
        if (display) display.innerText = formatTimer(elapsedSec);

        const targetSec = parseInt(document.getElementById('targetTime')?.value || '210', 10) || 210;
        const ring = document.getElementById('timerProgressRing');
        if (ring) {
            const circumference = 490.09;
            const progress = Math.min(1, Math.max(0, elapsedSec / targetSec));
            ring.setAttribute('stroke-dashoffset', String(circumference * (1 - progress)));
        }

        const list = document.getElementById('pourOverStepsList');
        if (list) {
            const activeIdx = V60_STEPS.findIndex(function (s) {
                return elapsedSec >= s.startSec && elapsedSec < s.endSec;
            });
            const rows = list.querySelectorAll('[data-step-index]');
            rows.forEach(function (row, idx) {
                const step = V60_STEPS[idx];
                const isActive = idx === activeIdx && elapsedSec > 0;
                const isDone = elapsedSec > 0 && step && elapsedSec >= step.endSec;

                row.setAttribute('data-active', isActive ? 'true' : 'false');
                row.classList.remove('pourover-step-active', 'pourover-step-done', 'pourover-step-idle', 'opacity-80');
                if (isActive) {
                    row.classList.add('pourover-step-active');
                } else if (isDone) {
                    row.classList.add('pourover-step-done', 'opacity-80');
                } else {
                    row.classList.add('pourover-step-idle');
                }

                const badge = row.querySelector('[data-step-badge]');
                const doneMark = row.querySelector('[data-step-done]');
                if (badge) badge.classList.toggle('hidden', !isActive);
                if (doneMark) doneMark.classList.toggle('hidden', !isDone);
            });
        }
    }

    function setSlider(id, value) {
        const el = document.getElementById(id);
        if (!el) return;
        const nextVal = String(Math.round(value));
        if (el.value !== nextVal) {
            el.value = nextVal;
        }
        el.dispatchEvent(new Event('input', { bubbles: true }));
    }

    window.__PROMO_APP__ = {
        isReady: function () {
            return Boolean(
                window.KD &&
                Array.isArray(window.KD.state?.coffees) &&
                window.KD.state.coffees.length > 0 &&
                !document.getElementById('appContainer')?.classList.contains('hidden')
            );
        },

        setDark: setDark,

        showHome: function (scrollY) {
            if (activeScene !== 'home') {
                closeAllModals();
                window.KD.switchView('home');
                activeScene = 'home';
            }
            const greet = document.getElementById('homeGreetingPrefix');
            if (greet) greet.innerText = 'Dobré ráno';
            window.scrollTo(0, scrollY || 0);
        },

        showPrep: function (elapsedSec, scrollY) {
            if (activeScene !== 'prep') {
                closeAllModals();
                window.KD.switchView('prep');
                const coffeeSel = document.getElementById('coffeeSelect');
                if (coffeeSel && coffeeSel.options.length > 0) {
                    coffeeSel.value = coffeeSel.options[0].value;
                }
                const methodSel = document.getElementById('brewMethod');
                if (methodSel) {
                    methodSel.value = 'Hario V60';
                    window.KD.triggerMethodUpdate?.({ applyDefaults: true });
                }
                activeScene = 'prep';
            }
            updatePrepVisuals(elapsedSec || 0);
            window.scrollTo(0, scrollY || 0);
        },

        showRatingModal: function (values, modalScrollY) {
            if (activeScene !== 'rating') {
                if (activeScene !== 'prep') {
                    window.KD.switchView('prep');
                    const coffeeSel = document.getElementById('coffeeSelect');
                    if (coffeeSel && coffeeSel.options.length > 0) {
                        coffeeSel.value = coffeeSel.options[0].value;
                    }
                    const methodSel = document.getElementById('brewMethod');
                    if (methodSel) {
                        methodSel.value = 'Hario V60';
                        window.KD.triggerMethodUpdate?.({ applyDefaults: true });
                    }
                }
                updatePrepVisuals(205.4);
                const modal = document.getElementById('ratingModal');
                if (modal) modal.classList.replace('modal-hidden', 'modal-visible');
                const notes = document.getElementById('notesInput');
                if (notes) notes.value = 'Šťavnatá broskev, jasmín a čistá sladkost.';
                activeScene = 'rating';
            }

            if (values) {
                setSlider('sliderBitter', values.bitter ?? 3);
                setSlider('sliderAcid', values.acid ?? 8);
                setSlider('sliderSweet', values.sweet ?? 8);
                setSlider('sliderBody', values.body ?? 6);
                setSlider('sliderSatisfaction', values.satisfaction ?? 92);
            }

            const panel = document.querySelector('#ratingModal .kd-modal-panel');
            if (panel) panel.scrollTop = modalScrollY || 0;
        },

        showCoffees: function (scrollY) {
            if (activeScene !== 'coffees') {
                closeAllModals();
                window.KD.switchView('coffees');
                activeScene = 'coffees';
            }
            window.scrollTo(0, scrollY || 0);
        },

        showCafeMap: function () {
            if (activeScene !== 'map') {
                closeAllModals();
                window.KD.switchView('archive');
                window.KD.switchArchiveTab?.('consumed');
                window.KD.setConsumedView?.('map');
                setTimeout(function () {
                    window.KD.invalidateConsumedMaps?.();
                }, 40);
                activeScene = 'map';
                mapInitialized = true;
            }
            window.scrollTo(0, 0);
        },

        isMapTilesLoaded: function () {
            if (!mapInitialized) return false;
            const tiles = document.querySelectorAll('#allCafesMapContainer .leaflet-tile-loaded');
            return tiles.length > 0;
        },

        showCommunity: function (scrollY) {
            if (activeScene !== 'community') {
                closeAllModals();
                window.KD.switchView('community');
                window.KD.switchCommTab?.('public');
                activeScene = 'community';
            }
            window.scrollTo(0, scrollY || 0);
        }
    };
})();
