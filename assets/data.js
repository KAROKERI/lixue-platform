/* 勵學基金繳交與審核平台｜規則、示範資料與儲存（學生端與老師端共用）
   純前端示範：資料只存在瀏覽器 localStorage，所有人名皆為虛構。
   全域只輸出一個物件 window.LX，兩端頁面程式一律透過它讀寫資料。 */
(function () {
  'use strict';

  // 左上角標誌：路思義教堂剪影（雙曲拋物面外殼＋菱形格紋），全站共用，currentColor 跟著日夜主題換色
  var MARK_SVG = '<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><mask id="lxLuce" maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32"><rect width="32" height="32" fill="#fff"/><path d="M-2 -58.5L34 -13.5M-2 -52.9L34 -7.9M-2 -47.3L34 -2.3M-2 -41.7L34 3.3M-2 -36.1L34 8.9M-2 -30.5L34 14.5M-2 -24.9L34 20.1M-2 -19.3L34 25.7M-2 -13.7L34 31.3M-2 -8.1L34 36.9M-2 -2.5L34 42.5M-2 3.1L34 48.1M-2 8.7L34 53.7M-2 14.3L34 59.3M-2 19.9L34 64.9M-2 25.5L34 70.5M-2 31.1L34 76.1M-2 36.7L34 81.7M-2 42.3L34 87.3M-2 47.9L34 92.9M-2 53.5L34 98.5M-2 59.1L34 104.1M-2 -53.5L34 -98.5M-2 -47.9L34 -92.9M-2 -42.3L34 -87.3M-2 -36.7L34 -81.7M-2 -31.1L34 -76.1M-2 -25.5L34 -70.5M-2 -19.9L34 -64.9M-2 -14.3L34 -59.3M-2 -8.7L34 -53.7M-2 -3.1L34 -48.1M-2 2.5L34 -42.5M-2 8.1L34 -36.9M-2 13.7L34 -31.3M-2 19.3L34 -25.7M-2 24.9L34 -20.1M-2 30.5L34 -14.5M-2 36.1L34 -8.9M-2 41.7L34 -3.3M-2 47.3L34 2.3M-2 52.9L34 7.9M-2 58.5L34 13.5M-2 64.1L34 19.1" stroke="#000" stroke-width="1.15"/></mask><path fill="currentColor" mask="url(#lxLuce)" d="M3.6 27Q11.6 22.6 14.85 3.4L14.85 27ZM28.4 27Q20.4 22.6 17.15 3.4L17.15 27Z"/><path fill="none" stroke="currentColor" stroke-width="1" stroke-linejoin="round" d="M3.6 27Q11.6 22.6 14.85 3.4L14.85 27ZM28.4 27Q20.4 22.6 17.15 3.4L17.15 27Z"/><path d="M2.4 28.6H29.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  var KEY = 'lixue-demo-v10';
  var NOW = new Date('2026-12-03T10:30:00+08:00');   // 示範情境日期（截止前一週）
  var TERM = '115 學年度第 1 學期';

  /* ---------- 計畫類型與規定 ---------- */
  var PLAN_TYPES = {
    practice: {
      name: '各系專業學術實踐', short: '專業實踐', tone: 't1',
      summary: '由系上專任教師一對一指導，執行與本科專業相關的學習計畫。',
      rules: ['每日最多認列 4 小時，不同日期請分開登錄', '學期上限 55 小時，滿 30／45／55 小時為 5,000／8,000／11,000 元',
        '申請通過當天起才可開始執行，通過前的時數不予認列', '申請表、學習紀錄與期末成果評估表要請指導老師簽名（當面在手機或平板上簽，或傳簽名連結），老師不需要帳號', '中途停止請於期中考後一週內提出'],
      log: { mode: 'hours', dailyCap: 4, totalCap: 55, minText: 0 },
      tiers: [[30, 5000], [45, 8000], [55, 11000]]
    },
    cross: {
      name: '跨域學習', short: '跨域', tone: 't2',
      summary: '以跨域、永續、數位、證照認證為核心自主規劃學習（含 eWant 育網線上課程），由一位校內老師指導。',
      rules: ['每學期限申請 1 個學習主題，申請通過當天起才可開始執行', '每日最多認列 3 小時，需執行滿 30 小時才可申領勵學金 5,000 元',
        '每筆紀錄請以 50 字以上說明當天進度', '數位增能（eWant 育網）須附課程地圖的學習紀錄截圖；其他類別附準備過程紀錄至少 3 頁，證照認證另附准考證'],
      log: { mode: 'hours', dailyCap: 3, totalCap: 0, minText: 50 },
      tiers: [[30, 5000]]
    },
    peer: {
      name: '課業輔導－組伴學習', short: '組伴', tone: 't3',
      summary: '同學之間一對一課業輔導，適用大一、大二英文、大一中文與學系必選修科目。',
      rules: ['1 科為 1 組；每次最多 3 小時、每週最多 10 小時、每月最多 20 小時，每學期上限 30 小時', '每月以 10 小時為單位認列，不足 10 小時的部分不計，也不能累積到下個月',
        '當月紀錄要在期限內繳交，每筆請以 50 字以上說明課程進度；申請通過前的輔導不予認列', '受輔者每 10 小時 2,000 元，輔導者每 10 小時 3,000 元'],
      log: { mode: 'range', sessionCap: 3, weekCap: 10, monthCap: 20, unit: 10, semCap: 30, minText: 50 },
      unitAmount: { '受輔者': 2000, '輔導者': 3000 }
    },
    liberal: {
      name: '課業輔導－博雅學習規劃', short: '博雅', tone: 't4',
      summary: '搭配博雅認證課程，依自己的需求規劃培育課程與課外活動。',
      rules: ['須參與至少 8 堂經博雅認證的 L0–L2 社群共同課程或活動', '職涯輔導與勞教處開設的博雅課程不列入（分別認列於職涯輔導、共通職能）',
        '期末列出 8 堂活動，並上傳博雅平台匯出的「活動歷程證明」', '成果自述與學習回饋心得至少 500 字'],
      log: null
    },
    ucan: {
      name: '樂學培育（UCAN）', short: 'UCAN', tone: 't5',
      summary: '學期初、學期末各完成一次學習輔導單與 UCAN 三項職能測驗，檢視自己一學期的成長。',
      rules: ['每學期兩次：期初、期末各完成「學習輔導單＋UCAN 三項測驗」', '三項測驗：職業興趣探索、職場共通職能診斷、專業職能診斷，請上傳結果 PDF',
        '期末必須重新施測，不得沿用期初報告（以報告上的測驗日期判斷）', '審查通過後，期初核發 1,500 元、期末核發 1,800 元'],
      log: null
    },
    common: {
      name: '共通職能（社群幹部）', short: '共通職能', tone: 't6',
      summary: '擔任社團、系學會、學生自治組織幹部，或宿舍棟長、勞教家族幹部，依 UCAN 八項共通職能記錄一學年的成長。',
      rules: ['學年初申請並完成前測問卷，學年末繳交自評表與推薦評語', '八項指標：溝通表達、持續學習、人際互動、團隊合作、創新、問題解決、工作責任與紀律、資訊科技應用',
        '自評表須由社長、會長、部長或議長推薦並撰寫評語；本人即擔任這些職務者免推薦', '成果經社群輔導老師複審，並由審核小組會議決議'],
      log: null
    }
  };

  /* ---------- 表單定義（欄位取自 115.08 版官方表單） ----------
     欄位型別：text、textarea（min＝最少字數）、select、multi（多選）、rows（cols、min 列數）、files（附件清單）、note（固定說明）、agree（同意勾選） */
  var SKILLS = ['溝通表達', '持續學習', '人際互動', '團隊合作', '創新', '問題解決', '工作責任與紀律', '資訊科技應用'];   // UCAN 共通職能八項
  var AGREE = { key: 'agree', type: 'agree', label: '我已詳細閱讀本校勵學基金相關細則，並願意遵守申請及作業流程；所填個人資料僅供勵學基金業務使用。' };
  var FORMS = {
    practiceApp: [
      { key: 'mentorName', type: 'text', label: '指導老師姓名', required: true, help: '系上專任老師；老師不需要使用本平台，送出前請他簽名即可。' },
      { key: 'mentorDept', type: 'text', label: '指導老師系所與職稱', required: true },
      { key: 'topic', type: 'text', label: '學習主題', required: true },
      { key: 'items', type: 'rows', label: '學習項目規劃表', min: 3, required: true,
        help: '學習目標可參考：學術資料收集分析、深度學術研究、專業相關實作、學業研讀探討。',
        cols: [{ key: 'item', label: '學習項目' }, { key: 'how', label: '學術實踐內容（老師如何協助）' }, { key: 'goal', label: '預期成效' }] },
      AGREE
    ],
    crossApp: [
      { key: 'mentorName', type: 'text', label: '指導老師姓名', required: true, help: '校內任一位老師都可以（不限本系）；老師不需要使用本平台，送出前請他簽名即可。' },
      { key: 'mentorDept', type: 'text', label: '指導老師系所與職稱', required: true },
      { key: 'category', type: 'select', label: '跨域類別', required: true,
        options: ['雙主修', '輔系', '學分學程', '語言學習', '證照認證', '永續議題', '數位增能（eWant 育網線上課程）', '其他'] },
      { key: 'topic', type: 'text', label: '學習主題', required: true },
      { key: 'how', type: 'textarea', label: '如何執行與具體作法', min: 50, required: true, help: '說明會使用哪些學習工具進行這次自主學習。' },
      { key: 'schedule', type: 'textarea', label: '學習時程規劃', min: 50, required: true },
      { key: 'outcome', type: 'textarea', label: '預期成果與未來展望', min: 50, required: true, help: '預計如何具體呈現學習成果與未來應用。' },
      AGREE
    ],
    peerApp: [
      { key: 'role', type: 'select', label: '我的身分', options: ['受輔者', '輔導者'], required: true },
      { key: 'partner', type: 'text', label: '組伴同學（姓名／學號）', required: true },
      { key: 'subject', type: 'text', label: '輔導科目', required: true, help: '限大一、大二英文、大一中文、學系必選修科目。' },
      { key: 'subjectTeacher', type: 'text', label: '授課教師', required: true },
      { key: 'difficulty', type: 'textarea', label: '該科目的學習困難', min: 20, required: true },
      { key: 'method', type: 'multi', label: '期望的課輔方式', options: ['教學', '解題', '指導', '其他'], required: true },
      { key: 'plan', type: 'textarea', label: '預計學習進度規劃', min: 30, required: true },
      { key: 'docs', type: 'files', label: '佐證資料', required: true,
        list: ['本學期課表', '歷年成績單', '學生名次證明書'], sis: true,
        help: '可以按「從學生資訊網帶入」直接取得，不必到成績列印機台申請再掃描；也可以自行上傳。' },
      AGREE
    ],
    liberalApp: [
      { key: 'intro', type: 'note', text: '鼓勵學生參與培育課程與課外活動，學習自我探索與發展軟實力。執行期間須參與至少 8 堂經博雅認證之 L0–L2 社群共同課程或活動，並於期末繳交「博雅認證活動歷程證明」。' },
      { key: 'goal', type: 'textarea', label: '這學期想加強的能力（選填）', min: 0 },
      AGREE
    ],
    practiceEval: [
      { key: 'result', type: 'textarea', label: '提供成果及說明', min: 50, required: true, help: '請依申請表所規劃的學習項目說明成果。' },
      { key: 'reflection', type: 'textarea', label: '學習回饋心得', min: 500, required: true }
    ],
    reflection: [
      { key: 'reflection', type: 'textarea', label: '成果自述與學習回饋心得', min: 500, required: true }
    ],
    liberalEval: [
      { key: 'acts', type: 'rows', label: '博雅認證活動清單', min: 8, required: true,
        help: '依博雅平台「查詢已參與活動」逐筆填寫；職涯輔導、勞教處開設的博雅課程不列入。',
        cols: [{ key: 'name', label: '活動或課程名稱' }, { key: 'date', label: '日期' }, { key: 'level', label: '等級（L0–L2）' }] },
      { key: 'reflection', type: 'textarea', label: '成果自述與學習回饋心得', min: 500, required: true }
    ],
    ucanRound: [
      { key: 'intro', type: 'note', text: '先到 UCAN 平台完成三項測驗並下載結果 PDF，再完成本次線上學習輔導單。' },
      { key: 'testDate', type: 'date', label: 'UCAN 測驗完成日期', required: true, help: '以測驗結果報告上的日期為準。' },
      { key: 'reports', type: 'files', label: 'UCAN 測驗結果', list: ['職業興趣探索', '職場共通職能診斷', '專業職能診斷'], help: '上傳 UCAN 平台下載的 PDF 報告。' },
      { key: 'guide', type: 'agree', label: '我已完成本次線上學習輔導單', need: '勾選「已完成線上學習輔導單」' }
    ],
    commonApp: [
      { key: 'role', type: 'select', label: '幹部類別', options: ['社團幹部', '系學會幹部', '學生自治組織幹部', '宿舍棟長', '勞教家族幹部'], required: true },
      { key: 'org', type: 'text', label: '社群名稱', required: true },
      { key: 'title', type: 'text', label: '擔任職務', required: true },
      { key: 'skills', type: 'multi', label: '這學年想培養的共通職能', options: SKILLS, required: true },
      { key: 'plan', type: 'textarea', label: '這學年的服務與學習規劃', min: 50, required: true },
      AGREE
    ],
    commonPre: [
      { key: 'intro', type: 'note', text: '依自己目前的狀況，為八項共通職能各選一個最接近的程度（1＝很不符合，5＝非常符合）。學年末會再填一次，用來對照成長。' }
    ].concat(SKILLS.map(function (k, i) {
      return { key: 'r' + i, type: 'select', label: k, options: ['1 很不符合', '2 不太符合', '3 普通', '4 符合', '5 非常符合'], required: true };
    })),
    commonEval: [
      { key: 'self', type: 'textarea', label: '共通職能自評：對照八項指標，說明這一學年的成長與具體事例', min: 300, required: true },
      { key: 'recommender', type: 'text', label: '推薦人姓名與職稱（本人即擔任社長、會長、部長或議長者請填「本人免推薦」）', required: true },
      { key: 'rec', type: 'files', label: '推薦評語', list: ['推薦評語'], help: '推薦人簽名後掃描上傳；本人免推薦者改上傳任職證明。' }
    ]
  };

  /* ---------- 各計畫的應繳項目 ---------- */
  var ITEM_DEFS = {
    practice: [
      { key: 'app', stage: '申請', title: '申請表', kind: 'form', form: 'practiceApp', due: '2026-10-31T17:00', sup: true },
      { key: 'log', stage: '執行', title: '學習紀錄', kind: 'log', due: '2026-12-05T17:00', sup: true, from: '2026-11-01', to: '2026-12-05' },
      { key: 'eval', stage: '期末', title: '期末成果評估表', kind: 'form', form: 'practiceEval', due: '2026-12-05T17:00', sup: true, signComment: true },
      { key: 'result', stage: '期末', title: '期末成果檔案', kind: 'upload', due: '2026-12-05T17:00', hint: '報告、作品或研究成果，可上傳多個檔案（PDF、圖片、簡報）。' }
    ],
    cross: [
      { key: 'app', stage: '申請', title: '申請表', kind: 'form', form: 'crossApp', due: '2026-11-03T19:00', sup: true },
      { key: 'log', stage: '執行', title: '學習紀錄', kind: 'log', due: '2026-12-05T17:00', from: '2026-11-04', to: '2026-12-05' },
      { key: 'eval', stage: '期末', title: '成果評估表', kind: 'form', form: 'reflection', due: '2026-12-05T17:00' },
      { key: 'proof', stage: '期末', title: '學習佐證資料', kind: 'upload', due: '2026-12-05T17:00', hint: '依跨域類別附上歷程與成果：證照認證附准考證或應考通知；數位增能附 eWant 課程地圖的學習紀錄截圖；其他類別附準備過程紀錄至少 3 頁，以及作品、修課證明等成果。' }
    ],
    peer: [
      { key: 'app', stage: '申請', title: '申請單', kind: 'form', form: 'peerApp', due: '2026-10-30T17:00' },
      { key: 'log10', stage: '執行', title: '10 月學習紀錄', kind: 'log', due: '2026-11-03T17:00', from: '2026-10-01', to: '2026-10-31' },
      { key: 'log1112', stage: '執行', title: '11–12 月學習紀錄', kind: 'log', due: '2026-12-05T17:00', from: '2026-11-01', to: '2026-12-05' },
      { key: 'eval', stage: '期末', title: '期末學習成果評估表', kind: 'form', form: 'reflection', due: '2026-12-05T17:00' }
    ],
    liberal: [
      { key: 'app', stage: '申請', title: '申請單', kind: 'form', form: 'liberalApp', due: '2026-10-30T17:00' },
      { key: 'eval', stage: '期末', title: '期末學習成果評估表', kind: 'form', form: 'liberalEval', due: '2026-12-05T17:00' },
      { key: 'proof', stage: '期末', title: '博雅認證活動歷程證明', kind: 'upload', due: '2026-12-05T17:00', hint: '請登入博雅平台（ccaiap.thu.edu.tw）下載歷程證明，至少 8 堂 L0–L2 課程或活動。' }
    ],
    ucan: [
      { key: 'pre', stage: '申請', title: '期初：學習輔導單與 UCAN 測驗', kind: 'form', form: 'ucanRound', due: '2026-10-08T23:59', amount: 1500,
        url: 'https://ucan.moe.edu.tw/', hint: '依「115 年度 UCAN 測驗進行步驟手冊」完成三項測驗，下載結果 PDF 後上傳。' },
      { key: 'post', stage: '期末', title: '期末：重新施測與學習輔導單', kind: 'form', form: 'ucanRound', due: '2026-12-05T23:59', opens: '2026-11-06T09:00', amount: 1800, after: 'pre',
        url: 'https://ucan.moe.edu.tw/', hint: '期末必須重新施測，測驗日期要晚於期初；沿用期初報告將無法通過審查。' }
    ],
    common: [
      { key: 'app', stage: '申請', title: '申請表', kind: 'form', form: 'commonApp', due: '2026-10-02T17:00' },
      { key: 'pre', stage: '申請', title: '共通職能前測問卷', kind: 'form', form: 'commonPre', due: '2026-10-16T17:00' },
      { key: 'self', stage: '期末', title: '學年末自評表與推薦評語', kind: 'form', form: 'commonEval', due: '2027-06-18T17:00', opens: '2027-05-24T09:00',
        hint: '學年末成果收件期間為 116 年 5 月 24 日至 6 月 18 日。' }
    ]
  };
  var STAGES = ['申請', '執行', '期末'];

  var STATES = {
    todo: { label: '未繳交', tone: 'neutral' },
    draft: { label: '草稿未送出', tone: 'neutral' },
    submitted: { label: '審核中', tone: 'info' },
    returned: { label: '需修改', tone: 'danger' },
    approved: { label: '已通過', tone: 'ok' },
    overdue: { label: '逾期未交', tone: 'danger' }
  };

  /* ---------- 小工具 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function countChars(s) { return Array.from(String(s || '').replace(/\s/g, '')).length; }
  var WD = ['日', '一', '二', '三', '四', '五', '六'];
  function toDate(v) { return v instanceof Date ? v : new Date(String(v).length <= 10 ? v + 'T00:00:00+08:00' : (/[+Z]/.test(String(v).slice(10)) ? v : v + '+08:00')); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  /* 日期一律以台灣時間顯示與計算，不看裝置時區：學生人在國外時，截止日才不會差一天。
     tw() 回傳平移 8 小時的時間，用 getUTC* 讀出來就是台灣的年月日時分。 */
  function tw(v) { return new Date(toDate(v).getTime() + 8 * 3600000); }
  function twIso(v) { return tw(v).toISOString().replace('Z', '+08:00'); }
  function fmtDate(v, withTime) {   // 12/10（四）23:59
    var d = tw(v);
    var s = (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '（' + WD[d.getUTCDay()] + '）';
    return withTime ? s + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) : s;
  }
  function fmtDateTime(v) { var d = tw(v); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); }
  function isoDay(v) { var d = tw(v); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function daysLeft(due) {          // 以日曆天計算
    var a = toDate(isoDay(NOW)), b = toDate(isoDay(due));
    return Math.round((b - a) / 86400000);
  }
  function dueText(due) {           // 「12/10（四）23:59 截止・還有 7 天」
    var n = daysLeft(due), base = fmtDate(due, true) + ' 截止';
    if (toDate(due) < NOW) return base + '・已逾期';
    if (n === 0) return base + '・今天';
    if (n === 1) return base + '・明天';
    return base + '・還有 ' + n + ' 天';
  }
  function money(n) { return 'NT$ ' + Number(n || 0).toLocaleString('en-US'); }
  function nowIso() {   // 示範時鐘每次開頁都從 10:30 起算，所以記住上一次用過的時間，保證後發生的事時間一定比較晚
    var t = NOW.getTime() + (Date.now() - BOOT);
    if (db) { t = Math.max(t, (db.clock || 0) + 1); db.clock = t; }
    return twIso(new Date(t));
  }
  var BOOT = Date.now();
  function uid(p) { return (p || 'x') + Math.random().toString(36).slice(2, 9); }

  /* ---------- 時數計算（學生端提示與老師端審核共用） ----------
     回傳 { logged, counted, rows: {id: [問題字串]}, issues: [字串], tier: [時數, 金額]|null, amount, months: {} } */
  function hoursOf(e) {
    if (e.start && e.end) {
      var a = e.start.split(':'), b = e.end.split(':');
      var h = (Number(b[0]) * 60 + Number(b[1]) - Number(a[0]) * 60 - Number(a[1])) / 60;
      return Math.max(0, Math.round(h * 2) / 2);
    }
    return Number(e.hours) || 0;
  }
  function weekKey(day) { return isoDay(new Date(toDate(day).getTime() - ((tw(day).getUTCDay() + 6) % 7) * 86400000)); }   // 該週的星期一
  function logStats(type, entries, def, role) {
    var R = PLAN_TYPES[type].log, rows = {}, issues = [], logged = 0, counted = 0, months = {}, weeks = {};
    entries = (entries || []).slice().sort(function (a, b) { return (a.date + (a.start || '')).localeCompare(b.date + (b.start || '')); });
    function flag(id, msg) { (rows[id] = rows[id] || []).push(msg); }
    entries.forEach(function (e) {
      logged += hoursOf(e);
      if (R.minText && countChars(e.text) < R.minText) flag(e.id, '內容不到 ' + R.minText + ' 字（' + countChars(e.text) + ' 字）');
      if (!R.minText && !String(e.text || '').trim()) flag(e.id, '沒有填寫學習進度說明');
      if (def && def.approvedFrom && e.date < def.approvedFrom) flag(e.id, '申請通過日（' + fmtDate(def.approvedFrom) + '）前的學習不予認列');
      else if (def && (e.date < def.from || e.date > def.to)) flag(e.id, '日期不在本項目的登錄期間（' + fmtDate(def.from) + '–' + fmtDate(def.to) + '）');
      if (e.date && e.date > isoDay(NOW)) flag(e.id, '日期晚於今天，還沒發生的學習不能先登錄');
      if (hoursOf(e) <= 0) flag(e.id, '時數為 0，請確認起訖時間');
    });
    // 期間外、申請通過前、晚於今天的紀錄只標示，不算進可認列時數
    entries = entries.filter(function (e) {
      return !(def && (e.date < def.from || e.date > def.to)) && !(e.date && e.date > isoDay(NOW));
    });
    if (R.mode === 'hours') {
      var byDay = {};
      entries.forEach(function (e) { byDay[e.date] = (byDay[e.date] || 0) + hoursOf(e); });
      Object.keys(byDay).forEach(function (d) {
        var h = byDay[d];
        if (h > R.dailyCap) {
          entries.filter(function (e) { return e.date === d; }).forEach(function (e) { flag(e.id, fmtDate(d) + '當天合計 ' + h + ' 小時，超過每日上限 ' + R.dailyCap + ' 小時，只認列 ' + R.dailyCap + ' 小時'); });
          h = R.dailyCap;
        }
        counted += h;
      });
      if (R.totalCap && counted > R.totalCap) { issues.push('已超過學期上限 ' + R.totalCap + ' 小時，超出部分不計入'); counted = R.totalCap; }
    } else {
      var before = (def && def.weekUsed) || {}, byWeek = Object.assign({}, before), byMonth = {}, lastEnd = {};
      entries.forEach(function (e) {
        var h = hoursOf(e);
        if (lastEnd[e.date] && e.start < lastEnd[e.date]) { flag(e.id, '和同一天的另一筆時間重疊，同一段時間只能登錄一次'); h = 0; }
        if (!lastEnd[e.date] || e.end > lastEnd[e.date]) lastEnd[e.date] = e.end;
        if (h > R.sessionCap) flag(e.id, '單次 ' + h + ' 小時，超過每次上限 ' + R.sessionCap + ' 小時，只認列 ' + R.sessionCap + ' 小時');
        h = Math.min(h, R.sessionCap);
        var w = weekKey(e.date), m = e.date.slice(0, 7), used = byWeek[w] || 0;
        byWeek[w] = used + h;
        h = Math.max(0, Math.min(h, R.weekCap - used));   // 依時間先後，該週超過上限的部分不計入
        byMonth[m] = (byMonth[m] || 0) + h;
      });
      Object.keys(byWeek).forEach(function (w) {
        var had = before[w] || 0;
        if (byWeek[w] > had && byWeek[w] > R.weekCap) issues.push(fmtDate(w) + '起那一週合計 ' + byWeek[w] + ' 小時' + (had ? '（含前一份紀錄的 ' + had + ' 小時）' : '') + '，超過每週上限 ' + R.weekCap + ' 小時，超出的 ' + (byWeek[w] - Math.max(had, R.weekCap)) + ' 小時不計入');
      });
      weeks = byWeek;
      Object.keys(byMonth).sort().forEach(function (m) {
        var h = byMonth[m], mm = Number(m.slice(5));
        if (h > R.monthCap) issues.push(mm + ' 月合計 ' + h + ' 小時，超過每月上限 ' + R.monthCap + ' 小時');
        var capped = Math.min(h, R.monthCap), c = Math.floor(capped / R.unit) * R.unit;
        if (capped - c > 0) issues.push(mm + ' 月有 ' + (capped - c) + ' 小時不足 ' + R.unit + ' 小時一單位，不計入');
        months[m] = { logged: h, counted: c };
        counted += c;
      });
      if (R.semCap) {
        var used = (def && def.semUsed) || 0, room = Math.max(0, R.semCap - used);
        if (counted > room) {
          issues.push(used ? '每學期上限 ' + R.semCap + ' 小時，前面的紀錄已認列 ' + used + ' 小時，這裡最多再認列 ' + room + ' 小時，超出部分不計入'
            : '已超過每學期上限 ' + R.semCap + ' 小時，超出部分不計入');
          counted = room;
        }
      }
    }
    logged = Math.round(logged * 10) / 10; counted = Math.round(counted * 10) / 10;   // 小數相加的誤差不能讓人差一點點達不到級距
    var tier = null, amount = 0, T = PLAN_TYPES[type];
    if (T.tiers) T.tiers.forEach(function (t) { if (counted >= t[0]) tier = t; });
    if (T.tiers && entries.length && counted < T.tiers[0][0]) issues.push('目前可認列 ' + counted + ' 小時，滿 ' + T.tiers[0][0] + ' 小時才可申領勵學金');
    if (tier) amount = tier[1];
    if (T.unitAmount && role) amount = (counted / 10) * (T.unitAmount[role] || 0);
    return { logged: logged, counted: counted, rows: rows, issues: issues, tier: tier, amount: amount, months: months, weeks: weeks };
  }

  /* 整個計畫的時數：逐項用各自的登錄期間與申請通過日計算再加總（核定金額、名冊、計畫總覽共用），
     不能把紀錄併在一起直接算，否則申請通過前的時數會被算進去。states 不給就算全部紀錄。 */
  function planLogStats(plan, states) {
    var R = PLAN_TYPES[plan.type].log, out = { logged: 0, counted: 0, count: 0, issues: [], tier: null, amount: 0 };
    if (!R) return null;
    itemsOfPlan(plan.id).forEach(function (x) {
      if (x.def.kind !== 'log' || (states && states.indexOf(x.state) < 0)) return;
      var st = logStats(plan.type, x.log, x.def, plan.role);
      out.logged += st.logged; out.counted += st.counted; out.count += (x.log || []).length;
      out.issues = out.issues.concat(st.issues); out.tier = st.tier || out.tier; out.amount += st.amount;
    });
    if (R.semCap && out.counted > R.semCap) { out.amount = out.amount * R.semCap / out.counted; out.counted = R.semCap; }
    return out;
  }

  /* ---------- 送出前檢查：回傳還差什麼的清單（空陣列＝可以送出） ---------- */
  /* 送出前檢查：回傳結構化的缺漏清單 [{key, kind, msg, row}]。key 是表單欄位代號（或 'log'、'files'、'sign'、'opens'），
     kind 是 field／rows／file／log／sign／open；畫面依 key 捲到對應欄位，msg 直接顯示。前端即時提示與正式版後端驗證共用這一份規則。 */
  function missingDetail(item) {
    var def = item.def, out = [];
    function add(key, kind, msg, extra) { out.push(Object.assign({ key: key, kind: kind, msg: msg }, extra || {})); }
    if (def.opens && toDate(def.opens) > NOW) add('opens', 'open', fmtDate(def.opens, true) + ' 起才開放繳交');
    if (def.stage !== '申請') {   // 申請還沒通過，後面的紀錄與成果都不能送
      var app = db.items.filter(function (i) { return i.planId === item.planId && i.key === 'app'; })[0];
      if (app && app.state !== 'approved') add('app', 'open', '申請通過後才能送出這個項目');
    }
    if (def.kind === 'form') {
      FORMS[def.form].forEach(function (f) {
        var v = (item.data || {})[f.key];
        if (f.type === 'note') return;
        if (f.type === 'agree') { if (!v) add(f.key, 'field', f.need || '勾選同意聲明'); return; }
        if (f.type === 'date' && v && v > isoDay(NOW)) { add(f.key, 'field', '「' + f.label + '」不能晚於今天'); return; }
        if (f.type === 'rows') {
          var ok = (v || []).filter(function (r) { return f.cols.every(function (c) { return String(r[c.key] || '').trim(); }); }).length;
          if (ok < (f.min || 1)) add(f.key, 'rows', f.label + '至少填完整 ' + f.min + ' 項（目前 ' + ok + ' 項）', { have: ok, need: f.min });
          var later = [];
          (v || []).forEach(function (r, i) { if (r && r.date && r.date > isoDay(NOW)) later.push(i + 1); });
          if (later.length) add(f.key, 'rows', f.label + '第 ' + later.join('、') + ' 項的日期晚於今天，還沒參加的活動不能先填', { badRows: later.map(function (n) { return n - 1; }) });
          return;
        }
        if (f.type === 'files') {
          var have = (item.files || []).map(function (x) { return x.slot; });
          f.list.forEach(function (n) { if (have.indexOf(n) < 0) add(f.key, 'file', '上傳「' + n + '」', { slot: n }); });
          return;
        }
        if (f.type === 'multi') { if (f.required && !(v || []).length) add(f.key, 'field', '選擇' + f.label); return; }
        if (f.required && !String(v || '').trim()) { add(f.key, 'field', '填寫「' + f.label + '」'); return; }
        if (f.min && String(v || '').trim() && countChars(v) < f.min) add(f.key, 'field', '「' + f.label + '」至少 ' + f.min + ' 字（目前 ' + countChars(v) + ' 字）');
      });
      if (def.after && (item.data || {}).testDate) {   // 期末重新施測：日期要晚於前一輪
        var prev = db.items.filter(function (i) { return i.planId === item.planId && i.key === def.after; })[0];
        var a = prev && (prev.data || {}).testDate;
        if (a && item.data.testDate <= a) add('testDate', 'field', '期末必須重新施測：測驗日期要晚於期初（' + fmtDate(a) + '）');
      }
    } else if (def.kind === 'log') {
      if (!(item.log || []).length) add('log', 'log', '至少登錄一筆學習紀錄');
      var st = logStats(item.plan.type, item.log, def, item.plan.role);
      var badIds = Object.keys(st.rows).filter(function (id) { return st.rows[id].some(function (m) { return /字|說明|日期|時數為 0|不予認列|重疊/.test(m); }); });
      if (badIds.length) add('log', 'log', '有 ' + badIds.length + ' 筆紀錄的內容字數、日期或時數不符規定', { entryIds: badIds });
    } else if (def.kind === 'upload') {
      if (!(item.files || []).length) add('files', 'file', '至少上傳一個檔案');
    }
    if (def.sup && !out.length) {
      var ss = signStatus(item);
      if (ss === 'none') add('sign', 'sign', '請指導老師簽名（當面簽或傳簽名連結）');
      else if (ss === 'stale') add('sign', 'sign', '簽名後內容有修改，請指導老師重新簽名');
    }
    return out;
  }
  function missing(item) { return missingDetail(item).map(function (m) { return m.msg; }); }
  function missingBeforeSign(item) { return missing(item).filter(function (m) { return !/簽名/.test(m); }); }

  /* ---------- 指導老師簽名（老師不用帳號：當面簽或簽名連結；簽名綁定內容雜湊，內容一改就失效） ---------- */
  function stable(v) {
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + stable(v[k]); }).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }
  function fnv(str, h) { for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return ('0000000' + h.toString(16)).slice(-8); }
  function contentHash(x) {   // 示範用：兩組不同起始值的 32 位元 FNV-1a 併成 64 位元；正式版由後端以 SHA-256 計算並存證
    var src = stable({ d: x.data || {}, l: (x.log || []).map(function (e) { return [e.date, e.start || '', e.end || '', e.hours || '', e.text || '']; }),
      f: (x.files || []).map(function (f) { return [f.slot || '', f.name, f.size]; }) });
    return fnv(src, 2166136261) + fnv(src, 3735928559);
  }
  function signStatus(x) {
    if (!x.def || !x.def.sup) return 'na';
    if (!x.sign) return 'none';
    return x.sign.hash === contentHash(x) ? 'valid' : 'stale';
  }
  function signItem(id, o) {   // o：{name, title, comment, img, method, device, seen}；seen 是老師畫面上那一版內容的雜湊
    var x = item(id); if (!x || !x.def.sup) return { ok: false, msg: '這個項目不需要簽名' };
    if (!editable(x)) return { ok: false, msg: '已送出的項目不能再簽名' };
    if (o.seen && o.seen !== contentHash(x)) return { ok: false, changed: true, msg: '學生剛才修改了內容，畫面已換成最新版本，請重新看過再簽名' };
    var m = missingBeforeSign(x); if (m.length) return { ok: false, msg: '內容還沒完成，請先補齊再請老師簽名', missing: m };
    if (!String(o.name || '').trim()) return { ok: false, msg: '請填寫老師姓名' };
    if (!/^data:image\/(png|svg\+xml)/.test(String(o.img || ''))) return { ok: false, msg: '請老師在框內簽名' };
    if (x.def.signComment && countChars(o.comment) < 10) return { ok: false, msg: '期末成果評估表需要老師的評估與意見（至少 10 字）' };
    x.sign = { name: String(o.name).trim(), title: String(o.title || '').trim(), comment: String(o.comment || '').trim(), img: o.img,
      at: nowIso(), hash: contentHash(x), method: o.method || '當面簽名', device: o.device || '' };
    delete x.signReq;
    x.thread.push({ by: 'student', action: 'sign', text: x.sign.name + ' 老師已簽名（' + x.sign.method + '）', at: x.sign.at });
    if (x.state === 'todo') x.state = 'draft';
    touch(x); save(); return { ok: true };
  }
  function clearSign(id) { var x = item(id); if (!x || !editable(x) || !x.sign) return false; delete x.sign; touch(x); save(); return true; }
  function createSignLink(id) {   // 傳給老師的一次性簽名連結（72 小時）；正式版由後端簽發並寄到老師的學校信箱
    var x = item(id); if (!x || !x.def.sup || !editable(x)) return null;
    var t = ''; for (var i = 0; i < 4; i++) t += Math.random().toString(36).slice(2, 8);
    x.signReq = { token: t, at: nowIso(), expires: new Date(Date.now() + 72 * 3600000).toISOString() };
    touch(x); save(); return t;
  }
  function signRequest(token) {
    var x = db.items.filter(function (i) { return i.signReq && i.signReq.token === token; })[0];
    if (!x) return null; x = decorate(x);
    if (new Date(x.signReq.expires) < new Date() || !editable(x)) return null;
    return x;
  }
  function signByToken(token, o) {
    var x = signRequest(token); if (!x) return { ok: false, msg: '簽名連結已失效，請學生重新產生' };
    return signItem(x.id, Object.assign({}, o, { method: '簽名連結' }));
  }
  function mentorOf(plan) {
    var app = db.items.filter(function (i) { return i.planId === plan.id && i.key === 'app'; })[0], d = (app && app.data) || {};
    if (d.mentorName) return { name: d.mentorName, title: d.mentorDept || '' };
    return plan.mentor || null;
  }

  /* ---------- 示範資料 ---------- */
  var TEACHERS = [   // 只有勵學基金辦公室的承辦人員使用後台；指導老師不需要帳號（MENTORS 只是示範資料中老師的名字）
    { id: 'office', name: '何佩珊', title: '勵學基金辦公室・承辦老師', dept: '學務處', kind: 'office' }
  ];
  var MENTORS = [
    { id: 't-wang', name: '王志遠', title: '化學系 副教授', dept: '化學系', kind: 'sup' },
    { id: 't-lin', name: '林怡君', title: '企業管理學系 助理教授', dept: '企業管理學系', kind: 'sup' },
    { id: 't-lee', name: '李明哲', title: '資訊工程學系 教授', dept: '資訊工程學系', kind: 'sup' },
    { id: 't-chang', name: '張惠雯', title: '中國文學系 副教授', dept: '中國文學系', kind: 'sup' },
    { id: 't-chen', name: '陳建宏', title: '建築學系 助理教授', dept: '建築學系', kind: 'sup' },
    { id: 't-huang', name: '黃淑芬', title: '生命科學系 副教授', dept: '生命科學系', kind: 'sup' },
    { id: 't-wu', name: '吳俊賢', title: '外國語文學系 講師', dept: '外國語文學系', kind: 'sup' },
    { id: 't-tsai', name: '蔡孟儒', title: '經濟學系 助理教授', dept: '經濟學系', kind: 'sup' }
  ];

  // 學生：[id, 姓名, 學號, 系, 年級]
  var STUDENTS = [
    ['s01', '陳映潔', 'S00030418', '化學系', 2], ['s02', '黃柏翔', 'S00030125', '化學系', 1],
    ['s03', '林語彤', 'S00010733', '企業管理學系', 3], ['s04', '張家睿', 'S00040902', '資訊工程學系', 2],
    ['s05', '吳品妤', 'S00050317', '中國文學系', 4], ['s06', '劉冠廷', 'S00060544', '建築學系', 2],
    ['s07', '蔡沛蓉', 'S00070261', '生命科學系', 2], ['s08', '楊子晴', 'S00080836', '外國語文學系', 3],
    ['s09', '許承翰', 'S00090172', '經濟學系', 2], ['s10', '鄭雅雯', 'S00030659', '外國語文學系', 1],
    ['s11', '謝宇辰', 'S00040377', '資訊工程學系', 2], ['s12', '洪芷安', 'S00010481', '企業管理學系', 3],
    ['s13', '郭品辰', 'S00030908', '經濟學系', 1], ['s14', '曾以恩', 'S00060215', '中國文學系', 4],
    ['s15', '賴昱廷', 'S00060097', '建築學系', 2], ['s16', '周心妍', 'S00070713', '生命科學系', 2]
  ].map(function (r) {
    return { id: r[0], name: r[1], no: r[2], dept: r[3], year: r[4], email: r[2].toLowerCase() + '@thu.edu.tw' };
  });

  var PHRASES = {
    practice: ['與指導教師討論文獻架構，整理兩篇核心文獻的研究方法與結論差異', '依老師建議修正實驗流程，重做一次並記錄數據變化', '整理本週蒐集的資料，完成分析表格並請老師檢視方向',
      '閱讀老師指定的專書章節，寫下摘要與三個延伸問題', '和老師討論初步結果，決定下一階段要補強的分析', '撰寫成果報告的方法段落，老師逐段給修改意見'],
    cross: ['觀看線上課程單元並完成課後練習，整理筆記中不懂的概念，隔天查資料補齊', '依課程進度完成實作作業，遇到錯誤時對照範例逐行除錯並記錄解法',
      '複習前兩週內容並做一次模擬測驗，針對答錯的題目回頭重讀講義與教材', '把學到的方法套用在自己系上的資料上，做出一份小型練習成果並寫下心得'],
    peer: ['複習上週講過的章節重點，請學弟妹自己講一次觀念，再針對說錯的地方補充例題', '帶著做課本習題，先讓他自己寫，卡住時只提示方向，最後一起檢討錯誤原因',
      '針對小考考不好的單元重新整理觀念圖，再出五題類似題目讓他當場練習', '期中考前總複習，依考試範圍列出必考題型，逐一示範解題步驟與常見陷阱']
  };

  function mkEntries(type, from, to, total, perCap, seed, ranged) {   // 在 from～to 之間平均分布，不超過每次上限
    var out = [], list = PHRASES[type], hrs = [], left = total, i = 0;
    while (left > 0) { var h = Math.min(left, i % 2 ? Math.max(1, perCap - 1) : perCap); hrs.push(h); left -= h; i++; }
    var start = toDate(from), span = Math.max(1, Math.round((toDate(to) - start) / 86400000));
    var step = Math.max(1, Math.floor(span / Math.max(1, hrs.length)));
    hrs.forEach(function (h, k) {
      var day = isoDay(new Date(start.getTime() + k * step * 86400000)), txt = list[(seed + k) % list.length];
      if (type !== 'practice') txt = txt + '，' + list[(seed + k + 1) % list.length].slice(0, 18) + '。';
      var e = { id: 'e' + seed + '_' + k, date: day, text: txt };
      if (ranged) { var st = 13 + (k % 4); e.start = pad(st) + ':00'; e.end = pad(st + h) + ':00'; } else e.hours = h;
      out.push(e);
    });
    return out;
  }

  function seed() {
    var db = { v: 10, students: STUDENTS, teachers: TEACHERS, plans: [], items: [], notices: [], reads: {}, dueOverrides: {}, awards: [], batches: [], accounts: {} };
    function plan(sid, type, extra) {
      var p = Object.assign({ id: 'p' + (db.plans.length + 1), studentId: sid, type: type, role: null, category: null, topic: '' }, extra || {});
      if (p.supId) { var mt = MENTORS.filter(function (m) { return m.id === p.supId; })[0]; p.mentor = { name: mt.name, title: mt.title }; delete p.supId; }
      db.plans.push(p);
      ITEM_DEFS[type].forEach(function (def) {
        db.items.push({ id: p.id + '-' + def.key, planId: p.id, key: def.key, state: 'todo', data: {}, files: [], log: [], thread: [], submittedAt: null, reviewedAt: null, late: false });
      });
      return p;
    }
    function it(p, key) { return db.items.filter(function (x) { return x.id === p.id + '-' + key; })[0]; }
    function set(p, key, state, at, more) {
      var x = it(p, key); x.state = state;
      if (state !== 'todo' && state !== 'draft') x.submittedAt = at;
      if (state === 'approved' || state === 'returned') x.reviewedAt = twIso(new Date(Math.min(toDate(at).getTime() + 15 * 3600000, NOW.getTime() - 3600000)));
      if (more) Object.assign(x, more);
      if (state !== 'todo' && state !== 'draft') x.thread.push({ by: 'student', action: 'submit', text: '', at: at });
      if (state === 'approved') x.thread.push({ by: 'office', action: 'approve', text: '', at: x.reviewedAt });
      if (state === 'returned') x.thread.push({ by: 'office', action: 'return', text: more.reason, at: x.reviewedAt });
      return x;
    }
    function appData(type, topic, extra, mentor) {
      if (mentor && (type === 'practice' || type === 'cross')) extra = Object.assign({ mentorName: mentor.name, mentorDept: mentor.title }, extra);
      if (type === 'practice') return Object.assign({ topic: topic, agree: true, items: [
        { item: '文獻蒐集與整理', how: '老師提供核心書目並每兩週檢視閱讀筆記', goal: '建立本主題的文獻地圖' },
        { item: '研究方法實作', how: '老師示範資料處理流程並檢查我的操作', goal: '能獨立完成一次完整分析' },
        { item: '成果報告撰寫', how: '老師逐段批改報告草稿', goal: '完成一份 15 頁的學期成果報告' }] }, extra);
      if (type === 'cross') return Object.assign({ topic: topic, agree: true,
        how: '以線上課程為主，搭配課程講義與練習題，每週固定兩個晚上上課，週末把當週內容套用在自己的小專題上，遇到問題記錄下來請輔導老師協助。',
        schedule: '十一月前兩週完成基礎單元，十一月下旬進入進階單元與實作，十二月第一週整理成果與準備測驗，十二月十日前完成所有紀錄與成果評估表。',
        outcome: '預計完成一份可以展示的小型成果並取得課程結業證明，之後希望把這套方法用在系上的專題與實驗課，減少手動整理資料的時間。' }, extra);
      if (type === 'liberal') return { agree: true, goal: '想練習公開表達與團隊合作。' };
      return Object.assign({ agree: true }, extra);
    }
    var UCAN_SLOTS = ['職業興趣探索', '職場共通職能診斷', '專業職能診斷'];
    function ucanData(day) { return { testDate: day, guide: true }; }
    function ucanFiles(tag) { return UCAN_SLOTS.map(function (s) { return files(['UCAN_' + s + '_' + tag + '.pdf'], s)[0]; }); }
    function actsRows(k) {
      var names = ['用聲音說故事工作坊', '校園永續行動論壇', '跨文化溝通講座', '圖書館資料檢索實作', '團隊合作桌遊工作坊', '公開表達訓練', '在地文化走讀', '設計思考入門', '自我探索團體'];
      return names.slice(0, k).map(function (n, i) { return { name: n, date: '2026-' + (i < 4 ? '10-' + pad(8 + i * 5) : '11-' + pad(3 + (i - 4) * 5)), level: 'L' + (i % 3) }; });
    }
    function commonData(key, p) {
      if (key === 'pre') { var d = {}; SKILLS.forEach(function (k, i) { d['r' + i] = ['2 不太符合', '3 普通', '3 普通', '4 符合'][(i + p.id.length) % 4]; }); return d; }
      return { agree: true, role: p.role || '社團幹部', org: p.topic.split(' ')[0], title: p.topic.split(' ')[1] || '幹部', skills: ['溝通表達', '團隊合作', '問題解決'],
        plan: '這學年負責規劃社團的期初招生與兩場對外活動，想練習把活動拆成工作項目分給幹部、定期追進度，並在活動結束後整理檢討紀錄交接給下一屆。' };
    }
    function files(names, slot) { return names.map(function (n) { return { id: uid('f'), name: n, size: 180000 + n.length * 9137, type: /\.pdf$/.test(n) ? 'application/pdf' : 'image/jpeg', slot: slot || '', at: '' }; }); }

    /* 示範學生 s01 陳映潔：跨域＋組伴（輔導者）＋博雅＋UCAN */
    var c = plan('s01', 'cross', { supId: 't-wang', category: '數位增能（eWant 育網線上課程）', topic: 'Python 資料分析：化學實驗數據處理' });
    set(c, 'app', 'approved', '2026-10-28T21:14', { data: appData('cross', c.topic, { category: c.category }, c.mentor) });
    var cl = it(c, 'log'); cl.state = 'draft';
    cl.log = [
      { id: 'c1', date: '2026-11-05', hours: 2, text: '觀看育網課程第一單元，安裝 Python 與 Jupyter 環境，跟著範例讀進一份 CSV 檔並完成課後三題練習，並記下下次要先加強的地方。' },
      { id: 'c2', date: '2026-11-08', hours: 3, text: '學習 pandas 的資料篩選與分組統計，把上學期普化實驗的滴定數據整理成表格，算出各組平均與標準差，並記下下次要先加強的地方。' },
      { id: 'c3', date: '2026-11-12', hours: 3, text: '完成第二單元作業，練習處理缺漏值與單位換算，發現原始數據有兩筆記錄錯誤，回頭對照實驗紀錄本修正，並記下下次要先加強的地方。' },
      { id: 'c4', date: '2026-11-15', hours: 2, text: '學習 matplotlib 畫圖，把滴定曲線畫出來並標出當量點，調整座標軸與圖例讓圖可以直接放進實驗報告，並記下下次要先加強的地方。' },
      { id: 'c5', date: '2026-11-19', hours: 3, text: '進入進階單元，學習用 numpy 做線性迴歸，計算檢量線的斜率與決定係數，並和 Excel 算出的結果互相比對，並記下下次要先加強的地方。' },
      { id: 'c6', date: '2026-11-22', hours: 3, text: '把迴歸結果包成一個函式，換三組不同實驗的數據測試，整理出一份操作筆記，寫下每一步為什麼要這樣處理，並記下下次要先加強的地方。' },
      { id: 'c7', date: '2026-11-26', hours: 3, text: '做課程期中測驗並檢討錯題，重讀資料型別與索引的章節，補上筆記中原本漏掉的切片寫法與常見錯誤訊息，並記下下次要先加強的地方。' },
      { id: 'c8', date: '2026-11-29', hours: 3, text: '開始做小專題：把一整學期的實驗數據自動整理成報告用的表格與圖，先完成資料讀取與清理的部分，並記下下次要先加強的地方。' }
    ];
    var pe = plan('s01', 'peer', { role: '輔導者', topic: '普通化學（一）' });
    set(pe, 'app', 'approved', '2026-09-23T20:05', { data: { role: '輔導者', partner: '黃柏翔／S00030125', subject: '普通化學（一）', subjectTeacher: '王志遠',
      difficulty: '學弟對化學計量與莫耳數換算不熟，期中前作業常常卡在單位換算。', method: ['教學', '解題'], plan: '十月先補化學計量與溶液濃度，十一月進入熱化學與原子結構，期末前做總複習與考古題練習。', agree: true },
      files: files(['115-1課表.pdf', '歷年成績單.pdf', '名次證明書.pdf']).map(function (f, i) { f.slot = ['本學期課表', '歷年成績單', '學生名次證明書'][i]; return f; }) });
    set(pe, 'log10', 'approved', '2026-10-31T22:10', { log: mkEntries('peer', '2026-10-06', '2026-10-29', 10, 2, 1, true) });
    var p11 = set(pe, 'log1112', 'returned', '2026-12-01T21:30', {
      reason: '11/18 那一筆的內容不到 50 字，請補上當天實際教了哪些內容後重新送出。其他紀錄沒有問題。',
      log: [
        { id: 'n1', date: '2026-11-04', start: '14:00', end: '16:00', text: '複習上週講過的化學計量重點，請學弟自己講一次莫耳數換算的觀念，再針對說錯的地方補充兩題例題，並記下下次要先加強的地方。' },
        { id: 'n2', date: '2026-11-11', start: '14:00', end: '16:00', text: '帶著做課本第三章習題，先讓他自己寫，卡住時只提示方向，最後一起檢討錯誤原因並整理成錯題筆記，並記下下次要先加強的地方。' },
        { id: 'n3', date: '2026-11-18', start: '14:00', end: '16:00', text: '熱化學。做習題。' },
        { id: 'n4', date: '2026-11-25', start: '14:00', end: '16:00', text: '針對小考考不好的熱化學單元重新整理觀念圖，再出五題類似題目讓他當場練習，最後檢討計算步驟，並記下下次要先加強的地方。' },
        { id: 'n5', date: '2026-11-28', start: '15:00', end: '17:00', text: '原子結構與電子組態總整理，用週期表帶他找規律，練習寫出前三十個元素的電子組態並說明例外情形，並記下下次要先加強的地方。' }
      ] });
    p11.thread.unshift({ by: 'student', action: 'submit', text: '', at: '2026-11-03T12:00', hidden: true });
    var lb = plan('s01', 'liberal');
    set(lb, 'app', 'approved', '2026-10-24T16:42', { data: appData('liberal') });
    var lbe = it(lb, 'eval'); lbe.state = 'draft';
    lbe.data = { reflection: '這學期到目前參加了六場博雅認證的活動，還差兩場才滿八堂。最一開始只是為了湊滿堂數，但參加到第三場「用聲音說故事」工作坊時，我發現自己很怕在陌生人面前講話，講到一半會一直看稿。之後我刻意選了兩場需要上台分享的社群課程，' };
    set(lb, 'proof', 'submitted', '2026-12-02T23:08', { files: files(['博雅認證活動歷程證明_陳映潔.pdf']) });
    lbe.data.acts = actsRows(6);
    var uc = plan('s01', 'ucan');
    set(uc, 'pre', 'approved', '2026-10-06T13:20', { data: ucanData('2026-10-05'), files: ucanFiles('期初') });
    
    /* 其他學生：用簡短設定產生（profile：A 全數通過、R 期末已送待審、S 等指導教師、B 進度落後、X 有退回） */
    var SPEC = [
      ['s02', 'peer', { role: '受輔者', topic: '普通化學（一）' }, 'R', 10],
      ['s03', 'practice', { supId: 't-lin', topic: '中小企業數位轉型個案訪談' }, 'S', 46],
      ['s03', 'liberal', {}, 'A'],
      ['s04', 'cross', { supId: 't-lee', category: '證照認證', topic: '雲端架構助理證照準備' }, 'R', 31],
      ['s04', 'ucan', {}, 'A'],
      ['s05', 'practice', { supId: 't-chang', topic: '唐代筆記小說中的城市書寫' }, 'A', 55],
      ['s06', 'practice', { supId: 't-chen', topic: '舊城區騎樓空間調查與測繪' }, 'X', 38],
      ['s06', 'cross', { supId: 't-wang', category: '永續議題', topic: '校園建築節能改善提案' }, 'B', 12],
      ['s07', 'practice', { supId: 't-huang', topic: '大肚山原生植物的種子發芽試驗' }, 'R', 47],
      ['s07', 'ucan', {}, 'A'],
      ['s08', 'cross', { supId: 't-wu', category: '輔系', topic: '日語輔系：商務日文溝通' }, 'A', 30],
      ['s08', 'peer', { role: '輔導者', topic: '大一英文' }, 'R', 20],
      ['s09', 'practice', { supId: 't-tsai', topic: '台中市房價與通勤時間的關係' }, 'B', 18],
      ['s10', 'peer', { role: '受輔者', topic: '大一英文' }, 'R', 20],
      ['s10', 'liberal', {}, 'B'],
      ['s11', 'cross', { supId: 't-lee', category: '學分學程', topic: '人工智慧學程：機器學習入門' }, 'X', 30],
      ['s12', 'liberal', {}, 'R'],
      ['s12', 'ucan', {}, 'A'],
      ['s13', 'peer', { role: '受輔者', topic: '經濟學原理' }, 'B', 6],
      ['s14', 'cross', { supId: 't-chang', category: '證照認證', topic: '華語文教學能力認證' }, 'S', 32],
      ['s15', 'liberal', {}, 'X'],
      ['s16', 'ucan', {}, 'B'],
      ['s04', 'common', { role: '社團幹部', topic: '程式設計研究社 社長' }, 'C'],
      ['s09', 'common', { role: '宿舍棟長', topic: '男生宿舍第七棟 棟長' }, 'C']
    ];
    var n = 0;
    SPEC.forEach(function (row) {
      var sid = row[0], type = row[1], p = plan(sid, type, row[2]), prof = row[3], hours = row[4] || 0; n++;
      var day = 20 + (n % 9), t = function (d, h) { return '2026-' + d + 'T' + pad(h) + ':' + pad((n * 7) % 60); };
      var defs = ITEM_DEFS[type];
      defs.forEach(function (def) {
        var x = it(p, def.key);
        if (def.stage === '申請') {
          var dd = type === 'cross' ? '11-0' + (1 + n % 3) : type === 'peer' || type === 'common' ? '09-' + day : type === 'ucan' ? '10-0' + (1 + n % 6) : '10-' + (day + 1);
          set(p, def.key, prof === 'B' && type === 'ucan' ? 'todo' : 'approved', t(dd, 10 + n % 10), {
            data: type === 'ucan' ? ucanData('2026-' + dd) : type === 'common' ? commonData(def.key, p) : (type === 'peer' ? { role: p.role, partner: '（示範）', subject: p.topic, subjectTeacher: '（示範）', difficulty: '期中考前觀念不清楚，作業常卡在同一類題目，需要有人帶著把觀念重新整理一次。', method: ['解題'], plan: '每週兩次、每次兩小時，依授課進度先複習觀念再做題，月底整理錯題並做一次小測驗。', agree: true } : appData(type, p.topic, { category: p.category }, p.mentor)),
            files: type === 'peer' ? ['本學期課表', '歷年成績單', '學生名次證明書'].map(function (s) { return files([s + '.pdf'], s)[0]; }) : type === 'ucan' ? ucanFiles('期初') : []
          });
          if (prof === 'B' && type === 'ucan') { x.state = 'todo'; x.thread = []; x.submittedAt = null; x.reviewedAt = null; x.data = {}; x.files = []; }
          return;
        }
        if (def.kind === 'log') {
          var isOct = def.key === 'log10';
          var hrs = type === 'peer' ? (isOct ? 10 : Math.max(0, hours)) : hours;
          if (type === 'peer' && isOct && prof === 'B') hrs = 6;
          x.log = mkEntries(type, isOct ? '2026-10-02' : def.from, isOct ? '2026-10-30' : (type === 'peer' ? '2026-11-29' : '2026-12-02'), hrs, type === 'peer' ? 2 : PLAN_TYPES[type].log.dailyCap, n, type === 'peer');
          if (prof === 'X' && def.key === 'log') { x.log[2].hours = 6; }
        }
        if (type === 'common') return;   // 學年末才收件
        if (type === 'ucan') { x.data = ucanData('2026-11-2' + (n % 9)); x.files = ucanFiles('期末'); }
        else if (def.kind === 'form' && def.stage === '期末') {
          x.data = { result: '完成學期成果報告與一次口頭發表，報告與簡報已上傳至期末成果檔案；報告依申請表的三個學習項目分章說明成果，並附上過程紀錄。', reflection: Array(14).join('這學期最大的收穫是學會把一個大問題拆成每週可以完成的小步驟，並且在卡住時主動找人討論。') };
          if (type === 'liberal') x.data.acts = actsRows(8 + n % 2);
        }
        if (def.kind === 'upload') x.files = files([type === 'liberal' ? '博雅認證活動歷程證明.pdf' : (p.category === '證照認證' ? '准考證.pdf' : '期末成果報告.pdf'), '成果照片.jpg']);
        var st = 'todo', at = t('12-0' + (1 + n % 2), 20 + n % 3);
        if (prof === 'A') st = 'approved';
        else if (prof === 'R') st = 'submitted';
        else if (prof === 'S') st = def.sup ? 'draft' : 'submitted';   // 內容完成、還沒請老師簽名
        else if (prof === 'X') st = (def.kind === 'log' || (type === 'liberal' && def.key === 'proof')) ? 'returned' : 'submitted';
        else if (prof === 'B') st = def.kind === 'log' && (x.log || []).length ? 'draft' : 'todo';
        if (def.key === 'log10') st = prof === 'B' ? 'approved' : 'approved';
        if (st === 'todo' || st === 'draft') { if (st === 'todo') { x.data = {}; x.files = []; } x.state = st; return; }
        var reason = type === 'liberal' ? '歷程證明只看得到 6 堂，請到博雅平台重新下載完整的活動歷程（至少 8 堂）後再上傳。'
          : '有一天登錄 6 小時，超過每日上限；請確認是否把兩天的內容寫在同一天，分開登錄後重新送出。';
        set(p, def.key, st, def.key === 'log10' ? '2026-11-02T20:30' : at, {
          reason: reason
        });
      });
    });

    /* 公告（取材自 iLearn 勵學課程公告，以示範站口吻改寫） */
    function notice(id, at, cat, title, body, more) { db.notices.push(Object.assign({ id: id, at: at, cat: cat, title: title, body: body, pinned: false, by: 'office', types: null, studentIds: null, ref: null }, more || {})); }
    notice('n1', '2026-08-24T10:43', '說明', '歡迎使用勵學基金繳交平台',
      '能登入本平台，就代表你本學期可以參加勵學基金各項學習輔導。學校以「以學習取代工讀」為精神，規劃課業輔導、各系專業學術實踐、跨域學習、樂學培育、共通職能與職涯輔導等面向，讓你在充實自己的同時獲得學習獎勵。\n\n' +
      '你參加的計畫要交什麼、什麼時候截止，都會列在首頁的「接下來要繳」。送出後可以隨時看到審核進度與老師的意見，不需要另外列印紙本或掃描上傳。\n\n各面向的細則與表單請見勵學基金官網：https://src.thu.edu.tw/');
    notice('n2', '2026-10-15T14:46', '說明', '跨域學習新增「數位增能（eWant 育網線上課程）」類別',
      '本學期跨域學習新增 eWant 育網開放教育平台的線上課程，課綱與單元時數都已經整理好，不用自己從零規劃主題，也可以利用空堂、晚上或週末彈性安排進度。\n\n' +
      '・實際投入的學習時數要累計滿 30 小時\n・每學期限申請 1 個學習主題\n・期末除了學習紀錄與成果評估表，請附 eWant「我的課程 > 內容管理 > 課程地圖」的學習紀錄截圖\n\neWant 平台：https://www.ewant.org/',
      { types: ['cross'] });
    notice('n3', '2026-10-27T08:53', '提醒', '組伴學習 10 月學習紀錄：11/3（二）17:00 截止',
      '10 月的學習紀錄請在 11/3（二）17:00 前送出。\n\n・以 10 小時為一個單位認列，不足 10 小時的部分不計，也不能併入 11 月（例：10 月共 12 小時，只認列 10 小時）\n・11 月不能再補交 10 月的紀錄\n・在本平台送出即完成繳交，不需要另外交紙本或掃描檔',
      { types: ['peer'], ref: 'peer.log10' });
    notice('n4', '2026-11-06T09:28', '提醒', '樂學培育期末施測：12/5（六）23:59 截止',
      '期末要重新完成 UCAN 三項測驗（職業興趣探索、職場共通職能診斷、專業職能診斷）與學習輔導單，審查通過後核發 1,800 元。\n\n' +
      '期末不能沿用期初的測驗報告，審查時會看報告上的測驗日期。建議提早施測，避免截止前系統壅塞。\n\nUCAN 平台：https://ucan.moe.edu.tw/',
      { types: ['ucan'], ref: 'ucan.post' });
    notice('n5', '2026-11-12T14:40', '活動', '多元培訓與服務學習增能工作坊（12/5、12/6、12/12）',
      '學務處處本部將舉辦三天的實務工作坊，內容包含行政文書、Notion、專案管理、Canva 視覺排版、職場倫理、AI 工具應用、手機影音攝影與剪輯，全程免費並提供餐食。\n\n' +
      '・報名、點名與成果收件由主辦單位辦理，請依主辦單位的通知繳交\n・主辦單位核定後，勵學金會直接匯入本平台，可以在「勵學金」頁看到明細與撥款進度\n・依參與天數核發：1 天 5,000 元、2 天 10,000 元、全程 3 天 25,000 元');
    notice('n6', '2026-11-23T10:43', '重要', '期末成果繳交前，請對照自己的計畫檢查一次',
      '常見的缺漏整理如下，送出前請再確認：\n\n・組伴學習：每學期上限 30 小時；除了學習紀錄，還要交期末學習成果評估表\n・跨域學習：至少 30 小時，並附學習佐證（eWant 課程請附課程地圖的學習紀錄截圖）\n' +
      '・各系專業學術實踐：至少 30 小時、上限 55 小時，並附期末成果檔案\n・博雅學習規劃：至少 8 堂 L0–L2 博雅認證活動，附博雅平台匯出的活動歷程證明');
    notice('n7', '2026-12-01T09:00', '重要', '期末成果收件延長至 12/10（四）23:59',
      '原訂 12/5 截止的期末成果資料（學習紀錄、成果評估表、佐證與成果檔案），延長收件至 12/10（四）23:59。\n\n' +
      '12 月適逢學校年度關帳，這是最後期限，逾時將無法核銷撥款。樂學培育期末施測仍是 12/5（六）23:59 截止。',
      { pinned: true });
    notice('n8', '2026-12-02T09:30', '提醒', '你有項目需要修改',
      '你有項目被退回，請到首頁「需要修改」查看老師的說明，修改後重新送出。期末收件到 12/10（四）23:59 為止。',
      { studentIds: ['s01', 's06', 's11', 's15'] });
    db.reads = { s01: ['n1', 'n2', 'n3', 'n5'], s04: ['n1', 'n2', 'n4'], s06: ['n1'] };
    db.activities = seedActivities(); db.saved = { s01: ['a2'] };
    ['practice.log', 'practice.eval', 'practice.result', 'cross.log', 'cross.eval', 'cross.proof', 'peer.log1112', 'peer.eval', 'liberal.eval', 'liberal.proof']
      .forEach(function (k) { db.dueOverrides[k] = { due: '2026-12-10T23:59', at: '2026-12-01T09:00', by: 'office' }; });
    /* 後處理：已送出的「需簽名」項目補上指導老師簽名；核定勵學金、撥款批次、撥款帳戶、外部單位認列 */
    function sigImg(name) {   // 示範用手寫簽名（SVG）；正式版是老師在畫布上簽的 PNG
      var d = 'M8 38', x = 8;
      Array.from(name).forEach(function (ch, i) { var c = ch.charCodeAt(0); x += 34; d += ' C' + (x - 26) + ' ' + (8 + c % 23) + ' ' + (x - 12) + ' ' + (52 - c % 19) + ' ' + x + ' ' + (22 + (c >> 3) % 20); });
      d += ' q14 -16 26 4';
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (x + 40) + ' 60"><path d="' + d + '" fill="none" stroke="#1d2a5a" stroke-width="2.4" stroke-linecap="round"/></svg>';
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }
    db.items.forEach(function (x) {
      var p = db.plans.filter(function (o) { return o.id === x.planId; })[0], d = ITEM_DEFS[p.type].filter(function (o) { return o.key === x.key; })[0];
      Object.defineProperty(x, 'def', { value: d, configurable: true, enumerable: false });
      if (!d.sup || ['submitted', 'approved', 'returned'].indexOf(x.state) < 0 || !p.mentor) return;
      var at = twIso(new Date(toDate(x.submittedAt).getTime() - 2 * 3600000));
      x.sign = { name: p.mentor.name, title: p.mentor.title, img: sigImg(p.mentor.name), at: at, method: x.key === 'log' ? '簽名連結' : '當面簽名', device: '',
        comment: d.signComment ? '學生依申請表規劃按時完成各項學習，成果報告結構完整、資料分析扎實，期末發表表達清楚，同意通過。' : '' };
      x.sign.hash = contentHash(x);
      x.thread.splice(Math.max(0, x.thread.length - (x.state === 'submitted' ? 1 : 2)), 0, { by: 'student', action: 'sign', text: x.sign.name + ' 老師已簽名（' + x.sign.method + '）', at: at });
    });
    db.students.forEach(function (st, i) {
      db.accounts[st.id] = { bank: i % 3 ? '中華郵政' : '臺灣銀行', last4: st.no.slice(-4), holder: st.name, idOnFile: true,
        source: '東海學生資訊網（學雜費退費帳戶）', verifiedAt: '2026-09-01' };
    });
    return db;
  }
  function seedAwards(db0) {   // 需要完整的查詢函式，所以在 db 設好之後才跑
    db0.plans.forEach(function (p) { syncAwards(p.id); });
    var oct = { id: 'b-2610', month: '2026-10', title: '115 年 10 月勵學金', createdAt: '2026-11-05T10:00', status: 'paid', sentAt: '2026-11-06T09:00', paidAt: '2026-11-18' };
    var nov = { id: 'b-2611', month: '2026-11', title: '115 年 11 月勵學金', createdAt: '2026-12-01T10:00', status: 'sent', sentAt: '2026-12-02T09:00', paidAt: null };
    db0.batches.push(oct, nov);
    db0.awards.forEach(function (a) { if (a.amount == null) return; if (a.approvedAt < '2026-11-01') a.batchId = oct.id; else if (a.approvedAt < '2026-12-01') a.batchId = nov.id; });
    importCredits('實習與學生成就中心', [
      { studentNo: 'S00030418', ref: 'career-2611-01', facet: '職涯輔導', title: '職涯適性分析講座（11/12）', amount: 600, date: '2026-11-12' },
      { studentNo: 'S00030418', ref: 'career-2611-02', facet: '職涯輔導', title: '履歷健診工作坊（11/26）', amount: 600, date: '2026-11-26' },
      { studentNo: 'S00090172', ref: 'career-2611-03', facet: '職涯輔導', title: '企業參訪：精密機械產業（11/20）', amount: 800, date: '2026-11-20' }
    ]);
    importCredits('學務處處本部', [
      { studentNo: 'S00050317', ref: 'svc-115-1-1114', facet: '學務處活動', title: '服務學習增能講座（11/14）', amount: 1000, date: '2026-11-14' }
    ]);
    // 示範：11 月中旬以前的兩筆辦公室已確認，另外兩筆還在待確認清單
    db0.awards.forEach(function (a) {
      if (a.review !== 'pending') return;
      a.importedAt = '2026-11-28T09:00';
      if (a.approvedAt < '2026-11-15') { a.review = 'ok'; a.reviewedAt = '2026-11-28T15:20'; }
    });
  }

  /* ---------- 儲存 ---------- */
  var db = null, subs = [];
  function load() {
    try { db = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { db = null; }
    if (!db || db.v !== 10) { db = seed(); seedAwards(db); save(true); }
    if (!db.activities) { db.activities = seedActivities(); db.saved = { s01: ['a2'] }; save(true); }   // v6 舊資料升級：補上活動
    return db;
  }
  var saveBroken = false;
  function save(silent) {   // 回傳是否真的寫進 localStorage（空間滿或隱私模式回 false，示範仍可在記憶體中運作；畫面用 saveFailed() 提醒使用者）
    var ok = true;
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { ok = false; }
    saveBroken = !ok;
    if (!silent) subs.forEach(function (f) { f(); });
    return ok;
  }
  window.addEventListener('storage', function (e) {
    if (e.key === KEY) { load(); subs.forEach(function (f) { f(); }); }
  });

  /* ---------- 查詢 ---------- */
  /* 查詢索引：資料多（幾百位學生）時避免每次整張表掃一遍；陣列換掉或長度改變就重建 */
  var IDX = {};
  function byId(name) {
    var arr = db[name] || [], c = IDX[name];
    if (!c || c.arr !== arr || c.len !== arr.length) {
      c = IDX[name] = { arr: arr, len: arr.length, map: Object.create(null) };
      arr.forEach(function (o) { c.map[o.id] = o; });
    }
    return c.map;
  }
  function student(id) { return byId('students')[id]; }
  function teacher(id) { return byId('teachers')[id]; }
  function planById(id) { return byId('plans')[id]; }
  function defOf(plan, key) { return ITEM_DEFS[plan.type].filter(function (d) { return d.key === key; })[0]; }
  function approvedDay(x) {     // 項目的通過日（YYYY-MM-DD），沒通過回 null
    if (!x || x.state !== 'approved') return null;
    var at = null, keep = null;   // 按錯撤銷後直接恢復通過，沿用原本的通過日；撤銷後改成退回重送，才用新的通過日
    x.thread.forEach(function (t) {
      if (t.action === 'approve') { at = keep || t.at; keep = null; }
      else if (t.action === 'reopen') keep = at;
      else if (t.action === 'return') keep = null;
    });
    return isoDay(at || x.reviewedAt);
  }
  function effectiveDef(p, key) {   // 套上承辦延長的截止時間；學習紀錄的起算日不早於申請通過日
    var d = defOf(p, key), o = (db.dueOverrides || {})[p.type + '.' + key];
    if (o) d = Object.assign({}, d, { due: o.due, origDue: d.due, extendedAt: o.at });
    if (d.kind === 'log') {
      var app = db.items.filter(function (i) { return i.planId === p.id && i.key === 'app'; })[0], ok = approvedDay(app);
      if (ok && ok > d.from) d = Object.assign({}, d, { from: ok, approvedFrom: ok });
      else if (app && !ok) d = Object.assign({}, d, { appPending: true });
      var L = PLAN_TYPES[p.type].log;
      if (L && L.semCap) {   // 組伴：同計畫前面的學習紀錄（已送出或已通過）先佔用學期上限；跨月的那一週也共用每週上限
        var order = ITEM_DEFS[p.type].map(function (o) { return o.key; }), me = order.indexOf(key), used = 0, weeks = null;
        db.items.forEach(function (i) {
          if (i.planId !== p.id || order.indexOf(i.key) >= me || (i.state !== 'submitted' && i.state !== 'approved')) return;
          var dd = effectiveDef(p, i.key);
          if (dd.kind !== 'log') return;
          var st = logStats(p.type, i.log, dd, p.role);
          used += st.counted; weeks = Object.assign(weeks || {}, st.weeks);
        });
        if (weeks) d = Object.assign({}, d, { semUsed: used, weekUsed: weeks });
      }
    }
    return d;
  }
  function decorate(x) {        // 回傳帶有 def、plan、student、displayState 的項目物件（直接是資料本體，可修改後 save）
    var p = planById(x.planId);
    Object.defineProperty(x, 'plan', { value: p, configurable: true, enumerable: false });
    Object.defineProperty(x, 'def', { value: effectiveDef(p, x.key), configurable: true, enumerable: false });
    Object.defineProperty(x, 'student', { value: student(p.studentId), configurable: true, enumerable: false });
    return x;
  }
  function item(id) { var x = byId('items')[id]; return x ? decorate(x) : null; }
  function itemsOfPlan(planId) {
    var p = planById(planId), order = ITEM_DEFS[p.type].map(function (d) { return d.key; });
    return db.items.filter(function (i) { return i.planId === planId; }).map(decorate)
      .sort(function (a, b) { return order.indexOf(a.key) - order.indexOf(b.key); });
  }
  function plansOf(studentId) { return db.plans.filter(function (p) { return p.studentId === studentId; }); }
  function itemsOfStudent(studentId) { var out = []; plansOf(studentId).forEach(function (p) { out = out.concat(itemsOfPlan(p.id)); }); return out; }
  function allItems() { return db.items.map(decorate); }
  function displayState(x) {    // 截止後仍未送出者顯示為逾期
    if ((x.state === 'todo' || x.state === 'draft') && toDate(x.def.due) < NOW) return 'overdue';
    return x.state;
  }
  function stateMeta(s) { return STATES[s] || STATES.todo; }
  function isLate(x) { return !!(x.submittedAt && toDate(x.submittedAt) > toDate(x.def.due)); }


  /* ---------- 學生動作 ---------- */
  function touch(x) { x.updatedAt = nowIso(); }
  function saveDraft(id, data) {
    var x = item(id); if (!x || !editable(x)) return false;
    if (data) x.data = Object.assign({}, x.data, data);
    if (x.state === 'todo') x.state = 'draft';
    if (x.key === 'app') syncPlan(x);
    touch(x); return save();
  }
  function syncPlan(x) {   // 主題、身分、類別以申請表的最新內容為準，計畫頁、簽名頁與金額計算都讀 plan
    var p = planById(x.planId), d = x.data || {};
    if (p.type === 'peer') { if (d.role) p.role = d.role; if (d.subject) p.topic = d.subject; }
    else if (p.type === 'common') { if (d.role) p.role = d.role; if (d.org) p.topic = d.org + (d.title ? ' ' + d.title : ''); }
    else { if (d.topic) p.topic = d.topic; if (d.category) p.category = d.category; }
  }

  /* 新增計畫：申請表還在收件期間才能申請；每個面向每學期一份（跨域的規定是每學期 1 個主題，示範站其他面向也先比照） */
  function applyInfo(sid, type) {   // 回傳 { ok, reason, due, plan }
    var first = ITEM_DEFS[type][0], due = dueInfo(type, first.key).due;
    var mine = plansOf(sid).filter(function (p) { return p.type === type; })[0] || null;
    if (mine) return { ok: false, reason: '這學期已經有這個計畫', due: due, plan: mine };
    if (toDate(due) < NOW) return { ok: false, reason: fmtDate(due, true) + ' 已截止申請', due: due, plan: null };
    return { ok: true, reason: fmtDate(due, true) + ' 截止申請', due: due, plan: null };
  }
  function createPlan(sid, type) {   // 建立計畫與它的全部應繳項目，回傳計畫；不能申請時回 null
    if (!student(sid) || !ITEM_DEFS[type] || !applyInfo(sid, type).ok) return null;
    var p = { id: uid('p'), studentId: sid, type: type, role: null, category: null, topic: '', createdAt: nowIso() };
    db.plans.push(p);
    ITEM_DEFS[type].forEach(function (d) {
      db.items.push({ id: p.id + '-' + d.key, planId: p.id, key: d.key, state: 'todo', data: {}, files: [], log: [], thread: [], submittedAt: null, reviewedAt: null, late: false });
    });
    save(); return p;
  }
  function planCancellable(planId) {   // 還沒送出過任何東西的計畫，學生可以自己取消
    var p = planById(planId);
    return !!(p && p.createdAt && itemsOfPlan(planId).every(function (x) { return (x.state === 'todo' || x.state === 'draft') && !x.thread.some(function (t) { return t.action === 'submit'; }); }));
  }
  function cancelPlan(planId) {
    if (!planCancellable(planId)) return false;
    db.items = db.items.filter(function (i) { return i.planId !== planId; });
    db.plans = db.plans.filter(function (p) { return p.id !== planId; });
    save(); return true;
  }
  function submit(id, note) {
    var x = item(id); if (!x) return { ok: false, missing: ['找不到項目'] };
    if (!editable(x)) return { ok: false, missing: ['這個項目已送出或已通過，不能重複送出'] };
    var m = missing(x); if (m.length) return { ok: false, missing: m };
    x.state = 'submitted';
    x.submittedAt = nowIso(); x.late = isLate(x);
    x.thread.push({ by: 'student', action: x.thread.some(function (t) { return t.action === 'return'; }) ? 'resubmit' : 'submit', text: note || '', at: x.submittedAt });
    touch(x); save();
    return { ok: true, state: x.state };
  }
  function withdraw(id) {
    var x = item(id); if (!x || x.state !== 'submitted') return false;
    x.state = 'draft'; x.submittedAt = null; x.late = false; x.thread.push({ by: 'student', action: 'withdraw', text: '', at: nowIso() });
    touch(x); save(); return true;
  }
  function editable(x) { return x.state === 'todo' || x.state === 'draft' || x.state === 'returned'; }
  function addFile(id, file, slot) {   // file：瀏覽器 File 物件或 {name,size,type}；只記錄檔名與大小（示範）
    var x = item(id); if (!x || !editable(x)) return null;
    var f = { id: uid('f'), name: file.name, size: file.size || 0, type: file.type || '', slot: slot || '', at: nowIso() };
    if (slot) x.files = x.files.filter(function (o) { return o.slot !== slot; });
    x.files.push(f); if (x.state === 'todo') x.state = 'draft'; touch(x); save(); return f;
  }
  function removeFile(id, fileId) {
    var x = item(id); if (!x || !editable(x)) return null;
    var f = x.files.filter(function (o) { return o.id === fileId; })[0];
    x.files = x.files.filter(function (o) { return o.id !== fileId; }); touch(x); save(); return f;
  }
  function restoreFile(id, file, at) {   // 刪除後按「復原」：原檔案放回原位置，內容雜湊不變，老師的簽名就仍然有效
    var x = item(id); if (!x || !editable(x)) return null;
    if (file.slot) x.files = x.files.filter(function (o) { return o.slot !== file.slot; });
    x.files.splice(Math.min(at, x.files.length), 0, file);
    touch(x); save(); return file;
  }
  function upsertLog(id, entry) {      // entry 沒有 id 就新增；要改的那一筆已經不在（別的分頁刪掉了）回 null
    var x = item(id); if (!x || !editable(x)) return null;
    if (!entry.id) { entry.id = uid('e'); x.log.push(entry); }
    else {
      var pos = x.log.map(function (e) { return e.id; }).indexOf(entry.id);
      if (pos < 0) return null;
      x.log[pos] = entry;
    }
    if (x.state === 'todo') x.state = 'draft'; touch(x); save(); return entry;
  }
  function removeLog(id, entryId) {
    var x = item(id); if (!x || !editable(x)) return null;
    var e = x.log.filter(function (o) { return o.id === entryId; })[0];
    x.log = x.log.filter(function (o) { return o.id !== entryId; }); touch(x); save(); return e;
  }
  function restoreLog(id, entry, at) {   // 刪除後按「復原」：放回原位置，簽名才不會失效
    var x = item(id); if (!x || !editable(x) || x.log.some(function (o) { return o.id === entry.id; })) return null;
    x.log.splice(Math.min(at, x.log.length), 0, entry); touch(x); save(); return entry;
  }
  function comment(id, by, text) {     // by：'student'｜'office'
    var x = item(id); if (!x || !String(text || '').trim()) return;
    x.thread.push({ by: by, action: 'comment', text: String(text).trim(), at: nowIso() }); touch(x); save();
  }

  /* ---------- 老師動作 ---------- */
  // seen：承辦畫面上那一版的送出時間；學生撤回重送過就不一致，不能拿舊畫面審新內容
  function approve(id, text, seen) {
    var x = item(id); if (!x || x.state !== 'submitted' || (seen && seen !== x.submittedAt)) return false;
    x.state = 'approved'; x.reviewedAt = nowIso();
    x.thread.push({ by: 'office', action: 'approve', text: text || '', at: x.reviewedAt }); touch(x);
    syncAwards(x.planId); save(); return true;
  }
  function returnItem(id, by, text, seen) {  // 承辦退回，原因必填
    var x = item(id); if (!x || !String(text || '').trim()) return false;
    if (x.state !== 'submitted' || (seen && seen !== x.submittedAt)) return false;
    x.state = 'returned'; x.reviewedAt = nowIso();
    x.thread.push({ by: by || 'office', action: 'return', text: String(text).trim(), at: x.reviewedAt }); touch(x); save(); return true;
  }
  function reopen(id, reason) {   // 承辦撤銷通過（例如按錯）：退回審核中，並收回因此核定、還沒排入批次的勵學金
    var x = item(id), why = String(reason || '').trim();
    if (!x || x.state !== 'approved') return { ok: false, msg: '這個項目目前不是已通過' };
    if (why.length < 2) return { ok: false, msg: '請寫撤銷的原因（學生看得到）' };
    if (x.key === 'app' && itemsOfPlan(x.planId).some(function (o) { return o.def.stage !== '申請' && (o.state === 'submitted' || o.state === 'approved'); }))
      return { ok: false, msg: '這個計畫已經有後續項目送出，不能撤銷申請；要先退回或撤銷那些項目' };
    var rel = (db.awards || []).filter(function (a) { return a.planId === x.planId && (a.ref === x.id || a.ref === x.planId); });
    if (rel.some(function (a) { return a.batchId; })) return { ok: false, msg: '相關的勵學金已排入撥款批次，要先從草稿批次移出；已送出納組的不能撤銷' };
    db.awards = (db.awards || []).filter(function (a) { return rel.indexOf(a) < 0; });
    x.state = 'submitted'; x.reviewedAt = null;
    x.thread.push({ by: 'office', action: 'reopen', text: why.slice(0, 200), at: nowIso() });
    touch(x); save(); return { ok: true, awardsRemoved: rel.length };
  }
  function reset() { localStorage.removeItem(KEY); db = seed(); seedAwards(db); save(); }



  /* ---------- 勵學金：核定、撥款批次（依出納組作業方式分批或一次送出）、外部單位認列（取代多元培育資料庫） ---------- */
  function syncAwards(planId) {   // 項目通過後自動產生「已核定」的勵學金；組伴按月、樂學培育按輪、其他整個計畫通過才核定
    var p = planById(planId), T = PLAN_TYPES[p.type], items = itemsOfPlan(planId), made = [];
    db.awards = db.awards || [];
    function has(ref) { return db.awards.some(function (a) { return a.ref === ref; }); }
    function add(ref, title, amount, at, hours) {
      if (has(ref) || amount === 0) return;   // 不足一個認列單位（例如組伴當月未滿 10 小時）不產生勵學金
      var a = { id: uid('a'), studentId: p.studentId, planId: p.id, ref: ref, facet: T.name, title: title, amount: amount, hours: hours == null ? null : hours,
        approvedAt: at, source: '本平台審核', batchId: null };
      db.awards.push(a); made.push(a);
    }
    if (p.type === 'peer') {
      var used = db.awards.filter(function (a) { return a.planId === p.id; }).reduce(function (s, a) { return s + (a.hours || 0); }, 0);
      items.filter(function (x) { return x.def.kind === 'log' && x.state === 'approved'; }).forEach(function (x) {
        if (has(x.id)) return;
        var st = logStats('peer', x.log, x.def, p.role), h = Math.max(0, Math.min(st.counted, T.log.semCap - used)); used += h;
        add(x.id, T.short + '・' + x.def.title + '（' + h + ' 小時）', h / 10 * (T.unitAmount[p.role] || 0), x.reviewedAt, h);
      });
      return made;
    }
    if (ITEM_DEFS[p.type].some(function (d) { return d.amount; })) {
      items.forEach(function (x) { if (x.state === 'approved' && x.def.amount) add(x.id, T.short + '・' + x.def.title.split('：')[0], x.def.amount, x.reviewedAt); });
      return made;
    }
    if (!items.length || !items.every(function (x) { return x.state === 'approved'; })) return made;
    var last = items.map(function (x) { return x.reviewedAt; }).sort().pop();
    if (T.log) {
      var st2 = planLogStats(p);
      add(p.id, T.name + '（可認列 ' + st2.counted + ' 小時）', st2.amount, last, st2.counted);
    } else add(p.id, T.name, null, last);   // 博雅、共通職能：金額依當期規定，由承辦核定
    return made;
  }
  function awardStatus(a) {
    var b = a.batchId && batch(a.batchId);
    if (b && b.status === 'paid') return { key: 'paid', label: '已入帳 ' + fmtDate(b.paidAt), tone: 'ok' };
    if (b && b.status === 'sent') return { key: 'sent', label: '撥款作業中（' + b.title + '）', tone: 'info' };
    if (b) return { key: 'batched', label: '已排入 ' + b.title, tone: 'info' };
    if (a.review === 'rejected') return { key: 'rejected', label: '未認列：' + (a.rejectReason || ''), tone: 'danger' };
    if (a.review === 'pending') return { key: 'review', label: '待勵學基金辦公室確認', tone: 'warn' };
    if (a.amount == null) return { key: 'pending', label: '金額核定中', tone: 'warn' };
    return { key: 'approved', label: '已核定，待排入撥款批次', tone: 'neutral' };
  }
  // 能不能排入撥款批次：金額已核定、各單位匯入的已經辦公室確認、還沒排過
  function payable(a) { return !a.batchId && a.amount != null && a.review !== 'pending' && a.review !== 'rejected'; }
  // 各單位匯入的認列，辦公室確認前給的提醒（不擋，只提示）：同一位學生同名項目重複、職涯輔導超過每學期上限
  function creditHints(a) {
    var out = [], all = db.awards || [];
    if (all.some(function (o) { return o.id !== a.id && o.studentId === a.studentId && o.review !== 'rejected' && o.title === a.title; }))
      out.push('這位學生已有同名項目，請確認不是同一場重複匯入');
    if (a.facet === '職涯輔導') {
      var sum = all.filter(function (o) { return o.studentId === a.studentId && o.facet === '職涯輔導' && o.review !== 'rejected'; })
        .reduce(function (t, o) { return t + (o.amount || 0); }, 0);
      if (sum > 12000) out.push('這位學生本學期職涯輔導合計 ' + money(sum) + '，超過職涯培力、職涯實踐各 6,000 元的上限');
      else if (sum > 6000) out.push('這位學生本學期職涯輔導合計 ' + money(sum) + '，職涯培力、職涯實踐每學期各上限 6,000 元，請確認類別');
    }
    return out;
  }
  // 辦公室確認各單位匯入的認列：ok＝通過，之後才能排入撥款批次；reject＝不認列，須寫原因（學生端看得到）；reopen＝把不認列的、或誤按通過但還沒排入批次的，恢復成待確認
  function reviewCredits(ids, decision, reason) {
    var why = String(reason || '').trim().slice(0, 200), n = 0;
    if (decision === 'reject' && why.length < 2) return 0;
    (db.awards || []).forEach(function (a) {
      if (ids.indexOf(a.id) < 0) return;
      if (decision === 'reopen') { if (a.review === 'rejected' || (a.review === 'ok' && !a.batchId)) { a.review = 'pending'; a.reviewedAt = null; delete a.rejectReason; n++; } return; }
      if (a.review !== 'pending') return;
      if (decision === 'ok') { a.review = 'ok'; a.reviewedAt = nowIso(); n++; }
      else if (decision === 'reject') { a.review = 'rejected'; a.reviewedAt = nowIso(); a.rejectReason = why; n++; }
    });
    if (n) save();
    return n;
  }
  function awards() { return (db.awards || []).slice().sort(function (a, b) { return String(b.approvedAt).localeCompare(String(a.approvedAt)); }); }
  function awardsFor(sid) { return awards().filter(function (a) { return a.studentId === sid; }).map(function (a) { return Object.assign({}, a, { status: awardStatus(a) }); }); }
  function setAwardAmount(id, amount) {
    var a = (db.awards || []).filter(function (o) { return o.id === id; })[0], n = Number(amount);
    if (!a || a.batchId || (a.amount != null && !a.manual) || !(n >= 0) || n > 100000 || Math.round(n) !== n) return false;
    a.amount = n; a.manual = true; save(); return true;
  }
  function clearAwardAmount(id) {   // 承辦核定的金額打錯時，排入批次前可以退回「金額待核定」重填；系統依規則算出的金額不能改
    var a = (db.awards || []).filter(function (o) { return o.id === id; })[0];
    if (!a || a.batchId || !a.manual) return false;
    a.amount = null; delete a.manual; save(); return true;
  }
  function batches() { return (db.batches || []).slice().sort(function (a, b) { return String(b.month).localeCompare(String(a.month)); }); }
  function batch(id) { return (db.batches || []).filter(function (b) { return b.id === id; })[0] || null; }
  function batchTotal(b) { return (db.awards || []).filter(function (a) { return a.batchId === b.id; }).reduce(function (s, a) { return s + (a.amount || 0); }, 0); }
  function createBatch(month, awardIds, title) {   // month：歸屬月份 '2026-12'；title：自訂名稱（選填，例如「115-1 期末一次撥款」）
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return null;
    var list = (db.awards || []).filter(function (a) { return awardIds.indexOf(a.id) >= 0 && payable(a); });
    if (!list.length) return null;
    var auto = (Number(month.slice(0, 4)) - 1911) + ' 年 ' + Number(month.slice(5)) + ' 月勵學金';
    var b = { id: uid('b'), month: month, title: String(title || '').trim().slice(0, 40) || auto, createdAt: nowIso(), status: 'draft', sentAt: null, paidAt: null };
    db.batches = db.batches || []; db.batches.push(b);
    list.forEach(function (a) { a.batchId = b.id; }); save(); return b;
  }
  function checkBatch(id) {   // 送出納組前的最後確認：筆數、合計、每位學生合計、帳戶與金額是否齊全
    var b = batch(id); if (!b) return null;
    var list = (db.awards || []).filter(function (a) { return a.batchId === id; }), by = {};
    list.forEach(function (a) {
      var o = by[a.studentId] = by[a.studentId] || { studentId: a.studentId, amount: 0, n: 0 };
      o.amount += a.amount || 0; o.n++;
    });
    var students = Object.keys(by).map(function (sid) {
      var s = student(sid) || {}, acc = accountOf(sid);
      return Object.assign(by[sid], { name: s.name || sid, no: s.no || '', account: acc ? acc.bank + ' ****' + acc.last4 : null });
    }).sort(function (x, y) { return x.no < y.no ? -1 : 1; });
    return { batch: b, sig: list.map(function (a) { return a.id + ':' + a.amount; }).sort().join('|'), count: list.length, total: list.reduce(function (t, a) { return t + (a.amount || 0); }, 0), students: students,
      missingAccount: students.filter(function (o) { return !o.account; }), nullAmount: list.filter(function (a) { return a.amount == null; }).length };
  }
  function markBatch(id, status, day, opts) {   // draft →（最後確認）sent 送出納組 → paid 入帳
    var b = batch(id); if (!b) return false;
    if (status === 'sent' && b.status === 'draft') {
      var c = checkBatch(id); if (!c.count || c.missingAccount.length || c.nullAmount) return false;
      if (opts && opts.seen && opts.seen !== c.sig) return false;   // 承辦核對的那份清冊已經被改過，要重新核對
      b.status = 'sent'; b.sentAt = nowIso(); b.confirm = { at: b.sentAt, note: String((opts && opts.note) || '').trim().slice(0, 200), count: c.count, total: c.total };
    }
    else if (status === 'paid' && (b.status === 'sent' || b.status === 'paid')) {   // 已入帳的可以再登錄一次，用來更正日期
      var d = day || isoDay(NOW);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(toDate(d)) || d > isoDay(NOW) || d < isoDay(b.sentAt)) return false;
      b.status = 'paid'; b.paidAt = d;
    }
    else return false;
    save(); return true;
  }
  function deleteBatch(id) {   // 只能刪除沒有任何項目的草稿批次
    var b = batch(id); if (!b || b.status !== 'draft') return false;
    if ((db.awards || []).some(function (a) { return a.batchId === id; })) return false;
    db.batches = db.batches.filter(function (o) { return o.id !== id; }); save(); return true;
  }
  function removeFromBatch(awardId) {
    var a = (db.awards || []).filter(function (o) { return o.id === awardId; })[0], b = a && a.batchId && batch(a.batchId);
    if (!b || b.status !== 'draft') return false;
    a.batchId = null; save(); return true;
  }
  function importCredits(unit, rows) {   // 模擬各單位（職涯輔導、勞作教育、學務處活動）經 API 匯入的認列結果；正式版為 POST /integrations/credits（HMAC 簽章）
    // 匯入後先列為「待確認」，勵學基金辦公室確認過才能排入撥款批次，再整批送出納組
    var out = { added: 0, skipped: [] };
    (rows || []).forEach(function (r, i) {
      var s = db.students.filter(function (o) { return o.no === String(r.studentNo || '').trim(); })[0], n = Number(r.amount);
      if (!s) { out.skipped.push('第 ' + (i + 1) + ' 筆：查無學號 ' + r.studentNo); return; }
      if (!(n > 0) || n > 100000 || Math.round(n) !== n) { out.skipped.push('第 ' + (i + 1) + ' 筆：金額不正確（須為 1–100,000 的整數）'); return; }
      var ref = 'ext:' + unit + ':' + r.ref;
      if (r.date && r.date > isoDay(NOW)) { out.skipped.push('第 ' + (i + 1) + ' 筆：活動日期晚於今天，還沒舉行的活動不能先匯入'); return; }
      var old = (db.awards || []).filter(function (a) { return a.ref === ref; })[0];
      if (old && old.review === 'rejected' && old.amount !== n) {   // 金額打錯被標不認列，單位更正後重送：更新原本那一筆，回到待確認
        old.amount = n; old.review = 'pending'; old.reviewedAt = null; old.importedAt = nowIso(); delete old.rejectReason; out.added++; return;
      }
      if (old) { out.skipped.push('第 ' + (i + 1) + ' 筆：已匯入過' + (old.review === 'rejected' ? '，而且先前標為不認列（可在清單按「恢復待確認」）' : '')); return; }
      db.awards.push({ id: uid('a'), studentId: s.id, planId: null, ref: ref, facet: r.facet || '其他', title: String(r.title || '').trim() || '外部認列',
        amount: n, hours: null, approvedAt: r.date ? r.date + 'T00:00' : nowIso(), source: unit, batchId: null,
        review: 'pending', importedAt: nowIso(), reviewedAt: null });
      out.added++;
    });
    if (out.added) save();
    return out;
  }
  function accountOf(sid) { var a = (db.accounts || {})[sid]; return a ? Object.assign({}, a) : null; }
  /* ---------- 東海學生資訊網（校務系統）：學籍、身分證字號、帳戶、課表、成績、名次都在那裡，本平台只在需要時取用 ---------- */
  var SIS = { name: '東海學生資訊網', fields: ['學號、姓名、系級、在學狀態', '身分證字號（出納清冊與所得申報用，本平台不顯示也不另存）', '學雜費退費帳戶（撥款用，畫面只顯示末四碼）',
    '手機、Email、通訊地址', '本學期課表', '歷年成績與班級／系排名'] };
  function fetchFromSIS(id, slot) {   // 示範：產生一份由學生資訊網帶入的唯讀附件；正式版由後端呼叫校務 API 取得 PDF
    var x = item(id); if (!x || !editable(x)) return null;
    var names = { '本學期課表': '115-1 課表', '歷年成績單': '歷年成績單', '學生名次證明書': '名次證明（115-1）' };
    if (!names[slot]) return null;
    var f = { id: uid('f'), name: names[slot] + '（學生資訊網 ' + isoDay(NOW).slice(5).replace('-', '/') + '）.pdf', size: 120000 + slot.length * 7311,
      type: 'application/pdf', slot: slot, at: nowIso(), source: SIS.name };
    x.files = x.files.filter(function (o) { return o.slot !== slot; }); x.files.push(f);
    if (x.state === 'todo') x.state = 'draft'; touch(x); save(); return f;
  }


  /* ---------- 活動資訊（各單位自辦、自收報名；本平台負責把資訊送到需要的學生面前） ---------- */
  var TEVENT = 'https://tevent.thu.edu.tw/tEvent_front/index.php';   // 東海大學活動報名系統
  function seedActivities() {
    function a(id, title, unit, facet, level, start, end, place, quota, regDeadline, reward, forTypes, desc) {
      return { id: id, title: title, unit: unit, facet: facet, level: level, start: start, end: end, place: place, quota: quota,
        regDeadline: regDeadline, regUrl: TEVENT, reward: reward, forTypes: forTypes, desc: desc, source: unit, createdAt: '2026-11-20T10:00' };
    }
    return [
      a('a1', '多元培訓與服務學習增能工作坊', '學務處處本部', '學務處活動', null, '2026-12-05T09:00', '2026-12-12T16:30', 'ST020、H204', 70, '2026-11-25T12:00',
        '依參與天數核發勵學金：1 天 5,000 元、2 天 10,000 元、3 天 25,000 元（主辦單位核定後匯入）', null,
        '三天實務課程：行政文書與專案管理、Canva 與 AI 應用、手機影音攝影剪輯。已截止報名，正取名單已寄到信箱。'),
      a('a2', '用聲音說故事：Podcast 入門工作坊', '博雅書院', '博雅認證', 'L1', '2026-12-08T18:30', '2026-12-08T20:30', '人文大樓 H105', 40, '2026-12-07T12:00',
        '博雅認證 L1 一堂（可計入博雅學習規劃 8 堂）', ['liberal'], '從企劃、錄音到剪輯，一晚完成一集三分鐘的小節目。'),
      a('a3', '職涯適性分析講座', '實習與學生成就中心', '職涯輔導', null, '2026-12-09T18:30', '2026-12-09T20:30', '良鑑廳', 120, '2026-12-08T17:00',
        '職涯輔導勵學金（依兌換規定，主辦單位核定後匯入）', null, '用職涯測驗結果找出適合的方向，現場一對一解讀報告。'),
      a('a4', '社群幹部領導力培訓', '課外活動組', '共通職能', null, '2026-12-10T13:10', '2026-12-10T17:00', '學生活動中心 2F', 60, '2026-12-08T17:00',
        '可做為共通職能學年末自評的佐證', ['common'], '活動企劃、預算控管與團隊溝通，適合社團與系學會幹部。'),
      a('a5', '校園永續走讀', '博雅書院', '博雅認證', 'L0', '2026-12-12T09:30', '2026-12-12T11:30', '路思義教堂前集合', 30, '2026-12-10T12:00',
        '博雅認證 L0 一堂（可計入博雅學習規劃 8 堂）', ['liberal'], '走訪校園生態池與綠建築，認識東海的永續設計。'),
      a('a6', '設計思考實作：校園問題提案', '博雅書院', '博雅認證', 'L2', '2026-12-14T13:10', '2026-12-14T17:00', '圖書館 B1 創客空間', 32, '2026-12-11T12:00',
        '博雅認證 L2 一堂（可計入博雅學習規劃 8 堂）', ['liberal'], '分組找出一個校園生活的小問題，做出可以測試的原型。'),
      a('a7', '履歷健診與模擬面試', '實習與學生成就中心', '職涯輔導', null, '2026-12-16T14:10', '2026-12-16T17:00', '人文大樓 H204', 50, '2026-12-14T17:00',
        '職涯輔導勵學金（依兌換規定，主辦單位核定後匯入）', null, '業師一對一看履歷，再做十分鐘模擬面試與回饋。'),
      a('a8', '勵學基金期末成果分享暨感恩茶會', '勵學基金辦公室', '勵學基金', null, '2026-12-18T12:10', '2026-12-18T13:30', '學務處 3F 會議室', 80, '2026-12-16T17:00',
        '提供午餐；可順便向承辦老師詢問期末繳交問題', null, '邀請學長姐分享一學期的學習成果，也感謝捐款單位的支持。')
    ];
  }
  function activities() {
    return (db.activities || []).slice().sort(function (x, y) { return String(x.start).localeCompare(String(y.start)); });
  }
  function activity(id) { return (db.activities || []).filter(function (o) { return o.id === id; })[0] || null; }
  function activityState(o) {   // upcoming（可報名）、closed（截止報名但還沒舉行）、ongoing、past
    var n = NOW.getTime();
    if (toDate(o.end || o.start).getTime() < n) return 'past';
    if (toDate(o.start).getTime() <= n) return 'ongoing';
    return o.regDeadline && toDate(o.regDeadline).getTime() < n ? 'closed' : 'upcoming';
  }
  function liberalProgress(sid) {   // 博雅：期末活動清單已填幾堂（示範以評估表的活動清單計算；正式版向博雅平台查已認證場次）
    var p = plansOf(sid).filter(function (o) { return o.type === 'liberal'; })[0]; if (!p) return null;
    var ev = db.items.filter(function (i) { return i.planId === p.id && i.key === 'eval'; })[0];
    var n = ((ev && ev.data && ev.data.acts) || []).filter(function (r) { return r && ['name', 'date', 'level'].every(function (k) { return String(r[k] || '').trim(); }); }).length;   // 和送出前檢查同一個標準
    return { done: n, need: 8 };
  }
  function activitiesFor(sid) {   // 依學生參加的計畫排序推薦，附上「為什麼推薦給你」
    var types = plansOf(sid).map(function (p) { return p.type; }), saved = ((db.saved || {})[sid]) || [], lp = liberalProgress(sid);
    return activities().map(function (o) {
      var why = '', score = 0, st = activityState(o);
      if (o.forTypes && o.forTypes.some(function (t) { return types.indexOf(t) >= 0; })) {
        score = 2;
        if (o.facet === '博雅認證' && lp) why = lp.done >= lp.need ? '你的博雅學習規劃已滿 8 堂，可以再多參加' : '你的博雅學習規劃還差 ' + (lp.need - lp.done) + ' 堂';
        else if (o.facet === '共通職能') why = '你參加了共通職能（社群幹部）';
        else why = '和你參加的計畫有關';
      } else if (!o.forTypes) { score = 1; why = o.facet === '職涯輔導' ? '所有勵學生都可以參加，並可兌換職涯輔導勵學金' : '所有勵學生都可以參加'; }
      return Object.assign({}, o, { state: st, why: why, relevant: score >= 2, score: score, saved: saved.indexOf(o.id) >= 0 });
    }).filter(function (o) { return o.score > 0; });
  }
  function toggleSaved(sid, id) {
    db.saved = db.saved || {}; var r = db.saved[sid] = db.saved[sid] || [], i = r.indexOf(id);
    if (i >= 0) r.splice(i, 1); else r.push(id);
    save(); return i < 0;
  }
  function icsFor(id) {   // 加入行事曆用的 iCalendar 文字（學生端產生下載檔）
    var o = activity(id); if (!o) return '';
    function ut(v) { return toDate(v).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
    function tx(v) { return String(v || '').replace(/[\;,]/g, function (c) { return '\\' + c; }).replace(/\r?\n/g, '\\n'); }
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//THU Lixue Demo//ZH-TW', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + o.id + '@lixue-demo', 'DTSTAMP:' + ut(NOW), 'DTSTART:' + ut(o.start), 'DTEND:' + ut(o.end || o.start),
      'SUMMARY:' + tx(o.title), 'LOCATION:' + tx(o.place), 'DESCRIPTION:' + tx(o.unit + '｜' + o.reward + '\n報名：' + o.regUrl),
      'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:' + tx(o.title), 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  }
  function postActivity(o) {   // 承辦新增活動（正式版也可由各單位系統經 API 推送）
    var title = String(o.title || '').trim(), start = String(o.start || '');
    if (!title || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start)) return null;
    var end = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(o.end || '') && o.end >= start ? o.end : start;
    var n = { id: uid('a'), title: title.slice(0, 80), unit: String(o.unit || '勵學基金辦公室').trim().slice(0, 40), facet: o.facet || '勵學基金', level: o.level || null,
      start: start, end: end, place: String(o.place || '').trim().slice(0, 60), quota: Number(o.quota) > 0 ? Math.round(Number(o.quota)) : null,
      regDeadline: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(o.regDeadline || '') ? o.regDeadline : null,
      regUrl: /^https:\/\//.test(o.regUrl || '') ? o.regUrl : TEVENT, reward: String(o.reward || '').trim().slice(0, 120),
      forTypes: o.forTypes && o.forTypes.length ? o.forTypes.slice() : null, desc: String(o.desc || '').trim().slice(0, 400), source: '勵學基金辦公室', createdAt: nowIso() };
    db.activities = db.activities || []; db.activities.push(n); save(); return n;
  }
  function deleteActivity(id) {
    var o = activity(id); if (!o) return false;
    db.activities = db.activities.filter(function (x) { return x.id !== id; }); save(); return true;
  }

  /* ---------- 公告 ---------- */
  function noticeAudience(n) {   // 這則公告看得到的學生 id
    return db.students.filter(function (s) {
      if (n.studentIds) return n.studentIds.indexOf(s.id) >= 0;
      if (n.types) return plansOf(s.id).some(function (p) { return n.types.indexOf(p.type) >= 0; });
      return plansOf(s.id).length > 0;
    }).map(function (s) { return s.id; });
  }
  function byNotice(a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.at).localeCompare(String(a.at)); }
  function notices() { return (db.notices || []).slice().sort(byNotice); }
  function notice(id) { return (db.notices || []).filter(function (n) { return n.id === id; })[0] || null; }
  function noticesFor(sid) {
    var r = (db.reads || {})[sid] || [];
    return notices().filter(function (n) { return noticeAudience(n).indexOf(sid) >= 0; })
      .map(function (n) { return Object.assign({}, n, { read: r.indexOf(n.id) >= 0 }); });
  }
  function unreadCount(sid) { return noticesFor(sid).filter(function (n) { return !n.read; }).length; }
  function markRead(sid, id) {
    db.reads = db.reads || {}; var r = db.reads[sid] = db.reads[sid] || [];
    if (r.indexOf(id) < 0) { r.push(id); save(); }
  }
  function markAllRead(sid) {
    db.reads = db.reads || {}; var r = db.reads[sid] = db.reads[sid] || [], changed = false;
    noticesFor(sid).forEach(function (n) { if (r.indexOf(n.id) < 0) { r.push(n.id); changed = true; } });
    if (changed) save();
  }
  function noticeStats(n) {
    var aud = noticeAudience(n), read = aud.filter(function (sid) { return ((db.reads || {})[sid] || []).indexOf(n.id) >= 0; }).length;
    return { total: aud.length, read: read };
  }
  function postNotice(o) {   // o：{title, body, cat, pinned, types, studentIds, ref}
    var title = String(o.title || '').trim(), body = String(o.body || '').trim();
    if (!title || !body) return null;
    var n = { id: uid('n'), title: title, body: body, cat: o.cat || '提醒', pinned: !!o.pinned, at: nowIso(), by: 'office',
      types: o.types && o.types.length ? o.types.slice() : null, studentIds: o.studentIds && o.studentIds.length ? o.studentIds.slice() : null, ref: o.ref || null };
    db.notices = db.notices || []; db.notices.push(n); save(); return n;
  }
  function updateNotice(id, patch) {
    var n = notice(id); if (!n) return null;
    var next = {}, edited = false;
    ['title', 'body', 'cat'].forEach(function (k) { next[k] = patch[k] !== undefined ? String(patch[k]).trim() : n[k]; if (next[k] !== n[k]) edited = true; });
    if (!next.title || !next.body) return null;
    Object.assign(n, next);
    if (patch.pinned !== undefined) n.pinned = !!patch.pinned;
    if (edited) n.editedAt = nowIso();   // 只是置頂或取消置頂，不算改過內容
    save(); return n;
  }
  function deleteNotice(id) {
    var n = notice(id); if (!n) return null;
    db.notices = db.notices.filter(function (o) { return o.id !== id; }); save(); return n;
  }
  function pendingFor(type, key) {   // 某個應繳項目還沒送出（未繳、草稿、需修改）的學生 id，提醒用
    var out = [];
    db.items.forEach(function (i) {
      if (i.key !== key || (i.state !== 'todo' && i.state !== 'draft' && i.state !== 'returned')) return;
      var p = planById(i.planId);
      if (p.type !== type) return;
      var d = defOf(p, key);
      if (d.opens && toDate(d.opens) > NOW) return;   // 還沒開放繳交的不催
      if (p.type === type && out.indexOf(p.studentId) < 0) out.push(p.studentId);
    });
    return out;
  }

  /* ---------- 收件設定（承辦延長截止） ---------- */
  function dueInfo(type, key) {
    var d = ITEM_DEFS[type].filter(function (x) { return x.key === key; })[0], o = (db.dueOverrides || {})[type + '.' + key];
    return { def: d, due: o ? o.due : d.due, origDue: d.due, extended: !!o, at: o ? o.at : null, noticeId: (o && o.noticeId) || null };
  }
  // noticeId：同時發布的延長公告。之後改期或恢復原截止時，這則公告的日期就不對了，要一起撤下
  function dropDueNotice(o) { if (o && o.noticeId) db.notices = (db.notices || []).filter(function (n) { return n.id !== o.noticeId; }); }
  function extendDue(type, key, due, noticeId) {
    var d = ITEM_DEFS[type] && ITEM_DEFS[type].filter(function (x) { return x.key === key; })[0], t = due ? toDate(due).getTime() : NaN;
    if (!d || !(t > toDate(d.due).getTime()) || !(t > NOW.getTime())) return false;
    db.dueOverrides = db.dueOverrides || {};
    dropDueNotice(db.dueOverrides[type + '.' + key]);
    db.dueOverrides[type + '.' + key] = { due: due, at: nowIso(), by: 'office', noticeId: noticeId || null }; save(); return true;
  }
  function clearDue(type, key) {
    var o = db.dueOverrides && db.dueOverrides[type + '.' + key]; if (!o) return false;
    dropDueNotice(o); delete db.dueOverrides[type + '.' + key]; save(); return true;
  }
  function isOpen(x) { return !x.def.opens || toDate(x.def.opens) <= NOW; }

  /* ---------- 說明與資源（學生端「說明」頁） ---------- */
  var RESOURCES = [
    { title: '勵學基金官網', url: 'https://src.thu.edu.tw/', desc: '各輔導面向細則、最新公告與審核結果' },
    { title: '文件下載', url: 'https://src.thu.edu.tw/web/downloads/list.php', desc: '各面向的官方表單（紙本版）' },
    { title: 'UCAN 大專校院就業職能平台', url: 'https://ucan.moe.edu.tw/', desc: '樂學培育的三項職能測驗' },
    { title: '博雅學習歷程資訊平台', url: 'https://ccaiap.thu.edu.tw/', desc: '查詢已認證活動、下載活動歷程證明' },
    { title: 'eWant 育網開放教育平台', url: 'https://www.ewant.org/', desc: '跨域學習「數位增能」線上課程' },
    { title: '東海大學活動報名系統', url: 'https://tevent.thu.edu.tw/tEvent_front/index.php', desc: '報名博雅認證課程與講座' }
  ];
  var FAQ = [
    ['要怎麼申請新的計畫？', '到首頁「我的計畫」旁邊按「申請新計畫」（電腦版左側選單最下面也有），選擇面向後填寫申請表。每個面向有自己的申請期間，截止後就不能再新增；職涯輔導不必在這裡申請，直接參加主辦單位的活動即可。'],
    ['申請送出後就可以開始做了嗎？', '要等申請「已通過」。通過當天起的學習才會認列，通過前做的時數不予認列。'],
    ['組伴學習 10 月做了 12 小時，多的 2 小時可以算到 11 月嗎？', '不行。每月以 10 小時為一個單位，不足的部分不計，也不能累積到下個月；每學期最多認列 30 小時。'],
    ['樂學培育期末可以直接上傳期初的 UCAN 報告嗎？', '不行。期末要重新施測，審查時會比對報告上的測驗日期。'],
    ['職涯輔導的博雅課程可以算進博雅學習規劃的 8 堂嗎？', '不行。職涯輔導、勞教處開設的博雅課程分別認列在職涯輔導與共通職能。'],
    ['被退回了怎麼辦？', '首頁「需要修改」會列出老師的說明，照著修改後重新送出即可，不用重新申請。'],
    ['送出後發現寫錯了？', '還在「審核中」時，可以在項目頁按「撤回修改」，改完再送出。'],
    ['指導老師需要註冊帳號嗎？', '不需要。送出前在你的手機或平板上請老師當面手寫簽名並輸入評語；不方便見面時，可以產生簽名連結傳給老師，老師用自己的手機打開就能簽（示範站的資料只存在這個瀏覽器，連結要用同一個瀏覽器開）。簽名後內容若再修改，需要請老師重新簽名。'],
    ['勵學金什麼時候入帳？', '項目通過後會自動核定，辦公室再依出納組的作業時程排入撥款批次（可能分批，也可能期末一次送出），「勵學金」頁可以看到每一筆的進度。撥款帳戶與身分證字號由東海學生資訊網帶入（就是學雜費退費帳戶），不需要另外填寫；資料有誤請到學生資訊網更正。'],
    ['講座、工作坊或職涯輔導的勵學金也在這裡嗎？', '是。這些活動由主辦單位自行辦理，核定後會把結果匯入本平台，和你在本平台通過的項目一起撥款。']
  ];

  /* ---------- 核銷名冊 ---------- */
  function payoutRows(type) {
    return db.plans.filter(function (p) { return p.type === type; }).map(function (p) {
      var items = itemsOfPlan(p.id), s = student(p.studentId);
      var st = planLogStats(p, ['approved', 'submitted']);
      var ok = items.filter(function (x) { return x.state === 'approved'; }), done = ok.length === items.length, amount = null, days = null;
      var pending = 0;
      if (p.type === 'peer') {   // 組伴按月核定：時數與金額都以已核定的為準，還在審核的時數另外列
        var aw = (db.awards || []).filter(function (a) { return a.planId === p.id; }), all = st.counted;
        amount = aw.reduce(function (sum, a) { return sum + (a.amount || 0); }, 0); done = aw.length > 0;
        st.counted = aw.reduce(function (sum, a) { return sum + (a.hours || 0); }, 0); pending = Math.max(0, all - st.counted);
      } else if (st) amount = done ? st.amount : 0;
      else if (ITEM_DEFS[type].some(function (d) { return d.amount; })) {   // 樂學培育：每一輪通過各自核發
        amount = ok.reduce(function (sum, x) { return sum + (x.def.amount || 0); }, 0);
        done = ok.length > 0;
      }
      return { plan: p, student: s, counted: st ? st.counted : null, pending: pending, tier: st ? st.tier : null, amount: amount, days: days,
        done: done, approved: ok.length, total: items.length };
    });
  }

  window.LX = {
    NOW: NOW, TERM: TERM, STORAGE_KEY: KEY, PLAN_TYPES: PLAN_TYPES, FORMS: FORMS, ITEM_DEFS: ITEM_DEFS, STAGES: STAGES, STATES: STATES,
    esc: esc, countChars: countChars, fmtDate: fmtDate, fmtDateTime: fmtDateTime, isoDay: isoDay, toDate: toDate,
    tw: tw, daysLeft: daysLeft, dueText: dueText, money: money, hoursOf: hoursOf, logStats: logStats, planLogStats: planLogStats, missing: missing,
    load: load, save: save, saveFailed: function () { return saveBroken; }, onChange: function (f) { subs.push(f); }, reset: reset,
    get db() { return db; }, student: student, teacher: teacher, plan: planById, item: item,
    plansOf: plansOf, itemsOfPlan: itemsOfPlan, itemsOfStudent: itemsOfStudent, allItems: allItems,
    displayState: displayState, stateMeta: stateMeta, isLate: isLate, editable: editable,
    applyInfo: applyInfo, createPlan: createPlan, planCancellable: planCancellable, cancelPlan: cancelPlan,
    saveDraft: saveDraft, submit: submit, withdraw: withdraw, addFile: addFile, removeFile: removeFile, restoreFile: restoreFile,
    upsertLog: upsertLog, removeLog: removeLog, restoreLog: restoreLog, comment: comment,
    approve: approve, returnItem: returnItem, reopen: reopen, payoutRows: payoutRows,
    contentHash: contentHash, signStatus: signStatus, signItem: signItem, clearSign: clearSign, createSignLink: createSignLink,
    signRequest: signRequest, signByToken: signByToken, mentorOf: mentorOf, missingBeforeSign: missingBeforeSign, missingDetail: missingDetail, MARK_SVG: MARK_SVG,
    syncAwards: syncAwards, awards: awards, awardsFor: awardsFor, awardStatus: awardStatus, setAwardAmount: setAwardAmount, clearAwardAmount: clearAwardAmount,
    payable: payable, creditHints: creditHints, reviewCredits: reviewCredits,
    batches: batches, batch: batch, batchTotal: batchTotal, checkBatch: checkBatch, createBatch: createBatch, markBatch: markBatch, removeFromBatch: removeFromBatch, deleteBatch: deleteBatch,
    importCredits: importCredits, accountOf: accountOf, SIS: SIS, fetchFromSIS: fetchFromSIS,
    SKILLS: SKILLS, RESOURCES: RESOURCES, FAQ: FAQ, isOpen: isOpen, approvedDay: approvedDay,
    activities: activities, activity: activity, activitiesFor: activitiesFor, activityState: activityState, liberalProgress: liberalProgress,
    toggleSaved: toggleSaved, icsFor: icsFor, postActivity: postActivity, deleteActivity: deleteActivity,
    notices: notices, notice: notice, noticesFor: noticesFor, unreadCount: unreadCount, markRead: markRead, markAllRead: markAllRead,
    noticeAudience: noticeAudience, noticeStats: noticeStats, postNotice: postNotice, updateNotice: updateNotice, deleteNotice: deleteNotice,
    pendingFor: pendingFor, dueInfo: dueInfo, extendDue: extendDue, clearDue: clearDue
  };
  load();
})();
