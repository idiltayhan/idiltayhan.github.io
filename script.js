/* DÇ/PÇ ve Son Not aynı listeyi aynı sırayla okumalı. */
const studentRoster = (() => {
    const nameKey = name => name.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr');
    const number = st => String(st.no ?? '').trim();

    function readCSV(text) {
        // Alıntılanmış bir alan satır sonu içerebilir. Önce satırlara bölme.
        text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/^(?:[ \t]*\n)+/, '');
        const sepLine = text.match(/^sep=([,;\t])\n/i);
        if (sepLine) text = text.slice(sepLine[0].length);
        const header = text.split('\n', 1)[0].replace(/"(?:[^"]|"")*"/g, '');
        const separator = sepLine?.[1] || header.match(/[,;\t]/)?.[0] || ',';
        const rows = [];
        let row = [], field = '', quoted = false;
        const input = text + '\n';
        for (let i = 0; i < input.length; i++) {
            const ch = input[i];
            if (ch === '"') {
                if (quoted && input[i + 1] === '"') { field += '"'; i++; }
                else quoted = !quoted;
            } else if (!quoted && (ch === separator || ch === '\n')) {
                row.push(field.trim());
                field = '';
                if (ch === '\n') {
                    if (row.some(Boolean)) rows.push(row);
                    row = [];
                }
            } else field += ch;
        }
        if (quoted) throw new Error('CSV içinde kapanmamış bir çift tırnak var.');
        const headers = (rows.shift() || []).map(h => nameKey(h).replace(/\.$/, ''));
        const first = headers.findIndex(h => h === 'ad' || h === 'adı');
        const last = headers.findIndex(h => h === 'soyad' || h === 'soyadı');
        const studentNo = headers.findIndex(h => ['numara', 'öğrenci no', 'öğrenci numarası'].includes(h));
        const no = studentNo < 0 ? headers.indexOf('no') : studentNo;
        if (first < 0 || last < 0) throw new Error('"Ad" ve "Soyad" sütunları bulunamadı.');
        const roster = [];
        for (const cols of rows) {
            const name = [cols[first], cols[last]].filter(Boolean).join(' ').replace(/\s+/g, ' ');
            if (!name && cols[no]) {
                throw new Error(`${cols[no]} numaralı öğrencinin adı ve soyadı boş.`);
            }
            if (name) roster.push({ name, no: cols[no] || '' });
        }
        return roster;
    }

    function groupByName(list) {
        const groups = new Map();
        for (const st of list) {
            const key = nameKey(st.name);
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(st);
        }
        return groups;
    }

    function merge(current, incoming, create, applyRow) {
        if (!incoming.length) throw new Error('Listede öğrenci bulunamadı.');
        // Aynı numaranın ilk geçtiği yeri koru. İki farklı adı sessizce birleştirme.
        const seen = new Map(), rows = [];
        for (const row of incoming) {
            if (row.no && seen.has(row.no)) {
                if (seen.get(row.no) !== nameKey(row.name)) {
                    throw new Error(`${row.no} numarası iki farklı adla kayıtlı. Listeyi kontrol edin.`);
                }
                continue;
            }
            if (row.no) seen.set(row.no, nameKey(row.name));
            rows.push(row);
        }

        const byNumber = new Map();
        for (const st of current) {
            const no = number(st);
            if (!no || !seen.has(no)) continue;
            if (byNumber.has(no) || seen.get(no) !== nameKey(st.name)) {
                throw new Error(`${no} numarası mevcut kayıtlarla çelişiyor. Bu öğrencinin adını ve numarasını kontrol edin.`);
            }
            byNumber.set(no, st);
        }
        // Önce numarası eşleşenleri ayır. Kalanları ada göre değerlendir.
        const existingNames = groupByName(current.filter(st => !byNumber.has(number(st))));
        const incomingNames = groupByName(rows.filter(st => !byNumber.has(st.no)));
        const ambiguous = [...groupByName(rows).values()].some(group => group.length > 1 && group.some(st => !st.no));
        const used = new Set();
        const ordered = rows.map(row => {
            const { name, no } = row;
            const key = nameKey(name);
            let match = no && byNumber.get(no);
            // İki numara farklıysa ada göre eşleştirme.
            if (!match) {
                const candidates = existingNames.get(key) || [];
                const sameName = incomingNames.get(key);
                if (sameName.length === 1 && candidates.length === 1 && (!no || !number(candidates[0]))) {
                    match = candidates[0];
                } else if (!no && sameName.length === candidates.length && candidates.every(st => !number(st)) && sameName.every(st => !st.no)) {
                    // Numarasız adaşların kendi aralarındaki sırasını koru.
                    match = candidates[sameName.indexOf(row)];
                } else if (!no && candidates.length) {
                    throw new Error(`“${name}” için tek bir kayıt belirlenemedi. Öğrenci numaralarını kontrol edin.`);
                }
            }
            if (match) used.add(match);
            // Notları ve kimliği satır indeksinden bağımsız olarak öğrenciyle taşı.
            const st = match ? { ...match, name, no: no || number(match) } : create(name, no);
            return applyRow ? applyRow(st, row) : st;
        });
        const extra = current.filter(st => !used.has(st));
        const info = [`Liste sırası uygulandı. ${ordered.length - used.size} yeni öğrenci eklendi, ${used.size} kayıt eşleşti.`];
        if (extra.length) info.push(`Eşleşmeyen ${extra.length} eski kayıt notlarıyla birlikte tablonun sonunda tutuldu.`);
        if (incoming.length > rows.length) info.push(`Aynı numarayla tekrarlanan ${incoming.length - rows.length} satır atlandı.`);
        if (ambiguous) info.push('Aynı adı taşıyan bazı öğrencilerin numarası eksik. Bu öğrencilerin sırasını ve notlarını kontrol edin.');
        return { students: ordered.concat(extra), count: ordered.length, message: info.join('\n') };
    }

    return { readCSV, merge, groupByName };
})();

