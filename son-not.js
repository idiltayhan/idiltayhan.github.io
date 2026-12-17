/* --------------------------------------------------------
   GİT • Araç Seçici & Son Not Hesaplayıcı
   (Ara Değ. Birleştirme + Ağırlıklı Hoca Jüri Değ. + 3 Sekmeli Excel)
   -------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {
    const STORAGE_KEY = 'git_son_not_v1';
    const MAX_JURY = 12;

    /* === ANA ARAÇ SEÇİCİ (DÇ/PÇ vs SON NOT) === */
    const heroTitle = document.getElementById('heroTitle');
    const heroSubtitle = document.getElementById('heroSubtitle');
    const toolTabs = document.querySelectorAll('.tool-tab');
    const toolViews = {
        dcpc: document.getElementById('tool-dcpc'),
        sonnot: document.getElementById('tool-sonnot')
    };

    const heroMeta = {
        dcpc: {
            title: 'DÇ / PÇ Hesaplayıcı',
            subtitle: 'DÇ / PÇ eşleştirmeli proje değerlendirme, sınıf başarı analizi ve Excel raporlama aracı.'
        },
        sonnot: {
            title: 'Son Not Hesaplayıcı',
            subtitle: 'Ara değerlendirme birleştirme, 1.25x ağırlıklı hoca jüri hesabı ve 3 sekmeli resmî Excel dışa aktarımı.'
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
        heroTitle.textContent = heroMeta[tool].title;
        heroSubtitle.textContent = heroMeta[tool].subtitle;
    }

    toolTabs.forEach(btn => {
        btn.addEventListener('click', () => switchMainTool(btn.dataset.tool));
    });

    /* === SON NOT HESAPLAYICI STATE === */
    const todayStr = new Date().toLocaleDateString('tr-TR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    }).toLocaleUpperCase('tr-TR');

    const defaultState = () => ({
        term: '2025 - 2026 YILI BAHAR DÖNEMİ',
        course: 'GİT 321',
        instructor: '',
        date: todayStr,
        labels: [
            'ARA DEĞERLENDİRME NOTU 1 - SUNUM TESLİMİ',
            'ARA DEĞERLENDİRME NOTU 2 - SUNUM TESLİMİ',
            'FİNAL DEĞERLENDİRME YA DA FİNAL JÜRİ NOTU'
        ],
        weights: [30, 30, 40],
        instructorMult: 1.25,
        juryMembers: [
            'KATILIMCI HOCA 1',
            'KATILIMCI HOCA 2',
            'KATILIMCI HOCA 3',
            'KATILIMCI HOCA 4',
            'KATILIMCI HOCA 5'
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

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch {
            // depolama kapalıysa sessiz geç
        }
    }

    /* === DOM REFERANSLARI === */
    const termInput = document.getElementById('sn-term');
    const courseInput = document.getElementById('sn-course');
    const instructorInput = document.getElementById('sn-instructor');
    const dateInput = document.getElementById('sn-date');

    const studentInput = document.getElementById('sn-student-input');
    const addStudentBtn = document.getElementById('sn-add-student');
    const sortStudentsBtn = document.getElementById('sn-sort-students');
    const csvInput = document.getElementById('sn-csv-input');
    const csvBtn = document.getElementById('sn-csv-btn');
    const pullDcpcBtn = document.getElementById('sn-pull-dcpc-btn');
    const clearBtn = document.getElementById('sn-clear-btn');
    const exportExcelBtn = document.getElementById('sn-export-excel-btn');

    const subtabs = document.querySelectorAll('.sn-subtab');
    const panes = {
        merge: document.getElementById('sn-pane-merge'),
        jury: document.getElementById('sn-pane-jury')
    };

    const labelInputs = [
        document.getElementById('sn-label-1'),
        document.getElementById('sn-label-2'),
        document.getElementById('sn-label-3')
    ];
    const weightInputs = [
        document.getElementById('sn-w-1'),
        document.getElementById('sn-w-2'),
        document.getElementById('sn-w-3')
    ];
    const weightBadge = document.getElementById('sn-weight-badge');

    const multInput = document.getElementById('sn-instructor-mult');
    const juryCountBadge = document.getElementById('sn-jury-count-badge');
    const addJuryBtn = document.getElementById('sn-add-jury-btn');
    const transferFinalBtn = document.getElementById('sn-transfer-final-btn');
    const juryListDiv = document.getElementById('sn-jury-list');

    const mergeTableWrap = document.getElementById('sn-merge-table-wrap');
    const juryTableWrap = document.getElementById('sn-jury-table-wrap');
    const mergeStatsDiv = document.getElementById('sn-merge-stats');
    const juryStatsDiv = document.getElementById('sn-jury-stats');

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

    function letterClass(letter) {
        if (letter === 'AA' || letter === 'BA') return 'grade-high';
        if (letter === 'BB' || letter === 'CB' || letter === 'CC') return 'grade-mid';
        if (letter === 'DC' || letter === 'DD') return 'grade-low';
        return 'grade-fail';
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

    /* === ALT SEKME GEÇİŞİ === */
    subtabs.forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.subtab;
            subtabs.forEach(b => {
                const active = b.dataset.subtab === target;
                b.classList.toggle('active', active);
                b.setAttribute('aria-selected', String(active));
            });
            Object.entries(panes).forEach(([k, el]) => {
                el.hidden = k !== target;
            });
        });
    });

    /* === META & AĞIRLIK BAĞLANTILARI === */
    function syncInputsFromState() {
        termInput.value = state.term;
        courseInput.value = state.course;
        instructorInput.value = state.instructor;
        dateInput.value = state.date;
        for (let i = 0; i < 3; i++) {
            labelInputs[i].value = state.labels[i];
            weightInputs[i].value = state.weights[i];
        }
        multInput.value = state.instructorMult;
        updateWeightBadge();
    }

    function updateWeightBadge() {
        const sum = state.weights.reduce((a, b) => a + b, 0);
        weightBadge.textContent = sum === 100
            ? 'Toplam: %100'
            : `Toplam: %${sum} (100 olmalı)`;
        weightBadge.className = 'sn-weight-badge ' + (sum === 100 ? 'ok' : 'warn');
    }

    termInput.addEventListener('input', () => { state.term = termInput.value; saveState(); });
    courseInput.addEventListener('input', () => { state.course = courseInput.value; saveState(); });
    instructorInput.addEventListener('input', () => {
        state.instructor = instructorInput.value;
        saveState();
        renderJuryTable();
    });
    dateInput.addEventListener('input', () => { state.date = dateInput.value; saveState(); });

    labelInputs.forEach((inp, i) => {
        inp.addEventListener('input', () => {
            state.labels[i] = inp.value;
            saveState();
            renderMergeTable();
        });
    });

    weightInputs.forEach((inp, i) => {
        inp.addEventListener('input', () => {
            const v = parseFloat(inp.value);
            state.weights[i] = isNaN(v) || v < 0 ? 0 : v;
            updateWeightBadge();
            saveState();
            renderMergeTable();
        });
    });

    multInput.addEventListener('input', () => {
        const v = parseFloat(multInput.value);
        state.instructorMult = isNaN(v) || v <= 0 ? 1 : v;
        saveState();
        renderJuryTable();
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
        // Ayrıca DÇ/PÇ'deki ders kodu ve hoca adını boşsa aktar
        const dcpcCourse = document.getElementById('courseCode')?.value.trim();
        const dcpcInstr = document.getElementById('instructorName')?.value.trim();
        if (dcpcCourse && !state.course) state.course = dcpcCourse;
        if (dcpcInstr && !state.instructor) state.instructor = dcpcInstr;
        syncInputsFromState();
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

    window.snDeleteStudent = id => {
        if (!confirm('Bu öğrenciyi Son Not listesinden silmek istiyor musunuz?')) return;
        state.students = state.students.filter(s => s.id !== id);
        saveState();
        renderAll();
    };

    /* === JÜRİ ÜYESİ YÖNETİMİ === */
    function renderJuryChips() {
        juryCountBadge.textContent = `Toplam ${1 + state.juryMembers.length} Hoca (Yürütücü dahil)`;
        juryListDiv.innerHTML = state.juryMembers.map((name, i) => `
            <div class="sn-jury-chip">
                <span class="sn-jury-chip-num">#${i + 1}</span>
                <input type="text" value="${esc(name)}" data-jidx="${i}" placeholder="Katılımcı Hoca ${i + 1}" />
                <button type="button" class="sn-jury-remove" data-jdel="${i}" title="Hocayı çıkar">&times;</button>
            </div>
        `).join('');

        juryListDiv.querySelectorAll('input[data-jidx]').forEach(inp => {
            inp.addEventListener('input', () => {
                const idx = +inp.dataset.jidx;
                state.juryMembers[idx] = inp.value;
                saveState();
                const th = document.getElementById(`sn-jth-${idx}`);
                if (th) th.textContent = inp.value.trim() || `Katılımcı Hoca ${idx + 1}`;
            });
        });

        juryListDiv.querySelectorAll('button[data-jdel]').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = +btn.dataset.jdel;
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
                renderJuryChips();
                renderJuryTable();
            });
        });
    }

    addJuryBtn.addEventListener('click', () => {
        if (state.juryMembers.length >= MAX_JURY) {
            alert(`En fazla ${MAX_JURY} katılımcı hoca eklenebilir.`);
            return;
        }
        state.juryMembers.push(`KATILIMCI HOCA ${state.juryMembers.length + 1}`);
        saveState();
        renderJuryChips();
        renderJuryTable();
    });

    transferFinalBtn.addEventListener('click', () => {
        if (!state.students.length) {
            alert('Aktarılacak öğrenci yok.');
            return;
        }
        if (!confirm('Jüri sekmesinde hesaplanan toplam puanlar, Birleştirme sekmesindeki Final sütununa aktarılacak. Onaylıyor musunuz?')) return;
        state.students.forEach(st => {
            const raw = calcJuryTotal(st);
            st.m3 = Math.round(Math.min(100, raw) * 100) / 100;
        });
        saveState();
        renderMergeTable();
        alert('Jüri puanları Final sütununa aktarıldı.');
    });

    /* === TABLO 1: ARA DEĞ. VE FİNAL BİRLEŞTİRME === */
    window.snUpdateMerge = (inp, id, field) => {
        const st = state.students.find(s => s.id === id);
        if (!st) return;
        const v = clampScore(inp.value);
        inp.value = v;
        st[field] = v;
        saveState();
        const total = calcMergeTotal(st);
        const letter = getLetterGrade(total);
        const totEl = document.getElementById(`sn-mtot-${id}`);
        const letEl = document.getElementById(`sn-mlet-${id}`);
        if (totEl) totEl.textContent = total.toFixed(2);
        if (letEl) letEl.innerHTML = `<span class="letter-pill ${letterClass(letter)}">${letter}</span>`;
        renderStats(mergeStatsDiv, state.students.map(calcMergeTotal), 'Birleştirme Özeti');
    };

    function renderMergeTable() {
        if (!state.students.length) {
            mergeTableWrap.innerHTML = '<p class="placeholder-text">Henüz öğrenci eklenmedi. Yukarıdan öğrenci ekleyin veya CSV yükleyin.</p>';
            renderStats(mergeStatsDiv, [], 'Birleştirme Özeti');
            return;
        }

        const w = state.weights;
        let html = `<table>
            <thead>
                <tr>
                    <th class="student-no-col">No</th>
                    <th class="student-name-col">Öğrenci Adı Soyadı</th>
                    <th class="project-header">${esc(state.labels[0] || 'Ara Değ. 1')} (%${w[0]})</th>
                    <th class="project-header">${esc(state.labels[1] || 'Ara Değ. 2')} (%${w[1]})</th>
                    <th class="project-header">${esc(state.labels[2] || 'Final / Jüri')} (%${w[2]})</th>
                    <th class="final-grade-col">Toplam</th>
                    <th class="letter-grade-col">Harf Notu</th>
                    <th>İşlem</th>
                </tr>
            </thead>
            <tbody>`;

        state.students.forEach(st => {
            const total = calcMergeTotal(st);
            const letter = getLetterGrade(total);
            html += `<tr>
                <td class="student-no-col">${esc(st.no)}</td>
                <td class="student-name-col">${esc(st.name)}</td>
                <td style="text-align:center"><input type="number" min="0" max="100" step="0.5" value="${st.m1}" onchange="snUpdateMerge(this,'${st.id}','m1')" oninput="snUpdateMerge(this,'${st.id}','m1')"></td>
                <td style="text-align:center"><input type="number" min="0" max="100" step="0.5" value="${st.m2}" onchange="snUpdateMerge(this,'${st.id}','m2')" oninput="snUpdateMerge(this,'${st.id}','m2')"></td>
                <td style="text-align:center"><input type="number" min="0" max="100" step="0.5" value="${st.m3}" onchange="snUpdateMerge(this,'${st.id}','m3')" oninput="snUpdateMerge(this,'${st.id}','m3')"></td>
                <td id="sn-mtot-${st.id}" class="final-grade-cell">${total.toFixed(2)}</td>
                <td id="sn-mlet-${st.id}" class="letter-grade-cell"><span class="letter-pill ${letterClass(letter)}">${letter}</span></td>
                <td><button type="button" class="delete-student-btn" onclick="snDeleteStudent('${st.id}')">Sil</button></td>
            </tr>`;
        });

        html += '</tbody></table>';
        mergeTableWrap.innerHTML = html;
        renderStats(mergeStatsDiv, state.students.map(calcMergeTotal), 'Birleştirme Özeti');
    }

    /* === TABLO 2: AĞIRLIKLI HOCA JÜRİ DEĞ. === */
    window.snUpdateJury = (inp, id, idx) => {
        const st = state.students.find(s => s.id === id);
        if (!st) return;
        const v = clampScore(inp.value);
        inp.value = v;
        if (idx === -1) {
            st.jInstructor = v;
        } else {
            st.jScores[idx] = v;
        }
        saveState();
        const total = calcJuryTotal(st);
        const letter = getLetterGrade(total);
        const totEl = document.getElementById(`sn-jtot-${id}`);
        const letEl = document.getElementById(`sn-jlet-${id}`);
        if (totEl) totEl.textContent = total.toFixed(2);
        if (letEl) letEl.innerHTML = `<span class="letter-pill ${letterClass(letter)}">${letter}</span>`;
        renderStats(juryStatsDiv, state.students.map(calcJuryTotal), 'Jüri Değerlendirme Özeti');
    };

    function renderJuryTable() {
        if (!state.students.length) {
            juryTableWrap.innerHTML = '<p class="placeholder-text">Henüz öğrenci eklenmedi. Yukarıdan öğrenci ekleyin veya CSV yükleyin.</p>';
            renderStats(juryStatsDiv, [], 'Jüri Değerlendirme Özeti');
            return;
        }

        const instrTitle = (state.instructor.trim() || 'Ders Yürütücüsü') + ` (${state.instructorMult}x)`;
        let html = `<table>
            <thead>
                <tr>
                    <th class="student-no-col">No</th>
                    <th class="student-name-col">Öğrenci Adı Soyadı</th>
                    <th class="project-header">${esc(instrTitle)}</th>`;

        state.juryMembers.forEach((name, i) => {
            html += `<th id="sn-jth-${i}" class="project-header">${esc(name || `Katılımcı Hoca ${i + 1}`)}</th>`;
        });

        html += `<th class="final-grade-col">Toplam</th>
                 <th class="letter-grade-col">Harf Notu</th>
                 <th>İşlem</th>
                </tr>
            </thead>
            <tbody>`;

        state.students.forEach(st => {
            const total = calcJuryTotal(st);
            const letter = getLetterGrade(total);
            html += `<tr>
                <td class="student-no-col">${esc(st.no)}</td>
                <td class="student-name-col">${esc(st.name)}</td>
                <td style="text-align:center"><input type="number" min="0" max="100" step="0.5" value="${st.jInstructor}" onchange="snUpdateJury(this,'${st.id}',-1)" oninput="snUpdateJury(this,'${st.id}',-1)"></td>`;

            state.juryMembers.forEach((_, i) => {
                const val = st.jScores[i] ?? 0;
                html += `<td style="text-align:center"><input type="number" min="0" max="100" step="0.5" value="${val}" onchange="snUpdateJury(this,'${st.id}',${i})" oninput="snUpdateJury(this,'${st.id}',${i})"></td>`;
            });

            html += `<td id="sn-jtot-${st.id}" class="final-grade-cell">${total.toFixed(2)}</td>
                <td id="sn-jlet-${st.id}" class="letter-grade-cell"><span class="letter-pill ${letterClass(letter)}">${letter}</span></td>
                <td><button type="button" class="delete-student-btn" onclick="snDeleteStudent('${st.id}')">Sil</button></td>
            </tr>`;
        });

        html += '</tbody></table>';
        juryTableWrap.innerHTML = html;
        renderStats(juryStatsDiv, state.students.map(calcJuryTotal), 'Jüri Değerlendirme Özeti');
    }

    /* === HARF NOTU DAĞILIMI ÖZETİ === */
    function renderStats(container, scores, title) {
        if (!scores.length) {
            container.innerHTML = `<div class="sn-stats-top"><h3>${esc(title)}</h3><div class="sn-stats-summary">İstatistik için öğrenci ekleyin.</div></div>`;
            return;
        }
        const grades = ['AA', 'BA', 'BB', 'CB', 'CC', 'DC', 'DD', 'FF'];
        const counts = Object.fromEntries(grades.map(g => [g, 0]));
        let sum = 0, pass = 0;
        scores.forEach(sc => {
            sum += sc;
            const g = getLetterGrade(sc);
            counts[g]++;
            if (sc >= 60) pass++;
        });
        const avg = sum / scores.length;
        const passRate = (pass / scores.length) * 100;

        container.innerHTML = `
            <div class="sn-stats-top">
                <h3>${esc(title)}</h3>
                <div class="sn-stats-summary">
                    <span>Öğrenci: <strong>${scores.length}</strong></span>
                    <span>Sınıf Ortalaması: <strong>${avg.toFixed(2)}</strong></span>
                    <span>Başarı Oranı (≥60): <strong>%${passRate.toFixed(1)}</strong></span>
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
        if (typeof XLSX === 'undefined') {
            alert('XLSX kütüphanesi yüklenemedi.');
            return;
        }
        if (!state.students.length) {
            alert('Excel oluşturmak için önce en az 1 öğrenci ekleyin.');
            return;
        }

        const termCourse = `${state.term || ''}\n${state.course || ''}`.trim();
        const instrText = `DERS YÜRÜTÜCÜSÜ: ${state.instructor || ''}`;
        const dateText = `TARİH: ${state.date || ''}`;

        /* 1) ARA DEĞ. VE FİNAL BİRLEŞTİRME */
        const ws1Data = [
            [
                'TOBB EKONOMİ VE TEKNOLOJİ ÜNİVERSİTESİ - MİMARLIK VE TASARIM FAKÜLTESİ / GÖRSEL İLETİŞİM TASARIMI DEĞERLENDİRME KRİTERİ FORMU',
                '', '', '',
                'SON PUAN NOTLANDIRMASI',
                termCourse, '', '', '', '', '',
                dateText, ''
            ],
            [
                'B ve C SÜTUNUNA ARA DEĞERLENDİRME AĞIRLIK YÜZDESİNİ,\nD SÜTUNUNA FİNAL TESLİM/ JURİ AĞIRLIK YÜZDESİNİ YAZINIZ!',
                state.weights[0],
                state.weights[1],
                state.weights[2],
                'TOPLAM',
                'HARF NOTU',
                instrText
            ],
            [
                'Öğrenci değerlendirme puanları 100 üzerinden yazılmalıdır.',
                state.labels[0],
                state.labels[1],
                state.labels[2],
                '', '',
                'İMZA: '
            ]
        ];

        state.students.forEach((st, i) => {
            const r = 4 + i;
            ws1Data.push([
                st.name,
                st.m1,
                st.m2,
                st.m3,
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
        ws1['!cols'] = [
            { wch: 30 }, { wch: 24 }, { wch: 24 }, { wch: 26 },
            { wch: 14 }, { wch: 14 }, { wch: 34 }
        ];

        /* 2) AĞIRLIKLI HOCA JURİ DEĞ. */
        const totalJury = 1 + state.juryMembers.length;
        const juryHeaders = [];
        for (let i = 0; i < MAX_JURY; i++) {
            juryHeaders.push(state.juryMembers[i] || `KATILIMCI HOCA ${i + 1}`);
        }

        const ws2Data = [
            [
                'TOBB EKONOMİ VE TEKNOLOJİ ÜNİVERSİTESİ - MİMARLIK VE TASARIM FAKÜLTESİ / GÖRSEL İLETİŞİM TASARIMI DEĞERLENDİRME KRİTERİ FORMU',
                '', '', '', '',
                'FİNAL JÜRİ AĞIRLIKLI HOCA DEĞERLENDİRMESİ',
                '', '', '', '',
                'ÖNEMLİ! SAĞDAKİ KAREYE KAÇ HOCA KATILDIĞINI YAZIN (DERSİN HOCASI DAHİL)',
                '', '',
                totalJury,
                `${state.term || ''} ${state.course || ''}`.trim(),
                '', '', '', '', '',
                dateText
            ],
            [
                'TÜM NOTLAR 100 ÜZERİNDENDİR.',
                `${state.instructor || 'DERS YÜRÜTÜCÜSÜ'} (DERS YÜRÜTÜCÜSÜ) - ${state.instructorMult}x ağırlık`,
                ...juryHeaders,
                'TOPLAM',
                'HARF NOTU',
                instrText, '', ''
            ]
        ];

        state.students.forEach((st, i) => {
            const r = 3 + i;
            const scoresRow = [];
            for (let j = 0; j < MAX_JURY; j++) {
                scoresRow.push(j < state.juryMembers.length ? (st.jScores[j] ?? 0) : '');
            }
            const row = [
                st.name,
                st.jInstructor ?? 0,
                ...scoresRow,
                { f: `(((B${r}*${state.instructorMult})+C${r}+D${r}+E${r}+F${r}+G${r}+H${r}+I${r}+J${r}+K${r}+L${r}+M${r}+N${r})/$N$1)` },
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
        ws2['!cols'] = [
            { wch: 26 }, { wch: 28 },
            ...Array(MAX_JURY).fill({ wch: 20 }),
            { wch: 12 }, { wch: 12 }, { wch: 26 }
        ];

        /* 3) BOŞ -FİNAL JÜRİSİ - HOCALARA */
        const ws3Data = [
            [
                'TOBB EKONOMİ VE TEKNOLOJİ ÜNİVERSİTESİ - MİMARLIK VE TASARIM FAKÜLTESİ / GÖRSEL İLETİŞİM TASARIMI JÜRİ DEĞERLENDİRMESİ',
                '', '', '', '',
                'FİNAL JÜRİ DEĞERLENDİRMESİ',
                '', '',
                `${state.term || ''} ${state.course || ''}`.trim(),
                '', '', '',
                dateText, ''
            ],
            [
                'Öğrenci Ad - Soyad', '', '', '', '',
                '/100 NOT',
                'HARF NOTU',
                instrText, '', '', '', ''
            ]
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
        ws3['!cols'] = [
            { wch: 28 }, { wch: 6 }, { wch: 6 }, { wch: 6 }, { wch: 6 },
            { wch: 14 }, { wch: 14 }, { wch: 30 }
        ];

        /* KİTAP OLUŞTUR VE İNDİR */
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
        renderJuryChips();
        renderMergeTable();
        renderJuryTable();
    }

    syncInputsFromState();
    renderAll();
});
