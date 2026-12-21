// 简中使用 HTML 原文。其余词条依次为繁中、英语、日语、韩语、西语、法语、越南语。
const t = (() => {
  const root = document.documentElement;
  const columns = {'zh-TW':0,en:1,ja:2,ko:3,es:4,fr:5,vi:6};
  const messages = {
    'Markdown 编辑器':['Markdown 編輯器','Markdown editor','Markdown エディター','Markdown 편집기','Editor Markdown','Éditeur Markdown','Trình soạn thảo Markdown'],
    'Markdown 公式打印':['Markdown 公式列印','Markdown math print','Markdown 数式印刷','Markdown 수식 인쇄','Imprimir fórmulas Markdown','Impression maths Markdown','In công thức Markdown'],
    // 目录在首页、编辑器、工坊和说明页使用相同的名称。
    '全部工具':['全部工具','All tools','全ツール','전체 도구','Herramientas','Tous les outils','Công cụ'],
    '搜索工具':['搜尋工具','Search tools','ツールを検索','도구 검색','Buscar herramientas','Rechercher un outil','Tìm công cụ'],
    '未找到工具':['找不到工具','No tools found','該当なし','검색 결과 없음','Sin resultados','Aucun résultat','Không có kết quả'],
    '关闭':['關閉','Close','閉じる','닫기','Cerrar','Fermer','Đóng'],
    '常见问题':['常見問題','FAQ','よくある質問','자주 묻는 질문','Preguntas','FAQ','Hỏi đáp'],
    '学习工坊':['學習工坊','Workshop','学習工房','학습실','Taller','Atelier','Góc học tập'],
    '字帖编辑器':['字帖編輯器','Editor','編集画面','편집기','Editor','Éditeur','Soạn bài'],
    '汉字练写':['漢字練寫','Chinese writing','漢字練習','한자 연습','Escritura china','Écriture chinoise','Viết chữ Hán'],
    '拼音与英语':['拼音與英語','Pinyin & English','ピンインと英語','병음과 영어','Pinyin e inglés','Pinyin et anglais','Pinyin và tiếng Anh'],
    '数学练习':['數學練習','Math practice','算数練習','수학 연습','Matemáticas','Maths','Luyện toán'],
    '查字与识记':['查字與識記','Lookup & review','辞書と復習','사전과 복습','Consulta y repaso','Recherche et révision','Tra từ và ôn tập'],
    '诗文与书法':['詩文與書法','Poetry & calligraphy','詩文と書道','시와 서예','Poesía y caligrafía','Poésie et calligraphie','Thơ và thư pháp'],
    '课堂与计划':['課堂與計畫','Class & planning','授業と計画','수업과 계획','Clase y planes','Classe et planning','Lớp và kế hoạch'],
    '单字':['單字','Characters','一文字','한 글자','Caracteres','Caractères','Chữ đơn'],
    '词组':['詞組','Chinese words','単語','단어','Palabras chinas','Mots chinois','Từ tiếng Trung'],
    '文章注音':['文章注音','Text with pinyin','文章にピンイン','본문 병음','Texto con pinyin','Texte en pinyin','Phiên âm bài đọc'],
    '课文抄写':['課文抄寫','Copywork','書き写し','본문 따라 쓰기','Copia de texto','Copie de texte','Chép bài'],
    '汉字笔顺描红':['漢字筆順描紅','Stroke tracing','筆順練習','획순 따라쓰기','Trazos','Tracé des traits','Tô thứ tự nét'],
    '姓名字帖':['姓名字帖','Names','名前練習','이름 연습','Nombres','Noms','Luyện tên'],
    '一至六年级词语':['一至六年級詞語','Grades 1–6','小学校の単語','1~6학년 단어','Cursos 1–6','Niveaux 1 à 6','Từ lớp 1–6'],
    '控笔训练':['控筆訓練','Pen control','運筆練習','운필 연습','Grafomotricidad','Graphisme','Luyện bút'],
    '空白练习纸':['空白練習紙','Blank sheets','白紙練習帳','빈 연습지','Hojas en blanco','Feuilles vierges','Giấy trống'],
    '拼音练习':['拼音練習','Pinyin','ピンイン','병음','Pinyin','Pinyin','Pinyin'],
    '汉字转拼音':['漢字轉拼音','Chinese to pinyin','漢字をピンインに','한자 병음 변환','Hanzi a pinyin','Hanzi en pinyin','Chữ Hán sang pinyin'],
    '声母':['聲母','Initials','声母','성모','Iniciales','Initiales','Thanh mẫu'],
    '韵母':['韻母','Finals','韻母','운모','Finales','Finales','Vận mẫu'],
    '整体认读音节':['整體認讀音節','Whole syllables','一体音節','전체 음절','Sílabas completas','Syllabes entières','Âm tiết trọn vẹn'],
    '字母练习':['字母練習','Letters','英字','알파벳','Letras','Lettres','Chữ cái'],
    '单词练习':['單詞練習','English words','英単語','영단어','Inglés','Mots anglais','Từ tiếng Anh'],
    '英文抄写':['英文抄寫','English copywork','英文書き写し','영어 따라 쓰기','Copia en inglés','Copie en anglais','Chép tiếng Anh'],
    '口算练习':['口算練習','Mental math','暗算練習','암산 연습','Cálculo mental','Calcul mental','Luyện tính nhẩm'],
    '数学竖式':['數學直式','Column math','筆算','세로셈','Cálculo vertical','Calcul posé','Đặt tính'],
    '凑十法':['湊十法','Make ten','十の合成','10 만들기','Formar diez','Faire dix','Làm tròn chục'],
    '九九乘法表':['九九乘法表','Times table','九九表','구구단','Tablas de multiplicar','Tables de multiplication','Bảng cửu chương'],
    '单个数字':['單個數字','Digits','数字','한 자리 숫자','Dígitos','Chiffres','Chữ số'],
    '数字组合':['數字組合','Number groups','数字の組','숫자 조합','Grupos de números','Groupes de chiffres','Nhóm số'],
    '连续书写':['連續書寫','Number sequences','連続書き','연속 쓰기','Secuencias','Suites de nombres','Dãy số'],
    '汉字字典':['漢字字典','Dictionary','漢字辞典','한자 사전','Diccionario','Dictionnaire','Từ điển'],
    '复习本':['複習本','Review','復習帳','복습장','Repaso','Révision','Ôn tập'],
    '识字卡片':['識字卡片','Flashcards','漢字カード','한자 카드','Tarjetas','Cartes','Thẻ chữ'],
    '汉英对照卡片':['漢英對照卡片','Bilingual cards','中英カード','중영 카드','Tarjetas bilingües','Cartes bilingues','Thẻ song ngữ'],
    '古诗注音与默写':['古詩注音與默寫','Poem dictation','漢詩の書き取り','한시 받아쓰기','Dictado de poesía','Dictée de poésie','Chính tả thơ'],
    '古诗竖排':['古詩直排','Vertical poetry','縦書きの詩','세로 시','Poemas verticales','Poèmes verticaux','Thơ dọc'],
    '作文纸':['作文紙','Essay paper','原稿用紙','원고지','Papel de redacción','Papier de rédaction','Giấy viết văn'],
    '书法字帖':['書法字帖','Calligraphy','書道','서예','Caligrafía','Calligraphie','Thư pháp'],
    '班级课程表':['班級課程表','Timetable','時間割','시간표','Horario','Emploi du temps','Thời khóa biểu'],
    '学习计划表':['學習計畫表','Study plan','学習計画','학습 계획','Plan de estudio','Plan de travail','Kế hoạch học'],
    '每日打卡表':['每日打卡表','Daily tracker','記録表','일일 기록','Registro diario','Suivi quotidien','Theo dõi ngày'],
    'Excel 批量导入':['Excel 批次匯入','Excel import','Excel 取込','Excel 가져오기','Importar Excel','Import Excel','Nhập Excel'],
    '意见反馈':['意見回饋','Feedback','ご意見・ご要望','의견 보내기','Enviar comentarios','Donner un avis','Góp ý'],
    '隐私说明':['隱私說明','Privacy','プライバシー','개인정보 안내','Privacidad','Confidentialité','Quyền riêng tư'],
    '使用与打印指南':['使用與列印指南','User and printing guide','使い方と印刷','사용 및 인쇄 안내','Guía de uso e impresión','Guide d’utilisation et d’impression','Hướng dẫn sử dụng và in'],
    '首页':['首頁','Home','ホーム','홈','Inicio','Accueil','Trang chủ'],
    '返回首页':['返回首頁','Home','ホーム','홈','Inicio','Accueil','Trang chủ'],
    '界面语言':['介面語言','Language','表示言語','언어','Idioma','Langue','Ngôn ngữ'],
    '语言与外观':['語言與外觀','Language and appearance','言語と外観','언어 및 테마','Idioma y aspecto','Langue et thème','Ngôn ngữ và giao diện'],
    '夜晚':['夜間','Dark','ダーク','어둡게','Oscuro','Sombre','Tối'], '白天':['日間','Light','ライト','밝게','Claro','Clair','Sáng'],
    '切换到夜晚模式':['切換到夜間模式','Switch to dark mode','ダークモードに切り替え','다크 모드로 전환','Activar modo oscuro','Passer en mode sombre','Chuyển sang chế độ tối'],
    '切换到白天模式':['切換到日間模式','Switch to light mode','ライトモードに切り替え','라이트 모드로 전환','Activar modo claro','Passer en mode clair','Chuyển sang chế độ sáng'],
    '墨格字帖':['墨格字帖','Moge Zitie','墨格字帖','Moge Zitie','Moge Zitie','Moge Zitie','Moge Zitie'],
    '汉字字帖':['漢字字帖','Chinese','漢字','한자','Chino','Chinois','Chữ Hán'], '英文字帖':['英文字帖','English','英字','영어','Inglés','Anglais','Tiếng Anh'],
    '数字字帖':['數字字帖','Numbers','数字','숫자','Números','Chiffres','Chữ số'], '拼音字帖':['拼音字帖','Pinyin','ピンイン','병음','Pinyin','Pinyin','Pinyin'],
    '字帖类型':['字帖類型','Worksheets','練習の種類','연습지 종류','Fichas','Fiches','Loại phiếu']
  };
  for (const [key,values] of Object.entries(pageMessages)) {
    messages[key] = values.concat(extraMessages[key] || []);
  }
  function translate(key,params={},fallback=key) {
    const index = columns[root.lang];
    const text = messages[key]?.[index] ?? fallback;
    return text.replace(/\{(\w+)\}/g,(_,name)=>params[name]);
  }
  // 只登记脚本启动前的静态界面；不扫描用户草稿、纸张或运行时创建的节点。
  const bindings = [];
  const walker = document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode, el = node.parentElement;
    if (el.closest('svg,script,textarea,[translate=no]')) continue;
    const source = node.data, key = el.dataset.msg || source.trim();
    if (Object.hasOwn(messages,key)) {
      bindings.push(()=>{ node.data = source.replace(source.trim(),()=>translate(key,{},source.trim())); });
    }
  }
  for (const attr of ['aria-label','placeholder','title']) {
    for (const el of document.querySelectorAll(`[${attr}]`)) {
      const key = el.getAttribute(attr);
      if (Object.hasOwn(messages,key)) bindings.push(()=>el.setAttribute(attr,translate(key)));
    }
  }
  const originalTitle = document.title;
  const controls = document.querySelector('.preferences');
  controls.innerHTML = `
    <button id="themeToggle" type="button">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path class="moon" d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/>
      <g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></g></svg>
      <span id="themeLabel"></span>
    </button>
    <label class="languagePicker"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>
      <select id="language"></select>
    </label>`;
  const button = document.getElementById('themeToggle'), select = document.getElementById('language');
  for (const [code,label] of Object.entries(Preferences.languages)) {
    const option = new Option(label,code);
    option.lang = code;
    select.add(option);
  }
  // file:// 的存储可能按文件隔离，站内链接只携带界面设置和原有的模板名。
  function renderControls() {
    select.value = root.lang;
    select.setAttribute('aria-label',translate('界面语言'));
    button.title = translate(root.dataset.theme === 'dark' ? '切换到白天模式' : '切换到夜晚模式');
    document.getElementById('themeLabel').textContent = translate(root.dataset.theme === 'dark' ? '白天' : '夜晚');
    button.setAttribute('aria-label',button.title);
    if (Preferences.local) {
      for (const a of document.querySelectorAll('a[href*=".html"]')) {
        if (a.protocol === 'file:') a.href = Preferences.localUrl(a.href);
      }
      // 同步当前页地址，否则从首页进入后刷新会重新套用旧偏好。
      try { history.replaceState(history.state,'',Preferences.localUrl(location.href)); } catch { /* 部分浏览器限制 file: */ }
    }
  }
  function render() {
    document.title = translate('pageTitle',{},originalTitle);
    for (const bind of bindings) bind();
    renderControls();
  }
  button.onclick = Preferences.toggle;
  select.onchange = () => Preferences.language(select.value);
  document.addEventListener('moge-theme',renderControls);
  document.addEventListener('moge-language',render);
  render();
  return translate;
})();
