(function (KD) {
    'use strict';

    const kbProfiles = {
        'Etiopie': {
            bitter: 3,
            acid: 9,
            sweet: 7,
            body: 5,
            notes: 'Typické tóny: jasmín, bergamot, citrusy'
        },
        'Brazílie': {
            bitter: 5,
            acid: 3,
            sweet: 8,
            body: 8,
            notes: 'Typické tóny: čokoláda, ořechy, karamel'
        },
        'Keňa': {
            bitter: 4,
            acid: 10,
            sweet: 6,
            body: 6,
            notes: 'Typické tóny: černý rybíz, grapefruit, výrazná acidita'
        },
        'Kolumbie': {
            bitter: 4,
            acid: 7,
            sweet: 8,
            body: 7,
            notes: 'Typické tóny: červené jablko, lískový oříšek, mléčná čokoláda'
        },
        'Kostarika': {
            bitter: 3,
            acid: 7,
            sweet: 9,
            body: 6,
            notes: 'Typické tóny: med, tropické ovoce, třtinový cukr'
        },
        'Guatemala': {
            bitter: 5,
            acid: 6,
            sweet: 8,
            body: 8,
            notes: 'Typické tóny: hořká čokoláda, peckové ovoce, kakao'
        }
    };

    let pendingCoffeePhoto = null;
    let beansInitialized = false;

    function esc(val) {
        return KD.escapeHtml ? KD.escapeHtml(val) : String(val ?? '');
    }

    function getCoffees() {
        return Array.isArray(KD.state?.coffees) ? KD.state.coffees : [];
    }

    function getRoasters() {
        return Array.isArray(KD.state?.roasters) ? KD.state.roasters : [];
    }

    function parseOptionalNumber(raw, allowZero) {
        if (raw === null || raw === undefined) return null;
        const trimmed = String(raw).trim();
        if (!trimmed) return null;
        const num = parseFloat(trimmed);
        if (!Number.isFinite(num)) return null;
        if (allowZero ? num < 0 : num <= 0) return null;
        return num;
    }

    function formatAmount(val) {
        const num = Number(val);
        if (!Number.isFinite(num)) return '0';
        return Number.isInteger(num) ? String(num) : num.toFixed(1).replace(/\.0$/, '');
    }

    function getFreshnessInfo(roastDate) {
        if (!roastDate || typeof roastDate !== 'string') return null;
        const parsed = Date.parse(roastDate);
        if (Number.isNaN(parsed)) return null;
        const days = Math.floor((Date.now() - parsed) / 86400000);
        if (days < 0) {
            return {
                label: `Praženo za ${Math.abs(days)} d`,
                badgeClass: 'kd-pill kd-pill-accent'
            };
        }
        if (days >= 5 && days <= 30) {
            return {
                label: `${days} dní od pražení`,
                badgeClass: 'kd-pill kd-pill-botanical'
            };
        }
        if (days < 5 || days <= 60) {
            return {
                label: `${days} dní od pražení`,
                badgeClass: 'kd-pill kd-pill-accent'
            };
        }
        return {
            label: `${days} dní od pražení`,
            badgeClass: 'kd-pill kd-pill-muted'
        };
    }

    function toggleAddCoffeeForm(force) {
        const card = document.getElementById('addCoffeeFormCard');
        if (!card) return;
        const show = typeof force === 'boolean' ? force : card.classList.contains('hidden');
        card.classList.toggle('hidden', !show);
        if (show) {
            document.getElementById('newCoffeeName')?.focus();
        }
    }

    function toggleAddRoasterForm(force) {
        const card = document.getElementById('addRoasterFormCard');
        if (!card) return;
        const show = typeof force === 'boolean' ? force : card.classList.contains('hidden');
        card.classList.toggle('hidden', !show);
        if (show) {
            document.getElementById('newRoasterName')?.focus();
        }
    }

    function setPhotoPreview(previewEl, dataUrl) {
        if (!previewEl) return;
        const safeUrl = dataUrl && String(dataUrl).startsWith('data:image/') ? dataUrl : null;
        if (safeUrl) {
            if (previewEl.tagName === 'IMG') {
                previewEl.src = safeUrl;
                previewEl.classList.remove('hidden');
            } else {
                previewEl.innerHTML = `<img src="${esc(safeUrl)}" alt="Náhled zrna" class="w-full h-36 object-cover rounded-lg border border-slate-200">`;
                previewEl.classList.remove('hidden');
            }
        } else if (previewEl.tagName === 'IMG') {
            previewEl.removeAttribute('src');
            previewEl.classList.add('hidden');
        } else {
            previewEl.innerHTML = '';
            previewEl.classList.add('hidden');
        }
    }

    function ensureOriginPresetOptions() {
        const select = document.getElementById('originPreset');
        if (!select) return;
        const existing = new Set(Array.from(select.options).map(o => o.value));
        Object.keys(kbProfiles).forEach(origin => {
            if (!existing.has(origin)) {
                const opt = document.createElement('option');
                opt.value = origin;
                opt.textContent = origin;
                select.appendChild(opt);
            }
        });
    }

    function bindBeanSliders() {
        const pairs = [
            ['cBitter', 'valCBitter'],
            ['cAcid', 'valCAcid'],
            ['cSweet', 'valCSweet'],
            ['cBody', 'valCBody'],
            ['ecBitter', 'valEcBitter'],
            ['ecAcid', 'valEcAcid'],
            ['ecSweet', 'valEcSweet'],
            ['ecBody', 'valEcBody']
        ];
        pairs.forEach(([sliderId, readoutId]) => {
            KD.bindSliderReadout?.(sliderId, readoutId);
        });
    }

    function syncCreateSliders() {
        ['cBitter', 'cAcid', 'cSweet', 'cBody'].forEach(id => {
            KD.syncSliderReadout?.(id);
        });
    }

    function syncEditSliders() {
        ['ecBitter', 'ecAcid', 'ecSweet', 'ecBody'].forEach(id => {
            KD.syncSliderReadout?.(id);
        });
    }

    function handleOriginPresetChange(e) {
        const profile = kbProfiles[e.target.value];
        if (!profile) return;
        const nameEl = document.getElementById('newCoffeeName');
        const bitterEl = document.getElementById('cBitter');
        const acidEl = document.getElementById('cAcid');
        const sweetEl = document.getElementById('cSweet');
        const bodyEl = document.getElementById('cBody');
        const notesEl = document.getElementById('cNotes');

        if (nameEl) nameEl.value = e.target.value;
        if (bitterEl) bitterEl.value = profile.bitter;
        if (acidEl) acidEl.value = profile.acid;
        if (sweetEl) sweetEl.value = profile.sweet;
        if (bodyEl) bodyEl.value = profile.body;
        if (notesEl) notesEl.value = profile.notes;
        syncCreateSliders();
    }

    async function handleCoffeePhotoChange(e) {
        const input = e.target;
        const previewEl = document.getElementById('cPhotoPreview');
        const file = input.files && input.files[0];
        if (!file) {
            pendingCoffeePhoto = null;
            setPhotoPreview(previewEl, null);
            return;
        }
        try {
            const dataUrl = await KD.compressImage(file, 640, 0.72);
            pendingCoffeePhoto = dataUrl;
            setPhotoPreview(previewEl, dataUrl);
        } catch (err) {
            pendingCoffeePhoto = null;
            setPhotoPreview(previewEl, null);
            KD.showToast?.('Nepodařilo se zpracovat fotku kávy.', 'error');
        }
    }

    function handleSaveCoffee() {
        const nameEl = document.getElementById('newCoffeeName');
        const roasterEl = document.getElementById('newCoffeeRoaster');
        const name = (nameEl?.value || '').trim();
        const roaster = (roasterEl?.value || '').trim();

        if (!name || !roaster) {
            KD.showToast?.('Zadejte název kávy a vyberte pražírnu!', 'error');
            return;
        }

        const weightGrams = parseOptionalNumber(document.getElementById('cWeight')?.value, false);
        const roastDateRaw = (document.getElementById('cRoastDate')?.value || '').trim();
        const roastDate = roastDateRaw || null;
        const price = parseOptionalNumber(document.getElementById('cPrice')?.value, true);

        const newCoffee = {
            id: Date.now(),
            name,
            roaster,
            weightGrams,
            remainingGrams: weightGrams,
            roastDate,
            price,
            finished: false,
            bitter: parseInt(document.getElementById('cBitter')?.value || '5', 10),
            acid: parseInt(document.getElementById('cAcid')?.value || '5', 10),
            sweet: parseInt(document.getElementById('cSweet')?.value || '5', 10),
            body: parseInt(document.getElementById('cBody')?.value || '5', 10),
            notes: (document.getElementById('cNotes')?.value || '').trim(),
            photo: pendingCoffeePhoto || null
        };

        if (!Array.isArray(KD.state.coffees)) KD.state.coffees = [];
        KD.state.coffees.push(newCoffee);
        KD.saveDb?.('coffees');

        const presetEl = document.getElementById('originPreset');
        if (presetEl) presetEl.value = '';
        if (nameEl) nameEl.value = '';
        if (roasterEl) roasterEl.value = '';
        ['cWeight', 'cRoastDate', 'cPrice', 'cNotes'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        ['cBitter', 'cAcid', 'cSweet', 'cBody'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '5';
        });
        syncCreateSliders();

        pendingCoffeePhoto = null;
        const photoInput = document.getElementById('cPhotoInput');
        if (photoInput) photoInput.value = '';
        setPhotoPreview(document.getElementById('cPhotoPreview'), null);

        renderCoffees();
        refreshCoffeeSelect();
        updateRoasterSelects();
        toggleAddCoffeeForm(false);
        KD.updateFilters?.();
        KD.notifyChange?.();
        KD.showToast?.('Káva uložena do zásob.', 'success');
    }

    function handleSaveRoaster() {
        const nameEl = document.getElementById('newRoasterName');
        const locEl = document.getElementById('newRoasterLocation');
        const name = (nameEl?.value || '').trim();
        const location = (locEl?.value || '').trim() || 'Neznámá lokalita';

        if (!name) {
            KD.showToast?.('Zadejte název pražírny.', 'error');
            return;
        }

        const newRoaster = {
            id: Date.now(),
            name,
            location,
            ratings: {}
        };

        const ref = KD.db.ref('roasters').push();
        if (!Array.isArray(KD.state.roasters)) KD.state.roasters = [];
        KD.state.roasters.push({ ...newRoaster, _fbKey: ref.key });
        KD.writeLocalCache?.('roasters', KD.state.roasters);

        ref.set(newRoaster)
            .then(() => KD.clearDbError?.())
            .catch(err => KD.handleDbError?.('Uložení pražírny', err));

        if (nameEl) nameEl.value = '';
        if (locEl) locEl.value = '';

        renderRoasters();
        updateRoasterSelects();
        toggleAddRoasterForm(false);
        KD.notifyChange?.();
        KD.showToast?.('Pražírna přidána do seznamu.', 'success');
    }

    function updateRoasterSelects() {
        const roasters = getRoasters();
        const coffees = getCoffees();

        const sortedRoasterNames = [...new Set(
            roasters.map(r => (r.name || '').trim()).filter(Boolean)
        )].sort((a, b) => a.localeCompare(b, 'cs'));

        const optionsHtml = '<option value="" disabled selected>Vyberte pražírnu...</option>' +
            sortedRoasterNames.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('');

        const selNew = document.getElementById('newCoffeeRoaster');
        if (selNew) {
            const prevNew = selNew.value;
            selNew.innerHTML = optionsHtml;
            if (prevNew && sortedRoasterNames.includes(prevNew)) {
                selNew.value = prevNew;
            }
        }

        const selEdit = document.getElementById('ecRoaster');
        if (selEdit) {
            const prevEdit = selEdit.value;
            selEdit.innerHTML = optionsHtml;
            if (prevEdit) {
                if (!sortedRoasterNames.includes(prevEdit)) {
                    const extra = document.createElement('option');
                    extra.value = prevEdit;
                    extra.textContent = prevEdit;
                    selEdit.appendChild(extra);
                }
                selEdit.value = prevEdit;
            }
        }

        const selFilter = document.getElementById('coffeeRoasterFilter');
        if (selFilter) {
            const prevFilter = selFilter.value || 'all';
            const allNames = [...new Set([
                ...sortedRoasterNames,
                ...coffees.map(c => (c.roaster || '').trim()).filter(Boolean)
            ])].sort((a, b) => a.localeCompare(b, 'cs'));

            selFilter.innerHTML = '<option value="all">Všechny pražírny</option>' +
                allNames.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('');

            selFilter.value = (prevFilter === 'all' || allNames.includes(prevFilter)) ? prevFilter : 'all';
        }
    }

    function renderCoffees() {
        const list = document.getElementById('coffeeList');
        if (!list) return;

        const coffees = getCoffees();
        if (!coffees.length) {
            list.innerHTML = '<div class="kd-card p-6 text-center text-sm kd-muted">Zatím nemáte uloženou žádnou kávu. Klikněte na Přidat zrno výše.</div>';
            return;
        }

        const search = (document.getElementById('coffeeSearchInput')?.value || '').trim().toLowerCase();
        const roasterFilter = document.getElementById('coffeeRoasterFilter')?.value || 'all';
        const statusFilter = document.getElementById('coffeeStatusFilter')?.value || 'active';

        const filtered = coffees.filter(c => {
            const isFinished = Boolean(c.finished);
            if (statusFilter === 'active' && isFinished) return false;
            if (statusFilter === 'finished' && !isFinished) return false;
            if (roasterFilter !== 'all' && (c.roaster || '') !== roasterFilter) return false;
            if (search) {
                const hay = `${c.name || ''} ${c.roaster || ''} ${c.notes || ''}`.toLowerCase();
                if (!hay.includes(search)) return false;
            }
            return true;
        });

        if (!filtered.length) {
            list.innerHTML = '<div class="kd-card p-6 text-center text-sm kd-muted">Žádná káva neodpovídá zvolenému filtru.</div>';
            return;
        }

        list.innerHTML = filtered.map(c => {
            const idNum = Number(c.id);
            const isFinished = Boolean(c.finished);
            const freshness = getFreshnessInfo(c.roastDate);
            const hasWeight = Number(c.weightGrams) > 0;
            const weight = hasWeight ? Number(c.weightGrams) : 0;
            const remaining = hasWeight
                ? (c.remainingGrams != null ? Math.max(0, Number(c.remainingGrams)) : weight)
                : null;
            const pct = hasWeight ? Math.min(100, Math.max(0, Math.round((remaining / weight) * 100))) : 0;
            const barStyle = pct === 0
                ? 'background-color: var(--kd-muted);'
                : (pct <= 25 ? 'background-color: var(--kd-accent);' : 'background-color: var(--kd-botanical);');
            const hasPhoto = typeof c.photo === 'string' && c.photo.startsWith('data:image/');
            const hasPrice = c.price !== null && c.price !== undefined && c.price !== '' && Number.isFinite(Number(c.price));
            const bandColor = isFinished ? 'var(--kd-border)' : (pct <= 25 && hasWeight ? 'var(--kd-accent)' : 'var(--kd-botanical)');

            return `
            <div class="kd-card overflow-hidden flex ${isFinished ? 'opacity-75' : ''}">
                <div class="w-1.5 shrink-0" style="background-color: ${bandColor};"></div>
                <div class="p-4 flex-1 min-w-0 space-y-2.5">
                    <div class="flex justify-between items-start gap-3">
                        <div class="flex items-start gap-3 min-w-0 flex-1">
                            ${hasPhoto ? `<img src="${esc(c.photo)}" alt="${esc(c.name)}" class="w-14 h-14 rounded-xl object-cover shrink-0 border kd-divider">` : ''}
                            <div class="min-w-0 flex-1">
                                <div class="flex items-center gap-2 flex-wrap">
                                    <span class="kd-serif font-bold text-base leading-snug truncate">${esc(c.name)}</span>
                                    ${isFinished ? '<span class="kd-pill kd-pill-muted">Dopito</span>' : ''}
                                </div>
                                <div class="text-xs kd-muted truncate mt-0.5">${esc(c.roaster || '-')}</div>
                            </div>
                        </div>
                        ${!isFinished ? `<button type="button" onclick="KD.startBrewWithCoffee(${idNum})" class="kd-btn kd-btn-accent-soft shrink-0 px-3 py-1.5 rounded-xl font-semibold text-xs whitespace-nowrap">Uvařit</button>` : ''}
                    </div>

                    ${(freshness || hasPrice) ? `
                    <div class="flex flex-wrap items-center gap-1.5">
                        ${freshness ? `<span class="${freshness.badgeClass}">${esc(freshness.label)}</span>` : ''}
                        ${hasPrice ? `<span class="kd-pill kd-pill-muted kd-num">${esc(formatAmount(c.price))} Kč</span>` : ''}
                    </div>` : ''}

                    ${hasWeight ? `
                    <div>
                        <div class="flex items-center gap-2.5">
                            <div class="flex-1 h-1.5 rounded-full overflow-hidden" style="background-color: var(--kd-surface-soft);">
                                <div class="h-full rounded-full" style="width: ${pct}%; ${barStyle}"></div>
                            </div>
                            <span class="text-xs font-semibold kd-num kd-muted whitespace-nowrap">${esc(formatAmount(remaining))} / ${esc(formatAmount(weight))} g</span>
                        </div>
                    </div>` : ''}

                    ${c.notes ? `<div class="text-xs kd-muted leading-relaxed">${esc(c.notes)}</div>` : ''}

                    <div class="pt-2 border-t kd-divider flex items-center justify-end gap-1.5">
                        <button type="button" onclick="KD.toggleCoffeeFinished(${idNum})" class="kd-btn kd-btn-soft px-2.5 py-1 rounded-lg font-semibold text-xs whitespace-nowrap" title="${isFinished ? 'Vrátit mezi aktivní kávy' : 'Označit jako dopité'}">${isFinished ? 'Obnovit' : 'Dopito'}</button>
                        <button type="button" onclick="KD.openEditCoffee(${idNum})" class="kd-btn kd-btn-soft p-1.5 rounded-lg" title="Upravit kávu" aria-label="Upravit kávu">
                            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                        </button>
                        <button type="button" onclick="KD.deleteCoffee(${idNum})" class="kd-btn kd-btn-danger-soft p-1.5 rounded-lg" title="Smazat kávu" aria-label="Smazat kávu">
                            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                        </button>
                    </div>
                </div>
            </div>`;
        }).join('');
    }

    function toggleCoffeeFinished(id) {
        const coffees = getCoffees();
        const coffee = coffees.find(c => c.id === id);
        if (!coffee) return;
        coffee.finished = !coffee.finished;
        KD.saveDb?.('coffees');
        renderCoffees();
        refreshCoffeeSelect();
        KD.updateFilters?.();
        KD.notifyChange?.();
        KD.showToast?.(coffee.finished ? 'Káva označena jako dopitá.' : 'Káva obnovena mezi aktivní.', 'info');
    }

    function deleteCoffee(id) {
        if (!confirm('Smazat tuto kávu z číselníku?')) return;
        const coffees = getCoffees();
        const idx = coffees.findIndex(c => c.id === id);
        if (idx > -1) {
            coffees.splice(idx, 1);
            KD.saveDb?.('coffees');
            renderCoffees();
            refreshCoffeeSelect();
            updateRoasterSelects();
            KD.updateFilters?.();
            KD.notifyChange?.();
            KD.showToast?.('Káva smazána.', 'info');
        }
    }

    function openEditCoffee(id) {
        const c = getCoffees().find(x => x.id === id);
        if (!c) return;

        updateRoasterSelects();

        const idEl = document.getElementById('editCoffeeId');
        const nameEl = document.getElementById('ecName');
        const roasterEl = document.getElementById('ecRoaster');
        const weightEl = document.getElementById('ecWeight');
        const remEl = document.getElementById('ecRemaining');
        const roastDateEl = document.getElementById('ecRoastDate');
        const priceEl = document.getElementById('ecPrice');
        const finishedEl = document.getElementById('ecFinished');
        const bitterEl = document.getElementById('ecBitter');
        const acidEl = document.getElementById('ecAcid');
        const sweetEl = document.getElementById('ecSweet');
        const bodyEl = document.getElementById('ecBody');
        const notesEl = document.getElementById('ecNotes');

        if (idEl) idEl.value = c.id;
        if (nameEl) nameEl.value = c.name || '';
        if (roasterEl) {
            const targetRoaster = c.roaster || '';
            if (targetRoaster && !Array.from(roasterEl.options).some(o => o.value === targetRoaster)) {
                const opt = document.createElement('option');
                opt.value = targetRoaster;
                opt.textContent = targetRoaster;
                roasterEl.appendChild(opt);
            }
            roasterEl.value = targetRoaster;
        }
        if (weightEl) weightEl.value = c.weightGrams != null ? c.weightGrams : '';
        if (remEl) {
            remEl.value = c.remainingGrams != null
                ? c.remainingGrams
                : (c.weightGrams != null ? c.weightGrams : '');
        }
        if (roastDateEl) roastDateEl.value = c.roastDate || '';
        if (priceEl) priceEl.value = c.price != null ? c.price : '';
        if (finishedEl) finishedEl.checked = Boolean(c.finished);
        if (bitterEl) bitterEl.value = c.bitter ?? 5;
        if (acidEl) acidEl.value = c.acid ?? 5;
        if (sweetEl) sweetEl.value = c.sweet ?? 5;
        if (bodyEl) bodyEl.value = c.body ?? 5;
        if (notesEl) notesEl.value = c.notes || '';

        syncEditSliders();

        const modal = document.getElementById('editCoffeeModal');
        if (modal) modal.classList.replace('modal-hidden', 'modal-visible');
    }

    function saveEditCoffee() {
        const id = parseInt(document.getElementById('editCoffeeId')?.value || '', 10);
        const coffees = getCoffees();
        const idx = coffees.findIndex(c => c.id === id);
        if (idx === -1) return;

        const name = (document.getElementById('ecName')?.value || '').trim();
        if (!name) {
            KD.showToast?.('Název kávy nesmí být prázdný.', 'error');
            return;
        }

        const weightGrams = parseOptionalNumber(document.getElementById('ecWeight')?.value, false);
        const remRaw = document.getElementById('ecRemaining')?.value ?? '';
        const remainingGrams = String(remRaw).trim() === ''
            ? weightGrams
            : parseOptionalNumber(remRaw, true);
        const roastDate = (document.getElementById('ecRoastDate')?.value || '').trim() || null;
        const price = parseOptionalNumber(document.getElementById('ecPrice')?.value, true);
        const finished = Boolean(document.getElementById('ecFinished')?.checked);

        coffees[idx] = {
            ...coffees[idx],
            name,
            roaster: (document.getElementById('ecRoaster')?.value || '').trim(),
            weightGrams,
            remainingGrams,
            roastDate,
            price,
            finished,
            bitter: parseInt(document.getElementById('ecBitter')?.value || '5', 10),
            acid: parseInt(document.getElementById('ecAcid')?.value || '5', 10),
            sweet: parseInt(document.getElementById('ecSweet')?.value || '5', 10),
            body: parseInt(document.getElementById('ecBody')?.value || '5', 10),
            notes: (document.getElementById('ecNotes')?.value || '').trim()
        };

        KD.saveDb?.('coffees');
        const modal = document.getElementById('editCoffeeModal');
        if (modal) modal.classList.replace('modal-visible', 'modal-hidden');

        renderCoffees();
        refreshCoffeeSelect();
        updateRoasterSelects();
        KD.updateFilters?.();
        KD.notifyChange?.();
        KD.showToast?.('Změny kávy uloženy.', 'success');
    }

    function formatCoffeeOptionLabel(coffee, isFinished) {
        const base = coffee.roaster
            ? `${coffee.name} (${coffee.roaster})`
            : `${coffee.name}`;
        const parts = [base];
        const rem = coffee.remainingGrams != null
            ? Number(coffee.remainingGrams)
            : (Number(coffee.weightGrams) > 0 ? Number(coffee.weightGrams) : null);
        if (rem !== null && Number.isFinite(rem)) {
            parts.push(`${formatAmount(rem)} g`);
        }
        if (isFinished) {
            parts.push('(dopito)');
        }
        return parts.join(' • ');
    }

    function refreshCoffeeSelect() {
        const select = document.getElementById('coffeeSelect');
        if (!select) return;

        const prevVal = select.value;
        const coffees = getCoffees();
        const active = coffees.filter(c => !c.finished);
        const finished = coffees.filter(c => Boolean(c.finished));

        let html = '<option value="" disabled selected>Vyberte kávu...</option>';

        if (active.length && finished.length) {
            html += '<optgroup label="Aktivní zásoby">';
            html += active.map(c => `<option value="${Number(c.id)}">${esc(formatCoffeeOptionLabel(c, false))}</option>`).join('');
            html += '</optgroup>';
            html += '<optgroup label="Dopité kávy">';
            html += finished.map(c => `<option value="${Number(c.id)}">${esc(formatCoffeeOptionLabel(c, true))}</option>`).join('');
            html += '</optgroup>';
        } else {
            html += active.map(c => `<option value="${Number(c.id)}">${esc(formatCoffeeOptionLabel(c, false))}</option>`).join('');
            html += finished.map(c => `<option value="${Number(c.id)}">${esc(formatCoffeeOptionLabel(c, true))}</option>`).join('');
        }

        select.innerHTML = html;

        if (prevVal && coffees.some(c => String(c.id) === String(prevVal))) {
            select.value = prevVal;
        }
    }

    function renderRoasters() {
        const list = document.getElementById('roasterList');
        if (!list) return;

        const roasters = getRoasters();
        const uid = KD.getUid?.();
        const currentUser = KD.getCurrentUser?.() || '';

        const roastersWithAvg = roasters.map(r => {
            const vals = Object.values(r.ratings || {}).filter(v => typeof v === 'number');
            const avg = vals.length > 0 ? (vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
            return { ...r, avgRating: avg, count: vals.length };
        });

        const sorted = roastersWithAvg.sort((a, b) => b.avgRating - a.avgRating);
        if (!sorted.length) {
            list.innerHTML = '<div class="kd-card p-6 text-center text-sm kd-muted">Zatím nejsou evidovány žádné pražírny.</div>';
            return;
        }

        list.innerHTML = sorted.map(r => {
            const userRating = (r.ratings && ((uid && r.ratings[uid]) ?? (currentUser && r.ratings[currentUser]))) || 0;
            let stars = '';
            for (let i = 1; i <= 5; i++) {
                const active = userRating >= i;
                stars += `<button type="button" onclick="KD.rateRoaster(${Number(r.id)}, ${i})" aria-label="Hodnotit ${i} z 5" class="kd-btn p-1" style="color: ${active ? 'var(--kd-accent)' : 'var(--kd-border)'};"><svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></button>`;
            }

            return `
            <div class="kd-card p-4 space-y-3">
                <div class="flex justify-between items-start gap-3">
                    <div class="min-w-0">
                        <div class="kd-serif font-bold text-base truncate">${esc(r.name)}</div>
                        <div class="text-xs kd-muted mt-1 flex items-center gap-1">
                            <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
                            <span class="truncate">${esc(r.location)}</span>
                        </div>
                    </div>
                    <div class="text-right shrink-0">
                        <div class="kd-serif text-lg font-bold kd-num ${r.avgRating > 0 ? 'kd-accent-text' : 'kd-muted'}">${r.avgRating > 0 ? r.avgRating.toFixed(1) : '-'}</div>
                        <div class="text-xs kd-muted kd-num">${r.count} hodnocení</div>
                    </div>
                </div>
                <div class="pt-2.5 border-t kd-divider flex justify-between items-center">
                    <span class="text-xs font-semibold kd-muted">Moje hodnocení</span>
                    <div class="flex items-center">${stars}</div>
                </div>
            </div>`;
        }).join('');
    }

    function rateRoaster(id, rating) {
        const uid = KD.getUid?.();
        if (!uid) return;
        const roasters = getRoasters();
        const idx = roasters.findIndex(r => r.id === id);
        if (idx === -1) return;

        const r = roasters[idx];
        const currentUser = KD.getCurrentUser?.() || '';
        if (!r.ratings) r.ratings = {};
        r.ratings[uid] = rating;

        const fbKey = r._fbKey || String(idx);
        if (currentUser && currentUser !== uid && r.ratings[currentUser] !== undefined) {
            delete r.ratings[currentUser];
            if (!/[.#$\[\]\/]/.test(currentUser)) {
                KD.db.ref('roasters/' + fbKey + '/ratings/' + currentUser).remove().catch(() => {});
            }
        }

        KD.writeLocalCache?.('roasters', roasters);
        KD.db.ref('roasters/' + fbKey + '/ratings/' + uid).set(rating)
            .then(() => KD.clearDbError?.())
            .catch(err => KD.handleDbError?.('Hodnocení pražírny', err));

        renderRoasters();
    }

    function initBeans() {
        if (beansInitialized) return;
        beansInitialized = true;

        ensureOriginPresetOptions();
        bindBeanSliders();
        syncCreateSliders();

        document.getElementById('originPreset')?.addEventListener('change', handleOriginPresetChange);
        document.getElementById('cPhotoInput')?.addEventListener('change', handleCoffeePhotoChange);
        document.getElementById('saveCoffeeBtn')?.addEventListener('click', handleSaveCoffee);
        document.getElementById('saveRoasterBtn')?.addEventListener('click', handleSaveRoaster);
        document.getElementById('toggleAddCoffeeBtn')?.addEventListener('click', () => toggleAddCoffeeForm());
        document.getElementById('toggleAddRoasterBtn')?.addEventListener('click', () => toggleAddRoasterForm());

        ['coffeeSearchInput', 'coffeeRoasterFilter', 'coffeeStatusFilter'].forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            el.addEventListener('input', renderCoffees);
            el.addEventListener('change', renderCoffees);
        });

        updateRoasterSelects();
        refreshCoffeeSelect();
    }

    KD.initBeans = initBeans;
    KD.toggleAddCoffeeForm = toggleAddCoffeeForm;
    KD.toggleAddRoasterForm = toggleAddRoasterForm;
    KD.renderCoffees = renderCoffees;
    KD.refreshCoffeeSelect = refreshCoffeeSelect;
    KD.renderRoasters = renderRoasters;
    KD.updateRoasterSelects = updateRoasterSelects;
    KD.openEditCoffee = openEditCoffee;
    KD.saveEditCoffee = saveEditCoffee;
    KD.deleteCoffee = deleteCoffee;
    KD.toggleCoffeeFinished = toggleCoffeeFinished;
    KD.rateRoaster = rateRoaster;
})(window.KD = window.KD || {});
