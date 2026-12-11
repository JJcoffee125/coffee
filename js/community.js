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

    function updatePeriodButtonsUI() {
        const map = {
            week: document.getElementById('statsPeriodWeek'),
            month: document.getElementById('statsPeriodMonth'),
            all: document.getElementById('statsPeriodAll')
        };
        Object.entries(map).forEach(([key, btn]) => {
            if (!btn) return;
            if (key === statsPeriod) {
                btn.classList.add('bg-white', 'shadow', 'text-amber-700');
                btn.classList.remove('text-slate-500', 'hover:text-slate-700');
            } else {
                btn.classList.remove('bg-white', 'shadow', 'text-amber-700');
                btn.classList.add('text-slate-500', 'hover:text-slate-700');
            }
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
        let periodTitle = '📊 Celkové statistiky';
        if (statsPeriod === 'week') {
            cutoff = nowMs - 7 * 24 * 60 * 60 * 1000;
            periodTitle = '📊 Posledních 7 dní';
        } else if (statsPeriod === 'month') {
            cutoff = nowMs - 30 * 24 * 60 * 60 * 1000;
            periodTitle = '📊 Posledních 30 dní';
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

        const renderTopList = (title, icon, items, emptyText) => {
            if (!items.length) {
                return `
                <div class="bg-slate-50 rounded-xl p-3 border border-slate-100">
                    <div class="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">${icon} ${title}</div>
                    <div class="text-xs text-slate-400">${emptyText}</div>
                </div>`;
            }
            const rowsHtml = items.map(([name, cnt], idx) => `
                <div class="flex items-center justify-between text-xs py-0.5 gap-2">
                    <span class="truncate text-slate-700"><span class="font-bold text-amber-700 mr-1">${idx + 1}.</span>${esc(name)}</span>
                    <span class="shrink-0 font-bold text-slate-500 bg-white px-1.5 py-0.5 rounded border border-slate-200 text-[10px]">${cnt}×</span>
                </div>`).join('');
            return `
            <div class="bg-slate-50 rounded-xl p-3 border border-slate-100">
                <div class="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">${icon} ${title}</div>
                <div class="space-y-1">${rowsHtml}</div>
            </div>`;
        };

        const methodSatisfactionHtml = methodRows.length ? `
            <div class="bg-slate-50 rounded-xl p-3 border border-slate-100">
                <div class="text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-2">☕ Spokojenost podle metody</div>
                <div class="space-y-2">
                    ${methodRows.map((m) => {
                        const pct = m.avgSat !== null ? m.avgSat : 0;
                        const satColor = m.avgSat === null
                            ? 'text-slate-400'
                            : (pct >= 70 ? 'text-emerald-600' : (pct <= 30 ? 'text-rose-600' : 'text-amber-600'));
                        const barColor = m.avgSat === null
                            ? 'bg-slate-300'
                            : (pct >= 70 ? 'bg-emerald-500' : (pct <= 30 ? 'bg-rose-500' : 'bg-amber-500'));
                        return `
                        <div>
                            <div class="flex justify-between items-center text-xs mb-0.5 gap-2">
                                <span class="font-semibold text-slate-700 truncate">${esc(m.method)} <span class="text-[10px] font-normal text-slate-400">(${m.count}×)</span></span>
                                <span class="font-bold shrink-0 ${satColor}">${m.avgSat !== null ? m.avgSat + '%' : '-'}</span>
                            </div>
                            <div class="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                <div class="h-full ${barColor} rounded-full" style="width: ${Math.max(0, Math.min(100, pct))}%"></div>
                            </div>
                        </div>`;
                    }).join('')}
                </div>
            </div>` : '';

        el.innerHTML = `
            <div class="flex items-center justify-between mb-3">
                <div class="text-xs font-bold text-slate-400 uppercase tracking-wider">${periodTitle}</div>
                <div class="text-[10px] font-semibold text-slate-400">Celkem: ${totalAll}</div>
            </div>
            <div class="grid grid-cols-2 gap-3">
                <div class="bg-amber-50 rounded-xl p-3 text-center">
                    <div class="text-2xl font-black text-amber-700">${periodBrews.length}</div>
                    <div class="text-[10px] text-amber-600 font-bold uppercase">Příprav doma</div>
                </div>
                <div class="bg-blue-50 rounded-xl p-3 text-center">
                    <div class="text-2xl font-black text-blue-600">${periodConsumed.length}</div>
                    <div class="text-[10px] text-blue-500 font-bold uppercase">Káv venku</div>
                </div>
                <div class="bg-slate-50 rounded-xl p-3 text-center border border-slate-100">
                    <div class="text-2xl font-black text-slate-700">${esc(gramsDisplay)} g</div>
                    <div class="text-[10px] text-slate-500 font-bold uppercase">Spotřebováno kávy</div>
                </div>
                <div class="bg-emerald-50 rounded-xl p-3 text-center">
                    <div class="text-2xl font-black text-emerald-600">${avgSat !== null ? avgSat + '%' : '-'}</div>
                    <div class="text-[10px] text-emerald-500 font-bold uppercase">Průměr. spokojenost</div>
                </div>
                ${hasAnyPrice ? `
                <div class="col-span-2 bg-violet-50 rounded-xl p-3 flex items-center justify-between border border-violet-100">
                    <div>
                        <div class="text-[10px] text-violet-600 font-bold uppercase">Útrata za období</div>
                        <div class="text-[10px] text-violet-500">Zrna ${Math.round(coffeeSpend).toLocaleString('cs-CZ')} Kč • Kavárny ${Math.round(consumedSpend).toLocaleString('cs-CZ')} Kč</div>
                    </div>
                    <div class="text-xl font-black text-violet-700">${totalSpend.toLocaleString('cs-CZ')} Kč</div>
                </div>` : ''}
            </div>
            <div class="mt-3 space-y-2.5">
                ${renderTopList('TOP 5 káv', '🫘', topCoffees, 'V tomto období nejsou přípravy.')}
                ${renderTopList('TOP 5 kaváren', '📍', topCafes, 'V tomto období nejsou návštěvy kaváren.')}
                ${methodSatisfactionHtml}
            </div>
        `;
    };

    // --- DOMOVSKÝ FEED (POSLEDNÍCH 5 ZÁZNAMŮ) ---
    KD.renderHomeFeed = function () {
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
                subtitle: [c.roaster, b.method].filter(Boolean).join(' • '),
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
            feed.innerHTML = '<div class="text-center text-slate-500 text-sm mt-4 bg-white p-6 rounded-2xl shadow-sm">Zatím nemáte žádné záznamy.</div>';
            return;
        }

        feed.innerHTML = combined.map((l) => {
            const icon = l.isConsumed ? '🥤' : '☕';
            const styleClass = l.isConsumed ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-800';
            const sat = numOrNull(l.satisfaction) ?? 50;
            const targetTab = l.isConsumed ? 'consumed' : 'brews';
            const satColor = sat >= 70 ? 'text-emerald-600' : (sat <= 30 ? 'text-rose-600' : 'text-amber-600');

            return `
            <div class="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex justify-between items-center cursor-pointer hover:shadow transition" onclick="KD.switchView('archive'); KD.switchArchiveTab?.('${targetTab}');">
                <div class="flex items-center space-x-3 w-3/4">
                    <div class="${styleClass} w-10 h-10 rounded-full flex items-center justify-center text-lg shrink-0">${icon}</div>
                    <div class="truncate w-full">
                        <div class="font-bold text-slate-800 text-sm truncate w-full">${esc(l.title)}</div>
                        <div class="text-[10px] text-slate-500 truncate w-full">${esc(l.subtitle)}</div>
                    </div>
                </div>
                <div class="text-right shrink-0 w-1/4">
                    <div class="text-[10px] text-slate-400 mb-1 whitespace-nowrap">${esc(formatShort(l.date, l.timestamp || l.id))}</div>
                    <div class="text-xs font-bold ${satColor}">${sat}%</div>
                </div>
            </div>`;
        }).join('');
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

        const inactiveCls = 'w-1/3 text-center py-2 text-sm font-bold rounded-md text-slate-500 hover:text-slate-700 hover:bg-slate-300';
        const activeCls = 'w-1/3 text-center py-2 text-sm font-bold rounded-md bg-white shadow text-emerald-700';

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
            const icon = l.isConsumed ? '🥤' : '☕';
            const styleClass = l.isConsumed ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-800';
            const fbKey = l._fbKey || '';
            const likesForPost = fbKey && communityLikes[fbKey] ? communityLikes[fbKey] : {};
            const likeCount = Object.keys(likesForPost).length;
            const iLiked = Boolean(currentUid && likesForPost[currentUid]);
            const commentsForPost = fbKey && communityComments[fbKey] ? communityComments[fbKey] : {};
            const commentCount = Object.values(commentsForPost).filter((v) => v && typeof v === 'object').length;
            const sat = numOrNull(l.satisfaction) ?? 50;
            const satColor = sat >= 70 ? 'text-emerald-600' : (sat <= 30 ? 'text-rose-600' : 'text-amber-600');

            const coffeeLabel = l.coffeeName
                ? `${esc(l.coffeeName)}${l.roasterName ? ' (' + esc(l.roasterName) + ')' : ''}`
                : 'Kávu';
            const actionLabel = l.isConsumed
                ? `si dal(a) ${esc(l.type || 'kávu')}`
                : `připravil(a) ${coffeeLabel}`;
            const subLabel = l.isConsumed ? esc(l.location || '') : esc(l.method || '');
            const safeKey = escJsAttr(fbKey);
            const colType = l.colType === 'consumed' ? 'consumed' : 'brews';

            return `
            <div class="bg-white p-4 rounded-xl shadow-sm border border-slate-100 ${fbKey ? 'cursor-pointer hover:shadow-md transition' : ''}" ${fbKey ? `onclick="KD.openCommunityDetail('${colType}', '${safeKey}')"` : ''}>
                <div class="flex justify-between items-center">
                    <div class="flex items-center space-x-3 w-3/4">
                        <div class="${styleClass} w-10 h-10 rounded-full flex items-center justify-center text-lg shrink-0">${icon}</div>
                        <div class="truncate w-full">
                            <div class="font-bold text-slate-800 text-sm truncate w-full">${esc(l.authorName || 'Neznámý')} <span class="text-[10px] font-normal text-slate-400 ml-1">${actionLabel}</span></div>
                            <div class="text-[10px] text-slate-500 truncate w-full">${subLabel}</div>
                        </div>
                    </div>
                    <div class="text-right shrink-0 w-1/4">
                        <div class="text-[10px] text-slate-400 mb-1 whitespace-nowrap">${esc(formatShort(l.date, l.timestamp || l.id))}</div>
                        <div class="text-xs font-bold ${satColor}">${sat}%</div>
                    </div>
                </div>
                ${isSafePhotoUrl(l.photo) ? `<div class="mt-2"><img src="${esc(l.photo)}" alt="Foto příspěvku" class="w-full max-h-48 object-cover rounded-lg border border-slate-100"></div>` : ''}
                ${l.notes ? `<div class="mt-2 text-xs text-slate-600 italic px-1">"${esc(l.notes)}"</div>` : ''}
                ${fbKey ? `<div class="mt-2 pt-2 border-t border-slate-100 flex justify-between items-center">
                    <span class="text-[11px] text-slate-400 font-medium">Klikni pro detail</span>
                    <div class="flex items-center space-x-2">
                        <span class="flex items-center space-x-1 text-xs font-bold px-2 py-1 rounded-full bg-slate-100 text-slate-500">
                            <span>💬</span><span>${commentCount}</span>
                        </span>
                        <button type="button" onclick="event.stopPropagation(); KD.toggleLike('${safeKey}')" class="flex items-center space-x-1 text-xs font-bold px-2 py-1 rounded-full transition ${iLiked ? 'bg-rose-100 text-rose-600' : 'bg-slate-100 text-slate-400 hover:bg-rose-50 hover:text-rose-400'}">
                            <span>${iLiked ? '❤️' : '🤍'}</span><span>${likeCount > 0 ? likeCount : ''}</span>
                        </button>
                    </div>
                </div>` : ''}
            </div>`;
        };

        pubSection.innerHTML = pubLogs.length
            ? pubLogs.map(renderPost).join('')
            : '<div class="text-center text-slate-500 text-sm p-4 bg-white rounded-xl">Zatím žádné veřejné záznamy.</div>';

        friSection.innerHTML = friLogs.length
            ? friLogs.map(renderPost).join('')
            : '<div class="text-center text-slate-500 text-sm p-4 bg-white rounded-xl">Zatím žádné záznamy od sledovaných.</div>';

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
            resSection.innerHTML = '<div class="text-center text-slate-500 text-sm p-4">Nikdo nenalezen.</div>';
            return;
        }

        resSection.innerHTML = uids.map((uid) => {
            const isF = following.includes(uid);
            const safeUid = escJsAttr(uid);
            return `
            <div class="bg-white p-3 rounded-xl shadow-sm border border-slate-100 flex justify-between items-center">
                <div class="font-bold text-slate-700 truncate pr-2">${esc(allUserProfiles[uid]?.username || 'Neznámý uživatel')}</div>
                <button type="button" onclick="KD.toggleFollow('${safeUid}')" class="shrink-0 px-3 py-1 rounded text-sm font-bold ${isF ? 'bg-slate-200 text-slate-600' : 'bg-emerald-100 text-emerald-700'}">${isF ? 'Zrušit sledování' : 'Sledovat'}</button>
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
            listEl.innerHTML = '<div class="text-xs text-slate-400 text-center py-3">Zatím žádné komentáře. Buďte první!</div>';
            return;
        }

        const safeKey = escJsAttr(fbKey);
        listEl.innerHTML = comments.map((c) => {
            const isOwn = Boolean(currentUid && c.authorUid === currentUid);
            const safeCid = escJsAttr(c._cid);
            const timeLabel = c.date || (c.timestamp ? new Date(c.timestamp).toLocaleString('cs-CZ') : '');
            return `
            <div class="bg-slate-50 rounded-xl p-3 border border-slate-100">
                <div class="flex justify-between items-start gap-2">
                    <div class="min-w-0">
                        <span class="font-bold text-xs text-slate-800">${esc(c.authorName || 'Neznámý')}</span>
                        <span class="text-[10px] text-slate-400 ml-1.5">${esc(timeLabel)}</span>
                    </div>
                    ${isOwn ? `<button type="button" onclick="KD.deleteCommunityComment('${safeKey}', '${safeCid}')" class="text-rose-500 hover:text-rose-700 text-xs px-1.5 py-0.5 rounded bg-rose-50 shrink-0" title="Smazat komentář">🗑️</button>` : ''}
                </div>
                <div class="text-xs text-slate-700 mt-1 whitespace-pre-wrap break-words">${esc(c.text || '')}</div>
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
        const satColor = sat >= 70 ? 'text-emerald-600 bg-emerald-50' : (sat <= 30 ? 'text-rose-600 bg-rose-50' : 'text-amber-600 bg-amber-50');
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
            ? `📍 ${post.location || 'Neznámé místo'}`
            : `☕ ${post.method || 'Neznámá metoda'}`;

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
            const cells = [];
            if (doseIn !== null) cells.push(`<div><span class="text-slate-400">IN:</span> <strong class="text-slate-700">${doseIn} g</strong></div>`);
            if (calcOut !== null) cells.push(`<div><span class="text-slate-400">OUT:</span> <strong class="text-slate-700">${calcOut} g</strong></div>`);
            if (ratio !== null) cells.push(`<div><span class="text-slate-400">Poměr:</span> <strong class="text-slate-700">1:${ratio}</strong></div>`);
            if (post.time) cells.push(`<div><span class="text-slate-400">Čas:</span> <strong class="text-slate-700">${esc(post.time)}</strong></div>`);
            if (post.grind) cells.push(`<div><span class="text-slate-400">Mletí:</span> <strong class="text-slate-700">${esc(post.grind)}</strong></div>`);
            if (waterTemp !== null) cells.push(`<div><span class="text-slate-400">Teplota:</span> <strong class="text-slate-700">${waterTemp} °C</strong></div>`);
            if (cells.length) {
                recipeHtml = `
                <div class="mt-3 bg-slate-50 p-3 rounded-xl border border-slate-100 grid grid-cols-2 gap-2 text-xs">
                    ${cells.join('')}
                </div>`;
            }
        } else if (priceVal !== null) {
            recipeHtml = `
            <div class="mt-3 bg-slate-50 px-3 py-2 rounded-xl border border-slate-100 text-xs text-slate-600">
                💰 Cena: <strong class="text-slate-800">${priceVal} Kč</strong>
            </div>`;
        }

        const photoHtml = isSafePhotoUrl(post.photo)
            ? `<div class="mt-3"><img src="${esc(post.photo)}" alt="Fotografie příspěvku" class="w-full max-h-64 object-cover rounded-xl border border-slate-200"></div>`
            : '';

        const flavorHtml = `
        <div class="mt-3 bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-center justify-between gap-3">
            <div class="space-y-1.5">
                <div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Chuťový profil</div>
                ${profile ? `<div><span class="${esc(profile.style)} border text-[10px] font-bold px-2 py-0.5 rounded shadow-sm inline-block">${esc(profile.icon)} ${esc(profile.name)}</span></div>` : ''}
                <div class="text-[11px] text-slate-600">H:${bVal} • A:${aVal} • S:${sVal} • T:${bdVal}</div>
            </div>
            ${radarHtml ? `<div class="shrink-0">${radarHtml}</div>` : ''}
        </div>`;

        const tryBtnHtml = !isConsumed
            ? `<button type="button" onclick="KD.tryCommunityRecipe()" class="mt-3 w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-2.5 px-4 rounded-xl shadow-sm transition text-sm">☕ Vyzkoušet recept</button>`
            : '';

        contentEl.innerHTML = `
            <div class="flex justify-between items-start gap-2">
                <div class="min-w-0">
                    <div class="text-xs font-bold text-emerald-700">${esc(post.authorName || 'Neznámý')}</div>
                    <h3 class="text-lg font-bold text-slate-800 leading-snug mt-0.5 break-words">${esc(titleText)}</h3>
                    <div class="text-xs text-slate-500 mt-0.5">${esc(subText)}</div>
                </div>
                <div class="text-right shrink-0">
                    <div class="text-xs font-bold px-2.5 py-1 rounded-full ${satColor}">${sat}%</div>
                    <div class="text-[10px] text-slate-400 mt-1">${esc(post.date || formatShort(post.date, post.timestamp || post.id))}</div>
                </div>
            </div>
            ${photoHtml}
            ${recipeHtml}
            ${flavorHtml}
            ${post.notes ? `<div class="mt-3 text-sm text-slate-600 italic bg-amber-50/50 p-3 rounded-xl border border-amber-100">"${esc(post.notes)}"</div>` : ''}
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
