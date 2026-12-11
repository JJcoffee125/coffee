(function (KD) {
    'use strict';

    let statsPeriod = 'week';
    let currentDetailColType = null;
    let currentDetailFbKey = null;
    let currentDetailPost = null;
    let initialized = false;

    function esc(val) {
        if (typeof KD.escapeHtml === 'function') return KD.escapeHtml(val);
        return String(val ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function escJsAttr(val) {
        const s = String(val ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        return esc(s);
    }

    function isSafePhotoUrl(url) {
        if (typeof url !== 'string' || !url) return false;
        return /^(data:image\/[a-zA-Z0-9.+-]+;base64,|https?:\/\/)/i.test(url.trim());
    }

    function parseTs(dateVal, fallbackTs) {
        if (typeof KD.parseCzechDate === 'function') {
            return KD.parseCzechDate(dateVal, fallbackTs);
        }
        return typeof fallbackTs === 'number' && !isNaN(fallbackTs) ? fallbackTs : 0;
    }

    function formatShort(dateVal, fallbackTs) {
        if (typeof KD.formatShortDate === 'function') {
            return KD.formatShortDate(dateVal, fallbackTs);
        }
        return dateVal ? String(dateVal) : '';
    }

    function numOrNull(v) {
        if (v === null || v === undefined || v === '') return null;
        const n = Number(v);
        return Number.isFinite(n) ? n : null;
    }

    function getInitials(name) {
        const clean = String(name || '').trim();
        if (!clean) return 'KD';
        const parts = clean.split(/[\s._-]+/).filter(Boolean);
        if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
        return clean.slice(0, 2).toUpperCase();
    }

    function updatePeriodButtonsUI() {
        const map = {
            week: document.getElementById('statsPeriodWeek'),
            month: document.getElementById('statsPeriodMonth'),
            all: document.getElementById('statsPeriodAll')
        };
        Object.entries(map).forEach(([key, btn]) => {
            if (!btn) return;
            btn.className = key === statsPeriod
                ? 'kd-seg-btn kd-seg-btn-active w-1/3 py-1.5 text-xs'
                : 'kd-seg-btn w-1/3 py-1.5 text-xs';
        });
    }

    KD.setHomeStatsPeriod = function (period) {
        if (period !== 'week' && period !== 'month' && period !== 'all') return;
        statsPeriod = period;
        updatePeriodButtonsUI();
        KD.renderHomeStats();
    };

    KD.initCommunity = function () {
        if (initialized) return;
        initialized = true;

        const btnWeek = document.getElementById('statsPeriodWeek');
        const btnMonth = document.getElementById('statsPeriodMonth');
        const btnAll = document.getElementById('statsPeriodAll');
        if (btnWeek) btnWeek.addEventListener('click', () => KD.setHomeStatsPeriod('week'));
        if (btnMonth) btnMonth.addEventListener('click', () => KD.setHomeStatsPeriod('month'));
        if (btnAll) btnAll.addEventListener('click', () => KD.setHomeStatsPeriod('all'));
        updatePeriodButtonsUI();

        const searchInput = document.getElementById('commSearchInput');
        if (searchInput) {
            searchInput.addEventListener('input', () => KD.renderCommunitySearch());
        }

        const commentBtn = document.getElementById('commCommentSubmitBtn');
        if (commentBtn) {
            commentBtn.addEventListener('click', () => KD.submitCommunityComment());
        }

        const commentInput = document.getElementById('commCommentInput');
        if (commentInput) {
            commentInput.addEventListener('keydown', (ev) => {
                if (ev.key === 'Enter' && !ev.shiftKey) {
                    ev.preventDefault();
                    KD.submitCommunityComment();
                }
            });
        }

        const detailModal = document.getElementById('communityDetailModal');
        if (detailModal) {
            detailModal.addEventListener('click', (ev) => {
                if (ev.target === detailModal) {
                    KD.closeCommunityDetail();
                }
            });
        }
    };

    // --- DOMOVSKÁ STATISTIKA ---
    KD.renderHomeStats = function () {
        const el = document.getElementById('homeStats');
        if (!el) return;

        updatePeriodButtonsUI();

        const state = KD.state || {};
        const brews = Array.isArray(state.brews) ? state.brews : [];
        const consumed = Array.isArray(state.consumed) ? state.consumed : [];
        const coffees = Array.isArray(state.coffees) ? state.coffees : [];

        const totalAll = brews.length + consumed.length;
        if (totalAll === 0) {
            el.innerHTML = '<div class="text-center text-slate-400 text-sm py-2">Přidejte první záznam a uvidíte statistiky.</div>';
            return;
        }

        const nowMs = Date.now();
        let cutoff = 0;
        let periodTitle = 'Celkové statistiky';
        if (statsPeriod === 'week') {
            cutoff = nowMs - 7 * 24 * 60 * 60 * 1000;
            periodTitle = 'Posledních 7 dní';
        } else if (statsPeriod === 'month') {
            cutoff = nowMs - 30 * 24 * 60 * 60 * 1000;
            periodTitle = 'Posledních 30 dní';
        }

        const inPeriod = (entry) => {
            if (statsPeriod === 'all') return true;
            return parseTs(entry.date, entry.timestamp || entry.id) >= cutoff;
        };

        const periodBrews = brews.filter(inPeriod);
        const periodConsumed = consumed.filter(inPeriod);
        const periodCoffees = coffees.filter(inPeriod);

        // Celkem namleté/připravené kávy (g)
        const totalGrams = periodBrews.reduce((sum, b) => {
            const d = parseFloat(b.doseIn);
            return sum + (Number.isFinite(d) && d > 0 ? d : 0);
        }, 0);
        const gramsDisplay = totalGrams % 1 === 0 ? String(totalGrams) : totalGrams.toFixed(1);

        // Průměrná spokojenost za období
        const satEntries = [...periodBrews, ...periodConsumed].filter(
            (e) => e.satisfaction !== null && e.satisfaction !== undefined && Number.isFinite(Number(e.satisfaction))
        );
        const avgSat = satEntries.length
            ? Math.round(satEntries.reduce((s, e) => s + Number(e.satisfaction), 0) / satEntries.length)
            : null;

        // Celková útrata v Kč (pokud existují položky s cenou)
        const hasAnyPrice =
            coffees.some((c) => numOrNull(c.price) > 0) ||
            consumed.some((c) => numOrNull(c.price) > 0);
        const coffeeSpend = periodCoffees.reduce((s, c) => s + Math.max(0, numOrNull(c.price) || 0), 0);
        const consumedSpend = periodConsumed.reduce((s, c) => s + Math.max(0, numOrNull(c.price) || 0), 0);
        const totalSpend = Math.round(coffeeSpend + consumedSpend);

        // TOP 5 káv (v období)
        const coffeeCounts = {};
        periodBrews.forEach((b) => {
            const c = coffees.find((x) => x.id === b.coffeeId);
            const label = c
                ? `${c.name || 'Neznámá káva'}${c.roaster ? ' (' + c.roaster + ')' : ''}`
                : (b.coffeeName || null);
            if (!label) return;
            coffeeCounts[label] = (coffeeCounts[label] || 0) + 1;
        });
        const topCoffees = Object.entries(coffeeCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);

        // TOP 5 kaváren (z Káva venku v období)
        const cafeCounts = {};
        periodConsumed.forEach((c) => {
            const loc = (c.location || '').trim();
            if (!loc || loc === 'Neznámé místo') return;
            cafeCounts[loc] = (cafeCounts[loc] || 0) + 1;
        });
        const topCafes = Object.entries(cafeCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);

        // Průměrná spokojenost podle metody přípravy (v období)
        const methodStats = {};
        periodBrews.forEach((b) => {
            if (!b.method) return;
            const sat = numOrNull(b.satisfaction);
            if (!methodStats[b.method]) methodStats[b.method] = { count: 0, satSum: 0, satCount: 0 };
            methodStats[b.method].count += 1;
            if (sat !== null) {
                methodStats[b.method].satSum += sat;
                methodStats[b.method].satCount += 1;
            }
        });
        const methodRows = Object.entries(methodStats)
            .map(([method, st]) => ({
                method,
                count: st.count,
                avgSat: st.satCount > 0 ? Math.round(st.satSum / st.satCount) : null
            }))
            .sort((a, b) => (b.avgSat ?? -1) - (a.avgSat ?? -1) || b.count - a.count);

        const renderTopList = (title, items, emptyText) => {
            if (!items.length) {
                return `
                <div class="kd-soft rounded-xl p-3">
                    <div class="text-xs font-bold kd-muted mb-1">${title}</div>
                    <div class="text-xs kd-muted">${emptyText}</div>
                </div>`;
            }
            const rowsHtml = items.map(([name, cnt], idx) => `
                <div class="flex items-center justify-between text-xs py-0.5 gap-2">
                    <span class="truncate"><span class="font-bold kd-accent-text kd-num mr-1.5">${idx + 1}.</span>${esc(name)}</span>
                    <span class="shrink-0 font-bold kd-muted kd-num">${cnt}×</span>
                </div>`).join('');
            return `
            <div class="kd-soft rounded-xl p-3">
                <div class="text-xs font-bold kd-muted mb-1.5">${title}</div>
                <div class="space-y-1">${rowsHtml}</div>
            </div>`;
        };

        const methodSatisfactionHtml = methodRows.length ? `
            <div class="kd-soft rounded-xl p-3">
                <div class="text-xs font-bold kd-muted mb-2">Spokojenost podle metody</div>
                <div class="space-y-2">
                    ${methodRows.map((m) => {
                        const pct = m.avgSat !== null ? m.avgSat : 0;
                        const satColor = m.avgSat === null
                            ? 'kd-muted'
                            : (pct >= 70 ? 'kd-botanical-text' : (pct <= 30 ? 'kd-danger-text' : 'kd-accent-text'));
                        const barStyle = m.avgSat === null
                            ? 'background-color: var(--kd-border);'
                            : (pct >= 70 ? 'background-color: var(--kd-botanical);' : (pct <= 30 ? 'background-color: var(--kd-danger);' : 'background-color: var(--kd-accent);'));
                        return `
                        <div>
                            <div class="flex justify-between items-center text-xs mb-1 gap-2">
                                <span class="font-semibold truncate">${esc(m.method)} <span class="font-normal kd-muted kd-num">(${m.count}×)</span></span>
                                <span class="font-bold shrink-0 kd-num ${satColor}">${m.avgSat !== null ? m.avgSat + ' %' : '-'}</span>
                            </div>
                            <div class="w-full h-1.5 rounded-full overflow-hidden" style="background-color: var(--kd-border);">
                                <div class="h-full rounded-full" style="width: ${Math.max(0, Math.min(100, pct))}%; ${barStyle}"></div>
                            </div>
                        </div>`;
                    }).join('')}
                </div>
            </div>` : '';

        el.innerHTML = `
            <div class="flex items-center justify-between text-xs kd-muted mb-2.5">
                <span class="font-semibold">${periodTitle}</span>
                <span class="kd-num">Celkem záznamů: ${totalAll}</span>
            </div>
            <div class="grid grid-cols-2 gap-2.5">
                <div class="kd-soft rounded-xl p-3 text-center">
                    <div class="kd-serif text-2xl font-bold kd-accent-text kd-num">${periodBrews.length}</div>
                    <div class="text-xs kd-muted mt-0.5">Příprav doma</div>
                </div>
                <div class="kd-soft rounded-xl p-3 text-center">
                    <div class="kd-serif text-2xl font-bold kd-num">${periodConsumed.length}</div>
                    <div class="text-xs kd-muted mt-0.5">Káv venku</div>
                </div>
                <div class="kd-soft rounded-xl p-3 text-center">
                    <div class="kd-serif text-2xl font-bold kd-num">${esc(gramsDisplay)} g</div>
                    <div class="text-xs kd-muted mt-0.5">Namleté kávy</div>
                </div>
                <div class="kd-soft rounded-xl p-3 text-center">
                    <div class="kd-serif text-2xl font-bold kd-botanical-text kd-num">${avgSat !== null ? avgSat + ' %' : '-'}</div>
                    <div class="text-xs kd-muted mt-0.5">Spokojenost</div>
                </div>
                ${hasAnyPrice ? `
                <div class="col-span-2 kd-soft rounded-xl p-3 flex items-center justify-between gap-2">
                    <div>
                        <div class="text-xs font-semibold">Útrata za období</div>
                        <div class="text-xs kd-muted kd-num">Zrna ${Math.round(coffeeSpend).toLocaleString('cs-CZ')} Kč · Kavárny ${Math.round(consumedSpend).toLocaleString('cs-CZ')} Kč</div>
                    </div>
                    <div class="kd-serif text-lg font-bold kd-num shrink-0">${totalSpend.toLocaleString('cs-CZ')} Kč</div>
                </div>` : ''}
            </div>
            <div class="mt-3 space-y-2.5">
                ${renderTopList('Nejoblíbenější kávy', topCoffees, 'V tomto období nejsou přípravy.')}
                ${renderTopList('Navštívené kavárny', topCafes, 'V tomto období nejsou návštěvy kaváren.')}
                ${methodSatisfactionHtml}
            </div>
        `;
    };

    function renderHomeOpenBags() {
        const container = document.getElementById('homeOpenBags');
        if (!container) return;
        const coffees = Array.isArray(KD.state?.coffees) ? KD.state.coffees : [];
        const active = coffees.filter((c) => c && !c.finished).slice(0, 3);
        if (!active.length) {
            container.innerHTML = '';
            return;
        }

        const rows = active.map((c) => {
            const idNum = Number(c.id);
            const hasWeight = Number(c.weightGrams) > 0;
            const weight = hasWeight ? Number(c.weightGrams) : 0;
            const remaining = hasWeight
                ? (c.remainingGrams != null ? Math.max(0, Number(c.remainingGrams)) : weight)
                : null;
            const pct = hasWeight ? Math.min(100, Math.max(0, Math.round((remaining / weight) * 100))) : 0;
            const barStyle = pct <= 25 ? 'background-color: var(--kd-accent);' : 'background-color: var(--kd-botanical);';
            return `
            <div class="p-3.5 space-y-2">
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                        <div class="font-bold text-sm truncate">${esc(c.name)}</div>
                        <div class="text-xs kd-muted truncate mt-0.5">${esc(c.roaster || 'Vlastní zásoba')}</div>
                    </div>
                    <button type="button" onclick="KD.startBrewWithCoffee?.(${idNum})" class="kd-btn kd-btn-accent-soft shrink-0 px-3 py-1 rounded-lg text-xs font-semibold">Uvařit</button>
                </div>
                ${hasWeight ? `
                <div class="flex items-center gap-2.5">
                    <div class="flex-1 h-1.5 rounded-full overflow-hidden" style="background-color: var(--kd-surface-soft);">
                        <div class="h-full rounded-full" style="width: ${pct}%; ${barStyle}"></div>
                    </div>
                    <span class="text-xs kd-num font-semibold kd-muted whitespace-nowrap">${remaining} / ${weight} g</span>
                </div>` : ''}
            </div>`;
        }).join('');

        container.innerHTML = `
            <div class="space-y-2.5">
                <div class="flex items-center justify-between">
                    <h3 class="text-base font-bold">Otevřené balíčky</h3>
                    <button type="button" onclick="KD.switchView('coffees')" class="text-xs font-semibold kd-accent-text hover:underline">Všechny zásoby</button>
                </div>
                <div class="kd-card divide-y kd-divider overflow-hidden">${rows}</div>
            </div>
        `;
    }

    // --- DOMOVSKÝ FEED (POSLEDNÍCH 5 ZÁZNAMŮ) ---
    KD.renderHomeFeed = function () {
        renderHomeOpenBags();
        const feed = document.getElementById('homeRecentFeed');
        if (!feed) return;

        const state = KD.state || {};
        const brews = Array.isArray(state.brews) ? state.brews : [];
        const consumed = Array.isArray(state.consumed) ? state.consumed : [];
        const coffees = Array.isArray(state.coffees) ? state.coffees : [];

        const allLogs = brews.map((b) => {
            const c = coffees.find((x) => x.id === b.coffeeId) || { name: b.coffeeName || 'Neznámá káva', roaster: b.roasterName || '' };
            return {
                ...b,
                sortDate: parseTs(b.date, b.timestamp || b.id),
                title: c.name,
                subtitle: [c.roaster, b.method].filter(Boolean).join(' · '),
                isConsumed: false
            };
        });

        const allConsumed = consumed.map((c) => ({
            ...c,
            sortDate: parseTs(c.date, c.timestamp || c.id),
            title: c.type || 'Káva venku',
            subtitle: c.location || '',
            isConsumed: true
        }));

        const combined = [...allLogs, ...allConsumed]
            .sort((a, b) => b.sortDate - a.sortDate)
            .slice(0, 5);

        if (!combined.length) {
            feed.innerHTML = '<div class="kd-card p-6 text-center text-sm kd-muted">Zatím nemáte žádné záznamy.</div>';
            return;
        }

        const cupIcon = '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/></svg>';
        const pinIcon = '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';

        const rowsHtml = combined.map((l) => {
            const sat = numOrNull(l.satisfaction) ?? 50;
            const targetTab = l.isConsumed ? 'consumed' : 'brews';
            const satClass = sat >= 70 ? 'kd-pill-botanical' : (sat <= 30 ? 'kd-pill-danger' : 'kd-pill-accent');
            const badgeStyle = l.isConsumed
                ? 'background-color: var(--kd-botanical-soft); color: var(--kd-botanical);'
                : 'background-color: var(--kd-accent-soft); color: var(--kd-accent);';

            return `
            <div class="p-3.5 flex justify-between items-center gap-3 cursor-pointer kd-btn" onclick="KD.switchView('archive'); KD.switchArchiveTab?.('${targetTab}');">
                <div class="flex items-center gap-3 min-w-0 flex-1">
                    <div class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style="${badgeStyle}">${l.isConsumed ? pinIcon : cupIcon}</div>
                    <div class="min-w-0 flex-1">
                        <div class="font-semibold text-sm truncate">${esc(l.title)}</div>
                        <div class="text-xs kd-muted truncate mt-0.5">${esc(l.subtitle || formatShort(l.date, l.timestamp || l.id))}</div>
                    </div>
                </div>
                <div class="text-right shrink-0">
                    <span class="kd-pill ${satClass} kd-num">${sat} %</span>
                    <div class="text-xs kd-muted kd-num mt-1 whitespace-nowrap">${esc(formatShort(l.date, l.timestamp || l.id))}</div>
                </div>
            </div>`;
        }).join('');

        feed.innerHTML = `<div class="kd-card divide-y kd-divider overflow-hidden">${rowsHtml}</div>`;
    };

    // --- KOMUNITA ---
    KD.switchCommTab = function (tab) {
        const pubSec = document.getElementById('commPublicSection');
        const friSec = document.getElementById('commFriendsSection');
        const seaSec = document.getElementById('commSearchSection');
        const btnPub = document.getElementById('tabCommPublic');
        const btnFri = document.getElementById('tabCommFriends');
        const btnSea = document.getElementById('tabCommSearch');

        if (pubSec) pubSec.classList.add('hidden');
        if (friSec) friSec.classList.add('hidden');
        if (seaSec) seaSec.classList.add('hidden');

        const inactiveCls = 'kd-seg-btn w-1/3 text-center py-2 text-xs';
        const activeCls = 'kd-seg-btn kd-seg-btn-active w-1/3 text-center py-2 text-xs';

        [btnPub, btnFri, btnSea].forEach((b) => {
            if (b) b.className = inactiveCls;
        });

        if (tab === 'public') {
            if (pubSec) pubSec.classList.remove('hidden');
            if (btnPub) btnPub.className = activeCls;
        } else if (tab === 'friends') {
            if (friSec) friSec.classList.remove('hidden');
            if (btnFri) btnFri.className = activeCls;
        } else if (tab === 'search') {
            if (seaSec) seaSec.classList.remove('hidden');
            if (btnSea) btnSea.className = activeCls;
            KD.renderCommunitySearch();
        }
    };

    KD.toggleFollow = function (uid) {
        if (!uid) return;
        const state = KD.state || {};
        if (!Array.isArray(state.following)) state.following = [];
        if (state.following.includes(uid)) {
            state.following = state.following.filter((x) => x !== uid);
        } else {
            state.following.push(uid);
        }
        KD.saveDb?.('following');
        KD.renderCommunitySearch();
        KD.renderCommunity();
    };

    KD.toggleLike = function (fbKey) {
        const uid = KD.getUid?.();
        if (!uid || !fbKey || !KD.db) return;
        const ref = KD.db.ref('community_likes/' + fbKey + '/' + uid);
        ref.once('value')
            .then((snap) => (snap.exists() ? ref.remove() : ref.set(true)))
            .catch((err) => KD.handleDbError?.('Hodnocení příspěvku', err));
    };

    KD.renderCommunity = function () {
        const pubSection = document.getElementById('commPublicSection');
        const friSection = document.getElementById('commFriendsSection');
        if (!pubSection || !friSection) return;

        const state = KD.state || {};
        const communityBrews = Array.isArray(state.communityBrews) ? state.communityBrews : [];
        const communityConsumed = Array.isArray(state.communityConsumed) ? state.communityConsumed : [];
        const following = Array.isArray(state.following) ? state.following : [];
        const communityLikes = state.communityLikes || {};
        const communityComments = state.communityComments || {};
        const currentUid = KD.getUid?.();

        const allPub = [
            ...communityBrews.map((x) => ({ ...x, isConsumed: false, colType: 'brews' })),
            ...communityConsumed.map((x) => ({ ...x, isConsumed: true, colType: 'consumed' }))
        ].sort((a, b) => parseTs(b.date, b.timestamp || b.id) - parseTs(a.date, a.timestamp || a.id));

        const friLogs = allPub.filter((x) => following.includes(x.authorUid) && (x.visibility === 'public' || x.visibility === 'friends'));
        const pubLogs = allPub.filter((x) => x.visibility === 'public');

        const renderPost = (l) => {
            const fbKey = l._fbKey || '';
            const likesForPost = fbKey && communityLikes[fbKey] ? communityLikes[fbKey] : {};
            const likeCount = Object.keys(likesForPost).length;
            const iLiked = Boolean(currentUid && likesForPost[currentUid]);
            const commentsForPost = fbKey && communityComments[fbKey] ? communityComments[fbKey] : {};
            const commentCount = Object.values(commentsForPost).filter((v) => v && typeof v === 'object').length;
            const sat = numOrNull(l.satisfaction) ?? 50;
            const satClass = sat >= 70 ? 'kd-pill-botanical' : (sat <= 30 ? 'kd-pill-danger' : 'kd-pill-accent');

            const coffeeLabel = l.coffeeName
                ? `${esc(l.coffeeName)}${l.roasterName ? ' (' + esc(l.roasterName) + ')' : ''}`
                : 'Kávu';
            const postHeadline = l.isConsumed
                ? `${esc(l.type || 'Káva venku')}`
                : coffeeLabel;
            const subLabel = l.isConsumed
                ? esc(l.location || 'Kavárna')
                : esc(l.method || 'Příprava');
            const safeKey = escJsAttr(fbKey);
            const colType = l.colType === 'consumed' ? 'consumed' : 'brews';
            const initials = getInitials(l.authorName);
            const avatarStyle = l.isConsumed
                ? 'background-color: var(--kd-accent-soft); color: var(--kd-accent);'
                : 'background-color: var(--kd-botanical-soft); color: var(--kd-botanical);';

            return `
            <div class="kd-card p-4 space-y-2.5 ${fbKey ? 'cursor-pointer kd-btn' : ''}" ${fbKey ? `onclick="KD.openCommunityDetail('${colType}', '${safeKey}')"` : ''}>
                <div class="flex justify-between items-center gap-2">
                    <div class="flex items-center gap-2.5 min-w-0 flex-1">
                        <div class="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0" style="${avatarStyle}">${esc(initials)}</div>
                        <div class="min-w-0">
                            <div class="font-bold text-sm truncate">${esc(l.authorName || 'Neznámý')}</div>
                            <div class="text-xs kd-muted kd-num truncate">${esc(formatShort(l.date, l.timestamp || l.id))}</div>
                        </div>
                    </div>
                    <span class="kd-pill ${satClass} kd-num shrink-0">${sat} %</span>
                </div>

                <div>
                    <div class="kd-serif font-bold text-base leading-snug">${postHeadline}</div>
                    <div class="text-xs kd-muted mt-0.5">${subLabel}</div>
                </div>

                ${isSafePhotoUrl(l.photo) ? `<div><img src="${esc(l.photo)}" alt="Foto příspěvku" class="w-full max-h-48 object-cover rounded-xl border kd-divider"></div>` : ''}
                ${l.notes ? `<p class="text-xs leading-relaxed">${esc(l.notes)}</p>` : ''}

                ${fbKey ? `<div class="pt-2.5 border-t kd-divider flex justify-between items-center text-xs kd-muted">
                    <span class="font-medium">Otevřít detail</span>
                    <div class="flex items-center gap-3">
                        <span class="flex items-center gap-1.5 kd-num">
                            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                            <span>${commentCount}</span>
                        </span>
                        <button type="button" onclick="event.stopPropagation(); KD.toggleLike('${safeKey}')" class="kd-btn flex items-center gap-1.5 font-semibold kd-num" style="color: ${iLiked ? 'var(--kd-accent)' : 'var(--kd-muted)'};">
                            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="${iLiked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
                            <span>${likeCount}</span>
                        </button>
                    </div>
                </div>` : ''}
            </div>`;
        };

        pubSection.innerHTML = pubLogs.length
            ? pubLogs.map(renderPost).join('')
            : '<div class="kd-card p-6 text-center text-sm kd-muted">Zatím žádné veřejné záznamy.</div>';

        friSection.innerHTML = friLogs.length
            ? friLogs.map(renderPost).join('')
            : '<div class="kd-card p-6 text-center text-sm kd-muted">Zatím žádné záznamy od sledovaných.</div>';

        // Pokud je otevřen detail příspěvku, živě aktualizovat komentáře a případně hlavičku (lajky)
        if (currentDetailFbKey) {
            renderDetailComments(currentDetailFbKey);
        }
    };

    KD.renderCommunitySearch = function () {
        const input = document.getElementById('commSearchInput');
        const resSection = document.getElementById('commSearchResults');
        if (!resSection) return;

        const query = (input ? input.value : '').trim().toLowerCase();
        const state = KD.state || {};
        const allUserProfiles = state.allUserProfiles || {};
        const following = Array.isArray(state.following) ? state.following : [];
        const currentUid = KD.getUid?.();

        const uids = Object.keys(allUserProfiles).filter(
            (k) => k !== currentUid && (allUserProfiles[k]?.username || '').toLowerCase().includes(query)
        );

        if (!uids.length) {
            resSection.innerHTML = '<div class="kd-card p-5 text-center text-sm kd-muted">Nikdo nenalezen.</div>';
            return;
        }

        resSection.innerHTML = uids.map((uid) => {
            const isF = following.includes(uid);
            const safeUid = escJsAttr(uid);
            const uname = allUserProfiles[uid]?.username || 'Neznámý uživatel';
            return `
            <div class="kd-card p-3.5 flex justify-between items-center gap-3">
                <div class="flex items-center gap-2.5 min-w-0">
                    <div class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0" style="background-color: var(--kd-botanical-soft); color: var(--kd-botanical);">${esc(getInitials(uname))}</div>
                    <div class="font-semibold text-sm truncate">${esc(uname)}</div>
                </div>
                <button type="button" onclick="KD.toggleFollow('${safeUid}')" class="kd-btn shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold ${isF ? 'kd-btn-soft' : 'kd-btn-botanical'}">${isF ? 'Sledujete' : 'Sledovat'}</button>
            </div>`;
        }).join('');
    };

    // --- DETAIL PŘÍSPĚVKU A KOMENTÁŘE ---
    function findCommunityPost(colType, fbKey) {
        const state = KD.state || {};
        const brews = Array.isArray(state.communityBrews) ? state.communityBrews : [];
        const consumed = Array.isArray(state.communityConsumed) ? state.communityConsumed : [];
        if (colType === 'consumed') {
            return consumed.find((x) => x._fbKey === fbKey) || brews.find((x) => x._fbKey === fbKey) || null;
        }
        return brews.find((x) => x._fbKey === fbKey) || consumed.find((x) => x._fbKey === fbKey) || null;
    }

    function renderDetailComments(fbKey) {
        const listEl = document.getElementById('commCommentsList');
        if (!listEl) return;

        const allComments = (KD.state && KD.state.communityComments) || {};
        const rawForPost = allComments[fbKey] || {};
        const currentUid = KD.getUid?.();

        const comments = Object.entries(rawForPost)
            .filter(([, c]) => c && typeof c === 'object')
            .map(([cid, c]) => ({ ...c, _cid: cid }))
            .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

        if (!comments.length) {
            listEl.innerHTML = '<div class="text-xs kd-muted text-center py-3">Zatím žádné komentáře. Buďte první!</div>';
            return;
        }

        const safeKey = escJsAttr(fbKey);
        listEl.innerHTML = comments.map((c) => {
            const isOwn = Boolean(currentUid && c.authorUid === currentUid);
            const safeCid = escJsAttr(c._cid);
            const timeLabel = c.date || (c.timestamp ? new Date(c.timestamp).toLocaleString('cs-CZ') : '');
            return `
            <div class="kd-soft rounded-xl p-3">
                <div class="flex justify-between items-start gap-2">
                    <div class="min-w-0">
                        <span class="font-bold text-xs">${esc(c.authorName || 'Neznámý')}</span>
                        <span class="text-xs kd-muted kd-num ml-1.5">${esc(timeLabel)}</span>
                    </div>
                    ${isOwn ? `<button type="button" onclick="KD.deleteCommunityComment('${safeKey}', '${safeCid}')" class="kd-btn kd-btn-danger-soft p-1 rounded-lg shrink-0" title="Smazat komentář" aria-label="Smazat komentář"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/></svg></button>` : ''}
                </div>
                <div class="text-xs mt-1 whitespace-pre-wrap break-words leading-relaxed">${esc(c.text || '')}</div>
            </div>`;
        }).join('');
    }

    KD.tryCommunityRecipe = function () {
        if (!currentDetailPost) return;
        const postCopy = { ...currentDetailPost };
        KD.repeatRecipe?.(postCopy);
        KD.closeCommunityDetail();
    };

    KD.openCommunityDetail = function (colType, fbKey) {
        const modal = document.getElementById('communityDetailModal');
        const contentEl = document.getElementById('commDetailContent');
        if (!modal || !contentEl || !fbKey) return;

        const post = findCommunityPost(colType, fbKey);
        if (!post) {
            KD.showToast?.('Příspěvek nebyl nalezen.', 'warning');
            return;
        }

        const resolvedType = colType === 'consumed' || (!post.method && post.type) ? 'consumed' : 'brews';
        currentDetailColType = resolvedType;
        currentDetailFbKey = fbKey;
        currentDetailPost = post;

        const isConsumed = resolvedType === 'consumed';
        const sat = numOrNull(post.satisfaction) ?? 50;
        const satPill = sat >= 70 ? 'kd-pill-botanical' : (sat <= 30 ? 'kd-pill-danger' : 'kd-pill-accent');
        const bVal = numOrNull(post.bitter) ?? 5;
        const aVal = numOrNull(post.acid) ?? 5;
        const sVal = numOrNull(post.sweet) ?? 5;
        const bdVal = numOrNull(post.body) ?? 5;
        const profile = KD.analyzeFlavorProfile?.(bVal, aVal, sVal, bdVal);
        const radarHtml = KD.generateRadarChart?.(bVal, aVal, sVal, bdVal) || '';

        const titleText = isConsumed
            ? (post.type || 'Káva venku')
            : `${post.coffeeName || 'Neznámá káva'}${post.roasterName ? ' (' + post.roasterName + ')' : ''}`;
        const subText = isConsumed
            ? `${post.location || 'Neznámé místo'}`
            : `${post.method || 'Neznámá metoda'}`;

        const doseIn = numOrNull(post.doseIn);
        const ratio = numOrNull(post.ratio);
        const actualOut = numOrNull(post.actualOut);
        const calcOut = actualOut !== null
            ? actualOut
            : (doseIn !== null && ratio !== null ? Number((doseIn * ratio).toFixed(1)) : null);
        const waterTemp = numOrNull(post.waterTemp);
        const priceVal = numOrNull(post.price);

        let recipeHtml = '';
        if (!isConsumed) {
            const parts = [];
            if (doseIn !== null) parts.push(`IN ${doseIn} g`);
            if (calcOut !== null) parts.push(`OUT ${calcOut} g`);
            if (ratio !== null) parts.push(`1:${ratio}`);
            if (post.time) parts.push(esc(post.time));
            if (post.grind) parts.push(esc(post.grind));
            if (waterTemp !== null) parts.push(`${waterTemp} °C`);
            if (parts.length) {
                recipeHtml = `<div class="kd-soft p-3 rounded-xl text-xs kd-num leading-relaxed">${parts.join(' · ')}</div>`;
            }
        } else if (priceVal !== null) {
            recipeHtml = `<div class="kd-soft px-3 py-2 rounded-xl text-xs kd-num">Cena: <strong>${priceVal} Kč</strong></div>`;
        }

        const photoHtml = isSafePhotoUrl(post.photo)
            ? `<div><img src="${esc(post.photo)}" alt="Fotografie příspěvku" class="w-full max-h-64 object-cover rounded-xl border kd-divider"></div>`
            : '';

        const flavorHtml = `
        <div class="kd-soft p-3 rounded-xl flex items-center justify-between gap-3">
            <div class="space-y-1.5">
                <div class="text-xs font-semibold kd-muted">Chuťový profil</div>
                ${profile ? `<div><span class="${esc(profile.style)}">${esc(profile.name)}</span></div>` : ''}
                <div class="text-xs kd-muted kd-num">H:${bVal} · A:${aVal} · S:${sVal} · T:${bdVal}</div>
            </div>
            ${radarHtml ? `<div class="shrink-0">${radarHtml}</div>` : ''}
        </div>`;

        const tryBtnHtml = !isConsumed
            ? `<button type="button" onclick="KD.tryCommunityRecipe()" class="kd-btn kd-btn-primary w-full font-bold py-3 px-4 rounded-xl text-sm">Vyzkoušet recept</button>`
            : '';

        contentEl.innerHTML = `
            <div class="flex justify-between items-start gap-2">
                <div class="min-w-0">
                    <div class="text-xs font-bold kd-botanical-text">${esc(post.authorName || 'Neznámý')}</div>
                    <h3 class="kd-serif text-lg font-bold leading-snug mt-0.5 break-words">${esc(titleText)}</h3>
                    <div class="text-xs kd-muted mt-0.5">${esc(subText)}</div>
                </div>
                <div class="text-right shrink-0">
                    <span class="kd-pill ${satPill} kd-num">${sat} %</span>
                    <div class="text-xs kd-muted kd-num mt-1">${esc(post.date || formatShort(post.date, post.timestamp || post.id))}</div>
                </div>
            </div>
            ${photoHtml}
            ${recipeHtml}
            ${flavorHtml}
            ${post.notes ? `<p class="text-sm leading-relaxed kd-soft p-3 rounded-xl">${esc(post.notes)}</p>` : ''}
            ${tryBtnHtml}
        `;

        const commentInput = document.getElementById('commCommentInput');
        if (commentInput) commentInput.value = '';

        renderDetailComments(fbKey);

        modal.classList.remove('modal-hidden');
        modal.classList.add('modal-visible');
    };

    KD.closeCommunityDetail = function () {
        const modal = document.getElementById('communityDetailModal');
        if (modal) {
            modal.classList.remove('modal-visible');
            modal.classList.add('modal-hidden');
        }
        currentDetailColType = null;
        currentDetailFbKey = null;
        currentDetailPost = null;
    };

    KD.submitCommunityComment = function () {
        const uid = KD.getUid?.();
        if (!uid) {
            KD.showToast?.('Pro přidání komentáře se musíte přihlásit.', 'warning');
            return;
        }
        if (!currentDetailFbKey || !KD.db) return;

        const input = document.getElementById('commCommentInput');
        const submitBtn = document.getElementById('commCommentSubmitBtn');
        const text = (input ? input.value : '').trim();
        if (!text) {
            KD.showToast?.('Napište prosím text komentáře.', 'warning');
            return;
        }

        const payload = {
            authorUid: uid,
            authorName: KD.getCurrentUser?.() || 'Kávičkář',
            text: text,
            timestamp: Date.now(),
            date: new Date().toLocaleString('cs-CZ')
        };

        if (submitBtn) submitBtn.disabled = true;

        KD.db.ref('community_comments/' + currentDetailFbKey).push(payload)
            .then(() => {
                if (input) input.value = '';
                KD.clearDbError?.();
                KD.showToast?.('Komentář byl přidán.', 'success');
            })
            .catch((err) => {
                const code = err && err.code ? String(err.code) : '';
                const msg = err && err.message ? String(err.message) : '';
                const isPermDenied = code === 'PERMISSION_DENIED' || /permission_denied|permission denied/i.test(msg);
                if (isPermDenied) {
                    KD.showToast?.('Komentáře nelze uložit: v Firebase Console je nutné publikovat aktualizovaný soubor database.rules.json.', 'error');
                } else {
                    KD.handleDbError?.('Odeslání komentáře', err);
                }
            })
            .finally(() => {
                if (submitBtn) submitBtn.disabled = false;
            });
    };

    KD.deleteCommunityComment = function (fbKey, commentId) {
        const uid = KD.getUid?.();
        if (!uid || !fbKey || !commentId || !KD.db) return;
        if (!confirm('Smazat tento komentář?')) return;

        KD.db.ref('community_comments/' + fbKey + '/' + commentId).remove()
            .then(() => {
                KD.showToast?.('Komentář byl smazán.', 'info');
            })
            .catch((err) => {
                const code = err && err.code ? String(err.code) : '';
                const msg = err && err.message ? String(err.message) : '';
                const isPermDenied = code === 'PERMISSION_DENIED' || /permission_denied|permission denied/i.test(msg);
                if (isPermDenied) {
                    KD.showToast?.('Komentář nelze smazat: zkontrolujte oprávnění database.rules.json ve Firebase Console.', 'error');
                } else {
                    KD.handleDbError?.('Smazání komentáře', err);
                }
            });
    };
})(window.KD = window.KD || {});
