(function () {
    'use strict';

    const KD = (window.KD = window.KD || {});

    const BUILTIN_METHODS = [
        'Hario V60',
        'Chemex',
        'Kalita Wave',
        'Clever Dripper',
        'AeroPress (Inverzní)',
        'French Press',
        'Moka konvička',
        'Espresso',
        'Cold Brew',
        'Džezva'
    ];

    let archiveTab = 'brews';
    let consumedViewMode = 'list';
    let consLat = null;
    let consLon = null;
    let formMap = null;
    let formMarker = null;
    let pendingConsPhoto = null;
    let archiveMaps = {};
    let allCafesMap = null;
    let initialized = false;

    function getState() {
        return KD.state || {};
    }

    function getBrews() {
        return Array.isArray(getState().brews) ? getState().brews : [];
    }

    function getConsumed() {
        return Array.isArray(getState().consumed) ? getState().consumed : [];
    }

    function getCoffees() {
        return Array.isArray(getState().coffees) ? getState().coffees : [];
    }

    function esc(val) {
        if (typeof KD.escapeHtml === 'function') return KD.escapeHtml(val);
        return String(val ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function sanitizeImageSrc(src) {
        if (!src || typeof src !== 'string') return '';
        const trimmed = src.trim();
        if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
            return trimmed;
        }
        if (/^https?:\/\//i.test(trimmed)) {
            return trimmed;
        }
        return '';
    }

    function cleanFirebasePayload(obj) {
        const out = {};
        Object.keys(obj).forEach((k) => {
            if (obj[k] !== undefined) out[k] = obj[k];
        });
        return out;
    }

    function getVisibilityMeta(vis) {
        if (vis === 'public') return { icon: '🌍', label: 'Veřejné' };
        if (vis === 'friends') return { icon: '👥', label: 'Sledovaní' };
        return { icon: '🔒', label: 'Soukromé' };
    }

    function updateSatisfactionVisual(sliderEl, emojiId) {
        if (!sliderEl) return;
        const val = Number(sliderEl.value ?? 50);
        sliderEl.style.accentColor = `hsl(${(val / 100) * 120}, 80%, 45%)`;
        if (emojiId) {
            const emojiEl = document.getElementById(emojiId);
            if (emojiEl) {
                emojiEl.innerText = val < 20 ? '🤢' : val < 40 ? '🙁' : val < 60 ? '😐' : val < 80 ? '🙂' : '😍';
            }
        }
    }

    function setPhotoPreview(previewId, dataUrl) {
        const el = document.getElementById(previewId);
        if (!el) return;
        const safe = sanitizeImageSrc(dataUrl);
        if (!safe) {
            if (el.tagName === 'IMG') {
                el.removeAttribute('src');
            } else {
                el.innerHTML = '';
            }
            el.classList.add('hidden');
            return;
        }
        if (el.tagName === 'IMG') {
            el.src = safe;
            el.classList.remove('hidden');
        } else {
            el.innerHTML = `<img src="${esc(safe)}" alt="Náhled fotografie" class="w-full max-h-40 object-cover rounded-lg border border-slate-200">`;
            el.classList.remove('hidden');
        }
    }

    function destroyArchiveCardMaps() {
        Object.keys(archiveMaps).forEach((key) => {
            try {
                archiveMaps[key].remove();
            } catch (_) {}
        });
        archiveMaps = {};
    }

    function destroyAllCafesMap() {
        if (allCafesMap) {
            try {
                allCafesMap.remove();
            } catch (_) {}
            allCafesMap = null;
        }
    }

    function destroyAllMaps() {
        destroyArchiveCardMaps();
        destroyAllCafesMap();
    }

    KD.destroyAllMaps = destroyAllMaps;

    KD.invalidateConsumedMaps = function () {
        if (formMap) {
            setTimeout(() => {
                try {
                    formMap.invalidateSize();
                } catch (_) {}
            }, 150);
        }
        if (allCafesMap) {
            setTimeout(() => {
                try {
                    allCafesMap.invalidateSize();
                } catch (_) {}
            }, 150);
        }
        Object.values(archiveMaps).forEach((m) => {
            setTimeout(() => {
                try {
                    m.invalidateSize();
                } catch (_) {}
            }, 150);
        });
    };

    // --- RADAR CHART & FLAVOR ANALYSIS ---
    KD.generateRadarChart = function (b, a, s, bd, expectedCoffee) {
        const clamp = (v) => Math.max(0, Math.min(10, Number(v ?? 5) || 0));
        const bv = clamp(b);
        const av = clamp(a);
        const sv = clamp(s);
        const bdv = clamp(bd);

        const ptTop = `50,${50 - bv * 4}`;
        const ptRight = `${50 + av * 4},50`;
        const ptBottom = `50,${50 + sv * 4}`;
        const ptLeft = `${50 - bdv * 4},50`;

        const hasExpected = !!(
            expectedCoffee &&
            expectedCoffee.bitter != null &&
            expectedCoffee.acid != null &&
            expectedCoffee.sweet != null &&
            expectedCoffee.body != null &&
            !isNaN(Number(expectedCoffee.bitter)) &&
            !isNaN(Number(expectedCoffee.acid)) &&
            !isNaN(Number(expectedCoffee.sweet)) &&
            !isNaN(Number(expectedCoffee.body))
        );

        let expectedPolygon = '';
        if (hasExpected) {
            const eb = clamp(expectedCoffee.bitter);
            const ea = clamp(expectedCoffee.acid);
            const es = clamp(expectedCoffee.sweet);
            const ebd = clamp(expectedCoffee.body);
            const eTop = `50,${50 - eb * 4}`;
            const eRight = `${50 + ea * 4},50`;
            const eBottom = `50,${50 + es * 4}`;
            const eLeft = `${50 - ebd * 4},50`;
            expectedPolygon = `<polygon points="${eTop} ${eRight} ${eBottom} ${eLeft}" fill="rgba(100,116,139,0.15)" stroke="#64748b" stroke-width="1.5" stroke-dasharray="3,2"/>`;
        }

        const svg = `<svg viewBox="0 0 100 100" class="w-16 h-16 mx-auto drop-shadow-sm"><line x1="50" y1="10" x2="50" y2="90" stroke="#cbd5e1"/><line x1="10" y1="50" x2="90" y2="50" stroke="#cbd5e1"/><polygon points="50,10 90,50 50,90 10,50" fill="none" stroke="#e2e8f0"/>${expectedPolygon}<polygon points="${ptTop} ${ptRight} ${ptBottom} ${ptLeft}" fill="rgba(245, 158, 11, 0.4)" stroke="#d97706" stroke-width="2"/><text x="50" y="8" font-size="8" text-anchor="middle" fill="#64748b">H</text><text x="96" y="53" font-size="8" text-anchor="middle" fill="#64748b">A</text><text x="50" y="98" font-size="8" text-anchor="middle" fill="#64748b">S</text><text x="4" y="53" font-size="8" text-anchor="middle" fill="#64748b">T</text></svg>`;

        if (!hasExpected) return svg;

        return `<div class="inline-flex flex-col items-end">${svg}<div class="flex items-center gap-2 text-[9px] text-slate-500 mt-1"><span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-sm bg-amber-500/50 border border-amber-600 inline-block"></span>Skutečnost</span><span class="inline-flex items-center gap-1"><span class="w-2.5 border-t-2 border-dashed border-slate-500 inline-block"></span>Očekávaný profil</span></div></div>`;
    };

    KD.analyzeFlavorProfile = function (b, a, s, bd) {
        const bv = Number(b ?? 5);
        const av = Number(a ?? 5);
        const sv = Number(s ?? 5);
        const bdv = Number(bd ?? 5);

        if (bv >= 8 && sv <= 4) return { name: 'Hořký extrém', icon: '⚠️', style: 'bg-rose-100 text-rose-800 border-rose-200' };
        if (bdv <= 3 && av >= 6 && sv <= 4) return { name: 'Vodová podextrakce', icon: '💧', style: 'bg-blue-100 text-blue-800 border-blue-200' };
        if (av >= 8 && sv >= 6 && bdv <= 6) return { name: 'Ovocná bomba', icon: '🍓', style: 'bg-pink-100 text-pink-800 border-pink-200' };
        if (bdv <= 4 && av >= 7 && bv <= 3) return { name: 'Lehký čajový profil', icon: '🍵', style: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
        if (bdv >= 8 && bv >= 6 && av <= 3) return { name: 'Těžké zemité espresso', icon: '🪨', style: 'bg-stone-200 text-stone-800 border-stone-300' };
        if (sv >= 7 && bdv >= 6 && av <= 5) return { name: 'Čokoládové pohlazení', icon: '🍫', style: 'bg-amber-100 text-amber-900 border-amber-300' };
        if (bdv >= 7 && bv >= 5 && sv >= 5) return { name: 'Divoký French Press', icon: '🦁', style: 'bg-orange-100 text-orange-900 border-orange-300' };
        if (sv >= 7 && av >= 5 && bv <= 5) return { name: 'Sladká harmonie', icon: '🍯', style: 'bg-yellow-100 text-yellow-800 border-yellow-300' };
        return { name: 'Vyvážený standard', icon: '⚖️', style: 'bg-slate-100 text-slate-700 border-slate-200' };
    };

    // --- FILTERS ---
    function collectAllMethodNames() {
        const set = new Set(BUILTIN_METHODS);
        if (typeof KD.getAllMethods === 'function') {
            try {
                const allM = KD.getAllMethods();
                if (allM && typeof allM === 'object') {
                    Object.keys(allM).forEach((m) => {
                        if (m) set.add(m);
                    });
                }
            } catch (_) {}
        }
        const custom = getState().customMethods;
        if (Array.isArray(custom)) {
            custom.forEach((m) => {
                if (m && m.name) set.add(m.name);
                else if (typeof m === 'string' && m) set.add(m);
            });
        } else if (custom && typeof custom === 'object') {
            Object.keys(custom).forEach((k) => {
                const val = custom[k];
                if (val && val.name) set.add(val.name);
                else if (k) set.add(k);
            });
        }
        getBrews().forEach((b) => {
            if (b && b.method) set.add(b.method);
        });
        return Array.from(set);
    }

    KD.updateFilters = function () {
        const coffees = getCoffees();
        const uNames = [...new Set(coffees.map((c) => c.name).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'cs'));
        const uRoast = [...new Set(coffees.map((c) => c.roaster).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'cs'));
        const uMethods = collectAllMethodNames();

        const selCoffee = document.getElementById('filterCoffeeName');
        const selRoast = document.getElementById('filterRoaster');
        const selMethod = document.getElementById('filterMethod');

        if (selCoffee) {
            const prev = selCoffee.value || 'all';
            selCoffee.innerHTML = '<option value="all">Všechny kávy</option>' +
                uNames.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
            selCoffee.value = uNames.includes(prev) ? prev : 'all';
        }
        if (selRoast) {
            const prev = selRoast.value || 'all';
            selRoast.innerHTML = '<option value="all">Všechny pražírny</option>' +
                uRoast.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join('');
            selRoast.value = uRoast.includes(prev) ? prev : 'all';
        }
        if (selMethod) {
            const prev = selMethod.value || 'all';
            selMethod.innerHTML = '<option value="all">Všechny metody</option>' +
                uMethods.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('');
            selMethod.value = uMethods.includes(prev) ? prev : 'all';
        }
    };

    // --- BREWS ARCHIVE ---
    KD.repeatBrewById = function (id) {
        const numId = Number(id);
        const brew = getBrews().find((b) => Number(b.id) === numId);
        if (!brew) return;
        if (typeof KD.repeatRecipe === 'function') {
            KD.repeatRecipe(brew);
        }
    };

    KD.renderBrews = function () {
        const list = document.getElementById('logList');
        if (!list) return;
        list.innerHTML = '';

        const mv = document.getElementById('filterMethod')?.value || 'all';
        const wv = parseFloat(document.getElementById('filterWeight')?.value || '');
        const nv = (document.getElementById('filterNotes')?.value || '').toLowerCase();
        const cv = document.getElementById('filterCoffeeName')?.value || 'all';
        const rv = document.getElementById('filterRoaster')?.value || 'all';

        const coffees = getCoffees();
        const brews = getBrews();

        const filtered = brews.filter((l) => {
            const c = coffees.find((x) => Number(x.id) === Number(l.coffeeId)) || {
                name: l.coffeeName || '',
                roaster: l.roasterName || ''
            };
            return (
                (mv === 'all' || l.method === mv) &&
                (isNaN(wv) || Number(l.doseIn) === wv) &&
                (!nv || (l.notes && String(l.notes).toLowerCase().includes(nv))) &&
                (cv === 'all' || c.name === cv) &&
                (rv === 'all' || c.roaster === rv)
            );
        });

        if (!filtered.length) {
            list.innerHTML = '<div class="text-center text-slate-500 mt-8 bg-white p-6 rounded-xl border border-slate-100">Žádné záznamy.</div>';
            return;
        }

        const chunks = filtered.map((l) => {
            const matchedCoffee = coffees.find((x) => Number(x.id) === Number(l.coffeeId));
            const c = matchedCoffee || {
                name: l.coffeeName || 'Neznámá',
                roaster: l.roasterName || '-'
            };
            const bVal = l.bitter ?? 5;
            const aVal = l.acid ?? 5;
            const sVal = l.sweet ?? 5;
            const bdVal = l.body ?? 5;
            const sat = l.satisfaction ?? 50;
            const profile = KD.analyzeFlavorProfile(bVal, aVal, sVal, bdVal);
            const vis = getVisibilityMeta(l.visibility);
            const safePhoto = sanitizeImageSrc(l.photo);

            const targetOutNum = (Number(l.doseIn) || 0) * (Number(l.ratio) || 0);
            const hasActualOut = l.actualOut != null && l.actualOut !== '' && !isNaN(Number(l.actualOut));
            const outDisplay = hasActualOut ? Number(l.actualOut).toFixed(1) : targetOutNum.toFixed(1);
            const dialInBits = [];
            if (l.grind) dialInBits.push(`<div><strong>Mletí:</strong> ${esc(l.grind)}</div>`);
            if (l.waterTemp != null && l.waterTemp !== '' && !isNaN(Number(l.waterTemp))) {
                dialInBits.push(`<div><strong>Teplota:</strong> ${Number(l.waterTemp)} °C</div>`);
            }
            if (hasActualOut && Math.abs(Number(l.actualOut) - targetOutNum) >= 0.5) {
                dialInBits.push(`<div><strong>Cíl OUT:</strong> ${targetOutNum.toFixed(1)} g</div>`);
            }

            return `
            <div class="bg-white p-4 rounded-xl shadow-sm relative border border-slate-100" style="border-left: 5px solid hsl(${(sat / 100) * 120}, 80%, 45%)">
                <div class="flex justify-between items-start mb-2 gap-2">
                    <div class="min-w-0 flex-1">
                        <div class="font-bold text-lg text-slate-800 truncate flex items-center gap-1.5">
                            <span title="${esc(vis.label)}" class="text-sm shrink-0">${vis.icon}</span>
                            <span class="truncate">${esc(c.name)}</span>
                        </div>
                        <div class="text-xs text-slate-500 truncate">${esc(c.roaster)}</div>
                    </div>
                    <div class="flex flex-col items-end gap-1 shrink-0">
                        <span class="bg-slate-100 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded">${esc(l.method)}</span>
                        <span class="${profile.style} border text-[10px] font-bold px-2 py-0.5 rounded shadow-sm whitespace-nowrap">${profile.icon} ${esc(profile.name)}</span>
                    </div>
                </div>
                <div class="text-slate-600 text-sm mt-3 grid grid-cols-2 gap-y-1 gap-x-2 bg-slate-50 p-2 rounded">
                    <div><strong>IN:</strong> ${Number(l.doseIn) || 0} g</div>
                    <div><strong>OUT:</strong> ${outDisplay} g</div>
                    <div><strong>Čas:</strong> ${esc(l.time)}</div>
                    <div><strong>Poměr:</strong> 1:${Number(l.ratio) || 0}</div>
                    ${dialInBits.join('')}
                </div>
                ${safePhoto ? `<div class="mt-2"><img src="${esc(safePhoto)}" alt="Foto přípravy" class="w-full max-h-44 object-cover rounded-lg border border-slate-100"></div>` : ''}
                <div class="mt-3 bg-slate-50 p-2 rounded border border-slate-100 flex items-center justify-between">
                    <div class="w-1/2">
                        <div class="text-[10px] font-bold text-slate-500 uppercase mb-1">Chuťový Profil</div>
                        <div class="text-xs font-bold ${sat >= 70 ? 'text-emerald-600' : sat <= 30 ? 'text-rose-600' : 'text-amber-600'}">${sat}% spokojenost</div>
                    </div>
                    <div class="w-1/2 flex justify-end">${KD.generateRadarChart(bVal, aVal, sVal, bdVal, matchedCoffee)}</div>
                </div>
                ${l.notes ? `<div class="mt-2 text-sm text-slate-600 italic px-1">"${esc(l.notes)}"</div>` : ''}
                <div class="mt-4 flex justify-between items-center text-xs text-slate-400 border-t border-slate-100 pt-2 gap-2">
                    <span class="truncate">${esc(l.date)}</span>
                    <div class="flex gap-1.5 shrink-0">
                        <button onclick="KD.repeatBrewById(${Number(l.id)})" class="text-emerald-700 font-semibold px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 transition">🔁 Zopakovat</button>
                        <button onclick="KD.openEditBrew(${Number(l.id)})" class="text-amber-600 font-semibold px-2 py-1 rounded bg-amber-50 hover:bg-amber-100 transition">✏️ Upravit</button>
                        <button onclick="KD.deleteBrew(${Number(l.id)})" class="text-rose-500 font-semibold px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 transition" title="Smazat">🗑️</button>
                    </div>
                </div>
            </div>`;
        });

        list.innerHTML = chunks.join('');
    };

    // --- EDIT & DELETE BREW ---
    KD.openEditBrew = function (id) {
        const b = getBrews().find((x) => Number(x.id) === Number(id));
        if (!b) return;
        const setVal = (elId, val) => {
            const el = document.getElementById(elId);
            if (el) el.value = val;
        };
        setVal('ebId', b.id);
        setVal('ebDoseIn', b.doseIn ?? '');
        setVal('ebRatio', b.ratio ?? '');
        setVal('ebActualOut', b.actualOut ?? '');
        setVal('ebTime', b.time || '');
        setVal('ebGrind', b.grind || '');
        setVal('ebTemp', b.waterTemp ?? '');
        setVal('ebBitter', b.bitter ?? 5);
        setVal('ebAcid', b.acid ?? 5);
        setVal('ebSweet', b.sweet ?? 5);
        setVal('ebBody', b.body ?? 5);
        setVal('ebSatisfaction', b.satisfaction ?? 50);
        setVal('ebVisibility', b.visibility || 'private');
        setVal('ebNotes', b.notes || '');

        ['ebBitter', 'ebAcid', 'ebSweet', 'ebBody', 'ebSatisfaction'].forEach((sid) => {
            KD.syncSliderReadout?.(sid);
        });
        updateSatisfactionVisual(document.getElementById('ebSatisfaction'));

        document.getElementById('editBrewModal')?.classList.replace('modal-hidden', 'modal-visible');
    };

    KD.saveEditBrew = function () {
        const id = parseInt(document.getElementById('ebId')?.value, 10);
        const brews = getBrews();
        const idx = brews.findIndex((b) => Number(b.id) === id);
        if (idx < 0) return;

        const brew = brews[idx];
        const doseInVal = parseFloat(document.getElementById('ebDoseIn')?.value);
        const ratioVal = parseFloat(document.getElementById('ebRatio')?.value);
        const actualOutRaw = document.getElementById('ebActualOut')?.value;
        const actualOutVal = actualOutRaw !== '' && actualOutRaw != null && !isNaN(parseFloat(actualOutRaw))
            ? parseFloat(actualOutRaw)
            : null;
        const tempRaw = document.getElementById('ebTemp')?.value;
        const tempVal = tempRaw !== '' && tempRaw != null && !isNaN(parseFloat(tempRaw))
            ? parseFloat(tempRaw)
            : null;
        const grindVal = (document.getElementById('ebGrind')?.value || '').trim();
        const timeVal = document.getElementById('ebTime')?.value || '';
        const bitterVal = parseInt(document.getElementById('ebBitter')?.value ?? 5, 10);
        const acidVal = parseInt(document.getElementById('ebAcid')?.value ?? 5, 10);
        const sweetVal = parseInt(document.getElementById('ebSweet')?.value ?? 5, 10);
        const bodyVal = parseInt(document.getElementById('ebBody')?.value ?? 5, 10);
        const satVal = parseInt(document.getElementById('ebSatisfaction')?.value ?? 50, 10);
        const notesVal = document.getElementById('ebNotes')?.value || '';
        const newVis = document.getElementById('ebVisibility')?.value || 'private';

        if (!isNaN(doseInVal)) brew.doseIn = doseInVal;
        if (!isNaN(ratioVal)) brew.ratio = ratioVal;
        brew.actualOut = actualOutVal;
        brew.time = timeVal;
        brew.grind = grindVal || null;
        brew.waterTemp = tempVal;
        brew.bitter = isNaN(bitterVal) ? 5 : bitterVal;
        brew.acid = isNaN(acidVal) ? 5 : acidVal;
        brew.sweet = isNaN(sweetVal) ? 5 : sweetVal;
        brew.body = isNaN(bodyVal) ? 5 : bodyVal;
        brew.satisfaction = isNaN(satVal) ? 50 : satVal;
        brew.notes = notesVal;
        brew.visibility = newVis;

        const db = KD.db;
        const uid = KD.getUid?.();
        const prevKey = brew.firebaseKey;
        const selectedCoffee = getCoffees().find((c) => Number(c.id) === Number(brew.coffeeId));

        if (db && uid) {
            if (newVis === 'private') {
                if (prevKey) {
                    db.ref('community_brews/' + prevKey).remove()
                        .then(() => KD.clearDbError?.())
                        .catch((err) => KD.handleDbError?.('Odebrání z komunity', err));
                    db.ref('community_likes/' + prevKey).remove().catch(() => {});
                    db.ref('community_comments/' + prevKey).remove().catch(() => {});
                    delete brew.firebaseKey;
                }
            } else if (!prevKey) {
                const ref = db.ref('community_brews').push();
                brew.firebaseKey = ref.key;
                const payload = cleanFirebasePayload({
                    ...brew,
                    coffeeName: selectedCoffee ? selectedCoffee.name : (brew.coffeeName || 'Neznámá káva'),
                    roasterName: selectedCoffee ? selectedCoffee.roaster : (brew.roasterName || ''),
                    authorUid: uid,
                    authorName: KD.getCurrentUser?.() || ''
                });
                ref.set(payload)
                    .then(() => KD.clearDbError?.())
                    .catch((err) => KD.handleDbError?.('Sdílení extrakce', err));
            } else {
                const upd = cleanFirebasePayload({
                    doseIn: brew.doseIn,
                    ratio: brew.ratio,
                    actualOut: brew.actualOut,
                    time: brew.time,
                    grind: brew.grind,
                    waterTemp: brew.waterTemp,
                    bitter: brew.bitter,
                    acid: brew.acid,
                    sweet: brew.sweet,
                    body: brew.body,
                    satisfaction: brew.satisfaction,
                    notes: brew.notes,
                    visibility: newVis
                });
                db.ref('community_brews/' + prevKey).update(upd)
                    .then(() => KD.clearDbError?.())
                    .catch((err) => KD.handleDbError?.('Aktualizace komunitního záznamu', err));
            }
        } else if (newVis === 'private' && prevKey) {
            delete brew.firebaseKey;
        }

        KD.saveDb?.('brews');
        document.getElementById('editBrewModal')?.classList.replace('modal-visible', 'modal-hidden');
        KD.renderBrews();
        KD.notifyChange?.();
        KD.showToast?.('Extrakce byla upravena.', 'success');
    };

    KD.deleteBrew = function (id) {
        if (!confirm('Smazat tento záznam?')) return;
        const brews = getBrews();
        const idx = brews.findIndex((b) => Number(b.id) === Number(id));
        if (idx < 0) return;

        const fbKey = brews[idx].firebaseKey;
        if (fbKey && KD.db) {
            KD.db.ref('community_brews/' + fbKey).remove().catch((err) => KD.handleDbError?.('Smazání z komunity', err));
            KD.db.ref('community_likes/' + fbKey).remove().catch(() => {});
            KD.db.ref('community_comments/' + fbKey).remove().catch(() => {});
        }
        brews.splice(idx, 1);
        KD.saveDb?.('brews');
        KD.renderBrews();
        KD.notifyChange?.();
        KD.showToast?.('Záznam smazán.', 'info');
    };

    // --- ARCHIVE TABS ---
    KD.switchArchiveTab = function (tab) {
        archiveTab = tab === 'consumed' ? 'consumed' : 'brews';
        const btnBrews = document.getElementById('tabArchiveBrews');
        const btnCons = document.getElementById('tabArchiveConsumed');
        const secBrews = document.getElementById('archiveBrewsSection');
        const secCons = document.getElementById('archiveConsumedSection');
        if (!btnBrews || !btnCons || !secBrews || !secCons) return;

        if (archiveTab === 'brews') {
            destroyAllMaps();
            secBrews.classList.remove('hidden');
            secCons.classList.add('hidden');
            btnBrews.className = 'w-1/2 text-center py-2 text-sm font-bold rounded-md bg-white shadow text-amber-700';
            btnCons.className = 'w-1/2 text-center py-2 text-sm font-bold rounded-md text-slate-500 hover:text-slate-700 hover:bg-slate-300';
        } else {
            secCons.classList.remove('hidden');
            secBrews.classList.add('hidden');
            btnCons.className = 'w-1/2 text-center py-2 text-sm font-bold rounded-md bg-white shadow text-amber-700';
            btnBrews.className = 'w-1/2 text-center py-2 text-sm font-bold rounded-md text-slate-500 hover:text-slate-700 hover:bg-slate-300';
            KD.renderConsumed();
        }
    };

    // --- CONSUMED ARCHIVE, FILTERING & MAPS ---
    function getFilteredConsumed() {
        const q = (document.getElementById('consumedSearchInput')?.value || '').trim().toLowerCase();
        const minSatRaw = document.getElementById('consumedMinSatFilter')?.value || 'all';
        const minSat = minSatRaw !== 'all' && minSatRaw !== '' ? parseInt(minSatRaw, 10) : null;

        return getConsumed().filter((l) => {
            const sat = l.satisfaction ?? 50;
            if (minSat !== null && !isNaN(minSat) && sat < minSat) return false;
            if (q) {
                const hay = `${l.type || ''} ${l.location || ''} ${l.notes || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }

    function updateConsumedViewToggleButtons() {
        const btnList = document.getElementById('btnConsumedViewList');
        const btnMap = document.getElementById('btnConsumedViewMap');
        const listEl = document.getElementById('consumedLogList');
        const mapEl = document.getElementById('allCafesMapContainer');

        const activeCls = 'w-1/2 py-1.5 text-xs font-bold rounded-md bg-white shadow text-blue-700';
        const idleCls = 'w-1/2 py-1.5 text-xs font-bold rounded-md text-slate-500 hover:text-slate-700';

        if (consumedViewMode === 'map') {
            if (btnList) btnList.className = idleCls;
            if (btnMap) btnMap.className = activeCls;
            listEl?.classList.add('hidden');
            mapEl?.classList.remove('hidden');
        } else {
            if (btnList) btnList.className = activeCls;
            if (btnMap) btnMap.className = idleCls;
            listEl?.classList.remove('hidden');
            mapEl?.classList.add('hidden');
        }
    }

    function setConsumedViewMode(mode) {
        consumedViewMode = mode === 'map' ? 'map' : 'list';
        KD.renderConsumed();
    }

    KD.setConsumedView = setConsumedViewMode;

    function renderAllCafesMap(items) {
        destroyAllMaps();
        const mapEl = document.getElementById('allCafesMapContainer');
        if (!mapEl || typeof L === 'undefined') return;

        const geoItems = items.filter((l) => (
            typeof l.lat === 'number' &&
            typeof l.lon === 'number' &&
            !isNaN(l.lat) &&
            !isNaN(l.lon)
        ));

        allCafesMap = L.map('allCafesMapContainer').setView([49.8175, 15.473], 7);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap'
        }).addTo(allCafesMap);

        if (geoItems.length > 0) {
            const bounds = [];
            geoItems.forEach((l) => {
                const sat = Number(l.satisfaction ?? 50);
                const strokeColor = sat >= 70 ? '#047857' : sat <= 30 ? '#be123c' : '#b45309';
                const fillColor = sat >= 70 ? '#10b981' : sat <= 30 ? '#f43f5e' : '#f59e0b';
                const priceLine = l.price != null && l.price !== '' && !isNaN(Number(l.price))
                    ? `<div><strong>Cena:</strong> ${Number(l.price)} Kč</div>`
                    : '';
                const popupHtml = `
                    <div class="text-xs leading-snug min-w-[140px]">
                        <div class="font-bold text-slate-800">${esc(l.type || 'Káva')}</div>
                        <div class="text-slate-600 mb-1">📍 ${esc(l.location || 'Neznámé místo')}</div>
                        <div><strong>Spokojenost:</strong> ${sat}%</div>
                        ${priceLine}
                        <div class="text-[10px] text-slate-400 mt-1">${esc(l.date || '')}</div>
                    </div>`;
                L.circleMarker([l.lat, l.lon], {
                    radius: 9,
                    color: strokeColor,
                    fillColor: fillColor,
                    fillOpacity: 0.85,
                    weight: 2
                })
                    .bindPopup(popupHtml)
                    .addTo(allCafesMap);
                bounds.push([l.lat, l.lon]);
            });

            if (bounds.length === 1) {
                allCafesMap.setView(bounds[0], 15);
            } else {
                allCafesMap.fitBounds(bounds, { padding: [30, 30], maxZoom: 16 });
            }
        }

        setTimeout(() => {
            try {
                allCafesMap?.invalidateSize();
            } catch (_) {}
        }, 180);
    }

    KD.toggleMap = function (id, lat, lon) {
        const mapDiv = document.getElementById(`archiveMap-${id}`);
        if (!mapDiv) return;
        if (mapDiv.classList.contains('hidden')) {
            mapDiv.classList.remove('hidden');
            if (!archiveMaps[id] && typeof L !== 'undefined') {
                archiveMaps[id] = L.map(`archiveMap-${id}`).setView([lat, lon], 16);
                L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                    attribution: '© OpenStreetMap'
                }).addTo(archiveMaps[id]);
                L.marker([lat, lon]).addTo(archiveMaps[id]);
            }
            setTimeout(() => {
                try {
                    archiveMaps[id]?.invalidateSize();
                } catch (_) {}
            }, 200);
        } else {
            mapDiv.classList.add('hidden');
        }
    };

    KD.renderConsumed = function () {
        updateConsumedViewToggleButtons();
        const filtered = getFilteredConsumed();

        if (consumedViewMode === 'map') {
            renderAllCafesMap(filtered);
            return;
        }

        destroyAllMaps();
        const list = document.getElementById('consumedLogList');
        if (!list) return;
        list.innerHTML = '';

        if (!getConsumed().length) {
            list.innerHTML = '<div class="text-center text-slate-500 mt-8 bg-white p-6 rounded-xl border border-slate-100">Žádné záznamy o kávě z venku.</div>';
            return;
        }
        if (!filtered.length) {
            list.innerHTML = '<div class="text-center text-slate-500 mt-8 bg-white p-6 rounded-xl border border-slate-100">Žádné záznamy neodpovídají filtru.</div>';
            return;
        }

        const chunks = filtered.map((l) => {
            const bVal = l.bitter ?? 5;
            const aVal = l.acid ?? 5;
            const sVal = l.sweet ?? 5;
            const bdVal = l.body ?? 5;
            const sat = l.satisfaction ?? 50;
            const profile = KD.analyzeFlavorProfile(bVal, aVal, sVal, bdVal);
            const vis = getVisibilityMeta(l.visibility);
            const safePhoto = sanitizeImageSrc(l.photo);
            const hasCoords = typeof l.lat === 'number' && typeof l.lon === 'number' && !isNaN(l.lat) && !isNaN(l.lon);
            const hasPrice = l.price != null && l.price !== '' && !isNaN(Number(l.price));

            return `
            <div class="bg-white p-4 rounded-xl shadow-sm relative border border-slate-100" style="border-left: 5px solid hsl(${(sat / 100) * 120}, 80%, 45%)">
                <div class="flex justify-between items-start mb-2 gap-2">
                    <div class="min-w-0 flex-1">
                        <div class="font-bold text-lg text-slate-800 truncate flex items-center gap-1.5">
                            <span title="${esc(vis.label)}" class="text-sm shrink-0">${vis.icon}</span>
                            <span class="truncate">${esc(l.type)}</span>
                        </div>
                        <div class="text-xs text-blue-600 truncate mt-1"><span class="mr-1">📍</span>${esc(l.location)}</div>
                    </div>
                    <div class="flex flex-col items-end gap-1 shrink-0">
                        <span class="${profile.style} border text-[10px] font-bold px-2 py-0.5 rounded shadow-sm whitespace-nowrap">${profile.icon} ${esc(profile.name)}</span>
                        ${hasPrice ? `<span class="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded whitespace-nowrap">💰 ${Number(l.price)} Kč</span>` : ''}
                    </div>
                </div>
                ${hasCoords ? `<button onclick="KD.toggleMap(${Number(l.id)}, ${Number(l.lat)}, ${Number(l.lon)})" class="text-[10px] bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded text-slate-600 mb-2 font-semibold">Zobrazit na mapě</button><div id="archiveMap-${Number(l.id)}" class="w-full h-32 rounded mb-2 hidden z-0 relative border border-slate-200"></div>` : ''}
                ${safePhoto ? `<div class="mt-2"><img src="${esc(safePhoto)}" alt="Foto kávy venku" class="w-full max-h-44 object-cover rounded-lg border border-slate-100"></div>` : ''}
                <div class="mt-3 bg-slate-50 p-2 rounded border border-slate-100 flex items-center justify-between">
                    <div class="w-1/2">
                        <div class="text-[10px] font-bold text-slate-500 uppercase mb-1">Chuťový Profil</div>
                        <div class="text-xs font-bold ${sat >= 70 ? 'text-emerald-600' : sat <= 30 ? 'text-rose-600' : 'text-amber-600'}">${sat}% spokojenost</div>
                    </div>
                    <div class="w-1/2 flex justify-end">${KD.generateRadarChart(bVal, aVal, sVal, bdVal)}</div>
                </div>
                ${l.notes ? `<div class="mt-2 text-sm text-slate-600 italic px-1">"${esc(l.notes)}"</div>` : ''}
                <div class="mt-4 flex justify-between items-center text-xs text-slate-400 border-t border-slate-100 pt-2 gap-2">
                    <span class="truncate">${esc(l.date)}</span>
                    <div class="flex gap-2 shrink-0">
                        <button onclick="KD.openEditConsumed(${Number(l.id)})" class="text-blue-600 font-semibold px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 transition">✏️ Upravit</button>
                        <button onclick="KD.deleteConsumed(${Number(l.id)})" class="text-rose-500 font-semibold px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 transition" title="Smazat">🗑️</button>
                    </div>
                </div>
            </div>`;
        });

        list.innerHTML = chunks.join('');
    };

    // --- EDIT & DELETE CONSUMED ---
    KD.openEditConsumed = function (id) {
        const c = getConsumed().find((x) => Number(x.id) === Number(id));
        if (!c) return;
        const setVal = (elId, val) => {
            const el = document.getElementById(elId);
            if (el) el.value = val;
        };
        setVal('econsId', c.id);
        setVal('econsType', c.type || '');
        setVal('econsLocation', c.location || '');
        setVal('econsPrice', c.price ?? '');
        setVal('econsBitter', c.bitter ?? 5);
        setVal('econsAcid', c.acid ?? 5);
        setVal('econsSweet', c.sweet ?? 5);
        setVal('econsBody', c.body ?? 5);
        setVal('econsSatisfaction', c.satisfaction ?? 50);
        setVal('econsVisibility', c.visibility || 'private');
        setVal('econsNotes', c.notes || '');

        ['econsBitter', 'econsAcid', 'econsSweet', 'econsBody', 'econsSatisfaction'].forEach((sid) => {
            KD.syncSliderReadout?.(sid);
        });
        updateSatisfactionVisual(document.getElementById('econsSatisfaction'));

        document.getElementById('editConsumedModal')?.classList.replace('modal-hidden', 'modal-visible');
    };

    KD.saveEditConsumed = function () {
        const id = parseInt(document.getElementById('econsId')?.value, 10);
        const consumed = getConsumed();
        const idx = consumed.findIndex((c) => Number(c.id) === id);
        if (idx < 0) return;

        const item = consumed[idx];
        const priceRaw = document.getElementById('econsPrice')?.value;
        const priceVal = priceRaw !== '' && priceRaw != null && !isNaN(parseFloat(priceRaw))
            ? parseFloat(priceRaw)
            : null;
        const bitterVal = parseInt(document.getElementById('econsBitter')?.value ?? 5, 10);
        const acidVal = parseInt(document.getElementById('econsAcid')?.value ?? 5, 10);
        const sweetVal = parseInt(document.getElementById('econsSweet')?.value ?? 5, 10);
        const bodyVal = parseInt(document.getElementById('econsBody')?.value ?? 5, 10);
        const satVal = parseInt(document.getElementById('econsSatisfaction')?.value ?? 50, 10);
        const newVis = document.getElementById('econsVisibility')?.value || 'private';

        item.type = (document.getElementById('econsType')?.value || '').trim() || 'Espresso';
        item.location = (document.getElementById('econsLocation')?.value || '').trim() || 'Neznámé místo';
        item.price = priceVal;
        item.bitter = isNaN(bitterVal) ? 5 : bitterVal;
        item.acid = isNaN(acidVal) ? 5 : acidVal;
        item.sweet = isNaN(sweetVal) ? 5 : sweetVal;
        item.body = isNaN(bodyVal) ? 5 : bodyVal;
        item.satisfaction = isNaN(satVal) ? 50 : satVal;
        item.notes = document.getElementById('econsNotes')?.value || '';
        item.visibility = newVis;

        const db = KD.db;
        const uid = KD.getUid?.();
        const prevKey = item.firebaseKey;

        if (db && uid) {
            if (newVis === 'private') {
                if (prevKey) {
                    db.ref('community_consumed/' + prevKey).remove()
                        .then(() => KD.clearDbError?.())
                        .catch((err) => KD.handleDbError?.('Odebrání z komunity', err));
                    db.ref('community_likes/' + prevKey).remove().catch(() => {});
                    db.ref('community_comments/' + prevKey).remove().catch(() => {});
                    delete item.firebaseKey;
                }
            } else if (!prevKey) {
                const ref = db.ref('community_consumed').push();
                item.firebaseKey = ref.key;
                const payload = cleanFirebasePayload({
                    ...item,
                    authorUid: uid,
                    authorName: KD.getCurrentUser?.() || ''
                });
                ref.set(payload)
                    .then(() => KD.clearDbError?.())
                    .catch((err) => KD.handleDbError?.('Sdílení kávy venku', err));
            } else {
                const upd = cleanFirebasePayload({
                    type: item.type,
                    location: item.location,
                    price: item.price,
                    bitter: item.bitter,
                    acid: item.acid,
                    sweet: item.sweet,
                    body: item.body,
                    satisfaction: item.satisfaction,
                    notes: item.notes,
                    visibility: newVis
                });
                db.ref('community_consumed/' + prevKey).update(upd)
                    .then(() => KD.clearDbError?.())
                    .catch((err) => KD.handleDbError?.('Aktualizace komunitního záznamu', err));
            }
        } else if (newVis === 'private' && prevKey) {
            delete item.firebaseKey;
        }

        KD.saveDb?.('consumed');
        document.getElementById('editConsumedModal')?.classList.replace('modal-visible', 'modal-hidden');
        KD.renderConsumed();
        KD.notifyChange?.();
        KD.showToast?.('Záznam byl upraven.', 'success');
    };

    KD.deleteConsumed = function (id) {
        if (!confirm('Smazat tento záznam?')) return;
        const consumed = getConsumed();
        const idx = consumed.findIndex((c) => Number(c.id) === Number(id));
        if (idx < 0) return;

        const fbKey = consumed[idx].firebaseKey;
        if (fbKey && KD.db) {
            KD.db.ref('community_consumed/' + fbKey).remove().catch((err) => KD.handleDbError?.('Smazání z komunity', err));
            KD.db.ref('community_likes/' + fbKey).remove().catch(() => {});
            KD.db.ref('community_comments/' + fbKey).remove().catch(() => {});
        }
        consumed.splice(idx, 1);
        KD.saveDb?.('consumed');
        KD.renderConsumed();
        KD.notifyChange?.();
        KD.showToast?.('Záznam smazán.', 'info');
    };

    // --- KÁVA VENKU FORM + GEOLOCATION ---
    function reverseGeocodeToInput(lat, lon, inputEl, onDone) {
        fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`)
            .then((res) => res.json())
            .then((data) => {
                if (data && data.address && inputEl) {
                    const place = data.address.amenity || data.address.cafe || data.address.restaurant;
                    const road = data.address.road;
                    const city = data.address.city || data.address.town || data.address.village;
                    const parts = [];
                    if (place) parts.push(place);
                    if (road) parts.push(road);
                    if (city) parts.push(city);
                    inputEl.value = parts.length > 0 ? parts.join(', ') : (data.display_name || '');
                }
                if (typeof onDone === 'function') onDone(true);
            })
            .catch(() => {
                if (typeof onDone === 'function') onDone(false);
            });
    }

    function handleFindLocationClick() {
        const btn = document.getElementById('btnFindLocation');
        const input = document.getElementById('consumedLocation');
        const mapDiv = document.getElementById('mapPreview');
        if (!navigator.geolocation) {
            if (typeof KD.showToast === 'function') KD.showToast('Geolokace není podporována vaším prohlížečem.', 'error');
            else alert('Geolokace není podporována vaším prohlížečem.');
            return;
        }
        if (btn) btn.innerText = '⌛';
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const lat = pos.coords.latitude;
                const lon = pos.coords.longitude;
                consLat = lat;
                consLon = lon;

                if (mapDiv && typeof L !== 'undefined') {
                    mapDiv.classList.remove('hidden');
                    if (!formMap) {
                        formMap = L.map('mapPreview').setView([lat, lon], 16);
                        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                            attribution: '© OpenStreetMap'
                        }).addTo(formMap);
                        formMarker = L.marker([lat, lon], { draggable: true }).addTo(formMap);
                        formMarker.on('dragend', (ev) => {
                            const newPos = ev.target.getLatLng();
                            consLat = newPos.lat;
                            consLon = newPos.lng;
                            reverseGeocodeToInput(consLat, consLon, input);
                        });
                    } else {
                        formMap.setView([lat, lon], 16);
                        formMarker?.setLatLng([lat, lon]);
                    }
                    setTimeout(() => {
                        try {
                            formMap?.invalidateSize();
                        } catch (_) {}
                    }, 200);
                }

                reverseGeocodeToInput(lat, lon, input, (ok) => {
                    if (btn) btn.innerText = '📍';
                    if (!ok && input) {
                        input.value = `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
                    }
                });
            },
            () => {
                if (btn) btn.innerText = '📍';
                if (typeof KD.showToast === 'function') KD.showToast('Nelze zjistit polohu. Zkontrolujte oprávnění.', 'error');
                else alert('Nelze zjistit polohu. Zkontrolujte oprávnění.');
            }
        );
    }

    function handleSaveConsumed() {
        const now = Date.now();
        const priceRaw = document.getElementById('consPrice')?.value;
        const priceVal = priceRaw !== '' && priceRaw != null && !isNaN(parseFloat(priceRaw))
            ? parseFloat(priceRaw)
            : null;
        const vis = document.getElementById('consVisibility')?.value || 'private';

        const consData = cleanFirebasePayload({
            id: now,
            timestamp: now,
            date: new Date(now).toLocaleString('cs-CZ'),
            type: document.getElementById('consumedType')?.value || 'Espresso',
            location: (document.getElementById('consumedLocation')?.value || '').trim() || 'Neznámé místo',
            lat: consLat,
            lon: consLon,
            price: priceVal,
            bitter: parseInt(document.getElementById('consBitter')?.value ?? 5, 10),
            acid: parseInt(document.getElementById('consAcid')?.value ?? 5, 10),
            sweet: parseInt(document.getElementById('consSweet')?.value ?? 5, 10),
            body: parseInt(document.getElementById('consBody')?.value ?? 5, 10),
            satisfaction: parseInt(document.getElementById('consSatisfaction')?.value ?? 50, 10),
            notes: document.getElementById('consNotes')?.value || '',
            photo: pendingConsPhoto || null,
            visibility: vis
        });

        const db = KD.db;
        const uid = KD.getUid?.();
        if (vis !== 'private' && db && uid) {
            const ref = db.ref('community_consumed').push();
            consData.firebaseKey = ref.key;
            ref.set(cleanFirebasePayload({
                ...consData,
                authorUid: uid,
                authorName: KD.getCurrentUser?.() || ''
            }))
                .then(() => KD.clearDbError?.())
                .catch((err) => KD.handleDbError?.('Sdílení kávy venku', err));
        }

        if (!Array.isArray(getState().consumed)) {
            KD.state.consumed = [];
        }
        KD.state.consumed.unshift(consData);
        KD.saveDb?.('consumed');

        // Reset form
        const resetVal = (elId, val) => {
            const el = document.getElementById(elId);
            if (el) el.value = val;
        };
        resetVal('consumedLocation', '');
        resetVal('consPrice', '');
        resetVal('consNotes', '');
        resetVal('consBitter', 5);
        resetVal('consAcid', 5);
        resetVal('consSweet', 5);
        resetVal('consBody', 5);
        resetVal('consSatisfaction', 50);
        resetVal('consVisibility', 'private');

        ['consBitter', 'consAcid', 'consSweet', 'consBody', 'consSatisfaction'].forEach((sid) => {
            KD.syncSliderReadout?.(sid);
        });
        updateSatisfactionVisual(document.getElementById('consSatisfaction'), 'consEmoji');

        const photoInput = document.getElementById('consPhotoInput');
        if (photoInput) photoInput.value = '';
        pendingConsPhoto = null;
        setPhotoPreview('consPhotoPreview', '');

        consLat = null;
        consLon = null;
        document.getElementById('mapPreview')?.classList.add('hidden');

        KD.notifyChange?.();
        KD.switchView?.('archive');
        KD.switchArchiveTab('consumed');
        KD.showToast?.('Záznam kávy venku uložen.', 'success');
    }

    // --- INIT ---
    KD.initArchive = function () {
        if (initialized) return;
        initialized = true;

        // Bind slider readouts for Consumed form and Edit modals
        if (typeof KD.bindSliderReadout === 'function') {
            KD.bindSliderReadout('consBitter', 'valConsBitter');
            KD.bindSliderReadout('consAcid', 'valConsAcid');
            KD.bindSliderReadout('consSweet', 'valConsSweet');
            KD.bindSliderReadout('consBody', 'valConsBody');
            KD.bindSliderReadout('consSatisfaction', 'valConsSatisfaction', '%');

            KD.bindSliderReadout('ebBitter', 'valEbBitter');
            KD.bindSliderReadout('ebAcid', 'valEbAcid');
            KD.bindSliderReadout('ebSweet', 'valEbSweet');
            KD.bindSliderReadout('ebBody', 'valEbBody');
            KD.bindSliderReadout('ebSatisfaction', 'valEbSatisfaction', '%');

            KD.bindSliderReadout('econsBitter', 'valEconsBitter');
            KD.bindSliderReadout('econsAcid', 'valEconsAcid');
            KD.bindSliderReadout('econsSweet', 'valEconsSweet');
            KD.bindSliderReadout('econsBody', 'valEconsBody');
            KD.bindSliderReadout('econsSatisfaction', 'valEconsSatisfaction', '%');
        }

        const consSat = document.getElementById('consSatisfaction');
        if (consSat) {
            consSat.addEventListener('input', (e) => updateSatisfactionVisual(e.target, 'consEmoji'));
            updateSatisfactionVisual(consSat, 'consEmoji');
        }

        const ebSat = document.getElementById('ebSatisfaction');
        if (ebSat) {
            ebSat.addEventListener('input', (e) => updateSatisfactionVisual(e.target));
        }

        const econsSat = document.getElementById('econsSatisfaction');
        if (econsSat) {
            econsSat.addEventListener('input', (e) => updateSatisfactionVisual(e.target));
        }

        // Consumed photo upload
        const consPhotoInput = document.getElementById('consPhotoInput');
        if (consPhotoInput) {
            consPhotoInput.addEventListener('change', (e) => {
                const file = e.target.files && e.target.files[0];
                if (!file) {
                    pendingConsPhoto = null;
                    setPhotoPreview('consPhotoPreview', '');
                    return;
                }
                if (typeof KD.compressImage === 'function') {
                    KD.compressImage(file, 640, 0.72)
                        .then((dataUrl) => {
                            pendingConsPhoto = dataUrl;
                            setPhotoPreview('consPhotoPreview', dataUrl);
                        })
                        .catch(() => {
                            KD.showToast?.('Nepodařilo se zpracovat fotografii.', 'error');
                        });
                }
            });
        }

        document.getElementById('btnFindLocation')?.addEventListener('click', handleFindLocationClick);
        document.getElementById('saveConsumedBtn')?.addEventListener('click', handleSaveConsumed);

        // Brew filters
        document.getElementById('toggleFilterBtn')?.addEventListener('click', () => {
            document.getElementById('filterPanel')?.classList.toggle('filter-expanded');
            document.getElementById('filterIcon')?.classList.toggle('rotate-180');
        });

        document.getElementById('clearFiltersBtn')?.addEventListener('click', () => {
            const set = (id, val) => {
                const el = document.getElementById(id);
                if (el) el.value = val;
            };
            set('filterCoffeeName', 'all');
            set('filterRoaster', 'all');
            set('filterMethod', 'all');
            set('filterWeight', '');
            set('filterNotes', '');
            KD.renderBrews();
        });

        ['filterCoffeeName', 'filterRoaster', 'filterMethod', 'filterWeight', 'filterNotes'].forEach((id) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.addEventListener('input', () => KD.renderBrews());
            el.addEventListener('change', () => KD.renderBrews());
        });

        // Consumed filters & view toggle
        ['consumedSearchInput', 'consumedMinSatFilter'].forEach((id) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.addEventListener('input', () => KD.renderConsumed());
            el.addEventListener('change', () => KD.renderConsumed());
        });

        document.getElementById('btnConsumedViewList')?.addEventListener('click', () => setConsumedViewMode('list'));
        document.getElementById('btnConsumedViewMap')?.addEventListener('click', () => setConsumedViewMode('map'));

        KD.updateFilters();
    };
})();
