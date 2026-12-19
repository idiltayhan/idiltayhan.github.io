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

    // 89.99999999999999 gibi bilgisayar küsuratları harf notunu düşürmesin
    const cleanScore = n => Math.round(n * 1e6) / 1e6;

    function calcMergeTotal(st) {
        const w = state.weights;
        return (st.m1 * (w[0] / 100)) + (st.m2 * (w[1] / 100)) + (st.m3 * (w[2] / 100));
    }

    function calcJuryTotal(st) {
        // Ağırlıklı ortalama: yürütücü "çarpan" kadar, diğer her hoca 1 sayılır.
        // Bölen de toplam ağırlıktır (ör. 1.25 + 5 = 6.25); sonuç 100'ü aşamaz.
        const totalWeight = state.instructorMult + state.juryMembers.length;
        let sum = (st.jInstructor || 0) * state.instructorMult;
        for (let i = 0; i < state.juryMembers.length; i++) {
            sum += (st.jScores[i] || 0);
        }
        return cleanScore(sum / totalWeight);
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

    // CSV'yi oku: BOM'u atar, ; ya da , ayracını tanır, tırnak içindeki virgül ve satır sonlarını korur
    function parseCSV(text) {
        text = String(text || '').replace(/^\uFEFF/, '');
        const first = text.split(/\r?\n/, 1)[0] || '';
        const delim = first.split(';').length > first.split(',').length ? ';' : ',';
        const rows = [];
        let row = [], cur = '', q = false;
        for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            if (q) {
                if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
                else cur += ch;
            } else if (ch === '"') q = true;
            else if (ch === delim) { row.push(cur); cur = ''; }
            else if (ch === '\n' || ch === '\r') {
                if (ch === '\r' && text[i + 1] === '\n') i++;
                row.push(cur); rows.push(row); row = []; cur = '';
            } else cur += ch;
        }
        row.push(cur); rows.push(row);
        return rows.filter(r => r.some(c => c.trim()));
    }
    const nameKey = n => String(n || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();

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
            const rows = parseCSV(ev.target.result);
            if (rows.length < 2) { alert('CSV boş veya geçersiz.'); return; }
            const headers = rows[0].map(h => h.trim().toLocaleLowerCase('tr'));
            const adIdx = headers.findIndex(h => h === 'ad');
            const soyadIdx = headers.findIndex(h => h === 'soyad');
            const noIdx = headers.findIndex(h => h === 'numara');
            if (adIdx === -1 || soyadIdx === -1) {
                alert('"Ad" ve "Soyad" sütunları bulunamadı.');
                return;
            }
            // Liste CSV'deki sıraya göre kurulur; zaten ekli olanlar notlarıyla birlikte yerine taşınır.
            const byKey = new Map(state.students.map(s => [nameKey(s.name), s]));
            const ordered = [], seen = new Set();
            let added = 0, existing = 0, dup = 0;
            for (let i = 1; i < rows.length; i++) {
                const cols = rows[i];
                const fullName = `${(cols[adIdx] || '').trim()} ${(cols[soyadIdx] || '').trim()}`.replace(/\s+/g, ' ').trim();
                const no = noIdx !== -1 ? (cols[noIdx] || '').trim() : '';
                if (!fullName) continue;
                const k = nameKey(fullName);
                if (seen.has(k)) { dup++; continue; }
                seen.add(k);
                let st = byKey.get(k);
                if (st) { if (!st.no && no) st.no = no; existing++; }
                else { st = createStudent(fullName, no); added++; }
                ordered.push(st);
            }
            // CSV'deki öğrenciler blok halinde, zaten listede olan ilk eşleşmenin yerine konur; eşleşme yoksa sona eklenir
            const firstHit = state.students.findIndex(s => seen.has(nameKey(s.name)));
            const others = state.students.filter(s => !seen.has(nameKey(s.name)));
            const at = firstHit === -1 ? others.length : state.students.slice(0, firstHit).filter(s => !seen.has(nameKey(s.name))).length;
            state.students = [...others.slice(0, at), ...ordered, ...others.slice(at)];
            saveState();
            renderAll();
            alert(`${added} öğrenci eklendi` +
                  (existing ? `, ${existing} öğrenci zaten listedeydi` : '') +
                  (dup ? `, CSV'de ${dup} tekrar eden satır atlandı` : '') +
                  '. Liste CSV\'deki sıraya göre düzenlendi.');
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
        renderActiveStats();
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
        renderActiveStats();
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

    /* ====================================================================
       3 SEKMELİ EXCEL DIŞA AKTARIMI
       Dış kütüphane KULLANMAZ. TOBB ETÜ GİT şablonunun kendi stil ve tema
       dosyaları aşağıya gömülüdür; hücre stilleri şablondaki stil
       numaralarıyla (s="..") yazıldığı için renk, font ve hizalamalar
       şablonla aynıdır ve internet bağlantısından etkilenmez.
       ==================================================================== */
    const XL_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    const XL_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    const XL_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const XL_STYLES = '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" mc:Ignorable="x14ac x16r2 xr" xmlns:x14ac="http://schemas.microsoft.com/office/spreadsheetml/2009/9/ac" xmlns:x16r2="http://schemas.microsoft.com/office/spreadsheetml/2015/02/main" xmlns:xr="http://schemas.microsoft.com/office/spreadsheetml/2014/revision"><fonts count="22"><font><sz val="11"/><color theme="1"/><name val="Aptos Narrow"/><scheme val="minor"/></font><font><sz val="11"/><color theme="1"/><name val="Aptos Narrow"/></font><font><sz val="11"/><name val="Aptos Narrow"/></font><font><b/><sz val="11"/><color rgb="FF000000"/><name val="Aptos Narrow"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Aptos Narrow"/></font><font><b/><sz val="24"/><color rgb="FF000000"/><name val="Arial"/></font><font><b/><sz val="11"/><color theme="1"/><name val="Aptos Narrow"/></font><font><sz val="11"/><color theme="1"/><name val="Arial"/></font><font><sz val="10"/><color theme="1"/><name val="Aptos Narrow"/></font><font><sz val="11"/><color rgb="FF000000"/><name val="Aptos Narrow"/></font><font><sz val="9"/><color rgb="FFFFFFFF"/><name val="Aptos Narrow"/></font><font><sz val="48"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><sz val="10"/><color theme="0"/><name val="Aptos Narrow"/></font><font><sz val="9"/><color rgb="FF000000"/><name val="Arial"/></font><font><sz val="9"/><color rgb="FF000000"/><name val="Aptos Narrow"/></font><font><sz val="9"/><color theme="1"/><name val="Arial"/></font><font><sz val="9"/><color theme="1"/><name val="Aptos Narrow"/></font><font><b/><u/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Aptos Narrow"/></font><font><b/><sz val="11"/><color rgb="FFD86DCD"/><name val="Aptos Narrow"/></font><font><sz val="10"/><color rgb="FFFFFFFF"/><name val="Aptos Narrow"/></font><font><b/><sz val="10"/><color rgb="FFA6C9EC"/><name val="Aptos Narrow"/></font><font><b/><sz val="11"/><color rgb="FF45D65A"/><name val="Aptos Narrow"/></font></fonts><fills count="12"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFFF00"/><bgColor rgb="FFFFFF00"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/><bgColor rgb="FFF2F2F2"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFC1F1C8"/><bgColor rgb="FFC1F1C8"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor theme="0"/><bgColor theme="0"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFC00000"/><bgColor rgb="FFC00000"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDBE9F7"/><bgColor rgb="FFDBE9F7"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFAE2D5"/><bgColor rgb="FFFAE2D5"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1CEEE"/><bgColor rgb="FFF1CEEE"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFC0E4F5"/><bgColor rgb="FFC0E4F5"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF3A3A3A"/><bgColor rgb="FF3A3A3A"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="57"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"/><xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="4" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1"/></xf><xf numFmtId="0" fontId="5" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="1" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="1" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="10" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="6" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="6" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf><xf numFmtId="0" fontId="7" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="6" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="9" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="7" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="11" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="6" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1"/></xf><xf numFmtId="0" fontId="12" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="13" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="14" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="15" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="16" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="7" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment wrapText="1"/></xf><xf numFmtId="0" fontId="7" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf><xf numFmtId="0" fontId="7" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf numFmtId="0" fontId="1" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"/><xf numFmtId="0" fontId="1" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf numFmtId="0" fontId="7" fillId="0" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"/><xf numFmtId="0" fontId="1" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="9" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="10" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf><xf numFmtId="0" fontId="8" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="9" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" shrinkToFit="1"/></xf><xf numFmtId="0" fontId="11" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" shrinkToFit="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/><tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/></styleSheet>';
    const XL_THEME = '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Sheets"><a:themeElements><a:clrScheme name="Sheets"><a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="000000"/></a:dk2><a:lt2><a:srgbClr val="FFFFFF"/></a:lt2><a:accent1><a:srgbClr val="145F82"/></a:accent1><a:accent2><a:srgbClr val="E87331"/></a:accent2><a:accent3><a:srgbClr val="186C24"/></a:accent3><a:accent4><a:srgbClr val="0F9ED5"/></a:accent4><a:accent5><a:srgbClr val="A02B93"/></a:accent5><a:accent6><a:srgbClr val="4EA72E"/></a:accent6><a:hlink><a:srgbClr val="467886"/></a:hlink><a:folHlink><a:srgbClr val="467886"/></a:folHlink></a:clrScheme><a:fontScheme name="Sheets"><a:majorFont><a:latin typeface="Aptos Narrow"/><a:ea typeface="Aptos Narrow"/><a:cs typeface="Aptos Narrow"/></a:majorFont><a:minorFont><a:latin typeface="Aptos Narrow"/><a:ea typeface="Aptos Narrow"/><a:cs typeface="Aptos Narrow"/></a:minorFont></a:fontScheme><a:fmtScheme name="Office"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"><a:lumMod val="110000"/><a:satMod val="105000"/><a:tint val="67000"/></a:schemeClr></a:gs><a:gs pos="50000"><a:schemeClr val="phClr"><a:lumMod val="105000"/><a:satMod val="103000"/><a:tint val="73000"/></a:schemeClr></a:gs><a:gs pos="100000"><a:schemeClr val="phClr"><a:lumMod val="105000"/><a:satMod val="109000"/><a:tint val="81000"/></a:schemeClr></a:gs></a:gsLst><a:lin ang="5400000" scaled="0"/></a:gradFill><a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"><a:satMod val="103000"/><a:lumMod val="102000"/><a:tint val="94000"/></a:schemeClr></a:gs><a:gs pos="50000"><a:schemeClr val="phClr"><a:satMod val="110000"/><a:lumMod val="100000"/><a:shade val="100000"/></a:schemeClr></a:gs><a:gs pos="100000"><a:schemeClr val="phClr"><a:lumMod val="99000"/><a:satMod val="120000"/><a:shade val="78000"/></a:schemeClr></a:gs></a:gsLst><a:lin ang="5400000" scaled="0"/></a:gradFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/><a:miter lim="800000"/></a:ln><a:ln w="12700" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/><a:miter lim="800000"/></a:ln><a:ln w="19050" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/><a:miter lim="800000"/></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst><a:outerShdw blurRad="57150" dist="19050" dir="5400000" algn="ctr" rotWithShape="0"><a:srgbClr val="000000"><a:alpha val="63000"/></a:srgbClr></a:outerShdw></a:effectLst></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"><a:tint val="95000"/><a:satMod val="170000"/></a:schemeClr></a:solidFill><a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"><a:tint val="93000"/><a:satMod val="150000"/><a:shade val="98000"/><a:lumMod val="102000"/></a:schemeClr></a:gs><a:gs pos="50000"><a:schemeClr val="phClr"><a:tint val="98000"/><a:satMod val="130000"/><a:shade val="90000"/><a:lumMod val="103000"/></a:schemeClr></a:gs><a:gs pos="100000"><a:schemeClr val="phClr"><a:shade val="63000"/><a:satMod val="120000"/></a:schemeClr></a:gs></a:gsLst><a:lin ang="5400000" scaled="0"/></a:gradFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>';

    const xmlEsc = s => String(s ?? '')
        .replace(/[\u0000-\u0008\u000B\u000C\u000D\u000E-\u001F\uFFFE\uFFFF]/g, '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const num = v => (Number.isFinite(+v) ? +v : 0);

    function colName(n) { // 1 -> A
        let s = '';
        while (n > 0) { s = String.fromCharCode(65 + (n - 1) % 26) + s; n = Math.floor((n - 1) / 26); }
        return s;
    }

    /* Hücre içi renkli / altı çizili metin parçası */
    function run(text, { bold = true, underline = false, size = 11, color = 'FF000000' } = {}) {
        return text ? `<r><rPr>${bold ? '<b/>' : ''}${underline ? '<u/>' : ''}<sz val="${size}"/><color rgb="${color}"/><rFont val="Aptos Narrow"/></rPr><t xml:space="preserve">${xmlEsc(text)}</t></r>` : '';
    }

    function letterFormula(ref) {
        return `IF(${ref}>=90,"AA",IF(${ref}>=85,"BA",IF(${ref}>=80,"BB",IF(${ref}>=75,"CB",IF(${ref}>=70,"CC",IF(${ref}>=65,"DC",IF(${ref}>=60,"DD","FF")))))))`;
    }

    /* Paylaşılan metin tablosu (sharedStrings.xml) */
    function createStrings() {
        const items = [], index = new Map();
        let count = 0;
        const add = xml => {
            count++;
            if (!index.has(xml)) { index.set(xml, items.length); items.push(xml); }
            return index.get(xml);
        };
        return {
            text: s => add(`<t xml:space="preserve">${xmlEsc(s)}</t>`),
            rich: runs => add(runs),
            xml: () => `${XL_HEAD}<sst xmlns="${XL_NS}" count="${count}" uniqueCount="${items.length}">${items.map(i => `<si>${i}</si>`).join('')}</sst>`
        };
    }

    /* Çalışma sayfası: hücreleri toplar, sıralı XML üretir */
    function createSheet(strings) {
        const rows = new Map();
        const put = (ref, style, inner = '', type = '') => {
            const [, letters, r] = ref.match(/^([A-Z]+)(\d+)$/);
            const c = [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
            if (!rows.has(+r)) rows.set(+r, new Map());
            rows.get(+r).set(c, `<c r="${ref}" s="${style}"${type ? ` t="${type}"` : ''}${inner ? `>${inner}</c>` : '/>'}`);
        };
        return {
            /* "41 42 42 ..." -> A, B, C ... sütunlarına boş stil uygular */
            styleRow: (r, styles) => styles.split(' ').forEach((s, i) => put(colName(i + 1) + r, s)),
            text: (ref, style, value) => value
                ? put(ref, style, `<v>${strings.text(value)}</v>`, 's') : put(ref, style),
            rich: (ref, style, runs) => runs
                ? put(ref, style, `<v>${strings.rich(runs)}</v>`, 's') : put(ref, style),
            number: (ref, style, value) => put(ref, style, `<v>${num(value)}</v>`),
            formula: (ref, style, f, value) => typeof value === 'string'
                ? put(ref, style, `<f>${xmlEsc(f)}</f><v>${xmlEsc(value)}</v>`, 'str')
                : put(ref, style, `<f>${xmlEsc(f)}</f><v>${num(value)}</v>`),
            xml({ heights, autoRows = new Set(), fitToPage, cols, merges, pageSetup, selected, lastCol }) {
                const last = Math.max(1000, ...rows.keys());
                let data = '';
                for (let r = 1; r <= last; r++) {
                    // Şablondaki gibi: 21. satırdan sonrası 15.75 pt
                    const h = heights[r] || (r > 20 && !autoRows.has(r) ? 15.75 : 0);
                    const cells = rows.has(r)
                        ? [...rows.get(r)].sort((a, b) => a[0] - b[0]).map(c => c[1]).join('') : '';
                    if (h || cells) data += `<row r="${r}"${h ? ` ht="${h}" customHeight="1"` : ''}>${cells}</row>`;
                }
                return `${XL_HEAD}<worksheet xmlns="${XL_NS}">` +
                    (fitToPage ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' : '') +
                    `<dimension ref="A1:${lastCol}${last}"/>` +
                    `<sheetViews><sheetView${selected ? ' tabSelected="1"' : ''} workbookViewId="0"/></sheetViews>` +
                    '<sheetFormatPr defaultColWidth="12.5703125" defaultRowHeight="15" customHeight="1"/>' +
                    `<cols>${cols.map(([a, b, w]) => `<col min="${a}" max="${b}" width="${w}" customWidth="1"/>`).join('')}</cols>` +
                    `<sheetData>${data}</sheetData>` +
                    `<mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` +
                    '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0" footer="0"/>' +
                    `<pageSetup ${pageSetup}/></worksheet>`;
            }
        };
    }

    /* ---------- SEKME 1: ARA DEĞ. VE FİNAL BİRLEŞTİRME ---------- */
    function buildMergeSheet(strings) {
        const s = createSheet(strings);
        const white = { color: 'FFFFFFFF' };
        const whiteU = { color: 'FFFFFFFF', underline: true };

        s.styleRow(1, '41 42 42 42 1 43 42 42 42 34 34 44 42 45 42');
        s.styleRow(2, '2 3 3 3 4 5 6 7 35 35 35 33 33 33 33');
        s.styleRow(3, '8 9 9 10 11 11 12 32 32 32 32 33 33 33 33');

        s.text('A1', 41, 'TOBB EKONOMİ VE TEKNOLOJİ ÜNİVERSİTESİ - MİMARLIK VE TASARIM FAKÜLTESİ / GÖRSEL İLETİŞİM TASARIMI DEĞERLENDİRME KRİTERİ FORMU');
        s.text('E1', 1, 'SON PUAN NOTLANDIRMASI ');
        s.text('F1', 43, `${state.term || ''}\n${state.course || ''}`.trim());
        s.text('L1', 44, `TARİH: ${state.date || ''}`);

        s.rich('A2', 2,
            run('B ve C SÜTUNUNA ', white) +
            run('ARA DEĞERLENDİRME AĞIRLIK YÜZDESİNİ,\n', whiteU) +
            run('D SÜTUNUNA ', white) +
            run('FİNAL TESLİM/ JURİ AĞIRLIK YÜZDESİNİ ', whiteU) +
            run('YAZINIZ!', white));
        ['B2', 'C2', 'D2'].forEach((ref, i) => s.number(ref, 3, state.weights[i]));
        s.text('E2', 4, 'TOPLAM');
        s.text('F2', 5, 'HARF NOTU');
        s.text('G2', 6, `DERS YÜRÜTÜCÜSÜ: ${state.instructor || ''}`);

        s.text('A3', 8, 'Öğrenci değerlendirme puanları 100 üzerinden yazılmalıdır.');
        // İlk satır siyah, alt satırlar (SUNUM TESLİMİ) şablondaki yeşil
        ['B3', 'C3'].forEach((ref, i) => {
            const [first, ...rest] = String(state.labels[i] ?? '').split('\n');
            s.rich(ref, 9, run(first + (rest.length ? '\n' : '')) + run(rest.join('\n'), { color: 'FF45D65A' }));
        });
        const finalLabel = String(state.labels[2] ?? '');
        s.text('D3', 10, finalLabel && !finalLabel.includes('\n') ? finalLabel + '\n' : finalLabel);
        s.text('G3', 12, 'İMZA: ');

        const autoRows = new Set();
        state.students.forEach((st, i) => {
            const r = 4 + i;
            const total = calcMergeTotal(st);
            const longName = st.name.length > 22;
            if (longName) autoRows.add(r);
            s.styleRow(r, '13 14 14 14 11 14 32 32 32 32 32');
            s.text(`A${r}`, longName ? 27 : 13, st.name); // uzun isim alt satıra kayar
            s.number(`B${r}`, 14, st.m1);
            s.number(`C${r}`, 14, st.m2);
            s.number(`D${r}`, 14, st.m3);
            s.formula(`E${r}`, 11, `B${r}*($B$2/100) + C${r}*($C$2/100) + D${r}*($D$2/100)`, total);
            s.formula(`F${r}`, 14, letterFormula(`E${r}`), getLetterGrade(total));
        });

        return s.xml({
            selected: true, fitToPage: true, lastCol: 'O', autoRows,
            heights: { 1: 50.25, 2: 90.75, 3: 55.5, 4: 24 },
            cols: [[1, 1, 22.85546875], [2, 3, 26.140625], [4, 4, 30.85546875], [5, 5, 15.5703125], [6, 6, 11.42578125], [7, 7, 20], [8, 8, 13], [9, 10, 8.5703125], [11, 11, 4.140625], [12, 12, 8.5703125], [13, 13, 16.5703125], [14, 26, 8.5703125]],
            merges: ['A1:D1', 'F1:I1', 'L1:M1', 'N1:O1'],
            pageSetup: 'paperSize="9" fitToHeight="0" orientation="landscape"'
        });
    }

    /* ---------- SEKME 2: AĞIRLIKLI HOCA JURİ DEĞ. ---------- */
    function buildJurySheet(strings) {
        const s = createSheet(strings);
        const jCount = Math.min(state.juryMembers.length, MAX_JURY);
        const mult = num(state.instructorMult); // bölen: (hoca sayısı - 1) + çarpan

        s.styleRow(1, '41 42 42 42 42 46 42 42 42 42 47 42 42 18 30 34 34 34 34 34 41 42');
        s.styleRow(2, '19 20 21 22 21 23 24 24 24 24 24 24 24 24 25 26 48 49 49 35 33 33');

        s.text('A1', 41, 'TOBB EKONOMİ VE TEKNOLOJİ ÜNİVERSİTESİ - MİMARLIK VE TASARIM FAKÜLTESİ / GÖRSEL İLETİŞİM TASARIMI DEĞERLENDİRME KRİTERİ FORMU');
        s.rich('F1', 46,
            run('FİNAL JÜRİ') + run(' ', { bold: false }) +
            run('AĞIRLIKLI HOCA ', { color: 'FFD86DCD' }) +
            run('DEĞERLENDİRMESİ ', { bold: false }));
        s.text('K1', 47, 'ÖNEMLİ! \nSAĞDAKİ KAREYE \nKAÇ HOCA KATILDIĞINI YAZIN (DERSİN HOCASI DAHİL)');
        s.number('N1', jCount > 8 ? 56 : 18, 1 + jCount); // 10+ hoca: rakam kutuya sığsın diye küçülür
        s.text('O1', 30, `${state.term || ''}  ${state.course || ''}`.trim());
        s.text('U1', 41, `TARİH: ${state.date || ''}`);

        const w10 = { size: 10, bold: false, color: 'FFFFFFFF' };
        s.text('A2', 19, 'TÜM NOTLAR 100 ÜZERİNDENDİR.');
        s.rich('B2', 20,
            run(`${state.instructor ? state.instructor + ' ' : ''}(DERS YÜRÜTÜCÜSÜ) nün `, w10) +
            run(`NOTU ${state.instructorMult}`, { size: 10, color: 'FFA6C9EC' }) +
            run(' kat ağırlıktadır.', w10));
        const headStyles = [21, 22, 21, 23, 24, 24, 24, 24, 24, 24, 24, 24];
        headStyles.forEach((style, j) => {
            s.text(`${colName(3 + j)}2`, style, state.juryMembers[j] || `KATILIMCI HOCA ${j + 1}`);
        });
        s.text('O2', 25, 'TOPLAM');
        s.text('P2', 26, 'HARF NOTU');
        s.text('Q2', 48, `DERS YÜRÜTÜCÜSÜ: ${state.instructor || ''}`);

        // İmza alanı (Q3:S5) öğrenci sayısından bağımsız olarak hep vardır
        const autoRows = new Set();
        const lastRow = Math.max(5, 2 + state.students.length);
        for (let r = 3; r <= lastRow; r++) {
            const sign = r === 3 ? '50 49 49 32' : r === 4 ? '49 49 49 32' : r === 5 ? '49 49 49 33' : '33 33 33 33';
            s.styleRow(r, `27 17 17 17 17 17 11 11 11 11 11 11 11 11 14 32 ${sign} 33 33`);
        }
        s.text('Q3', 50, 'İMZA: ');

        state.students.forEach((st, i) => {
            const r = 3 + i;
            const total = calcJuryTotal(st);
            if (st.name.length > 20) autoRows.add(r);
            s.text(`A${r}`, 27, st.name);
            s.number(`B${r}`, 17, st.jInstructor);
            for (let j = 0; j < jCount; j++) {
                s.number(`${colName(3 + j)}${r}`, j < 4 ? 17 : 11, st.jScores[j]);
            }
            const sum = Array.from({ length: MAX_JURY }, (_, j) => `${colName(3 + j)}${r}`).join(' + ');
            s.formula(`O${r}`, 14, `ROUND(((B${r}*${mult}) + ${sum}) / ($N$1 - 1 + ${mult}), 6)`, total);
            s.formula(`P${r}`, 32, letterFormula(`O${r}`), getLetterGrade(total));
        });

        return s.xml({
            lastCol: 'V', autoRows,
            heights: { 1: 50.25, 2: 90.75 },
            cols: [[1, 1, 20.140625], [2, 2, 16.7109375], [3, 3, 8.140625], [4, 5, 7.85546875], [6, 6, 7.5703125], [7, 7, 8.140625], [8, 8, 7.85546875], [9, 9, 7.7109375], [10, 13, 8.5703125], [14, 14, 7.85546875], [15, 15, 19.42578125], [16, 26, 8.5703125]],
            merges: ['A1:E1', 'F1:J1', 'K1:M1', 'U1:V1', 'Q2:S2', 'Q3:S5'],
            pageSetup: 'orientation="landscape"'
        });
    }

    /* ---------- SEKME 3: BOŞ -FİNAL JÜRİSİ - HOCALARA ---------- */
    function buildBlankSheet(strings) {
        const s = createSheet(strings);

        s.styleRow(1, '51 42 42 42 42 52 42 42 43 42 42 42 41 42');
        s.styleRow(2, '15 16 16 16 16 4 5 55 49 49 49 49 33 33');

        s.text('A1', 51, 'TOBB EKONOMİ VE TEKNOLOJİ ÜNİVERSİTESİ - MİMARLIK VE TASARIM FAKÜLTESİ / GÖRSEL İLETİŞİM TASARIMI JÜRİ DEĞERLENDİRMESİ');
        s.rich('F1', 52, run('FİNAL JÜRİ') + run(' DEĞERLENDİRMESİ ', { bold: false }));
        s.text('I1', 43, `${state.term || ''}  ${state.course || ''}`.trim());
        s.text('M1', 41, `TARİH: ${state.date || ''}`);

        s.text('A2', 15, 'Öğrenci Ad - Soyad');
        s.text('F2', 4, '/100 NOT');
        s.text('G2', 5, 'HARF NOTU');
        s.text('H2', 55, `DERS YÜRÜTÜCÜSÜ: ${state.instructor || ''}`);

        const lastRow = Math.max(4, 2 + state.students.length);
        for (let r = 3; r <= lastRow; r++) {
            const sign = r === 3 ? '50 49 49 49 49' : r === 4 ? '49 49 49 49 49' : '33 33 33 33 33';
            s.styleRow(r, `13 11 11 11 11 17 17 ${sign} 33 33`);
        }
        s.text('H3', 50, 'İMZA: ');
        // Not ve Harf Notu sütunları hocalar doldursun diye boş
        state.students.forEach((st, i) => s.text(`A${3 + i}`, 13, st.name));

        return s.xml({
            lastCol: 'N',
            heights: { 1: 50.25 },
            cols: [[1, 1, 22.85546875], [2, 2, 1.28515625], [3, 3, 1.5703125], [4, 4, 1.140625], [5, 5, 79.7109375], [6, 6, 8.5703125], [7, 7, 13], [8, 26, 8.5703125]],
            merges: ['A1:E1', 'F1:H1', 'I1:L1', 'M1:N1', 'H2:L2', 'H3:L4'],
            pageSetup: 'orientation="landscape"'
        });
    }

    /* ---------- .xlsx paketi (ZIP) ---------- */
    const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
        for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1;
        return n >>> 0;
    });

    function crc32(bytes) {
        let c = 0xFFFFFFFF;
        for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
        return (c ^ 0xFFFFFFFF) >>> 0;
    }

    function zipBlob(files) {
        const enc = new TextEncoder();
        const d = new Date();
        const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
        const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
        const le = (...pairs) => { // [değer, bayt sayısı] -> little-endian
            const out = [];
            pairs.forEach(([v, size]) => { for (let i = 0; i < size; i++) out.push((v >>> (8 * i)) & 0xFF); });
            return new Uint8Array(out);
        };
        const body = [], central = [];
        let offset = 0, centralSize = 0;
        files.forEach(([path, content]) => {
            const name = enc.encode(path);
            const data = enc.encode(content);
            const common = [[20, 2], [0x0800, 2], [0, 2], [time, 2], [date, 2], [crc32(data), 4], [data.length, 4], [data.length, 4], [name.length, 2], [0, 2]];
            const local = le([0x04034B50, 4], ...common);
            const entry = le([0x02014B50, 4], [20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]);
            body.push(local, name, data);
            central.push(entry, name);
            offset += local.length + name.length + data.length;
            centralSize += entry.length + name.length;
        });
        const end = le([0x06054B50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [centralSize, 4], [offset, 4], [0, 2]);
        return new Blob([...body, ...central, end], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        });
    }

    function buildWorkbookBlob() {
        const strings = createStrings();
        const sheets = [
            ['ARA DEĞ. VE FİNAL BİRLEŞTİRME', buildMergeSheet(strings)],
            ['AĞIRLIKLI HOCA JURİ DEĞ.', buildJurySheet(strings)],
            ['BOŞ -FİNAL JÜRİSİ - HOCALARA', buildBlankSheet(strings)]
        ];
        const now = new Date().toISOString().slice(0, 19) + 'Z';
        const pkg = 'http://schemas.openxmlformats.org/package/2006';
        const ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
        return zipBlob([
            ['[Content_Types].xml', `${XL_HEAD}<Types xmlns="${pkg}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${ct}.worksheet+xml"/>`).join('')}<Override PartName="/xl/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${ct}.sharedStrings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
            ['_rels/.rels', `${XL_HEAD}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${XL_REL}/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="${pkg}/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
            ['docProps/core.xml', `${XL_HEAD}<cp:coreProperties xmlns:cp="${pkg}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:creator>${xmlEsc(state.instructor || 'TOBB ETÜ GİT')}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`],
            ['xl/workbook.xml', `${XL_HEAD}<workbook xmlns="${XL_NS}" xmlns:r="${XL_REL}"><workbookPr/><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheets.map(([name], i) => `<sheet name="${xmlEsc(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="191028"/></workbook>`],
            ['xl/_rels/workbook.xml.rels', `${XL_HEAD}<Relationships xmlns="${pkg}/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${XL_REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId4" Type="${XL_REL}/styles" Target="styles.xml"/><Relationship Id="rId5" Type="${XL_REL}/theme" Target="theme/theme1.xml"/><Relationship Id="rId6" Type="${XL_REL}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`],
            ...sheets.map(([, xml], i) => [`xl/worksheets/sheet${i + 1}.xml`, xml]),
            ['xl/styles.xml', XL_HEAD + XL_STYLES],
            ['xl/theme/theme1.xml', XL_HEAD + XL_THEME],
            ['xl/sharedStrings.xml', strings.xml()]
        ]);
    }

    function downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
    }

    function exportSonNotExcel() {
        if (!state.students.length) {
            alert('Excel oluşturmak için önce en az 1 öğrenci ekleyin.');
            return;
        }
        const safeCourse = (state.course || 'GIT').replace(/[^a-zA-Z0-9ğüşöçıİĞÜŞÖÇ_-]+/g, '_');
        try {
            downloadBlob(buildWorkbookBlob(), `TOBB_ETU_${safeCourse}_Son_Not.xlsx`);
        } catch (err) {
            console.error('Excel export error:', err);
            alert('Excel oluşturulurken bir hata oluştu: ' + err.message);
        }
    }

    exportExcelBtn.addEventListener('click', exportSonNotExcel);

    /* === İLK RENDER === */
    function renderAll() {
        renderMergeTable();
        renderJuryTable();
        updateStatusBadge();
        renderActiveStats();
    }

    /* === GİZLİ: DÇ/PÇ Hesaplayıcı'ya aktar ve notları dağıt ("tobb" yazınca görünür) === */
    const dcpcPanel = document.getElementById('sn-dcpc-panel');
    const dcpcCourse = document.getElementById('sn-dcpc-course');
    const dcpcCount = document.getElementById('sn-dcpc-count');
    const dcpcProjects = document.getElementById('sn-dcpc-projects');
    const SRC_LABELS = ['Ara Değ. 1 notu', 'Ara Değ. 2 notu', 'Final notu', 'Son not'];

    function dcpcSettings() {
        if (!state.dcpc) state.dcpc = { course: '', projects: [] };
        return state.dcpc;
    }
    function defaultSrc(i, n) { return n === 1 ? 3 : Math.min(2, Math.floor(i * 3 / n)); }

    function buildDcpcPanel() {
        const api = window.GIT_DCPC;
        if (!api || !dcpcPanel) return;
        const s = dcpcSettings();
        if (!s.course) {
            const hit = api.courses.find(c => String(state.course || '').toLocaleUpperCase('tr').replace(/\s+/g, ' ').includes(c.code));
            if (hit) s.course = hit.code;
        }
        dcpcCourse.innerHTML = '<option value="">Ders seçin</option>' + api.courses.map(c =>
            `<option value="${esc(c.code)}" ${c.code === s.course ? 'selected' : ''}>${esc(c.code)} — ${esc(c.name)} (${c.criteria} kriter)</option>`).join('');
        const n = Math.max(1, Math.min(10, s.projects.length || 3));
        dcpcCount.value = n;
        renderDcpcProjects(n);
    }
    function renderDcpcProjects(n) {
        const s = dcpcSettings();
        while (s.projects.length < n) s.projects.push({ name: `Proje ${s.projects.length + 1}`, src: null });
        s.projects.length = n;
        s.projects.forEach((p, i) => { if (p.src == null || p.src > 3) p.src = defaultSrc(i, n); });
        dcpcProjects.innerHTML = s.projects.map((p, i) => `
            <div class="sn-dcpc-proj">
                <span class="sn-dcpc-n">${i + 1}</span>
                <input type="text" value="${esc(p.name)}" data-i="${i}" class="sn-dcpc-name" aria-label="Proje ${i + 1} adı" />
                <select data-i="${i}" class="sn-dcpc-src" aria-label="Proje ${i + 1} hangi nota dayanıyor">
                    ${SRC_LABELS.map((l, k) => `<option value="${k}" ${p.src === k ? 'selected' : ''}>${l}</option>`).join('')}
                </select>
            </div>`).join('');
        dcpcProjects.querySelectorAll('.sn-dcpc-name').forEach(el => el.addEventListener('input', () => { s.projects[+el.dataset.i].name = el.value; saveState(); }));
        dcpcProjects.querySelectorAll('.sn-dcpc-src').forEach(el => el.addEventListener('change', () => { s.projects[+el.dataset.i].src = +el.value; saveState(); }));
    }
    if (dcpcPanel) {
        dcpcCourse.addEventListener('change', () => { dcpcSettings().course = dcpcCourse.value; saveState(); });
        dcpcCount.addEventListener('change', () => {
            const n = Math.max(1, Math.min(10, parseInt(dcpcCount.value, 10) || 1));
            dcpcCount.value = n;
            const s = dcpcSettings();
            if (s.projects.length !== n) { s.projects.length = Math.min(s.projects.length, n); s.projects.forEach(p => p.src = null); }
            renderDcpcProjects(n); saveState();
        });
        document.getElementById('sn-dcpc-go').addEventListener('click', () => {
            const api = window.GIT_DCPC, s = dcpcSettings();
            if (!api) { alert('DÇ / PÇ Hesaplayıcı yüklenemedi. Sayfayı yenileyin.'); return; }
            const course = api.courses.find(c => c.code === dcpcCourse.value);
            if (!course) { alert('Önce bir ders seçin.'); dcpcCourse.focus(); return; }
            if (!state.students.length) { alert('Aktarılacak öğrenci yok.'); return; }
            const names = s.projects.map((p, i) => (p.name || '').trim() || `Proje ${i + 1}`);
            if (new Set(names.map(x => x.toLocaleLowerCase('tr'))).size !== names.length) { alert('Proje adları birbirinden farklı olmalı.'); return; }
            const wsum = state.weights.reduce((a, b) => a + (+b || 0), 0);
            if (Math.abs(wsum - 100) > 0.001 && !confirm(`Ağırlık toplamı %${wsum}. Son notlar buna göre hesaplanacak. Yine de devam edilsin mi?`)) return;
            if (api.hasData() && !confirm('DÇ / PÇ Hesaplayıcı\'daki mevcut tablo silinip yerine bu öğrenciler ve notlar yazılacak. Devam edilsin mi?')) return;
            const rows = state.students.map(st => {
                const total = Math.min(100, Math.round(cleanScore(calcMergeTotal(st)) * 100) / 100);
                const parts = [st.m1, st.m2, st.m3].map(v => +v || 0);
                return { name: st.name, no: st.no || '', target: total, bases: s.projects.map(p => p.src === 3 ? total : parts[p.src]) };
            });
            const n = api.importFromSonNot({ courseIdx: course.index, projects: names, rows, instructor: state.instructor });
            switchMainTool('dcpc');
            const tbl = document.getElementById('gradingTableContainer');
            if (tbl) setTimeout(() => tbl.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
            alert(`${n} öğrenci aktarıldı. DÇ/PÇ ortalamaları Son Not'taki notlarla aynı.`);
        });
        buildDcpcPanel();

        // "tobb" yazınca aç / kapat (yalnızca Son Not açıkken, yazı alanı dışında)
        let snKeys = '';
        document.addEventListener('keydown', e => {
            const tag = e.target.tagName;
            if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
            if (toolViews.sonnot.hidden || !e.key || e.key.length !== 1) return;
            snKeys = (snKeys + e.key.toLocaleLowerCase('tr')).slice(-10);
            if (snKeys.endsWith('tobb')) {
                snKeys = '';
                const on = document.body.classList.toggle('sn-secret-mode');
                if (on) buildDcpcPanel();
            }
        });
    }

    renderAll();
});
