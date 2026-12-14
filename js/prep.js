(function () {
    'use strict';

    const KD = (window.KD = window.KD || {});

    const BUILTIN_METHODS = {
        'Hario V60': {
            dose: 15,
            ratio: 16.6,
            time: 210,
            grind: 'střední (jako krystalový cukr)',
            temp: 94,
            note: 'Začněte bloomingem na 30 až 45 s a vodu nalévejte krouživým pohybem.',
            steps: [
                { startSec: 0, endSec: 45, label: 'Blooming (rovnoměrně navlhčit a zakroužit)', waterPct: 0.20 },
                { startSec: 45, endSec: 90, label: '1. hlavní nálev', waterPct: 0.60 },
                { startSec: 90, endSec: 150, label: 'Finální nálev do středu', waterPct: 1.00 },
                { startSec: 150, endSec: 210, label: 'Dočerpání / stékání', waterPct: 1.00 }
            ]
        },
        'Chemex': {
            dose: 30,
            ratio: 16.5,
            time: 270,
            grind: 'středně hrubé (hrubší než V60)',
            temp: 94,
            note: 'Silnější papírový filtr předem důkladně propláchněte horkou vodou.',
            steps: [
                { startSec: 0, endSec: 45, label: 'Blooming (navlhčit celou dávku)', waterPct: 0.15 },
                { startSec: 45, endSec: 120, label: '1. pomalý krouživý nálev', waterPct: 0.55 },
                { startSec: 120, endSec: 195, label: '2. nálev do plného objemu', waterPct: 1.00 },
                { startSec: 195, endSec: 270, label: 'Dočerpání přes silný filtr', waterPct: 1.00 }
            ]
        },
        'Kalita Wave': {
            dose: 18,
            ratio: 16.0,
            time: 195,
            grind: 'střední (krystalový cukr)',
            temp: 93,
            note: 'Ploché dno pomáhá rovnoměrné extrakci. Vodu nalévejte v menších pulzech.',
            steps: [
                { startSec: 0, endSec: 40, label: 'Blooming', waterPct: 0.20 },
                { startSec: 40, endSec: 85, label: '1. pulzní nálev', waterPct: 0.55 },
                { startSec: 85, endSec: 135, label: '2. pulzní nálev', waterPct: 0.85 },
                { startSec: 135, endSec: 195, label: 'Finální dorovnání a stékání', waterPct: 1.00 }
            ]
        },
        'Clever Dripper': {
            dose: 18,
            ratio: 16.5,
            time: 210,
            grind: 'střední až středně hrubé',
            temp: 94,
            note: 'Kombinuje louhování a filtraci. Po vylouhování dripper položte na hrnek a nechte kávu protéct.',
            steps: [
                { startSec: 0, endSec: 20, label: 'Zalít celou dávku vody', waterPct: 1.00 },
                { startSec: 20, endSec: 120, label: 'Louhování pod víčkem', waterPct: 1.00 },
                { startSec: 120, endSec: 150, label: 'Jemné promíchání krusty', waterPct: 1.00 },
                { startSec: 150, endSec: 210, label: 'Položit na nádobu a vypustit', waterPct: 1.00 }
            ]
        },
        'AeroPress (Inverzní)': {
            dose: 18,
            ratio: 10.5,
            time: 150,
            grind: 'středně jemné',
            temp: 90,
            note: 'Po 1:45 nasaďte filtr, otočte na hrnek a plynule stlačujte 30 sekund.',
            steps: [
                { startSec: 0, endSec: 30, label: 'Blooming a promíchání', waterPct: 0.30 },
                { startSec: 30, endSec: 105, label: 'Dolít zbytek vody a louhovat', waterPct: 1.00 },
                { startSec: 105, endSec: 120, label: 'Nasazení filtru a otočení', waterPct: 1.00 },
                { startSec: 120, endSec: 150, label: 'Plynulé stlačení (ne přes syčení)', waterPct: 1.00 }
            ]
        },
        'French Press': {
            dose: 20,
            ratio: 15.0,
            time: 240,
            grind: 'hrubé (jako mořská sůl)',
            temp: 94,
            note: 'Po 4 minutách prolomte krustu, seberte pěnu a pomalu stlačte píst.',
            steps: [
                { startSec: 0, endSec: 30, label: 'Zalít kávu a jemně zamíchat', waterPct: 1.00 },
                { startSec: 30, endSec: 180, label: 'Louhování pod víčkem', waterPct: 1.00 },
                { startSec: 180, endSec: 210, label: 'Prolomení krusty lžící', waterPct: 1.00 },
                { startSec: 210, endSec: 240, label: 'Stlačení pístu a servis', waterPct: 1.00 }
            ]
        },
        'Moka konvička': {
            dose: 16,
            ratio: 7.5,
            time: 180,
            grind: 'jemnější než filtr, hrubší než espresso',
            temp: 90,
            note: 'Do spodní komory nalijte předehřátou vodu pod ventil a vařte na mírném ohni.'
        },
        'Espresso': {
            dose: 18,
            ratio: 2.0,
            time: 30,
            grind: 'velmi jemné (jako hladká mouka)',
            temp: 93,
            note: 'Cílový čas extrakce je 25 až 32 s od prvních kapek nebo spuštění čerpadla.'
        },
        'Cold Brew': {
            dose: 60,
            ratio: 10.0,
            time: 0,
            grind: 'velmi hrubé',
            temp: 20,
            note: 'Louhujte 12 až 16 hodin v lednici a pak přefiltrujte přes papírový filtr.'
        },
        'Džezva': {
            dose: 10,
            ratio: 10.0,
            time: 150,
            grind: 'extra jemné (jako pudr)',
            temp: 95,
            note: 'Vařte pomalu na mírném plameni a těsně před vzkypěním pěny odstavte.'
        }
    };

    let initialized = false;
    let startTime = 0;
    let elapsedMs = 0;
    let timerInterval = null;
    let running = false;
    let autoStopped = false;
    let lastStepIndex = -1;
    let skipNextMethodDefaults = false;
    let pendingBrewPhoto = null;
    let audioCtx = null;

    function el(id) {
        return document.getElementById(id);
    }

    function esc(val) {
        return typeof KD.escapeHtml === 'function'
            ? KD.escapeHtml(val)
            : String(val ?? '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
    }

    function formatSec(sec) {
        const total = Math.max(0, Math.floor(Number(sec) || 0));
        const m = Math.floor(total / 60);
        const s = total % 60;
        return `${m}:${s < 10 ? '0' + s : s}`;
    }

    function parseTimerStringToSec(str) {
        if (!str) return 0;
        const m = String(str).trim().match(/^(\d+):(\d{2})(?:\.(\d+))?$/);
        if (!m) return 0;
        return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
    }

    function getCustomMethodsArray() {
        const raw = KD.state && KD.state.customMethods;
        if (Array.isArray(raw)) return raw.filter(m => m && m.name);
        if (raw && typeof raw === 'object') return Object.values(raw).filter(m => m && m.name);
        return [];
    }

    function getAllMethods() {
        const merged = {};
        Object.entries(BUILTIN_METHODS).forEach(([name, def]) => {
            merged[name] = { ...def, name, isCustom: false };
        });
        getCustomMethodsArray().forEach(cm => {
            const name = String(cm.name).trim();
            if (!name) return;
            merged[name] = {
                name,
                dose: Number(cm.dose) > 0 ? Number(cm.dose) : 15,
                ratio: Number(cm.ratio) > 0 ? Number(cm.ratio) : 16,
                time: Number(cm.time) >= 0 ? Number(cm.time) : 180,
                grind: cm.grind || '',
                temp: cm.temp !== undefined && cm.temp !== null && cm.temp !== '' ? Number(cm.temp) : 93,
                note: cm.note || '',
                steps: Array.isArray(cm.steps) ? cm.steps : undefined,
                isCustom: true,
                id: cm.id || name
            };
        });
        return merged;
    }

    function getMethodSteps(method) {
        if (!method) return [];
        if (typeof method === 'object') {
            return Array.isArray(method.steps) ? method.steps : [];
        }
        const rec = getAllMethods()[String(method)];
        return rec && Array.isArray(rec.steps) ? rec.steps : [];
    }

    function ensureAudioContext() {
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return null;
            if (!audioCtx) audioCtx = new Ctx();
            if (audioCtx.state === 'suspended') {
                audioCtx.resume().catch(() => {});
            }
            return audioCtx;
        } catch {
            return null;
        }
    }

    function playStepCue(isCompletion) {
        const toggle = el('pourOverSoundToggle');
        if (toggle && !toggle.checked) return;

        try {
            if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                navigator.vibrate(isCompletion ? [120, 70, 120] : 120);
            }
        } catch {}

        try {
            const ctx = ensureAudioContext();
            if (!ctx) return;

            const now = ctx.currentTime;
            const playTone = (freq, startOffset, duration) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + startOffset);
                gain.gain.setValueAtTime(0.0001, now + startOffset);
                gain.gain.exponentialRampToValueAtTime(0.14, now + startOffset + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + startOffset);
                osc.stop(now + startOffset + duration + 0.02);
            };

            if (isCompletion) {
                playTone(660, 0, 0.14);
                playTone(880, 0.16, 0.22);
            } else {
                playTone(660, 0, 0.14);
            }
        } catch {}
    }

    function updatePrepSummary() {
        const dose = parseFloat(el('doseIn')?.value) || 0;
        const temp = parseFloat(el('prepTemp')?.value);
        const targetSec = parseInt(el('targetTime')?.value || '0', 10) || 0;
        const doseSum = el('prepDoseSummary');
        const tempSum = el('prepTempSummary');
        const timeSum = el('prepTargetTimeSummary');
        const ringLabel = el('timerTargetLabel');
        if (doseSum) doseSum.innerText = `${dose} g`;
        if (tempSum) tempSum.innerText = !isNaN(temp) ? `${temp} °C` : '93 °C';
        const formatted = targetSec > 0 ? formatSec(targetSec) : 'Volný';
        if (timeSum) timeSum.innerText = formatted;
        if (ringLabel) ringLabel.innerText = targetSec > 0 ? `Cíl ${formatted}` : 'Stopky bez limitu';
    }

    function updateTargetWeight() {
        const doseInEl = el('doseIn');
        const ratioEl = el('ratio');
        const displayEl = el('targetWeightDisplay');
        if (doseInEl && ratioEl && displayEl) {
            const dose = parseFloat(doseInEl.value) || 0;
            const ratioVal = parseFloat(ratioEl.value) || 0;
            displayEl.innerText = `${(dose * ratioVal).toFixed(1)} g`;
        }
        updatePrepSummary();
    }

    function renderPourOverGuide() {
        const box = el('pourOverGuideBox');
        const list = el('pourOverStepsList');
        const methodEl = el('brewMethod');
        if (!box || !list || !methodEl) return;

        const steps = getMethodSteps(methodEl.value);
        if (!steps.length) {
            box.classList.add('hidden');
            list.innerHTML = '';
            return;
        }

        box.classList.remove('hidden');
        const dose = parseFloat(el('doseIn')?.value) || 0;
        const ratioVal = parseFloat(el('ratio')?.value) || 0;
        const totalWater = dose * ratioVal;
        const curSec = elapsedMs / 1000;

        list.innerHTML = steps.map((step, idx) => {
            const targetGrams = totalWater > 0 && typeof step.waterPct === 'number'
                ? Math.round(totalWater * step.waterPct)
                : null;
            const pctLabel = typeof step.waterPct === 'number'
                ? `${Math.round(step.waterPct * 100)} %`
                : '';

            const isActive = (running || elapsedMs > 0) && curSec >= step.startSec && curSec < step.endSec;
            const isDone = (running || elapsedMs > 0) && curSec >= step.endSec;
            const stateClass = isActive
                ? 'pourover-step-active'
                : isDone
                    ? 'pourover-step-done opacity-80'
                    : 'pourover-step-idle';

            const waterBadge = targetGrams !== null
                ? `<span class="kd-meta font-semibold kd-num whitespace-nowrap ${isActive ? 'kd-accent-text' : (isDone ? 'kd-muted' : 'kd-text')}">${targetGrams} g${pctLabel ? ` (${pctLabel})` : ''}</span>`
                : '';

            return `
            <div data-step-index="${idx}" data-active="${isActive ? 'true' : 'false'}" class="pourover-step ${stateClass} px-3.5 py-2.5 rounded-r-xl flex items-center justify-between gap-2">
                <div class="min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="kd-meta font-semibold kd-num kd-muted">${formatSec(step.startSec)}–${formatSec(step.endSec)}</span>
                        <span data-step-badge class="${isActive ? '' : 'hidden '}kd-meta font-semibold kd-accent-text">Aktivní</span>
                        <span data-step-done class="${isDone ? '' : 'hidden '}kd-meta kd-muted">Hotovo</span>
                    </div>
                    <div class="kd-body font-medium mt-0.5">${esc(step.label)}</div>
                </div>
                ${waterBadge}
            </div>`;
        }).join('');
    }

    function updateStepHighlight(curSec, triggerCue) {
        const list = el('pourOverStepsList');
        const methodEl = el('brewMethod');
        if (!list || !methodEl) return;

        const steps = getMethodSteps(methodEl.value);
        if (!steps.length) return;

        const activeIdx = steps.findIndex(s => curSec >= s.startSec && curSec < s.endSec);
        if (activeIdx !== lastStepIndex) {
            if (triggerCue && activeIdx !== -1) {
                playStepCue(false);
            }
            lastStepIndex = activeIdx;

            const rows = list.querySelectorAll('[data-step-index]');
            rows.forEach((row, idx) => {
                const step = steps[idx];
                const isActive = idx === activeIdx && (running || elapsedMs > 0);
                const isDone = (running || elapsedMs > 0) && step && curSec >= step.endSec;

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

                if (isActive) {
                    try {
                        row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                    } catch {}
                }
            });
        }
    }

    function updateMethodInfoBox(rec) {
        const box = el('methodInfoBox');
        const grindSpan = el('methodGrind');
        const notesEl = el('methodNotes');
        if (!box) return;

        if (!rec) {
            box.classList.add('hidden');
            return;
        }

        box.classList.remove('hidden');
        if (grindSpan) grindSpan.innerText = rec.grind || 'dle preferencí';
        if (notesEl) notesEl.innerText = rec.note || '';

        let deleteWrap = box.querySelector('[data-custom-method-actions]');
        if (rec.isCustom) {
            if (!deleteWrap) {
                deleteWrap = document.createElement('div');
                deleteWrap.setAttribute('data-custom-method-actions', 'true');
                deleteWrap.className = 'mt-2 pt-2 border-t kd-divider flex justify-end';
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'kd-btn kd-btn-danger-soft text-xs font-semibold px-2.5 py-1 rounded-lg';
                btn.innerText = 'Smazat vlastní metodu';
                btn.addEventListener('click', () => {
                    const currentName = el('brewMethod')?.value;
                    if (currentName) deleteCustomMethod(currentName);
                });
                deleteWrap.appendChild(btn);
                box.appendChild(deleteWrap);
            }
            deleteWrap.classList.remove('hidden');
        } else if (deleteWrap) {
            deleteWrap.classList.add('hidden');
        }
    }

    function refreshMethodSelects() {
        const select = el('brewMethod');
        if (!select) return;

        const prevVal = select.value;
        const methods = getAllMethods();
        const builtinNames = Object.keys(BUILTIN_METHODS);
        const customNames = Object.keys(methods).filter(n => methods[n].isCustom);

        let html = '<optgroup label="Základní metody">';
        builtinNames.forEach(name => {
            html += `<option value="${esc(name)}">${esc(name)}</option>`;
        });
        html += '</optgroup>';

        if (customNames.length) {
            html += '<optgroup label="Vlastní metody">';
            customNames.forEach(name => {
                html += `<option value="${esc(name)}">${esc(name)}</option>`;
            });
            html += '</optgroup>';
        }

        select.innerHTML = html;

        if (prevVal && methods[prevVal]) {
            select.value = prevVal;
        } else if (prevVal) {
            const tempOpt = document.createElement('option');
            tempOpt.value = prevVal;
            tempOpt.textContent = prevVal;
            select.appendChild(tempOpt);
            select.value = prevVal;
        }
    }

    function triggerMethodUpdate(opts) {
        const select = el('brewMethod');
        if (!select) return;

        const all = getAllMethods();
        const rec = all[select.value];
        const forceApply = Boolean(opts && opts.applyDefaults);
        const doseInput = el('doseIn');
        const hasExistingDose = Boolean(doseInput && String(doseInput.value).trim() !== '' && Number(doseInput.value) > 0);
        const preserveBecauseRepeat = !forceApply && skipNextMethodDefaults;
        const preserveBecauseRunning = !forceApply && (running || elapsedMs > 0);
        const preserveBecauseEdited = !forceApply && hasExistingDose;

        if (skipNextMethodDefaults && !forceApply) {
            skipNextMethodDefaults = false;
        }

        if (rec && (forceApply || (!preserveBecauseRepeat && !preserveBecauseRunning && !preserveBecauseEdited))) {
            if (doseInput) doseInput.value = rec.dose;
            if (el('ratio')) el('ratio').value = rec.ratio;
            if (el('targetTime')) el('targetTime').value = rec.time;
            if (el('prepGrind')) el('prepGrind').value = rec.grind || '';
            if (el('prepTemp')) el('prepTemp').value = rec.temp !== undefined ? rec.temp : 93;
        }

        updateTargetWeight();
        updateMethodInfoBox(rec);
        renderPourOverGuide();
    }

    function openCustomMethodModal() {
        const modal = el('customMethodModal');
        if (!modal) return;
        if (el('cmName')) el('cmName').value = '';
        if (el('cmDose')) el('cmDose').value = '15';
        if (el('cmRatio')) el('cmRatio').value = '16';
        if (el('cmTime')) el('cmTime').value = '180';
        if (el('cmGrind')) el('cmGrind').value = '';
        if (el('cmNote')) el('cmNote').value = '';
        modal.classList.replace('modal-hidden', 'modal-visible');
        setTimeout(() => el('cmName')?.focus(), 50);
    }

    function closeCustomMethodModal() {
        const modal = el('customMethodModal');
        if (modal) modal.classList.replace('modal-visible', 'modal-hidden');
    }

    function saveCustomMethod() {
        const name = (el('cmName')?.value || '').trim();
        const dose = parseFloat(el('cmDose')?.value);
        const ratioVal = parseFloat(el('cmRatio')?.value);
        const time = parseInt(el('cmTime')?.value || '0', 10);
        const grind = (el('cmGrind')?.value || '').trim();
        const note = (el('cmNote')?.value || '').trim();

        if (!name) {
            KD.showToast?.('Zadejte název vlastní metody.', 'error');
            return;
        }
        if (BUILTIN_METHODS[name]) {
            KD.showToast?.('Tento název už patří základní metodě. Zvolte jiný.', 'error');
            return;
        }
        if (isNaN(dose) || dose <= 0 || isNaN(ratioVal) || ratioVal <= 0) {
            KD.showToast?.('Zadejte platnou dávku kávy a poměr.', 'error');
            return;
        }

        const list = getCustomMethodsArray();
        const existingIdx = list.findIndex(m => m.name.toLowerCase() === name.toLowerCase());
        const record = {
            id: existingIdx > -1 ? list[existingIdx].id : Date.now(),
            name,
            dose,
            ratio: ratioVal,
            time: isNaN(time) || time < 0 ? 0 : time,
            grind,
            temp: 93,
            note,
            isCustom: true
        };

        if (existingIdx > -1) {
            list[existingIdx] = record;
        } else {
            list.push(record);
        }

        KD.state.customMethods = list;
        KD.saveDb?.('customMethods');
        refreshMethodSelects();
        const select = el('brewMethod');
        if (select) select.value = name;
        triggerMethodUpdate({ applyDefaults: true });
        closeCustomMethodModal();
        KD.notifyChange?.();
        KD.showToast?.(`Metoda "${name}" uložena.`, 'success');
    }

    function deleteCustomMethod(name) {
        if (!name || BUILTIN_METHODS[name]) return;
        if (!confirm(`Smazat vlastní metodu "${name}"?`)) return;

        const nextList = getCustomMethodsArray().filter(m => m.name !== name);
        KD.state.customMethods = nextList;
        KD.saveDb?.('customMethods');
        refreshMethodSelects();
        const select = el('brewMethod');
        if (select && !getAllMethods()[select.value]) {
            select.value = 'Hario V60';
        }
        triggerMethodUpdate({ applyDefaults: true });
        KD.notifyChange?.();
        KD.showToast?.(`Metoda "${name}" odstraněna.`, 'info');
    }

    function updateTimerDisplay(ms) {
        const display = el('display');
        if (display) {
            const totalMs = Math.max(0, ms);
            const m = Math.floor((totalMs % (1000 * 60 * 60)) / (1000 * 60));
            const s = Math.floor((totalMs % (1000 * 60)) / 1000);
            const tenths = Math.floor((totalMs % 1000) / 100);
            display.innerText = `${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}.${tenths}`;
        }
        const ring = el('timerProgressRing');
        if (ring) {
            const targetSec = parseInt(el('targetTime')?.value || '0', 10) || 0;
            const circumference = 515.22;
            const progress = targetSec > 0 ? Math.min(1, Math.max(0, (ms / 1000) / targetSec)) : 0;
            ring.setAttribute('stroke-dashoffset', String(circumference * (1 - progress)));
        }
    }

    function syncTimerControls() {
        const startBtn = el('startBtn');
        const stopBtn = el('stopBtn');
        const triggerBtn = el('triggerModalBtn');
        if (startBtn) {
            startBtn.classList.toggle('hidden', running);
            startBtn.textContent = elapsedMs > 0 ? 'Pokračovat' : 'Spustit';
        }
        if (stopBtn) {
            stopBtn.classList.toggle('hidden', !running);
        }
        if (triggerBtn) {
            const hasElapsed = elapsedMs > 0;
            triggerBtn.classList.toggle('kd-btn-primary', hasElapsed);
            triggerBtn.classList.toggle('kd-btn-soft', !hasElapsed);
        }
    }

    function updateTime() {
        elapsedMs = Date.now() - startTime;
        const curSec = elapsedMs / 1000;
        const targetSec = parseInt(el('targetTime')?.value || '0', 10) || 0;

        updateTimerDisplay(elapsedMs);
        updateStepHighlight(curSec, true);

        if (!autoStopped && targetSec > 0 && curSec >= targetSec) {
            stopTimer();
            autoStopped = true;
            playStepCue(true);
            openRatingModal();
        }
    }

    function startTimer() {
        if (running) return;
        ensureAudioContext();
        startTime = Date.now() - (elapsedMs || 0);
        running = true;
        autoStopped = false;
        syncTimerControls();
        timerInterval = setInterval(updateTime, 50);
        updateStepHighlight(elapsedMs / 1000, true);
    }

    function stopTimer() {
        if (!running) return;
        clearInterval(timerInterval);
        timerInterval = null;
        running = false;
        syncTimerControls();
    }

    function resetTimer() {
        stopTimer();
        elapsedMs = 0;
        autoStopped = false;
        lastStepIndex = -1;
        updateTimerDisplay(0);
        syncTimerControls();
        renderPourOverGuide();
    }

    function updateSatisfactionVisuals(val) {
        const badge = el('satEmoji');
        const num = Number(val);
        if (badge) {
            if (num >= 80) {
                badge.innerText = 'Výborné';
                badge.className = 'kd-meta font-medium kd-positive-text';
            } else if (num >= 60) {
                badge.innerText = 'Dobré';
                badge.className = 'kd-meta font-medium kd-positive-text';
            } else if (num >= 40) {
                badge.innerText = 'V normě';
                badge.className = 'kd-meta font-medium kd-muted';
            } else if (num >= 20) {
                badge.innerText = 'Slabší';
                badge.className = 'kd-meta font-medium kd-accent-text';
            } else {
                badge.innerText = 'Nezdařené';
                badge.className = 'kd-meta font-medium kd-danger-text';
            }
        }
    }

    function updateBaristaAdvice() {
        const box = el('baristaAdviceBox');
        if (!box) return;

        const bitter = parseInt(el('sliderBitter')?.value || '5', 10);
        const acid = parseInt(el('sliderAcid')?.value || '5', 10);
        const sweet = parseInt(el('sliderSweet')?.value || '5', 10);
        const body = parseInt(el('sliderBody')?.value || '5', 10);
        const sat = parseInt(el('sliderSatisfaction')?.value || '50', 10);
        const targetSec = parseInt(el('targetTime')?.value || '0', 10) || 0;
        const curSec = elapsedMs > 0 ? elapsedMs / 1000 : parseTimerStringToSec(el('display')?.innerText);
        const method = el('brewMethod')?.value || '';
        const temp = parseFloat(el('prepTemp')?.value);

        const tolerance = targetSec > 0 ? Math.max(5, targetSec * 0.12) : 0;
        const overTime = targetSec > 0 && curSec > 0 && curSec > targetSec + tolerance;
        const underTime = targetSec > 0 && curSec > 0 && curSec < targetSec - tolerance;

        const tips = [];
        let toneClass = 'kd-advice-neutral';
        let title = 'Barista tip';

        if (bitter >= 7 && (overTime || acid <= 4)) {
            const tempHint = !isNaN(temp) && temp >= 93 ? ` a snížit teplotu vody na ${Math.round(temp - 2)} °C` : '';
            tips.push(`Přeextrakce (${overTime ? 'delší čas a ' : ''}vyšší hořkost). Příště zkuste hrubší mletí${tempHint}.`);
            if (body <= 4) {
                tips.push('Nižší tělo s hořkostí může značit kanálkování. Pohlídejte rovnoměrné zalití nebo distribuci.');
            }
            toneClass = 'kd-advice-warn';
            title = 'Pozor na přeextrakci';
        } else if (bitter >= 7) {
            tips.push('Vyšší hořkost naznačuje silnější extrakci. Zkuste o stupeň hrubší mletí nebo kratší kontakt s vodou.');
            toneClass = 'kd-advice-warn';
            title = 'Silnější extrakce';
        } else if (acid >= 7 && sweet <= 4 && (underTime || body <= 4)) {
            const tempHint = !isNaN(temp) && temp <= 92 ? ` nebo zvýšit teplotu vody na ${Math.round(temp + 2)} °C` : '';
            tips.push(`Podextrakce (${underTime ? 'rychlý průtok, ' : ''}výrazná acidita a nízká sladkost). Zkuste jemnější mletí nebo delší extrakci${tempHint}.`);
            toneClass = 'kd-advice-neutral';
            title = 'Možná podextrakce';
        } else if (acid >= 7 && sweet <= 5) {
            tips.push('Káva působí kyseleji a méně sladce. Pomůže jemnější mletí nebo mírně vyšší teplota vody.');
            toneClass = 'kd-advice-neutral';
        } else if (body <= 3 && sweet <= 5 && bitter <= 4) {
            tips.push('Chuť je lehčí až vodová. Zkuste zvýšit dávku kávy nebo namlít jemněji.');
        } else if (body >= 8 && bitter >= 6 && sweet <= 5) {
            tips.push('Velmi hutné tělo s hořkým dozvukem. U filtru zkuste hrubší mletí a mírně širší poměr vody.');
        } else if (overTime) {
            tips.push(`Extrakce trvala déle (${Math.round(curSec)} s místo cílových ${targetSec} s). Pokud vám káva chutná, upravte si cílový čas; jinak zkuste o klik hrubší mletí.`);
        } else if (underTime) {
            tips.push(`Extrakce byla rychlejší (${Math.round(curSec)} s místo cílových ${targetSec} s). Pro větší sladkost příště zkuste jemnější mletí.`);
        } else if (sat >= 70 && sweet >= 6 && bitter <= 6) {
            tips.push('Vyvážený recept s dobrou sladkostí a čistou chutí. Tenhle si uložte.');
            toneClass = 'kd-advice-good';
            title = 'Povedená extrakce';
        } else {
            tips.push('Vyvážený profil. Pokud chcete recept dál ladit, posuňte mletí o jeden krok nebo upravte poměr o 0,5.');
            toneClass = 'kd-advice-good';
        }

        if (tips.length < 2) {
            if (method === 'Espresso' && (overTime || underTime)) {
                tips.push('U espressa sledujte první kapky kolem 5 až 7 s a rovnoměrnou distribuci před tampováním.');
            } else if ((method === 'Hario V60' || method === 'Chemex' || method === 'Kalita Wave') && underTime) {
                tips.push('U filtru nalévejte pomaleji v menších kruzích a držte blooming kolem 40 až 45 s.');
            }
        }

        box.className = `p-3.5 rounded-r-xl kd-meta leading-relaxed space-y-1 ${toneClass}`;
        box.innerHTML = `<div class="font-semibold">${esc(title)}</div>` +
            tips.slice(0, 2).map(t => `<p>${esc(t)}</p>`).join('');
    }

    function syncRatingSliders() {
        ['sliderBitter', 'sliderAcid', 'sliderSweet', 'sliderBody', 'sliderSatisfaction'].forEach(id => {
            KD.syncSliderReadout?.(id);
        });
        updateSatisfactionVisuals(el('sliderSatisfaction')?.value ?? 50);
        updateBaristaAdvice();
    }

    function openRatingModal() {
        if (running) stopTimer();
        if (!el('coffeeSelect')?.value) {
            KD.showToast?.('Vyberte nejprve kávu.', 'error');
            return;
        }
        syncRatingSliders();
        el('ratingModal')?.classList.replace('modal-hidden', 'modal-visible');
    }

    function closeRatingModal() {
        el('ratingModal')?.classList.replace('modal-visible', 'modal-hidden');
    }

    function resetRatingModal() {
        if (el('notesInput')) el('notesInput').value = '';
        if (el('sliderBitter')) el('sliderBitter').value = 5;
        if (el('sliderAcid')) el('sliderAcid').value = 5;
        if (el('sliderSweet')) el('sliderSweet').value = 5;
        if (el('sliderBody')) el('sliderBody').value = 5;
        if (el('sliderSatisfaction')) el('sliderSatisfaction').value = 50;

        pendingBrewPhoto = null;
        if (el('brewPhotoInput')) el('brewPhotoInput').value = '';
        const preview = el('brewPhotoPreview');
        if (preview) {
            preview.src = '';
            preview.classList.add('hidden');
        }
        if (el('prepActualOut')) el('prepActualOut').value = '';

        syncRatingSliders();
        closeRatingModal();
    }

    function handleSaveFinalBrew() {
        const coffeeVal = el('coffeeSelect')?.value;
        if (!coffeeVal) {
            KD.showToast?.('Vyberte nejprve kávu.', 'error');
            return;
        }

        const coffees = Array.isArray(KD.state?.coffees) ? KD.state.coffees : [];
        const selectedCoffee = coffees.find(c => String(c.id) === String(coffeeVal));
        const coffeeId = selectedCoffee ? selectedCoffee.id : (isNaN(Number(coffeeVal)) ? coffeeVal : Number(coffeeVal));

        const now = Date.now();
        const doseInVal = parseFloat(el('doseIn')?.value) || 0;
        const ratioVal = parseFloat(el('ratio')?.value) || 0;
        const targetOutVal = Math.round(doseInVal * ratioVal * 10) / 10;
        const rawActualOut = parseFloat(el('prepActualOut')?.value);
        const actualOutVal = !isNaN(rawActualOut) && rawActualOut > 0
            ? Math.round(rawActualOut * 10) / 10
            : targetOutVal;
        const grindVal = (el('prepGrind')?.value || '').trim();
        const rawTemp = parseFloat(el('prepTemp')?.value);
        const waterTempVal = !isNaN(rawTemp) ? rawTemp : null;
        const elapsedSecVal = Math.round(((elapsedMs || 0) / 1000) * 10) / 10;
        const timeStr = el('display')?.innerText || '00:00.0';
        const visibilityVal = el('brewVisibility')?.value || 'private';

        const brewData = {
            id: now,
            timestamp: now,
            date: new Date(now).toLocaleString('cs-CZ'),
            coffeeId,
            method: el('brewMethod')?.value || '',
            doseIn: doseInVal,
            ratio: ratioVal,
            targetOut: targetOutVal,
            actualOut: actualOutVal,
            grind: grindVal,
            waterTemp: waterTempVal,
            time: timeStr,
            elapsedSec: elapsedSecVal,
            bitter: parseInt(el('sliderBitter')?.value || '5', 10),
            acid: parseInt(el('sliderAcid')?.value || '5', 10),
            sweet: parseInt(el('sliderSweet')?.value || '5', 10),
            body: parseInt(el('sliderBody')?.value || '5', 10),
            satisfaction: parseInt(el('sliderSatisfaction')?.value || '50', 10),
            notes: el('notesInput')?.value || '',
            photo: pendingBrewPhoto || null,
            visibility: visibilityVal
        };

        if (brewData.visibility !== 'private' && KD.db) {
            const ref = KD.db.ref('community_brews').push();
            brewData.firebaseKey = ref.key;
            ref.set({
                ...brewData,
                coffeeName: selectedCoffee ? selectedCoffee.name : 'Neznámá káva',
                roasterName: selectedCoffee ? (selectedCoffee.roaster || '') : '',
                authorUid: KD.getUid?.() || null,
                authorName: KD.getCurrentUser?.() || ''
            }).then(() => KD.clearDbError?.()).catch(err => KD.handleDbError?.('Sdílení extrakce', err));
        }

        if (!Array.isArray(KD.state.brews)) KD.state.brews = [];
        KD.state.brews.unshift(brewData);
        KD.saveDb?.('brews');

        let stockFinishedNow = false;
        if (selectedCoffee && doseInVal > 0) {
            const hasRemaining = selectedCoffee.remainingGrams !== null
                && selectedCoffee.remainingGrams !== undefined
                && selectedCoffee.remainingGrams !== ''
                && !isNaN(Number(selectedCoffee.remainingGrams));
            const hasWeight = selectedCoffee.weightGrams !== null
                && selectedCoffee.weightGrams !== undefined
                && selectedCoffee.weightGrams !== ''
                && !isNaN(Number(selectedCoffee.weightGrams))
                && Number(selectedCoffee.weightGrams) > 0;

            if (hasRemaining || hasWeight) {
                const currentRem = hasRemaining ? Number(selectedCoffee.remainingGrams) : Number(selectedCoffee.weightGrams);
                const nextRem = Math.max(0, Math.round((currentRem - doseInVal) * 10) / 10);
                selectedCoffee.remainingGrams = nextRem;
                if (nextRem <= 0) {
                    selectedCoffee.finished = true;
                    stockFinishedNow = true;
                }
                KD.saveDb?.('coffees');
            }
        }

        resetRatingModal();
        resetTimer();
        KD.notifyChange?.();

        if (stockFinishedNow && selectedCoffee) {
            KD.showToast?.(`Extrakce uložena. Zrno "${selectedCoffee.name}" je označené jako dopité.`, 'success');
        } else {
            KD.showToast?.('Extrakce uložena do deníku.', 'success');
        }

        KD.switchView?.('archive');
    }

    function repeatRecipe(brew) {
        if (!brew) return;

        KD.refreshCoffeeSelect?.();
        refreshMethodSelects();

        const coffees = Array.isArray(KD.state?.coffees) ? KD.state.coffees : [];
        const uid = KD.getUid?.();
        const isOwnBrew = !brew.authorUid || (uid && brew.authorUid === uid);

        let matchedCoffee = null;
        if (isOwnBrew && brew.coffeeId !== undefined && brew.coffeeId !== null) {
            matchedCoffee = coffees.find(c => String(c.id) === String(brew.coffeeId)) || null;
        }
        if (!matchedCoffee && brew.coffeeName) {
            const needle = String(brew.coffeeName).trim().toLowerCase();
            matchedCoffee = coffees.find(c => !c.finished && String(c.name || '').trim().toLowerCase() === needle)
                || coffees.find(c => String(c.name || '').trim().toLowerCase() === needle)
                || null;
        }

        const coffeeSelect = el('coffeeSelect');
        if (coffeeSelect) {
            if (matchedCoffee) {
                if (!Array.from(coffeeSelect.options).some(opt => opt.value === String(matchedCoffee.id))) {
                    const opt = document.createElement('option');
                    opt.value = String(matchedCoffee.id);
                    opt.textContent = `${matchedCoffee.name} (${matchedCoffee.roaster || ''})`;
                    coffeeSelect.appendChild(opt);
                }
                coffeeSelect.value = String(matchedCoffee.id);
            } else {
                coffeeSelect.value = '';
            }
        }

        const methodSelect = el('brewMethod');
        const allMethods = getAllMethods();
        if (methodSelect && brew.method) {
            if (!allMethods[brew.method] && !Array.from(methodSelect.options).some(opt => opt.value === brew.method)) {
                const tempOpt = document.createElement('option');
                tempOpt.value = brew.method;
                tempOpt.textContent = brew.method;
                methodSelect.appendChild(tempOpt);
            }
            methodSelect.value = brew.method;
        }

        const methodRec = brew.method ? allMethods[brew.method] : null;
        if (el('doseIn') && brew.doseIn !== undefined && brew.doseIn !== null) {
            el('doseIn').value = brew.doseIn;
        }
        if (el('ratio') && brew.ratio !== undefined && brew.ratio !== null) {
            el('ratio').value = brew.ratio;
        }

        const resolvedTargetTime = brew.targetTime !== undefined && brew.targetTime !== null
            ? Number(brew.targetTime)
            : (Number(brew.elapsedSec) > 0
                ? Math.round(Number(brew.elapsedSec))
                : (parseTimerStringToSec(brew.time) || (methodRec ? methodRec.time : 180)));
        if (el('targetTime')) {
            el('targetTime').value = resolvedTargetTime;
        }

        if (el('prepGrind')) {
            el('prepGrind').value = brew.grind || (methodRec ? methodRec.grind : '') || '';
        }
        if (el('prepTemp')) {
            const tempVal = brew.waterTemp ?? brew.temp ?? (methodRec ? methodRec.temp : 93);
            el('prepTemp').value = tempVal !== undefined && tempVal !== null ? tempVal : 93;
        }
        if (el('prepActualOut')) {
            el('prepActualOut').value = '';
        }

        resetTimer();
        skipNextMethodDefaults = true;
        KD.switchView?.('prep');
        skipNextMethodDefaults = false;

        updateTargetWeight();
        updateMethodInfoBox(methodRec);
        renderPourOverGuide();

        if (matchedCoffee) {
            KD.showToast?.(`Recept (${brew.method || 'příprava'}) je načtený v přípravě.`, 'success');
        } else {
            KD.showToast?.('Recept je načtený. Vyberte vlastní zrno ze seznamu.', 'info');
        }
    }

    function initPrep() {
        if (initialized) return;
        initialized = true;

        refreshMethodSelects();
        triggerMethodUpdate({ applyDefaults: true });

        el('brewMethod')?.addEventListener('change', () => triggerMethodUpdate({ applyDefaults: true }));

        el('doseIn')?.addEventListener('input', () => {
            updateTargetWeight();
            renderPourOverGuide();
        });
        el('ratio')?.addEventListener('input', () => {
            updateTargetWeight();
            renderPourOverGuide();
        });
        el('targetTime')?.addEventListener('input', () => {
            updatePrepSummary();
            updateTimerDisplay(elapsedMs);
        });
        el('prepTemp')?.addEventListener('input', updatePrepSummary);

        el('togglePrepParamsBtn')?.addEventListener('click', () => {
            const drawer = el('prepParamsDrawer');
            const icon = el('togglePrepParamsIcon');
            if (!drawer) return;
            const isHidden = drawer.classList.toggle('hidden');
            if (icon) icon.classList.toggle('rotate-180', !isHidden);
        });

        el('addCustomMethodBtn')?.addEventListener('click', openCustomMethodModal);

        el('startBtn')?.addEventListener('click', startTimer);
        el('stopBtn')?.addEventListener('click', stopTimer);
        el('resetBtn')?.addEventListener('click', resetTimer);

        el('triggerModalBtn')?.addEventListener('click', openRatingModal);
        el('cancelModalBtn')?.addEventListener('click', closeRatingModal);
        el('saveFinalBtn')?.addEventListener('click', handleSaveFinalBrew);

        KD.bindSliderReadout?.('sliderBitter', 'valSliderBitter');
        KD.bindSliderReadout?.('sliderAcid', 'valSliderAcid');
        KD.bindSliderReadout?.('sliderSweet', 'valSliderSweet');
        KD.bindSliderReadout?.('sliderBody', 'valSliderBody');
        KD.bindSliderReadout?.('sliderSatisfaction', 'valSliderSatisfaction', '%');

        ['sliderBitter', 'sliderAcid', 'sliderSweet', 'sliderBody'].forEach(id => {
            el(id)?.addEventListener('input', updateBaristaAdvice);
        });
        el('sliderSatisfaction')?.addEventListener('input', e => {
            updateSatisfactionVisuals(e.target.value);
            updateBaristaAdvice();
        });

        el('brewPhotoInput')?.addEventListener('change', async e => {
            const file = e.target.files && e.target.files[0];
            const preview = el('brewPhotoPreview');
            if (!file) {
                pendingBrewPhoto = null;
                if (preview) {
                    preview.src = '';
                    preview.classList.add('hidden');
                }
                return;
            }
            try {
                const compressed = KD.compressImage
                    ? await KD.compressImage(file, 640, 0.72)
                    : await new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = () => resolve(reader.result);
                        reader.onerror = reject;
                        reader.readAsDataURL(file);
                    });
                pendingBrewPhoto = compressed;
                if (preview) {
                    preview.src = compressed;
                    preview.classList.remove('hidden');
                }
            } catch (err) {
                console.error('Chyba komprese fotografie:', err);
                KD.showToast?.('Nepodařilo se načíst fotografii.', 'error');
            }
        });

        syncRatingSliders();
        syncTimerControls();
    }

    function startBrewWithCoffee(coffeeId) {
        KD.refreshCoffeeSelect?.();
        const select = el('coffeeSelect');
        if (select && coffeeId !== undefined && coffeeId !== null) {
            select.value = String(coffeeId);
        }
        resetTimer();
        KD.switchView?.('prep');
        const coffees = Array.isArray(KD.state?.coffees) ? KD.state.coffees : [];
        const matched = coffees.find(c => String(c.id) === String(coffeeId));
        if (matched) {
            KD.showToast?.(`Připraveno k vaření: ${matched.name}`, 'info');
        }
    }

    KD.initPrep = initPrep;
    KD.startBrewWithCoffee = startBrewWithCoffee;
    KD.refreshMethodSelects = refreshMethodSelects;
    KD.triggerMethodUpdate = triggerMethodUpdate;
    KD.repeatRecipe = repeatRecipe;
    KD.saveCustomMethod = saveCustomMethod;
    KD.closeCustomMethodModal = closeCustomMethodModal;
    KD.deleteCustomMethod = deleteCustomMethod;
    KD.getMethodSteps = getMethodSteps;
    KD.getAllMethods = getAllMethods;
})();