/* --------------------------------------------------------
   Proje Değerlendirme Sistemi – Tam Sürüm (wrapText + %)
   -------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {

    /* === DOM === */
    const evaluationTypeInput   = document.getElementById('evaluationType');
    const courseCodeInput       = document.getElementById('courseCode');
    const instructorNameInput   = document.getElementById('instructorName');
    const dynamicTableTitleDiv  = document.getElementById('dynamicTableTitle');

    const numProjectsInput      = document.getElementById('numProjects');
    const setConfigButton       = document.getElementById('setConfigButton');
    const namesConfigSection    = document.getElementById('namesConfigSection');
    const projectNamesContainer = document.getElementById('projectNamesContainer');
    const criteriaNamesContainer= document.getElementById('criteriaNamesContainer');
    const saveNamesButton       = document.getElementById('saveNamesButton');

    const studentNameInput      = document.getElementById('studentNameInput');
    const addStudentButton      = document.getElementById('addStudentButton');

    const gradingTableContainer = document.getElementById('gradingTableContainer');
    const classSuccessStatsDiv  = document.getElementById('classSuccessStats');

    const saveDataButton        = document.getElementById('saveDataButton');
    const loadDataButton        = document.getElementById('loadDataButton');
    const clearDataButton       = document.getElementById('clearDataButton');

    const exportExcelButton     = document.getElementById('exportExcelButton');

    const masterFillSection     = document.getElementById('masterFillSection');
    const masterFillButton      = document.getElementById('masterFillButton');
    const transferStatus        = document.getElementById('dcpc-transfer-status');
    const dcpcView              = document.getElementById('tool-dcpc');
    let distributionVisible = false;

    const NOISE = 10;  // sabit gürültü aralığı ±10


    /* === GLOBAL === */
    let projectNames = [];
    let criteriaNames = [];   // { name, dc, pc }
    let students = [];


    /* === Yardımcı: tablo başlığı === */
    function updateDynamicTitle () {
        const parts = [`Değerlendirme: ${evaluationTypeInput.value}`];
        if (courseCodeInput.value.trim())
            parts.push(`Ders: ${courseCodeInput.value.trim()}`);
        if (instructorNameInput.value.trim())
            parts.push(`Öğr. Gör.: ${instructorNameInput.value.trim()}`);

        dynamicTableTitleDiv.innerHTML = parts.map(escapeCell).join(
            ' <span class="title-separator">|</span> '
        );
        dynamicTableTitleDiv.style.display = parts.length ? 'block' : 'none';
    }
    evaluationTypeInput.addEventListener('change', updateDynamicTitle);
    courseCodeInput     .addEventListener('input', updateDynamicTitle);
    instructorNameInput .addEventListener('input', updateDynamicTitle);


    /* === Yapılandırma === */
    function renderConfiguration() {
        // Kriter sayısı elle girilmez; seçilen dersin bilgi paketinden gelir
        const p = +numProjectsInput.value, c = criteriaNames.length;
        if (!c) { alert('Önce Ders Bilgi Paketinden bir ders seçin.'); courseSelect.focus(); return; }
        if (!Number.isSafeInteger(p) || p < 1) { alert('Proje sayısı pozitif tam sayı olmalı.'); return; }

        // Proje inputları
        projectNamesContainer.innerHTML = '<h4>Proje İsimleri</h4>';
        for (let i = 0; i < p; i++) {
            const val = projectNames[i] ?? `Proje ${i+1}`;
            projectNamesContainer.innerHTML +=
                `<div><label>Proje ${i+1}:</label>
                  <input id="projectName${i}" type="text" value="${escapeCell(val)}"></div>`;
        }

        // Kriter inputları
        criteriaNamesContainer.innerHTML = '<h4>Kriter İsimleri</h4>';
        for (let i = 0; i < c; i++) {
            const saved = criteriaNames[i] ?? {name:`Kriter ${i+1}`, dc:1, pc:1};
            let dc='', pc='';
            for (let j=1;j<=14;j++){
                dc += `<option ${j===saved.dc?'selected':''}>${j}</option>`;
                pc += `<option ${j===saved.pc?'selected':''}>${j}</option>`;
            }
            criteriaNamesContainer.innerHTML +=
              `<div class="criterion-config-item">
                 <label class="criteria-item-label">Kriter ${i+1}:</label>
                 <input id="criteriaName${i}" class="criteria-item-name-input" value="${escapeCell(saved.name)}">
                 <label class="criteria-item-dcpc-label">DÇ:</label>
                 <select id="criteriaDC${i}" class="criteria-item-select">${dc}</select>
                 <label class="criteria-item-dcpc-label">PÇ:</label>
                 <select id="criteriaPC${i}" class="criteria-item-select">${pc}</select>
               </div>`;
        }

        namesConfigSection.style.display = 'block';
        renderTable();
    }
    setConfigButton.addEventListener('click', renderConfiguration);

    saveNamesButton.addEventListener('click', () => {
        const p = +numProjectsInput.value, c = criteriaNames.length;

        projectNames = [];
        for (let i=0;i<p;i++)
            projectNames.push(
                document.getElementById(`projectName${i}`).value.trim() || `Proje ${i+1}`);

        criteriaNames = [];
        for (let i=0;i<c;i++)
            criteriaNames.push({
                name: document.getElementById(`criteriaName${i}`).value.trim() || `Kriter ${i+1}`,
                dc  : +document.getElementById(`criteriaDC${i}`).value,
                pc  : +document.getElementById(`criteriaPC${i}`).value
            });

        // Öğrenci notlarını yeni yapıya uyarlama
        students.forEach(st=>{
            const newG={};
            projectNames.forEach(p=>{
                newG[p]={}; criteriaNames.forEach(cr=>newG[p][cr.name]=0);
            });
            for(const op in st.grades)
              for(const oc in st.grades[op])
                if(newG[op]?.[oc]!==undefined) newG[op][oc]=st.grades[op][oc];
            st.grades=newG;
        });

        alert('İsimler güncellendi.');
        renderTable();
    });


    /* === Öğrenci === */
    function createStudent(name, no = '', projects = projectNames, criteria = criteriaNames) {
        const id = 'dc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 11);
        const grades = {};
        projects.forEach(p => {
            grades[p] = {};
            criteria.forEach(c => grades[p][c.name] = 0);
        });
        return { id, name, no, grades, finalScore: null };
    }

    addStudentButton.addEventListener('click', ()=>{
        if(!projectNames.length||!criteriaNames.length){
            alert('Önce yapılandırmayı tamamlayın.'); return;
        }
        const name = studentNameInput.value.trim();
        if(!name){alert('İsim boş.');return;}
        if(students.some(s=>s.name===name)){alert('Öğrenci ekli.');return;}

        students.push(createStudent(name));
        studentNameInput.value='';
        renderTable();
    });

    /* === Alfabetik Sıralama === */
    document.getElementById('sortStudentsButton').addEventListener('click', () => {
        if (!students.length) return;
        students.sort((a, b) => a.name.localeCompare(b.name, 'tr'));
        renderTable();
    });

    /* === CSV'den Öğrenci Yükle === */
    const csvFileInput    = document.getElementById('csvFileInput');
    const csvImportButton = document.getElementById('csvImportButton');

    csvImportButton.addEventListener('click', () => {
        if (!projectNames.length || !criteriaNames.length) {
            alert('Önce yapılandırmayı tamamlayın.'); return;
        }
        csvFileInput.click();
    });

    csvFileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = ev => {
            let result;
            try {
                result = studentRoster.merge(students, studentRoster.readCSV(ev.target.result), createStudent);
            } catch (err) {
                alert(err.message + ' Tablo değiştirilmedi.');
                return;
            }
            students = result.students;
            renderTable();
            alert(result.message);
        };
        reader.onerror = () => alert('CSV okunamadı. Tablo değiştirilmedi.');
        reader.readAsText(file, 'UTF-8');
        csvFileInput.value = '';
    });

    /* === Ders Bilgi Paketinden Kriter Yükle (gömülü veri) === */
    const COURSES_DB = [{"code": "GİT 101", "name": "Temel Tasarım I", "criteria": [{"name": "Kompozisyon", "dc": 1, "pc": 1}, {"name": "İşçilik", "dc": 2, "pc": 4}, {"name": "Özgünlük", "dc": 3, "pc": 5}, {"name": "Estetik", "dc": 4, "pc": 7}]}, {"code": "GİT 106", "name": "Görsel İletişim Tasarımının Sosyolojik Temelleri", "criteria": [{"name": "Kavrama", "dc": 1, "pc": 1}, {"name": "Bağlam", "dc": 2, "pc": 2}, {"name": "Yorumlama", "dc": 3, "pc": 10}, {"name": "İlişkilendirme", "dc": 4, "pc": 10}, {"name": "Eleştirel Yaklaşım", "dc": 5, "pc": 11}]}, {"code": "GİT 410", "name": "Portfolyo Tasarımı ve Sunu Teknikleri", "criteria": [{"name": "Üretim Kalitesi", "dc": 1, "pc": 4}, {"name": "Strateji", "dc": 2, "pc": 8}, {"name": "Kürasyon", "dc": 3, "pc": 11}, {"name": "Sunum Kalitesi", "dc": 4, "pc": 12}]}, {"code": "GRT 418", "name": "İletişim Hukuku ve Etiği", "criteria": [{"name": "Kavrama", "dc": 1, "pc": 3}, {"name": "İlişkilendirme", "dc": 2, "pc": 3}, {"name": "İnceleme", "dc": 3, "pc": 3}, {"name": "Eleştirel Çözümleme", "dc": 4, "pc": 11}, {"name": "Dijital Farkındalık", "dc": 5, "pc": 14}]}, {"code": "GRT 422", "name": "Tasarım Stüdyosu VI", "criteria": [{"name": "Konsept Özgünlüğü", "dc": 1, "pc": 5}, {"name": "Üretim Kalitesi", "dc": 2, "pc": 6}, {"name": "Süreç Yönetimi", "dc": 3, "pc": 8}, {"name": "Eleştirel Yaklaşım", "dc": 4, "pc": 11}, {"name": "Sunum Kalitesi", "dc": 5, "pc": 12}]}, {"code": "GRT 407", "name": "Hareketli Grafik Tasarımı", "criteria": [{"name": "Format Hakimiyeti", "dc": 1, "pc": 2}, {"name": "Yazılım Becerisi", "dc": 2, "pc": 4}, {"name": "Canlandırma", "dc": 3, "pc": 6}, {"name": "Kurgusal Estetik", "dc": 4, "pc": 7}]}, {"code": "GİT 423", "name": "Web Tasarımı", "criteria": [{"name": "Teknik Uyum", "dc": 1, "pc": 2}, {"name": "Araç Hakimiyeti", "dc": 2, "pc": 4}, {"name": "Arayüz Estetiği", "dc": 3, "pc": 7}, {"name": "Planlama", "dc": 4, "pc": 8}]}, {"code": "GRT 405", "name": "Reklam Tasarımı", "criteria": [{"name": "Etik Uygunluk", "dc": 2, "pc": 3}, {"name": "Konsept", "dc": 3, "pc": 5}, {"name": "Tasarım Becerisi", "dc": 4, "pc": 6}, {"name": "Strateji", "dc": 5, "pc": 8}, {"name": "Analiz", "dc": 6, "pc": 11}]}, {"code": "GRT 421", "name": "Tasarım Stüdyosu V", "criteria": [{"name": "Konsept", "dc": 1, "pc": 5}, {"name": "Üretim", "dc": 2, "pc": 6}, {"name": "Süreç Yönetimi", "dc": 3, "pc": 8}, {"name": "Kritik", "dc": 4, "pc": 11}, {"name": "Sunum", "dc": 5, "pc": 12}]}, {"code": "GİT 317", "name": "Yapay Zeka Destekli Sayısal Video Kurgu", "criteria": [{"name": "Teknik Hakimiyet", "dc": 1, "pc": 2}, {"name": "Yazılım Kullanımı", "dc": 2, "pc": 4}, {"name": "Ritim ve Akış", "dc": 3, "pc": 6}, {"name": "YZ Entegrasyonu", "dc": 4, "pc": 13}, {"name": "Etik", "dc": 5, "pc": 14}]}, {"code": "GRT 304", "name": "Ambalaj Tasarımı", "criteria": [{"name": "Teknik", "dc": 1, "pc": 4}, {"name": "Görselleştirme", "dc": 2, "pc": 6}, {"name": "Form ve İşlev", "dc": 3, "pc": 7}, {"name": "Proje Yönetimi", "dc": 4, "pc": 8}]}, {"code": "GRT 322", "name": "Tasarım Stüdyosu IV", "criteria": [{"name": "Uygulama Becerisi", "dc": 1, "pc": 4}, {"name": "Konsept", "dc": 2, "pc": 5}, {"name": "Uygulanabilirlik", "dc": 3, "pc": 6}, {"name": "Süreç Yönetimi", "dc": 4, "pc": 8}, {"name": "Stil Tutarlılığı", "dc": 5, "pc": 11}]}, {"code": "GİT 309", "name": "3D Modelleme", "criteria": [{"name": "Teknik Altyapı", "dc": 1, "pc": 2}, {"name": "Modelleme", "dc": 2, "pc": 4}, {"name": "Görselleştirme", "dc": 3, "pc": 6}, {"name": "Render Estetiği", "dc": 4, "pc": 7}]}, {"code": "GRT 313", "name": "Sanat ve Tasarım Tarihi", "criteria": [{"name": "Tarihsel Bilgi", "dc": 1, "pc": 1}, {"name": "Tarihsel Bağlam", "dc": 2, "pc": 10}, {"name": "Estetik Bağlam", "dc": 3, "pc": 9}, {"name": "Kültürel Okuma", "dc": 4, "pc": 10}, {"name": "Analiz", "dc": 5, "pc": 11}]}, {"code": "GRT 303", "name": "Masaüstü Yayıncılık", "criteria": [{"name": "Teknik Altyapı", "dc": 1, "pc": 2}, {"name": "Mizanpaj", "dc": 2, "pc": 4}, {"name": "Hiyerarşi", "dc": 3, "pc": 6}, {"name": "Editoryal Estetik", "dc": 4, "pc": 7}]}, {"code": "GRT 321", "name": "Tasarım Stüdyosu III", "criteria": [{"name": "Uygulama", "dc": 1, "pc": 4}, {"name": "Konsept", "dc": 2, "pc": 5}, {"name": "Görselleştirme", "dc": 3, "pc": 6}, {"name": "Süreç Yönetimi", "dc": 4, "pc": 8}, {"name": "Bağlam", "dc": 5, "pc": 11}]}, {"code": "GİT 204", "name": "Tipografi", "criteria": [{"name": "Kuram", "dc": 1, "pc": 1}, {"name": "Teknik Uygulama", "dc": 2, "pc": 4}, {"name": "Görselleştirme", "dc": 3, "pc": 6}, {"name": "Hiyerarşi", "dc": 4, "pc": 7}]}, {"code": "GİT 212", "name": "Tasarımda Algı", "criteria": [{"name": "Kuram", "dc": 1, "pc": 1}, {"name": "Bağlam", "dc": 2, "pc": 9}, {"name": "İlişkilendirme", "dc": 3, "pc": 10}, {"name": "Analiz", "dc": 4, "pc": 11}]}, {"code": "GİT 222", "name": "Tasarım Stüdyosu II", "criteria": [{"name": "Uygulama", "dc": 1, "pc": 4}, {"name": "Konsept", "dc": 2, "pc": 5}, {"name": "Görselleştirme", "dc": 3, "pc": 6}, {"name": "İşlev ve Estetik", "dc": 4, "pc": 7}, {"name": "Süreç Yönetimi", "dc": 5, "pc": 8}]}, {"code": "GİT 205", "name": "Temel Fotoğrafçılık", "criteria": [{"name": "Teknik Altyapı", "dc": 1, "pc": 2}, {"name": "Araç Hakimiyeti", "dc": 2, "pc": 4}, {"name": "Kompozisyon", "dc": 3, "pc": 6}, {"name": "Fotografik Estetik", "dc": 4, "pc": 7}]}, {"code": "GİT 203", "name": "İllüstrasyon", "criteria": [{"name": "Teknik", "dc": 1, "pc": 4}, {"name": "Konsept", "dc": 2, "pc": 5}, {"name": "Üslup", "dc": 3, "pc": 6}, {"name": "Kompozisyon", "dc": 4, "pc": 7}]}, {"code": "GİT 217", "name": "Bilgisayar Destekli Tasarım I", "criteria": [{"name": "Format Hakimiyeti", "dc": 1, "pc": 2}, {"name": "Yazılım", "dc": 2, "pc": 4}, {"name": "Vektörel Çizim", "dc": 3, "pc": 6}, {"name": "Kompozisyon", "dc": 4, "pc": 7}]}, {"code": "GİT 221", "name": "Tasarım Stüdyosu I", "criteria": [{"name": "Uygulama", "dc": 1, "pc": 4}, {"name": "Konsept", "dc": 2, "pc": 5}, {"name": "Görselleştirme", "dc": 3, "pc": 6}, {"name": "İşlev ve Estetik", "dc": 4, "pc": 7}, {"name": "Süreç Yönetimi", "dc": 5, "pc": 8}]}, {"code": "GİT 102", "name": "Temel Tasarım II", "criteria": [{"name": "Kuram", "dc": 1, "pc": 1}, {"name": "Uygulama", "dc": 2, "pc": 4}, {"name": "Soyutlama", "dc": 3, "pc": 5}, {"name": "Görselleştirme", "dc": 4, "pc": 6}, {"name": "Kompozisyon", "dc": 5, "pc": 7}]}, {"code": "GİT 119", "name": "Dijital Tasarım ve Yapay Zekaya Giriş", "criteria": [{"name": "Teknik Altyapı", "dc": 1, "pc": 2}, {"name": "Yazılım Becerisi", "dc": 2, "pc": 4}, {"name": "YZ Entegrasyonu", "dc": 3, "pc": 13}, {"name": "Etik ve Özgünlük", "dc": 4, "pc": 14}]}, {"code": "GİT 218", "name": "Bilgisayar Destekli Tasarım II", "criteria": [{"name": "Teknik Altyapı", "dc": 1, "pc": 2}, {"name": "Yazılım Becerisi", "dc": 2, "pc": 4}, {"name": "Doku Tasarımı", "dc": 3, "pc": 6}, {"name": "Render Estetiği", "dc": 4, "pc": 7}]}, {"code": "BLT 406", "name": "Görsel Efekt Tasarımı", "criteria": [{"name": "Teknik Altyapı", "dc": 1, "pc": 2}, {"name": "Yazılım", "dc": 2, "pc": 4}, {"name": "Efekt Tasarımı", "dc": 3, "pc": 6}, {"name": "Kompozisyon", "dc": 4, "pc": 7}]}, {"code": "GİT 313", "name": "İleri Tipografi", "criteria": [{"name": "Teknik Hakimiyet", "dc": 1, "pc": 4}, {"name": "Kavramsal Yaklaşım", "dc": 2, "pc": 5}, {"name": "Görselleştirme", "dc": 3, "pc": 6}, {"name": "Estetik ve İşlev", "dc": 4, "pc": 7}, {"name": "Kültürel Bağlam", "dc": 5, "pc": 10}]}, {"code": "GİT 414", "name": "Bilgilendirme Tasarımı", "criteria": [{"name": "Uygulama", "dc": 1, "pc": 4}, {"name": "Görselleştirme", "dc": 2, "pc": 6}, {"name": "İşlev ve Estetik", "dc": 3, "pc": 7}, {"name": "Süreç Yönetimi", "dc": 4, "pc": 8}]}, {"code": "GİT 424", "name": "3D Animasyon", "criteria": [{"name": "Teknik Altyapı", "dc": 1, "pc": 2}, {"name": "Yazılım Becerisi", "dc": 2, "pc": 4}, {"name": "Canlandırma", "dc": 3, "pc": 6}, {"name": "Sinematik Estetik", "dc": 4, "pc": 7}]}, {"code": "GİT 206", "name": "Görsel Kültür ve Tasarım Eleştirisi", "criteria": [{"name": "Kavrama", "dc": 1, "pc": 1}, {"name": "Çözümleme", "dc": 2, "pc": 10}, {"name": "Kültürel Okuma", "dc": 3, "pc": 10}, {"name": "Estetik Karşılaştırma", "dc": 4, "pc": 9}, {"name": "Eleştirel Değerlendirme", "dc": 5, "pc": 11}]}, {"code": "GİT 307", "name": "Eleştirel Medya Okuryazarlığı", "criteria": [{"name": "Kavrama", "dc": 1, "pc": 2}, {"name": "Çözümleme", "dc": 2, "pc": 10}, {"name": "Doğrulama Yöntemleri", "dc": 3, "pc": 11}, {"name": "Eleştirel Değerlendirme", "dc": 4, "pc": 11}, {"name": "Etik Yaklaşım", "dc": 5, "pc": 3}]}, {"code": "GİT 308", "name": "Bütünleşik Pazarlama İletişimi", "criteria": [{"name": "Kavrama", "dc": 1, "pc": 1}, {"name": "Hedef Kitle Analizi", "dc": 2, "pc": 8}, {"name": "Yaratıcı Strateji", "dc": 3, "pc": 5}, {"name": "Kampanya Planlama", "dc": 4, "pc": 8}, {"name": "Değerlendirme", "dc": 5, "pc": 11}]}, {"code": "GİT 314", "name": "Sürdürülebilir Tasarım", "criteria": [{"name": "Kavrama", "dc": 1, "pc": 1}, {"name": "Çevresel Etki Analizi", "dc": 2, "pc": 11}, {"name": "Malzeme ve Üretim", "dc": 3, "pc": 8}, {"name": "Eleştirel İnceleme", "dc": 4, "pc": 11}, {"name": "Özgün Çözüm", "dc": 5, "pc": 5}]}, {"code": "GİT 418", "name": "Görsel İletişimde Yaratıcı Kodlama", "criteria": [{"name": "Algoritmik Düşünme", "dc": 1, "pc": 4}, {"name": "Görsel Üretim", "dc": 2, "pc": 6}, {"name": "Etkileşim ve Üretkenlik", "dc": 3, "pc": 6}, {"name": "Veri Görselleştirme", "dc": 4, "pc": 7}, {"name": "Proje Geliştirme", "dc": 5, "pc": 8}]}, {"code": "GİT 420", "name": "Tasarımda Topluma Hizmet Uygulamaları", "criteria": [{"name": "İhtiyaç Analizi", "dc": 1, "pc": 8}, {"name": "Kavrama", "dc": 2, "pc": 1}, {"name": "Kapsayıcı Tasarım", "dc": 3, "pc": 7}, {"name": "Proje Yönetimi", "dc": 4, "pc": 8}, {"name": "Etik ve Toplumsal Etki", "dc": 5, "pc": 3}]}];

    const courseSelect = document.getElementById('courseSelect');

    // Dropdown'u doldur
    COURSES_DB.forEach((c, i) => {
        const opt = document.createElement('option');
        opt.value = i;
        opt.textContent = c.code + ' \u2014 ' + c.name + ' (' + c.criteria.length + ' kriter)';
        courseSelect.appendChild(opt);
    });

    courseSelect.addEventListener('change', () => {
        const idx = courseSelect.value;
        if (idx === '') return;

        const course = COURSES_DB[+idx];

        // Kriterleri dersten al
        criteriaNames = course.criteria.map(c => ({ name: c.name, dc: c.dc, pc: c.pc }));

        // Kayıtlı öğrencilerde yeni dersin kriterleri yoksa 0 ile başlat
        students.forEach(st => projectNames.forEach(p => {
            st.grades[p] = st.grades[p] || {};
            criteriaNames.forEach(c => { st.grades[p][c.name] = st.grades[p][c.name] ?? 0; });
        }));

        // Yapılandırmayı uygula
        setConfigButton.click();

        // Input alanlarına değerleri yaz
        course.criteria.forEach((c, i) => {
            const nameInput = document.getElementById('criteriaName' + i);
            const dcSelect  = document.getElementById('criteriaDC' + i);
            const pcSelect  = document.getElementById('criteriaPC' + i);
            if (nameInput) nameInput.value = c.name;
            if (dcSelect)  dcSelect.value  = c.dc;
            if (pcSelect)  pcSelect.value  = c.pc;
        });

        alert('"' + course.code + ' — ' + course.name + '" kriterleri yüklendi.\n' + course.criteria.length + ' kriter otomatik dolduruldu.');
    });


    /* Son Not ile aynı öğrenci listesi ve ders yapılandırması üzerinden çalış. */
    function dcpcSnapshot() {
        return {
            dbCourse: COURSES_DB[courseSelect.value]?.code || '',
            course: courseCodeInput.value.trim(),
            instructor: instructorNameInput.value.trim(),
            evaluationType: evaluationTypeInput.value,
            projectCount: projectNames.length || +numProjectsInput.value || 3,
            projects: [...projectNames],
            students: students.map(st => ({ name: st.name, no: String(st.no ?? '').trim() }))
        };
    }

    function receiveFinalScores(data) {
        const index = COURSES_DB.findIndex(c => c.code === data.dbCourse);
        if (index < 0) throw new Error('Önce bir ders seçin.');
        if (!Number.isSafeInteger(data.projectCount) || data.projectCount < 1) {
            throw new Error('Proje sayısı pozitif tam sayı olmalı.');
        }
        const course = COURSES_DB[index];
        const current = dcpcSnapshot();
        const switchingCourse = current.dbCourse && current.dbCourse !== course.code;
        if (switchingCourse && students.length && !confirm(
            `DÇ/PÇ’de ${current.dbCourse} açık. ${course.code} için yeni bir tablo oluşturulacak.\n` +
            'Açık tablodaki kaydedilmemiş değişiklikler kaybolacak. Devam edilsin mi?'
        )) return false;

        const keepSettings = !switchingCourse && criteriaNames.length > 0;
        const criteria = keepSettings ? criteriaNames : course.criteria.map(c => ({ ...c }));
        const projects = Array.from({ length: data.projectCount }, (_, i) =>
            (keepSettings && projectNames[i]) || data.projects?.[i] || `Proje ${i + 1}`
        );
        if (new Set(projects).size !== projects.length) {
            throw new Error('Proje adları çakışıyor. DÇ/PÇ’de proje adlarını kontrol edin.');
        }

        // Eşleştirme bitmeden açık tabloyu değiştirme. Aktarım kriter puanı üretmez.
        const result = studentRoster.merge(switchingCourse ? [] : students, data.students,
            (name, no) => createStudent(name, no, projects, criteria),
            (st, row) => ({ ...st, finalScore: row.finalScore })
        );
        for (const st of result.students) {
            for (const project of projects) {
                const scores = st.grades[project] ??= {};
                for (const c of criteria) scores[c.name] ??= 0;
            }
        }

        courseSelect.value = String(index);
        // Aynı derse yalnızca ders kodu geldiyse girilmiş şubeyi koru.
        courseCodeInput.value = !switchingCourse && current.course && data.course === course.code
            ? current.course : data.course || course.code;
        instructorNameInput.value = data.instructor || (switchingCourse ? '' : current.instructor);
        evaluationTypeInput.value = data.evaluationType;
        numProjectsInput.value = String(data.projectCount);
        projectNames = projects;
        criteriaNames = criteria;
        students = result.students;
        updateDynamicTitle();
        renderConfiguration();

        const extra = students.length - result.count;
        transferStatus.textContent = `${course.code} · ${result.count} öğrencinin son notu aktarıldı.` +
            (extra ? ` Diğer ${extra} kayıt listenin sonunda korundu.` : '');
        transferStatus.hidden = false;
        return true;
    }

    window.dcpcGrades = Object.freeze({
        courses: COURSES_DB.map(({ code, name }) => ({ code, name })),
        snapshot: dcpcSnapshot,
        receiveFinalScores
    });

    /* === ÖĞRENCİ SİLME FONKSİYONU === */
    window.deleteStudent = (id) => {
        // Kullanıcıdan onay al
        if (!confirm('Bu öğrenciyi ve tüm notlarını kalıcı olarak silmek istediğinize emin misiniz?')) {
            return; // Eğer "İptal" derse, işlemi durdur
        }
        
        // Öğrenciyi 'students' dizisinden filtreleyerek kaldır
        students = students.filter(s => s.id !== id);
        
        // Tabloyu ve istatistikleri güncelle
        renderTable();
    };

    /* === Not Hesabı === */
    function studentAverage(st){
        let total=0, proj=0;
        projectNames.forEach(p=>{
            let s=0, c=0;
            criteriaNames.forEach(cr=>{s+=st.grades[p][cr.name]; c++;});
            if(c){total+=s/c; proj++;}
        });
        return proj? total/proj : 0;
    }


    /* === Tablo === */
    window.updateGrade = (inp,id,p,c)=>{
        const st=students.find(s=>s.id===id); if(!st)return;
        let v=+inp.value; if(isNaN(v)||v<0)v=0; if(v>100)v=100;
        inp.value=v; st.grades[p][c]=v;
        document.getElementById(`final-${id}`).textContent = studentAverage(st).toFixed(2);
        classStats();
    };


    /* === TERS HESAPLAMA (Otomatik Doldur) === */
    function fillStudentGrades(st, target) {
        const P = projectNames.length;
        const C = criteriaNames.length;
        const total = P * C;

        // 1) Rastgele değerler üret: target ± NOISE
        let vals = [];
        for (let i = 0; i < total; i++) {
            const offset = (Math.random() * 2 - 1) * NOISE;
            vals.push(target + offset);
        }

        // 2) Ortalamayı hedefe çek
        let currentAvg = vals.reduce((a, b) => a + b, 0) / total;
        let diff = target - currentAvg;
        vals = vals.map(v => v + diff);

        // 3) Clamp [0, 100] ve yuvarlama
        vals = vals.map(v => Math.round(Math.max(0, Math.min(100, v))));

        // 4) Yuvarlama sonrası ortalama düzeltme
        let attempts = 0;
        while (attempts < 50) {
            let avg = vals.reduce((a, b) => a + b, 0) / total;
            let err = Math.round((target - avg) * total);
            if (err === 0) break;
            let step = err > 0 ? 1 : -1;
            let count = Math.abs(err);
            let indices = [...Array(total).keys()].sort(() => Math.random() - 0.5);
            for (let i = 0; i < Math.min(count, total); i++) {
                let nv = vals[indices[i]] + step;
                if (nv >= 0 && nv <= 100) vals[indices[i]] = nv;
            }
            attempts++;
        }

        // 5) Notları öğrenciye yaz
        let idx = 0;
        projectNames.forEach(p => {
            criteriaNames.forEach(cr => {
                st.grades[p][cr.name] = vals[idx++];
            });
        });
    }

    // Boş puan ile sıfır puanı ayır. Değeri öğrencinin kayıt verisinde sakla.
    window.updateFinalScore = (input, id) => {
        const st = students.find(s => s.id === id);
        if (!st) return;
        const value = input.value === '' ? null : Number(input.value);
        st.finalScore = Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
        transferStatus.hidden = true;
    };

    masterFillButton.addEventListener('click', () => {
        const targets = students.filter(st => Number.isFinite(st.finalScore) && st.finalScore >= 0 && st.finalScore <= 100);
        if (!targets.length) { alert('Önce en az bir son not girin.'); return; }
        targets.forEach(st => fillStudentGrades(st, st.finalScore));
        renderTable();
        alert(`${targets.length} öğrencinin notları dağıtıldı.`);
    });

    const escapeCell = text => String(text ?? '').replace(/[&<>"]/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'
    }[ch]));

    function renderTable(){
        transferStatus.hidden = true;
        if(!projectNames.length||!criteriaNames.length){updatePlaceholder();classStats();return;}
        if(!students.length){updatePlaceholder();classStats();return;}

        // ---- YENİ BAŞLIK YAPISI ----
        let html = '<table><thead><tr><th rowspan="2" class="student-no-col">No</th><th rowspan="2" class="student-name-col">Öğrenci</th>';
        projectNames.forEach(p=>html+=`<th colspan="${criteriaNames.length}" class="project-header">${escapeCell(p)}</th>`);
        html+='<th rowspan="2" class="final-grade-col">Ortalama</th><th rowspan="2" class="target-header">Son Not</th><th rowspan="2">İşlem</th></tr><tr>';
        projectNames.forEach(()=>criteriaNames.forEach(cr=>html+=`<th>${escapeCell(cr.name)}</th>`));
        html+='</tr></thead><tbody>';

        students.forEach(st=>{
            const target = st.finalScore ?? '';
            html+=`<tr><td class="student-no-col">${escapeCell(st.no)}</td><td class="student-name-col">${escapeCell(st.name)}</td>`;
            projectNames.forEach(p=>criteriaNames.forEach(cr=>{
                html+=`<td><input type="number" min="0" max="100" value="${st.grades[p][cr.name]}"
                        oninput="updateGrade(this,'${st.id}',this.dataset.project,this.dataset.criterion)"
                        onchange="updateGrade(this,'${st.id}',this.dataset.project,this.dataset.criterion)"
                        data-project="${escapeCell(p)}" data-criterion="${escapeCell(cr.name)}"></td>`;
            }));
            html+=`<td id="final-${st.id}" class="final-grade-cell">${studentAverage(st).toFixed(2)}</td>`;
            
            html+=`<td class="target-grade-cell">
                     <input id="target-${st.id}" type="number" min="0" max="100" class="target-grade-input" value="${target}" step="any"
                            aria-label="${escapeCell(st.name)} son not" placeholder="Not"
                            oninput="updateFinalScore(this,'${st.id}')" onchange="updateFinalScore(this,'${st.id}')">
                   </td>`;

            // ---- SİL BUTONU ----
            html+=`<td><button class="delete-student-btn" onclick="deleteStudent('${st.id}')">Sil</button></td></tr>`;
        });

        html+='</tbody></table>';
        gradingTableContainer.innerHTML=html;
        masterFillSection.hidden = !distributionVisible;
        classStats();
    }
    function updatePlaceholder(){
        gradingTableContainer.innerHTML=
          `<p class="placeholder-text">${
              !criteriaNames.length ? 'Önce Ders Bilgi Paketinden bir ders seçin.' :
              !projectNames.length ? 'Proje ve kriter isimlerini kaydedin.' : 'Öğrenci ekleyin.'
          }</p>`;
        masterFillSection.hidden = true;
    }


    /* === İstatistik (ortalama yüzde + başarı oranı) === */
    const SUCCESS_THRESHOLD = 60;

    function uniqueDCPC(){
        const set=new Set(),arr=[];
        criteriaNames.forEach(c=>{
            const k=`${c.dc}_${c.pc}`;
            if(!set.has(k)){set.add(k);arr.push({dc:c.dc,pc:c.pc});}
        });
        return arr;
    }

    // Her DÇ/PÇ çifti için detaylı istatistik hesapla
    function calcDCPCStats(){
        return uniqueDCPC().map(pr => {
            const rel = criteriaNames.filter(c => c.dc === pr.dc && c.pc === pr.pc);
            let totalSum = 0, totalCount = 0;
            let passCount = 0;

            students.forEach(st => {
                let stSum = 0, stCount = 0;
                projectNames.forEach(p => rel.forEach(c => {
                    stSum += st.grades[p][c.name];
                    stCount++;
                }));
                const stAvg = stCount ? stSum / stCount : 0;
                totalSum += stSum;
                totalCount += stCount;
                if (stAvg >= SUCCESS_THRESHOLD) passCount++;
            });

            const classAvg = totalCount ? totalSum / totalCount : 0;
            const passRate = students.length ? (passCount / students.length) * 100 : 0;

            return {
                dc: pr.dc,
                pc: pr.pc,
                classAvg: classAvg,
                passCount: passCount,
                totalStudents: students.length,
                passRate: passRate
            };
        });
    }

    function classStats(){
        if(!students.length||!criteriaNames.length){
            classSuccessStatsDiv.innerHTML='<h3>Sınıf İstatistikleri</h3><p>İstatistik için veri yok.</p>';
            return;
        }

        const stats = calcDCPCStats();

        let html = '<h3>Sınıf İstatistikleri (DÇ / PÇ)</h3>';
        html += `<p class="stats-threshold-note">Başarı eşiği: <strong>%${SUCCESS_THRESHOLD}</strong> · Toplam öğrenci: <strong>${students.length}</strong></p>`;
        html += '<div class="stats-grid">';

        stats.forEach(s => {
            const barColor = s.passRate >= 70 ? '#28a745' : s.passRate >= 50 ? '#ffc107' : '#dc3545';
            html += `
            <div class="stat-card">
                <div class="stat-card-header">DÇ ${s.dc} / PÇ ${s.pc}</div>
                <div class="stat-row">
                    <span class="stat-label">Sınıf Ortalaması</span>
                    <span class="stat-value">${s.classAvg.toFixed(1)}%</span>
                </div>
                <div class="stat-row">
                    <span class="stat-label">Başarılı Öğrenci</span>
                    <span class="stat-value">${s.passCount} / ${s.totalStudents}</span>
                </div>
                <div class="stat-row">
                    <span class="stat-label">Başarı Oranı</span>
                    <span class="stat-value" style="color:${barColor};font-weight:700;">%${s.passRate.toFixed(1)}</span>
                </div>
                <div class="stat-bar-bg">
                    <div class="stat-bar-fill" style="width:${Math.min(s.passRate,100)}%;background:${barColor};"></div>
                </div>
            </div>`;
        });

        html += '</div>';
        classSuccessStatsDiv.innerHTML = html;
    }


    /* === Slot Overlay Sistemi (5 kayıt slotu) === */
    const SLOT_COUNT = 5;
    const slotOverlay   = document.getElementById('slotOverlay');
    const slotModalTitle= document.getElementById('slotModalTitle');
    const slotNameRow   = document.getElementById('slotNameRow');
    const slotNameInput = document.getElementById('slotNameInput');
    const slotButtonsDiv= document.getElementById('slotButtons');
    const slotModalClose= document.getElementById('slotModalClose');

    let slotMode = '';  // 'save' veya 'load'

    function getSlot(i){
        try { return JSON.parse(localStorage.getItem(`gradingSlot_${i}`)); }
        catch(e){ return null; }
    }

    function formatDate(ts){
        if(!ts) return '';
        const d = new Date(ts);
        return d.toLocaleDateString('tr-TR') + ' ' + d.toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'});
    }

    function buildCurrentData(){
        return {
            evaluationType: evaluationTypeInput.value,
            courseCode: courseCodeInput.value,
            instructorName: instructorNameInput.value,
            numProj: +numProjectsInput.value,
            numCrit: criteriaNames.length,
            dbCourse: COURSES_DB[courseSelect.value]?.code || '',
            projectNames, criteriaNames, students
        };
    }

    function openSlotOverlay(mode){
        slotMode = mode;
        slotModalTitle.textContent = mode === 'save' ? 'Kayıt Slotu Seçin' : 'Yüklenecek Slotu Seçin';
        slotNameRow.style.display = mode === 'save' ? 'flex' : 'none';
        slotNameInput.value = '';

        let html = '';
        for(let i = 0; i < SLOT_COUNT; i++){
            const slot = getSlot(i);
            if(slot){
                html += `<div class="slot-btn" data-slot="${i}">
                    <span class="slot-num">${i+1}</span>
                    <div class="slot-info">
                        <div class="slot-label">${slot.label || 'İsimsiz Kayıt'}</div>
                        <div class="slot-date">${formatDate(slot.savedAt)}</div>
                    </div>
                </div>`;
            } else {
                html += `<div class="slot-btn empty-slot" data-slot="${i}" ${mode==='load'?'style="opacity:0.4;pointer-events:none;"':''}>
                    <span class="slot-num">${i+1}</span>
                    <div class="slot-info"><span class="slot-empty-text">Boş Slot</span></div>
                </div>`;
            }
        }
        slotButtonsDiv.innerHTML = html;

        // Slot buton tıklama
        slotButtonsDiv.querySelectorAll('.slot-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = +btn.dataset.slot;
                if(slotMode === 'save') doSave(idx);
                else doLoad(idx);
            });
        });

        slotOverlay.classList.add('active');
    }

    function closeSlotOverlay(){
        slotOverlay.classList.remove('active');
    }

    slotModalClose.addEventListener('click', closeSlotOverlay);
    slotOverlay.addEventListener('click', (e) => {
        if(e.target === slotOverlay) closeSlotOverlay();
    });

    function doSave(idx){
        if(!students.length&&!projectNames.length&&!criteriaNames.length
           &&!courseCodeInput.value&&!instructorNameInput.value){
            alert('Kaydedilecek veri yok.'); return;
        }
        const existing = getSlot(idx);
        if(existing && !confirm(`Slot ${idx+1} ("${existing.label||'İsimsiz'}") üzerine yazılsın mı?`)) return;

        const label = slotNameInput.value.trim() || (existing?.label) || `Kayıt ${idx+1}`;
        localStorage.setItem(`gradingSlot_${idx}`, JSON.stringify({
            label,
            savedAt: Date.now(),
            data: buildCurrentData()
        }));
        closeSlotOverlay();
        alert(`Slot ${idx+1}'e kaydedildi: "${label}"`);
    }

    function doLoad(idx){
        const slot = getSlot(idx);
        if(!slot){ alert('Bu slot boş.'); return; }
        const d = slot.data;

        evaluationTypeInput.value = d.evaluationType || evaluationTypeInput.options[0].value;
        courseCodeInput.value = d.courseCode || '';
        instructorNameInput.value = d.instructorName || '';
        updateDynamicTitle();

        numProjectsInput.value = d.numProj || 3;
        projectNames  = d.projectNames  || [];
        criteriaNames = d.criteriaNames || [];
        students      = d.students      || [];

        // Ders menüsü yüklenen kaydı göstersin (eski kayıtlarda boş kalır)
        const courseIdx = COURSES_DB.findIndex(c => c.code === d.dbCourse);
        courseSelect.value = courseIdx === -1 ? '' : courseIdx;

        if (criteriaNames.length) setConfigButton.click();
        else namesConfigSection.style.display = 'none';
        renderTable();
        closeSlotOverlay();
        alert(`"${slot.label}" yüklendi.`);
    }

    // Buton dinleyicileri
    saveDataButton.addEventListener('click', () => openSlotOverlay('save'));
    loadDataButton.addEventListener('click', () => openSlotOverlay('load'));

    clearDataButton.addEventListener('click',()=>{
        if(!confirm('Ekrandaki tüm veriler sıfırlansın mı?\n(Kayıtlı slotlar silinmez)'))return;
        projectNames=[];criteriaNames=[];students=[];
        numProjectsInput.value=3;courseSelect.value='';
        namesConfigSection.style.display='none';
        projectNamesContainer.innerHTML='';
        criteriaNamesContainer.innerHTML='';
        renderTable();updateDynamicTitle();
        alert('Sıfırlandı.');
    });

    document.getElementById('nukeAllSlotsButton').addEventListener('click', () => {
        if (!confirm('Bu işlem 5 kayıt slotunun TAMAMINI kalıcı olarak silecektir.\n\nEmin misiniz?')) return;
        if (!confirm('Gerçekten emin misiniz? Bu işlem geri alınamaz.')) return;
        for (let i = 0; i < SLOT_COUNT; i++) localStorage.removeItem(`gradingSlot_${i}`);
        alert('Tüm kayıt slotları silindi.');
    });


    /* === wrapText yardımcı === */
    function enableWrap(ws, colCount, width=20){
        ws['!cols']=Array.from({length:colCount},()=>({wch:width}));
        Object.keys(ws).forEach(addr=>{
            if(addr[0]==='!')return;
            const cell=ws[addr];
            cell.s=cell.s||{};
            cell.s.alignment=cell.s.alignment||{};
            cell.s.alignment.wrapText=true;
        });
    }


    /* === Excel’e Aktar – wrapText + 3 sekme === */
    function exportTableToExcel(){
        const srcTbl = gradingTableContainer.querySelector('table');
        if(!srcTbl){alert('Tablo yok.');return;}
        if(typeof XLSX==='undefined'){alert('XLSX yüklenemedi.');return;}

        /* 1) Not tablosu */
        const tbl = srcTbl.cloneNode(true);

        // Mevcut Excel şablonunda yalnızca kriterler ve ortalama yer alır.
        tbl.querySelectorAll('.target-header, .target-grade-cell').forEach(cell => cell.remove());
        tbl.querySelector('thead tr:first-child th:last-child')?.remove();
        tbl.querySelectorAll('.delete-student-btn').forEach(btn => btn.closest('td')?.remove());

        tbl.querySelectorAll('input').forEach(inp=>{
            const td=inp.parentNode; td.textContent=inp.value||'';
        });
        const wsGrades = XLSX.utils.table_to_sheet(tbl,{raw:true});
        const gradeCols = XLSX.utils.decode_range(wsGrades['!ref']).e.c + 1;
        enableWrap(wsGrades, gradeCols);

        /* 2) Kriterler + meta */
        const critAoa=[
            ['Değerlendirme Türü', evaluationTypeInput.value||''],
            ['Ders Kodu / Şube',   courseCodeInput.value||''],
            ['Öğr. Gör.',          instructorNameInput.value||''],
            [],
            ['Kriter Adı','DÇ','PÇ']
        ];
        criteriaNames.forEach(c=>critAoa.push([c.name,c.dc,c.pc]));
        const wsCrit = XLSX.utils.aoa_to_sheet(critAoa);
        enableWrap(wsCrit, 3, 25);

        /* 3) İstatistik (ortalama + başarı oranı) */
        const stats = calcDCPCStats();
        const statsAoa=[
            ['Başarı Eşiği', `%${SUCCESS_THRESHOLD}`],
            ['Toplam Öğrenci', students.length],
            [],
            ['DÇ','PÇ','Sınıf Ortalaması (%)','Başarılı Öğrenci','Toplam Öğrenci','Başarı Oranı (%)']
        ];
        stats.forEach(s => {
            statsAoa.push([
                s.dc,
                s.pc,
                s.classAvg.toFixed(2),
                s.passCount,
                s.totalStudents,
                s.passRate.toFixed(2)
            ]);
        });
        const wsStats = XLSX.utils.aoa_to_sheet(statsAoa);
        enableWrap(wsStats, 6, 20);

        /* 4) Kitap */
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, wsGrades, 'Degerlendirme');
        XLSX.utils.book_append_sheet(wb, wsCrit,   'Kriterler');
        XLSX.utils.book_append_sheet(wb, wsStats,  'İstatistik');
        XLSX.writeFile(wb,'degerlendirme.xlsx',{cellStyles:true});
    }

    /* Dinleyici */
    exportExcelButton.addEventListener('click', exportTableToExcel);


    /* Kısayol yalnızca dağıtım düğmesinin görünürlüğünü değiştirir. */
    let keyBuffer = '';
    document.addEventListener('keydown', e => {
        if (dcpcView.hidden || e.isComposing || e.ctrlKey || e.metaKey || e.altKey ||
            e.target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) {
            keyBuffer = '';
            return;
        }
        if (e.key === 'Shift') return;
        const key = e.key.toLowerCase().replace('i\u0307', 'i');
        keyBuffer = (keyBuffer + key).slice(-3);
        if (keyBuffer === 'git') {
            distributionVisible = !distributionVisible;
            masterFillSection.hidden = !distributionVisible || !students.length;
            keyBuffer = '';
        }
    });

    /* === İlk açılış === */
    updateDynamicTitle();
    updatePlaceholder();
    classStats();
});
