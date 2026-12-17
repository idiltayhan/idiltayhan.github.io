/* --------------------------------------------------------
   GİT • Araç Seçici & Excel Görünümlü Son Not Hesaplayıcı
   -------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {
    const STORAGE_KEY = 'git_son_not_v1';
    const MAX_JURY = 12;

    /* === ANA ARAÇ SEÇİCİ (DÇ/PÇ vs SON NOT) === */
    const heroEyebrow = document.getElementById('heroEyebrow');
    const heroTitle = document.getElementById('heroTitle');
    const heroSubtitle = document.getElementById('heroSubtitle');
    const toolTabs = document.querySelectorAll('.tool-tab');
    const toolViews = {
        dcpc: document.getElementById('tool-dcpc'),
        sonnot: document.getElementById('tool-sonnot')
    };

    const heroMeta = {
        dcpc: {
            eyebrow: 'TOBB ETÜ • Görsel İletişim Tasarımı • Araç 01',
            title: 'DÇ / PÇ Hesaplayıcı',
            subtitle: 'DÇ / PÇ eşleştirmeli proje değerlendirme, sınıf başarı analizi ve Excel raporlama aracı.'
        },
        sonnot: {
            eyebrow: 'TOBB ETÜ • Görsel İletişim Tasarımı • Araç 02',
            title: 'Son Not Hesaplayıcı',
            subtitle: 'TOBB ETÜ GİT resmî Excel formatında ara değerlendirme birleştirme ve ağırlıklı hoca jüri değerlendirmesi.'
        }
    };

    function switchMainTool(tool) {
        toolTabs.forEach(btn => {
            const isActive = btn.dataset.tool === tool;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-pressed', String(isActive));
        });
        Object.entries(toolViews).forEach(([key, el]) => {
            el.hidden = key !== tool;
        });
        if (heroEyebrow) heroEyebrow.textContent = heroMeta[tool].eyebrow;
        heroTitle.textContent = heroMeta[tool].title;
        heroSubtitle.textContent = heroMeta[tool].subtitle;
        if (tool === 'sonnot') {
            renderAll();
        }
        window.scrollTo({ top: 0, behavior: 'instant' });
    }

    toolTabs.forEach(btn => {
        btn.addEventListener('click', () => switchMainTool(btn.dataset.tool));
    });

    /* === STATE === */
    const todayStr = new Date().toLocaleDateString('tr-TR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    }).toLocaleUpperCase('tr-TR');

    const defaultState = () => ({
        term: '2025 - 2026 YILI BAHAR DÖNEMİ',
        course: 'GİT 321 DERSİ',
        instructor: 'Öğr. Gör. İdil Özdemir',
        date: todayStr,
        labels: [
            'ARA DEĞERLENDİRME NOTU 1\nSUNUM TESLİMİ',
            'ARA DEĞERLENDİRME NOTU 2\nSUNUM TESLİMİ',
            'FİNAL DEĞERLENDİRME YA DA FİNAL JURİ NOTU'
        ],
        weights: [30, 30, 40],
        instructorMult: 1.25,
        juryMembers: [
            'KATILIMCI HOCA 1 - Prof. Dr. Z. İnci Karabacak',
            'KATILIMCI HOCA 2 - Öğr. Gör. Zeynep Dağlı Curalı',
            'KATILIMCI HOCA 3 - Dr. Öğr. Üyesi Ersin Ertan',
            'KATILIMCI HOCA 4 - Dr. Öğr. Üyesi Suna Aydın ALTAY',
            'KATILIMCI HOCA 5 - Dr. Emre Mutlu'
        ],
        students: []
    });

    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return defaultState();
            const parsed = JSON.parse(raw);
            return { ...defaultState(), ...parsed };
        } catch {
            return defaultState();
        }
    }

    let state = loadState();
    let activeSubtab = 'merge';

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch {}
    }

    /* === DOM === */
    const studentInput = document.getElementById('sn-student-input');
    const addStudentBtn = document.getElementById('sn-add-student');
    const sortStudentsBtn = document.getElementById('sn-sort-students');
    const csvInput = document.getElementById('sn-csv-input');
    const csvBtn = document.getElementById('sn-csv-btn');
    const pullDcpcBtn = document.getElementById('sn-pull-dcpc-btn');
    const addJuryBtn = document.getElementById('sn-add-jury-btn');
    const transferFinalBtn = document.getElementById('sn-transfer-final-btn');
    const clearBtn = document.getElementById('sn-clear-btn');
    const exportExcelBtn = document.getElementById('sn-export-excel-btn');

    const subtabs = document.querySelectorAll('.xl-sheet-tab');
    const panes = {
        merge: document.getElementById('sn-pane-merge'),
        jury: document.getElementById('sn-pane-jury')
    };
    const weightBadge = document.getElementById('sn-weight-badge');
    const mergeTableWrap = document.getElementById('sn-merge-table-wrap');
    const juryTableWrap = document.getElementById('sn-jury-table-wrap');
    const activeStatsDiv = document.getElementById('sn-active-stats');

    /* === YARDIMCILAR === */
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));

    function clampScore(val) {
        const n = parseFloat(val);
        if (isNaN(n) || n < 0) return 0;
        if (n > 100) return 100;
        return n;
    }

    function getLetterGrade(score) {
        if (score >= 90) return 'AA';
        if (score >= 85) return 'BA';
        if (score >= 80) return 'BB';
        if (score >= 75) return 'CB';
        if (score >= 70) return 'CC';
        if (score >= 65) return 'DC';
        if (score >= 60) return 'DD';
        return 'FF';
    }

    function calcMergeTotal(st) {
        const w = state.weights;
        return (st.m1 * (w[0] / 100)) + (st.m2 * (w[1] / 100)) + (st.m3 * (w[2] / 100));
    }

    function calcJuryTotal(st) {
        const totalInstructors = 1 + state.juryMembers.length;
        if (totalInstructors <= 0) return 0;
        let sum = (st.jInstructor || 0) * state.instructorMult;
        for (let i = 0; i < state.juryMembers.length; i++) {
            sum += (st.jScores[i] || 0);
        }
        return sum / totalInstructors;
    }

    function createStudent(name, no = '') {
        return {
            id: 'sn_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
            name: name.trim(),
            no: no.trim(),
            m1: 0,
            m2: 0,
            m3: 0,
            jInstructor: 0,
            jScores: Array(MAX_JURY).fill(0)
        };
    }

    function parseCSVLine(line) {
        const result = [];
        let current = '', inQuotes = false;
        for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (inQuotes) {
                if (ch === '"') {
                    if (line[i + 1] === '"') { current += '"'; i++; }
                    else inQuotes = false;
                } else current += ch;
            } else {
                if (ch === '"') inQuotes = true;
                else if (ch === ',') { result.push(current); current = ''; }
                else current += ch;
            }
        }
        result.push(current);
        return result;
    }

    function updateStatusBadge() {
        if (activeSubtab === 'merge') {
            const sum = state.weights.reduce((a, b) => a + b, 0);
            weightBadge.textContent = sum === 100
                ? 'Ağırlık Toplamı: %100'
                : `Ağırlık Toplamı: %${sum} (100 olmalı)`;
            weightBadge.className = 'xl-status-pill ' + (sum === 100 ? 'ok' : 'warn');
        } else {
            weightBadge.textContent = `Katılımcı: ${1 + state.juryMembers.length} Hoca (Yürütücü ${state.instructorMult}x)`;
            weightBadge.className = 'xl-status-pill ok';
        }
    }

    /* === ALT SEKME GEÇİŞİ === */
    subtabs.forEach(btn => {
        btn.addEventListener('click', () => {
            activeSubtab = btn.dataset.subtab;
            subtabs.forEach(b => {
                const active = b.dataset.subtab === activeSubtab;
                b.classList.toggle('active', active);
                b.setAttribute('aria-selected', String(active));
            });
            Object.entries(panes).forEach(([k, el]) => {
                el.hidden = k !== activeSubtab;
            });
            addJuryBtn.hidden = activeSubtab !== 'jury';
            transferFinalBtn.hidden = activeSubtab !== 'jury';
            if (activeSubtab === 'merge') renderMergeTable();
            else renderJuryTable();
            updateStatusBadge();
            renderActiveStats();
        });
    });

    /* === ÖĞRENCİ İŞLEMLERİ === */
    function addStudentFromInput() {
        const name = studentInput.value.trim();
        if (!name) { alert('Öğrenci adı boş olamaz.'); return; }
        if (state.students.some(s => s.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr'))) {
            alert('Bu öğrenci zaten listede.');
            return;
        }
        state.students.push(createStudent(name));
        studentInput.value = '';
        saveState();
        renderAll();
    }

    addStudentBtn.addEventListener('click', addStudentFromInput);
    studentInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); addStudentFromInput(); }
    });

    sortStudentsBtn.addEventListener('click', () => {
        if (!state.students.length) return;
        state.students.sort((a, b) => a.name.localeCompare(b.name, 'tr'));
        saveState();
        renderAll();
    });

    csvBtn.addEventListener('click', () => csvInput.click());
    csvInput.addEventListener('change', e => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = ev => {
            const lines = ev.target.result.split(/\r?\n/).filter(l => l.trim());
            if (lines.length < 2) { alert('CSV boş veya geçersiz.'); return; }
            const headers = parseCSVLine(lines[0]).map(h => h.trim().toLowerCase());
            const adIdx = headers.findIndex(h => h === 'ad');
            const soyadIdx = headers.findIndex(h => h === 'soyad');
            const noIdx = headers.findIndex(h => h === 'numara');
            if (adIdx === -1 || soyadIdx === -1) {
                alert('"Ad" ve "Soyad" sütunları bulunamadı.');
                return;
            }
            let added = 0, skipped = 0;
            for (let i = 1; i < lines.length; i++) {
                const cols = parseCSVLine(lines[i]);
                const fullName = `${(cols[adIdx] || '').trim()} ${(cols[soyadIdx] || '').trim()}`.trim();
                const no = noIdx !== -1 ? (cols[noIdx] || '').trim() : '';
                if (!fullName) continue;
                if (state.students.some(s => s.name.toLocaleLowerCase('tr') === fullName.toLocaleLowerCase('tr'))) {
                    skipped++;
                    continue;
                }
                state.students.push(createStudent(fullName, no));
                added++;
            }
            saveState();
            renderAll();
            alert(`${added} öğrenci eklendi` + (skipped ? `, ${skipped} öğrenci zaten kayıtlı.` : '.'));
        };
        reader.readAsText(file, 'UTF-8');
        csvInput.value = '';
    });

    pullDcpcBtn.addEventListener('click', () => {
        const rows = document.querySelectorAll('#gradingTableContainer tbody tr');
        if (!rows.length) {
            alert('DÇ / PÇ Hesaplayıcı tablosunda henüz öğrenci yok.');
            return;
        }
        let added = 0;
        rows.forEach(tr => {
            const noEl = tr.querySelector('.student-no-col');
            const nameEl = tr.querySelector('.student-name-col');
            const name = nameEl ? nameEl.textContent.trim() : '';
            const no = noEl ? noEl.textContent.trim() : '';
            if (!name) return;
            if (state.students.some(s => s.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr'))) return;
            state.students.push(createStudent(name, no));
            added++;
        });
        const dcpcCourse = document.getElementById('courseCode')?.value.trim();
        const dcpcInstr = document.getElementById('instructorName')?.value.trim();
        if (dcpcCourse) state.course = dcpcCourse;
        if (dcpcInstr) state.instructor = dcpcInstr;
        saveState();
        renderAll();
        alert(added > 0 ? `${added} öğrenci DÇ / PÇ tablosundan aktarıldı.` : 'Tüm öğrenciler zaten listede.');
    });

    clearBtn.addEventListener('click', () => {
        if (!confirm('Son Not Hesaplayıcı içindeki tüm öğrenci ve notlar temizlensin mi?')) return;
        state.students = [];
        saveState();
        renderAll();
    });

    addJuryBtn.addEventListener('click', () => {
        if (state.juryMembers.length >= MAX_JURY) {
            alert(`En fazla ${MAX_JURY} katılımcı hoca eklenebilir.`);
            return;
        }
        state.juryMembers.push(`KATILIMCI HOCA ${state.juryMembers.length + 1}`);
        saveState();
        renderJuryTable();
        updateStatusBadge();
    });

    transferFinalBtn.addEventListener('click', () => {
        if (!state.students.length) { alert('Aktarılacak öğrenci yok.'); return; }
        if (!confirm('Jüri toplam puanları Birleştirme sekmesindeki Final sütununa aktarılsın mı?')) return;
        state.students.forEach(st => {
            const raw = calcJuryTotal(st);
            st.m3 = Math.round(Math.min(100, raw) * 100) / 100;
        });
        saveState();
        renderMergeTable();
        alert('Jüri puanları Final sütununa aktarıldı.');
    });

    /* === HÜCRE GÜNCELLEME HANDLERLARI === */
    window.snDeleteStudent = id => {
        if (!confirm('Bu öğrenciyi silmek istiyor musunuz?')) return;
        state.students = state.students.filter(s => s.id !== id);
        saveState();
        renderAll();
    };

    window.snSetMeta = (field, val) => {
        state[field] = val;
        saveState();
    };

    window.snSetWeight = (idx, val) => {
        const n = parseFloat(val);
        state.weights[idx] = isNaN(n) || n < 0 ? 0 : n;
        saveState();
        updateStatusBadge();
        state.students.forEach(st => {
            const total = calcMergeTotal(st);
            const totEl = document.getElementById(`sn-mtot-${st.id}`);
            const letEl = document.getElementById(`sn-mlet-${st.id}`);
            if (totEl) totEl.textContent = total.toFixed(1);
            if (letEl) letEl.textContent = getLetterGrade(total);
        });
        renderActiveStats();
    };

    window.snSetMult = (inp, val, commit) => {
        const n = parseFloat(val);
        const safe = isNaN(n) || n < 1 ? 1 : Math.min(n, 3);
        state.instructorMult = safe;
        if (commit) inp.value = safe;
        saveState();
        updateStatusBadge();
        state.students.forEach(st => {
            const total = calcJuryTotal(st);
            const totEl = document.getElementById(`sn-jtot-${st.id}`);
            const letEl = document.getElementById(`sn-jlet-${st.id}`);
            if (totEl) totEl.textContent = total.toFixed(1);
            if (letEl) letEl.textContent = getLetterGrade(total);
        });
        renderActiveStats();
    };

    window.snSetLabel = (idx, val) => {
        state.labels[idx] = val;
        saveState();
    };

    window.snSetJuryName = (idx, val) => {
        state.juryMembers[idx] = val;
        saveState();
    };

    window.snRemoveJury = idx => {
        if (state.juryMembers.length <= 1) {
            alert('En az 1 katılımcı hoca bulunmalıdır.');
            return;
        }
        state.juryMembers.splice(idx, 1);
        state.students.forEach(st => {
            st.jScores.splice(idx, 1);
            st.jScores.push(0);
        });
        saveState();
        renderJuryTable();
        updateStatusBadge();
    };

    window.snUpdateMerge = (inp, id, field, commit) => {
        const st = state.students.find(s => s.id === id);
        if (!st) return;
        const v = clampScore(inp.value);
        if (commit) inp.value = v;
        st[field] = v;
        saveState();
        const total = calcMergeTotal(st);
        const totEl = document.getElementById(`sn-mtot-${id}`);
        const letEl = document.getElementById(`sn-mlet-${id}`);
        if (totEl) totEl.textContent = total.toFixed(1);
        if (letEl) letEl.textContent = getLetterGrade(total);
        renderActiveStats();
    };

    window.snUpdateJury = (inp, id, idx, commit) => {
        const st = state.students.find(s => s.id === id);
        if (!st) return;
        const v = clampScore(inp.value);
        if (commit) inp.value = v;
        if (idx === -1) st.jInstructor = v;
        else st.jScores[idx] = v;
        saveState();
        const total = calcJuryTotal(st);
        const totEl = document.getElementById(`sn-jtot-${id}`);
        const letEl = document.getElementById(`sn-jlet-${id}`);
        if (totEl) totEl.textContent = total.toFixed(1);
        if (letEl) letEl.textContent = getLetterGrade(total);
        renderActiveStats();
    };

    /* === SEKME 1 RENDER: ARA DEĞ. VE FİNAL BİRLEŞTİRME === */
    function renderMergeTable() {
        let html = `<table class="xl-table">
            <thead>
                <!-- SATIR 1 -->
                <tr>
                    <th colspan="4" class="xl-yellow">
                        TOBB EKONOMİ VE TEKNOLOJİ ÜNİVERSİTESİ - MİMARLIK VE TASARIM FAKÜLTESİ / GÖRSEL İLETİŞİM TASARIMI DEĞERLENDİRME KRİTERİ FORMU
                    </th>
                    <th class="xl-gray">SON PUAN NOTLANDIRMASI</th>
                    <th class="xl-green">
                        <input class="xl-cell-input" value="${esc(state.term)}" oninput="snSetMeta('term',this.value)" placeholder="Dönem..." />
                        <input class="xl-cell-input" value="${esc(state.course)}" oninput="snSetMeta('course',this.value)" placeholder="Ders Kodu..." />
                    </th>
                    <th class="xl-yellow">
                        <div style="font-size:11px;opacity:.75">TARİH:</div>
                        <input class="xl-cell-input" value="${esc(state.date)}" oninput="snSetMeta('date',this.value)" placeholder="Tarih..." />
                    </th>
                </tr>
                <!-- SATIR 2 -->
                <tr>
                    <th class="xl-red" style="min-width:225px;font-size:12px">
                        B ve C SÜTUNUNA ARA DEĞERLENDİRME AĞIRLIK YÜZDESİNİ,<br>D SÜTUNUNA FİNAL TESLİM / JÜRİ AĞIRLIK YÜZDESİNİ YAZINIZ!
                    </th>
                    <th class="xl-blue">
                        <input type="number" min="0" max="100" class="xl-cell-input xl-weight-big" value="${state.weights[0]}" oninput="snSetWeight(0,this.value)" />
                    </th>
                    <th class="xl-blue">
                        <input type="number" min="0" max="100" class="xl-cell-input xl-weight-big" value="${state.weights[1]}" oninput="snSetWeight(1,this.value)" />
                    </th>
                    <th class="xl-blue">
                        <input type="number" min="0" max="100" class="xl-cell-input xl-weight-big" value="${state.weights[2]}" oninput="snSetWeight(2,this.value)" />
                    </th>
                    <th class="xl-peach">TOPLAM</th>
                    <th class="xl-pink">HARF NOTU</th>
                    <th>
                        <div style="font-size:11px;font-weight:700">DERS YÜRÜTÜCÜSÜ:</div>
                        <input class="xl-cell-input" value="${esc(state.instructor)}" oninput="snSetMeta('instructor',this.value)" placeholder="Ad Soyad" />
                    </th>
                </tr>
                <!-- SATIR 3 -->
                <tr>
                    <th class="xl-cyan" style="font-size:12px">
                        Öğrenci değerlendirme puanları 100 üzerinden yazılmalıdır.
                    </th>
                    <th>
                        <textarea rows="2" class="xl-cell-textarea" style="font-weight:700;text-align:center" oninput="snSetLabel(0,this.value)">${esc(state.labels[0])}</textarea>
                    </th>
                    <th>
                        <textarea rows="2" class="xl-cell-textarea" style="font-weight:700;text-align:center" oninput="snSetLabel(1,this.value)">${esc(state.labels[1])}</textarea>
                    </th>
                    <th>
                        <textarea rows="2" class="xl-cell-textarea" style="font-weight:700;text-align:center" oninput="snSetLabel(2,this.value)">${esc(state.labels[2])}</textarea>
                    </th>
                    <th></th>
                    <th></th>
                    <th class="xl-sign-cell">İMZA:</th>
                </tr>
            </thead>
            <tbody>`;

        if (!state.students.length) {
            html += `<tr>
                <td colspan="7" class="placeholder-text">
                    Henüz öğrenci eklenmedi. Yukarıdaki çubuktan öğrenci ekleyin, CSV yükleyin veya DÇ/PÇ'den çekin.
                </td>
            </tr>`;
        } else {
            state.students.forEach(st => {
                const total = calcMergeTotal(st);
                const letter = getLetterGrade(total);
                html += `<tr class="xl-student-row">
                    <td class="xl-name-cell">${esc(st.name)}</td>
                    <td style="text-align:center"><input type="number" min="0" max="100" step="0.5" class="xl-num-input" value="${st.m1}" oninput="snUpdateMerge(this,'${st.id}','m1',false)" onchange="snUpdateMerge(this,'${st.id}','m1',true)" /></td>
                    <td style="text-align:center"><input type="number" min="0" max="100" step="0.5" class="xl-num-input" value="${st.m2}" oninput="snUpdateMerge(this,'${st.id}','m2',false)" onchange="snUpdateMerge(this,'${st.id}','m2',true)" /></td>
                    <td style="text-align:center"><input type="number" min="0" max="100" step="0.5" class="xl-num-input" value="${st.m3}" oninput="snUpdateMerge(this,'${st.id}','m3',false)" onchange="snUpdateMerge(this,'${st.id}','m3',true)" /></td>
                    <td id="sn-mtot-${st.id}" class="xl-total-cell">${total.toFixed(1)}</td>
                    <td id="sn-mlet-${st.id}" class="xl-letter-cell">${letter}</td>
                    <td style="text-align:right"><button type="button" class="xl-del-btn" onclick="snDeleteStudent('${st.id}')">Sil</button></td>
                </tr>`;
            });
        }

        html += '</tbody></table>';
        mergeTableWrap.innerHTML = html;
    }

    /* === SEKME 2 RENDER: AĞIRLIKLI HOCA JURİ DEĞ. === */
    function renderJuryTable() {
        const jCount = state.juryMembers.length;
        const totalInstructors = 1 + jCount;
        const yellowSpan = jCount >= 2 ? 2 : 1;
        const graySpan = Math.max(1, jCount - 1);

        let html = `<table class="xl-table">
            <thead>
                <!-- SATIR 1 -->
                <tr>
                    <th colspan="${yellowSpan}" class="xl-yellow" style="font-size:12px">
                        TOBB ETÜ - MİMARLIK VE TASARIM FAKÜLTESİ / GÖRSEL İLETİŞİM TASARIMI DEĞERLENDİRME FORMU
                    </th>
                    <th colspan="${graySpan}" class="xl-gray">
                        FİNAL JÜRİ AĞIRLIKLI HOCA DEĞERLENDİRMESİ
                    </th>
                    <th class="xl-red" style="font-size:10.5px;min-width:130px">
                        KATILAN HOCA SAYISI<br>(DERSİN HOCASI DAHİL)
                    </th>
                    <th class="xl-red xl-jury-count-big">${totalInstructors}</th>
                    <th class="xl-green" style="min-width:140px">
                        <input class="xl-cell-input" value="${esc(state.term)}" oninput="snSetMeta('term',this.value)" />
                        <input class="xl-cell-input" value="${esc(state.course)}" oninput="snSetMeta('course',this.value)" />
                    </th>
                    <th class="xl-yellow">
                        <div style="font-size:11px;opacity:.75">TARİH:</div>
                        <input class="xl-cell-input" value="${esc(state.date)}" oninput="snSetMeta('date',this.value)" />
                    </th>
                </tr>
                <!-- SATIR 2 -->
                <tr>
                    <th class="xl-blue" style="min-width:195px">TÜM NOTLAR 100 ÜZERİNDENDİR.</th>
                    <th class="xl-dark" style="min-width:170px;font-size:11.5px">
                        <input class="xl-cell-input" style="color:#fff;font-weight:700" value="${esc(state.instructor)}" oninput="snSetMeta('instructor',this.value)" placeholder="Ders Yürütücüsü" />
                        <div class="xl-mult-inline">
                            <span>Çarpan:</span>
                            <input type="number" step="0.05" min="1" max="3" value="${state.instructorMult}" oninput="snSetMult(this,this.value,false)" onchange="snSetMult(this,this.value,true)" />
                            <span>x</span>
                        </div>
                    </th>`;

        state.juryMembers.forEach((name, i) => {
            html += `<th class="xl-blue">
                <div class="xl-jury-head-wrap">
                    <div class="xl-jury-head-top">
                        <span>HOCA ${i + 1}</span>
                        <button type="button" class="xl-jury-del" onclick="snRemoveJury(${i})" title="Sütunu kaldır">&times;</button>
                    </div>
                    <textarea rows="2" class="xl-cell-textarea" style="font-size:11.5px;font-weight:600" oninput="snSetJuryName(${i},this.value)">${esc(name)}</textarea>
                </div>
            </th>`;
        });

        html += `   <th class="xl-peach">TOPLAM</th>
                    <th class="xl-pink">HARF NOTU</th>
                    <th>
                        <div style="font-size:11px;font-weight:700">İMZA:</div>
                    </th>
                </tr>
            </thead>
            <tbody>`;

        if (!state.students.length) {
            html += `<tr>
                <td colspan="${5 + jCount}" class="placeholder-text">
                    Henüz öğrenci eklenmedi. Yukarıdaki çubuktan öğrenci ekleyin, CSV yükleyin veya DÇ/PÇ'den çekin.
                </td>
            </tr>`;
        } else {
            state.students.forEach(st => {
                const total = calcJuryTotal(st);
                const letter = getLetterGrade(total);
                html += `<tr class="xl-student-row">
                    <td class="xl-name-cell">${esc(st.name)}</td>
                    <td style="text-align:center"><input type="number" min="0" max="100" step="0.5" class="xl-num-input" value="${st.jInstructor}" oninput="snUpdateJury(this,'${st.id}',-1,false)" onchange="snUpdateJury(this,'${st.id}',-1,true)" /></td>`;

                state.juryMembers.forEach((_, i) => {
                    const val = st.jScores[i] ?? 0;
                    html += `<td style="text-align:center"><input type="number" min="0" max="100" step="0.5" class="xl-num-input" value="${val}" oninput="snUpdateJury(this,'${st.id}',${i},false)" onchange="snUpdateJury(this,'${st.id}',${i},true)" /></td>`;
                });

                html += `<td id="sn-jtot-${st.id}" class="xl-total-cell">${total.toFixed(1)}</td>
                    <td id="sn-jlet-${st.id}" class="xl-letter-cell">${letter}</td>
                    <td style="text-align:right"><button type="button" class="xl-del-btn" onclick="snDeleteStudent('${st.id}')">Sil</button></td>
                </tr>`;
            });
        }

        html += '</tbody></table>';
        juryTableWrap.innerHTML = html;
    }

    /* === HARF NOTU DAĞILIMI ÖZETİ === */
    function renderActiveStats() {
        const isMerge = activeSubtab === 'merge';
        const title = isMerge ? 'Birleştirme Harf Notu Dağılımı' : 'Jüri Harf Notu Dağılımı';
        const scores = state.students.map(isMerge ? calcMergeTotal : calcJuryTotal);

        if (!scores.length) {
            activeStatsDiv.innerHTML = `<div class="sn-stats-top"><h3>${title}</h3><div class="sn-stats-summary">İstatistik için öğrenci ekleyin.</div></div>`;
            return;
        }
        const grades = ['AA', 'BA', 'BB', 'CB', 'CC', 'DC', 'DD', 'FF'];
        const counts = Object.fromEntries(grades.map(g => [g, 0]));
        let sum = 0, pass = 0;
        scores.forEach(sc => {
            sum += sc;
            counts[getLetterGrade(sc)]++;
            if (sc >= 60) pass++;
        });
        const avg = sum / scores.length;
        const passRate = (pass / scores.length) * 100;

        activeStatsDiv.innerHTML = `
            <div class="sn-stats-top">
                <h3>${title}</h3>
                <div class="sn-stats-summary">
                    <span>Öğrenci: <strong>${scores.length}</strong></span>
                    <span>Ortalama: <strong>${avg.toFixed(2)}</strong></span>
                    <span>Başarı (≥60): <strong>%${passRate.toFixed(1)}</strong></span>
                </div>
            </div>
            <div class="sn-grade-dist">
                ${grades.map(g => `
                    <div class="sn-dist-box ${g === 'FF' ? 'fail' : ''}">
                        <b>${g}</b>
                        <span>${counts[g]}</span>
                    </div>
                `).join('')}
            </div>
        `;
    }

    /* === 3 SEKMELİ EXCEL DIŞA AKTARIMI === */
    function letterFormula(cellRef) {
        return `IF(${cellRef}>=90,"AA",IF(${cellRef}>=85,"BA",IF(${cellRef}>=80,"BB",IF(${cellRef}>=75,"CB",IF(${cellRef}>=70,"CC",IF(${cellRef}>=65,"DC",IF(${cellRef}>=60,"DD","FF")))))))`;
    }

    function exportSonNotExcel() {
        if (typeof XLSX === 'undefined') { alert('XLSX kütüphanesi yüklenemedi.'); return; }
        if (!state.students.length) { alert('Excel oluşturmak için önce en az 1 öğrenci ekleyin.'); return; }

        const termCourse = `${state.term || ''}\n${state.course || ''}`.trim();
        const instrText = `DERS YÜRÜTÜCÜSÜ: ${state.instructor || ''}`;
        const dateText = `TARİH: ${state.date || ''}`;

        /* 1) ARA DEĞ. VE FİNAL BİRLEŞTİRME */
        const ws1Data = [
            [
                'TOBB EKONOMİ VE TEKNOLOJİ ÜNİVERSİTESİ - MİMARLIK VE TASARIM FAKÜLTESİ / GÖRSEL İLETİŞİM TASARIMI DEĞERLENDİRME KRİTERİ FORMU',
                '', '', '', 'SON PUAN NOTLANDIRMASI', termCourse, '', '', '', '', '', dateText, ''
            ],
            [
                'B ve C SÜTUNUNA ARA DEĞERLENDİRME AĞIRLIK YÜZDESİNİ,\nD SÜTUNUNA FİNAL TESLİM/ JURİ AĞIRLIK YÜZDESİNİ YAZINIZ!',
                state.weights[0], state.weights[1], state.weights[2], 'TOPLAM', 'HARF NOTU', instrText
            ],
            [
                'Öğrenci değerlendirme puanları 100 üzerinden yazılmalıdır.',
                state.labels[0], state.labels[1], state.labels[2], '', '', 'İMZA: '
            ]
        ];

        state.students.forEach((st, i) => {
            const r = 4 + i;
            ws1Data.push([
                st.name, st.m1, st.m2, st.m3,
                { f: `B${r}*($B$2/100)+C${r}*($C$2/100)+D${r}*($D$2/100)` },
                { f: letterFormula(`E${r}`) }
            ]);
        });

        const ws1 = XLSX.utils.aoa_to_sheet(ws1Data);
        ws1['!merges'] = [
            { s: { r: 0, c: 0 }, e: { r: 0, c: 3 } },
            { s: { r: 0, c: 5 }, e: { r: 0, c: 8 } },
            { s: { r: 0, c: 11 }, e: { r: 0, c: 12 } }
        ];
        ws1['!cols'] = [{ wch: 30 }, { wch: 24 }, { wch: 24 }, { wch: 26 }, { wch: 14 }, { wch: 14 }, { wch: 34 }];
        ws1['!rows'] = [{ hpt: 44 }, { hpt: 42 }, { hpt: 40 }];

        /* 2) AĞIRLIKLI HOCA JURİ DEĞ. */
        const totalJury = 1 + state.juryMembers.length;
        const juryHeaders = [];
        for (let i = 0; i < MAX_JURY; i++) {
            juryHeaders.push(state.juryMembers[i] || `KATILIMCI HOCA ${i + 1}`);
        }

        const ws2Data = [
            [
                'TOBB EKONOMİ VE TEKNOLOJİ ÜNİVERSİTESİ - MİMARLIK VE TASARIM FAKÜLTESİ / GÖRSEL İLETİŞİM TASARIMI DEĞERLENDİRME KRİTERİ FORMU',
                '', '', '', '', 'FİNAL JÜRİ AĞIRLIKLI HOCA DEĞERLENDİRMESİ', '', '', '', '',
                'ÖNEMLİ! SAĞDAKİ KAREYE KAÇ HOCA KATILDIĞINI YAZIN (DERSİN HOCASI DAHİL)', '', '',
                totalJury, `${state.term || ''} ${state.course || ''}`.trim(), '', '', '', '', '', dateText
            ],
            [
                'TÜM NOTLAR 100 ÜZERİNDENDİR.',
                `${state.instructor || 'DERS YÜRÜTÜCÜSÜ'} (DERS YÜRÜTÜCÜSÜ) - ${state.instructorMult}x ağırlık`,
                ...juryHeaders, 'TOPLAM', 'HARF NOTU', instrText, '', ''
            ]
        ];

        state.students.forEach((st, i) => {
            const r = 3 + i;
            const scoresRow = [];
            for (let j = 0; j < MAX_JURY; j++) {
                scoresRow.push(j < state.juryMembers.length ? (st.jScores[j] ?? 0) : null);
            }
            const row = [
                st.name, st.jInstructor ?? 0, ...scoresRow,
                { f: `(((B${r}*${state.instructorMult})+SUM(C${r}:N${r}))/$N$1)` },
                { f: letterFormula(`O${r}`) }
            ];
            if (i === 0) row.push('İMZA: ');
            ws2Data.push(row);
        });

        const ws2 = XLSX.utils.aoa_to_sheet(ws2Data);
        ws2['!merges'] = [
            { s: { r: 0, c: 0 }, e: { r: 0, c: 4 } },
            { s: { r: 0, c: 5 }, e: { r: 0, c: 9 } },
            { s: { r: 0, c: 10 }, e: { r: 0, c: 12 } },
            { s: { r: 1, c: 16 }, e: { r: 1, c: 18 } },
            { s: { r: 2, c: 16 }, e: { r: 4, c: 18 } }
        ];
        ws2['!cols'] = [{ wch: 26 }, { wch: 28 }, ...Array(MAX_JURY).fill({ wch: 20 }), { wch: 12 }, { wch: 12 }, { wch: 26 }];
        ws2['!rows'] = [{ hpt: 48 }, { hpt: 42 }];

        /* 3) BOŞ -FİNAL JÜRİSİ - HOCALARA */
        const ws3Data = [
            [
                'TOBB EKONOMİ VE TEKNOLOJİ ÜNİVERSİTESİ - MİMARLIK VE TASARIM FAKÜLTESİ / GÖRSEL İLETİŞİM TASARIMI JÜRİ DEĞERLENDİRMESİ',
                '', '', '', '', 'FİNAL JÜRİ DEĞERLENDİRMESİ', '', '',
                `${state.term || ''} ${state.course || ''}`.trim(), '', '', '', dateText, ''
            ],
            ['Öğrenci Ad - Soyad', '', '', '', '', '/100 NOT', 'HARF NOTU', instrText, '', '', '', '']
        ];

        state.students.forEach((st, i) => {
            const row = [st.name, '', '', '', '', '', ''];
            if (i === 0) row.push('İMZA: ');
            ws3Data.push(row);
        });

        const ws3 = XLSX.utils.aoa_to_sheet(ws3Data);
        ws3['!merges'] = [
            { s: { r: 0, c: 0 }, e: { r: 0, c: 4 } },
            { s: { r: 0, c: 5 }, e: { r: 0, c: 7 } },
            { s: { r: 0, c: 8 }, e: { r: 0, c: 11 } },
            { s: { r: 0, c: 12 }, e: { r: 0, c: 13 } },
            { s: { r: 1, c: 7 }, e: { r: 1, c: 11 } },
            { s: { r: 2, c: 7 }, e: { r: 3, c: 11 } }
        ];
        ws3['!cols'] = [{ wch: 28 }, { wch: 6 }, { wch: 6 }, { wch: 6 }, { wch: 6 }, { wch: 14 }, { wch: 14 }, { wch: 30 }];
        ws3['!rows'] = [{ hpt: 42 }, { hpt: 28 }];

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws1, 'ARA DEĞ. VE FİNAL BİRLEŞTİRME');
        XLSX.utils.book_append_sheet(wb, ws2, 'AĞIRLIKLI HOCA JURİ DEĞ.');
        XLSX.utils.book_append_sheet(wb, ws3, 'BOŞ -FİNAL JÜRİSİ - HOCALARA');

        const safeCourse = (state.course || 'GIT').replace(/[^a-zA-Z0-9ğüşöçıİĞÜŞÖÇ_-]+/g, '_');
        XLSX.writeFile(wb, `TOBB_ETU_${safeCourse}_Son_Not.xlsx`);
    }

    exportExcelBtn.addEventListener('click', exportSonNotExcel);

    /* === İLK RENDER === */
    function renderAll() {
        renderMergeTable();
        renderJuryTable();
        updateStatusBadge();
        renderActiveStats();
    }

    renderAll();
});
