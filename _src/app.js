/* ═══════════════════════════════════════════════════════════════
   🎤 노래방 아틀리에 (karaoke-atelier) — app.js
   중저음 방송톤 → 상큼·청량·살랑살랑 귀여운 노래방 톤 발성 훈련
   localStorage prefix: kar.
   ═══════════════════════════════════════════════════════════════ */
(function(){
'use strict';

/* ───────────────────────── 유틸 ───────────────────────── */
var $ = function(id){ return document.getElementById(id); };
function esc(s){
  return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
    return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c];
  });
}
function nl2br(s){ return String(s == null ? '' : s).replace(/\r?\n/g, '<br>'); }
function lsGet(k, def){ try{ var v = window.localStorage.getItem(k); return v == null ? def : v; }catch(e){ return def; } }
function lsSet(k, v){ try{ window.localStorage.setItem(k, v); }catch(e){} }
function lsJson(k, def){ try{ var v = window.localStorage.getItem(k); if(v == null) return def; var d = JSON.parse(v); return d == null ? def : d; }catch(e){ return def; } }
function lsJsonSet(k, obj){ lsSet(k, JSON.stringify(obj)); }
function pad2(n){ return (n < 10 ? '0' : '') + n; }
function todayStr(d){ d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function clone(o){ return JSON.parse(JSON.stringify(o)); }
function uid(p){ return p + '-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36); }
function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }
function nowIso(){ return new Date().toISOString(); }
function fmtDate(iso){
  if(!iso) return '—';
  var d = new Date(iso); if(isNaN(d.getTime())) return '—';
  return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

var toastT = null;
function toast(msg){
  var el = $('toast'); if(!el) return;
  el.textContent = msg; el.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(function(){ el.classList.remove('on'); }, 2200);
}

/* ───────────────────────── 테마 ───────────────────────── */
var THEME_KEY = 'kar.theme.v1';
function applyTheme(t){
  var light = t === 'light';
  document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
  var b = $('themeBtn');
  if(b){
    b.textContent = light ? '🌙 다크 모드' : '☀️ 라이트 모드';
    b.setAttribute('aria-label', light ? '다크 모드로 바꾸기' : '라이트 모드로 바꾸기');
  }
  var meta = document.querySelector('meta[name="theme-color"]');
  if(meta) meta.setAttribute('content', light ? '#f4f2fb' : '#070912');
}

/* ───────────────────────── 탭 ───────────────────────── */
var TAB_KEY = 'kar.tab.v1';
var TABS = ['lab', 'dex', 'refs', 'notes'];
function showTab(id){
  if(TABS.indexOf(id) < 0) id = 'lab';
  TABS.forEach(function(t){
    var tab = $('tab-' + t), panel = $('panel-' + t);
    if(tab){ tab.classList.toggle('on', t === id); tab.setAttribute('aria-selected', t === id ? 'true' : 'false'); }
    if(panel){ panel.classList.toggle('on', t === id); }
  });
  lsSet(TAB_KEY, id);
}

/* ───────────────────────── 모달 공용 ───────────────────────── */
function openModal(id){
  var m = $(id); if(!m) return;
  m.classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeModal(id){
  var m = $(id); if(!m) return;
  m.classList.remove('open');
  if(!document.querySelector('.modal.open')) document.body.style.overflow = '';
}

/* ═══════════════════════════════════════════════════════════════
   01 발성 변환 Lab — 데이터
   ═══════════════════════════════════════════════════════════════ */
var ELEMENTS = [
  {
    id: 'larynx', icon: '🎚️', name: '후두 위치',
    guide: '"응?" 하고 의문형으로 물어보는 높이를 찾아 보세요. 하품 직전처럼 목 안을 살짝 넓히고, 어금니 사이에 손가락 한 마디만 들어갈 만큼 턱을 편하게 둔 채 후두를 살짝 위로 올려요.',
    levels: [
      { max: 30, label: '낮게 내려앉음 · 흉성' },
      { max: 55, label: '편하게 중간 · 말하듯' },
      { max: 80, label: '살짝 올림 · 미드-하이' },
      { max: 100, label: '높게 올림 · 하이 래링스' }
    ]
  },
  {
    id: 'nasal', icon: '👃', name: '비강 공명',
    guide: '입을 가볍게 닫고 "응~" 또는 "냥~"을 3초간 이어 불러요. 코 옆과 앞니 뒤(마스크)가 웅웅 울리면 성공! 그 느낌 그대로 입을 열어 "예·이·에"로 바꿔 불러 봐요.',
    levels: [
      { max: 30, label: '가슴·목 울림 중심' },
      { max: 55, label: '가슴과 얼굴 섞임' },
      { max: 80, label: '얼굴 앞 마스크 공명' },
      { max: 100, label: '코·앞니 뒤 비강 중심' }
    ]
  },
  {
    id: 'fold', icon: '🪶', name: '성대 접촉',
    guide: '"이" 모음으로 속삭이듯 아주 가볍게 시작해 점점 소리를 키워요. 성대가 얇게 맞닿는 가벼운 느낌이 나면 OK. 목이 조이거나 숨이 막히면 너무 꽉 짜고 있는 신호예요.',
    levels: [
      { max: 30, label: '두껍고 꽉 찬 진성' },
      { max: 55, label: '보통 진성' },
      { max: 80, label: '얇은 접촉 · 가벼운 미성' },
      { max: 100, label: '아주 얇음 · 가성 섞임' }
    ]
  },
  {
    id: 'smile', icon: '😊', name: '입모양 · 미소',
    guide: '거울을 보고 윗니가 살짝 보일 만큼 입꼬리만 위로 올려 "에" 하고 웃어요. 턱을 크게 벌리지 말고 볼을 살짝 올린 채 "예·이·에"를 불러 보세요. 그 모양만으로 입 안이 밝아져요.',
    levels: [
      { max: 30, label: '무표정 · 동그란 입' },
      { max: 55, label: '살짝 풀린 입' },
      { max: 80, label: '입꼬리 살짝 올린 미소' },
      { max: 100, label: '활짝 웃는 입꼬리' }
    ]
  },
  {
    id: 'attack', icon: '⚡', name: '호흡 · 어택 · 끝음',
    guide: '숨을 "후" 하고 얇게 내보내듯 시작해요. 첫 음은 밀어붙이지 말고 "툭" 하고 가볍게 던지고, 끝음은 숨을 멈추며 살짝 위로 띄워 끊어요. "톡톡-톡" 리듬으로 끊어 부르는 연습이 좋아요.',
    levels: [
      { max: 30, label: '묵직하게 밀어붙임' },
      { max: 55, label: '부드럽게 시작' },
      { max: 80, label: '가볍게 톡 · 살짝 띄움' },
      { max: 100, label: '톡톡 끊고 끝음 ↑ 띄우기' }
    ]
  }
];

var PRESETS = [
  {
    id: 'fresh', emoji: '🍋', name: '상큼·청량·살랑살랑',
    desc: '흉성 무게를 쏙 빼고, 입꼬리는 살짝 올린 채 비강 공명으로 소리를 앞으로 띄우는 기본 목표 톤. 노래방에서 중저음 방송톤이 사라지는 첫 번째 스위치예요.',
    tags: ['흉성 무게 빼기', '입꼬리 미소', '비강 공명', '가벼운 어택', '끝음 띄우기'],
    tipTitle: '🍋 상큼·청량·살랑살랑 핵심 팁',
    tip: '1) 먼저 "하~" 하고 숨을 길게 내쉬며 흉성(가슴) 무게를 빼요. 2) "냥~"으로 코와 앞니 뒤가 웅웅 울리는 비강 공명 지점을 찾고, 그 울림을 유지한 채 입꼬리를 살짝 올려요. 3) "예·이·에" 모음으로 가볍게 "툭" 던지듯 가벼운 어택으로 첫 음을 시작하고, 4) 끝음은 아래로 떨구지 말고 살짝 위로 띄워 끊어요. 5) 목이 조이면 억지로 올리지 말고 "후~" 하고 쉬었다가 다시 얇게 시작!',
    song: 'Candy - NCT DREAM · I\'m Your Girl - S.E.S',
    vals: { larynx: 74, nasal: 86, fold: 74, smile: 90, attack: 84 }
  },
  {
    id: 'idol', emoji: '⭐', name: '아이돌 미성',
    desc: '얇은 성대 접촉과 하이 래링스로 또렷하게 뻗는 미성. 후렴이 톡톡 끊기는 밝은 댄스곡에 잘 맞아요.',
    tags: ['얇은 성대 접촉', '하이 래링스', '또렷한 발음'],
    tipTitle: '⭐ 아이돌 미성 핵심 팁',
    tip: '얇게 뱉되 후렴에서 절대 목으로 짜지 않기! "예" 모음으로 먼저 얇은 소리를 연결한 다음 노래로 넘어가요. 고음은 가성을 살짝 섞어 가볍게 올리고, 리듬은 배에서 "툭" 끊어 줍니다.',
    song: 'Candy - NCT DREAM · 밝은 아이돌 댄스곡 후렴',
    vals: { larynx: 78, nasal: 70, fold: 80, smile: 78, attack: 76 }
  },
  {
    id: 'aegyo', emoji: '💕', name: '애교 꺾기',
    desc: '끝음을 살짝 위로 띄우고 꺾어 올리는 사랑스러운 톤. 애드리브와 줄 끝마다 포인트로 쓰면 좋아요.',
    tags: ['끝음 꺾기', '애교 벤딩', '입꼬리 미소'],
    tipTitle: '💕 애교 꺾기 핵심 팁',
    tip: '끝음 1박 전에 "히잉~" 하듯 위로 올리되, 목을 꺾지 말고 호흡과 후두 높이 변화로 띄워요. 한 소절에 한두 번만, 강도는 10~20%로 과하지 않게! 거울 보며 눈웃음까지 더하면 완성.',
    song: 'I\'m Your Girl - S.E.S · 사랑스러운 미디엄 템포',
    vals: { larynx: 86, nasal: 68, fold: 84, smile: 92, attack: 90 }
  },
  {
    id: 'ballad', emoji: '🌙', name: '달달 발라드',
    desc: '미성과 숨결을 반반 섞은 부드럽고 달콤한 발라드 톤. 잔잔한 벌스와 새벽 감성 곡에 어울려요.',
    tags: ['숨결 섞기', '부드러운 레가토', '달콤한 미소'],
    tipTitle: '🌙 달달 발라드 핵심 팁',
    tip: '소리를 키우기보다 숨결을 20~30% 섞어 "아" 모음을 부드럽게 이어요. 후렴에서도 흉성 무게가 올라오지 않게 살살, 입꼬리는 살짝 올린 채로 달콤하게 마무리.',
    song: '잔잔한 사랑 노래 벌스 · 새벽 감성 발라드',
    vals: { larynx: 58, nasal: 56, fold: 54, smile: 72, attack: 56 }
  },
  {
    id: 'anime', emoji: '✨', name: '애니 캐릭터 톤',
    desc: '하이 래링스와 비강 공명을 최대로 올린 통통 튀는 캐릭터 톤. 애니메이션 OST나 밝은 캐릭터 송에 어울려요.',
    tags: ['하이 래링스', '비강 최대', '통통 튀는 발음'],
    tipTitle: '✨ 애니 캐릭터 톤 핵심 팁',
    tip: '목에 힘을 빼고 "냥냥" 말투처럼 높은 위치에서 가볍게! 모음을 "예·이" 쪽으로 좁히고 발음을 앞당겨 또박또박. 성대가 쉽게 피로해지니 1~2절만 시도해 보세요.',
    song: '애니메이션 OST · 밝은 캐릭터 송',
    vals: { larynx: 94, nasal: 90, fold: 88, smile: 86, attack: 86 }
  }
];
var PRESET_KEY = 'kar.lab.preset.v1';
var CHECK_KEY = 'kar.lab.check.v1';
var labState = { preset: 'fresh' };

function getPreset(id){
  for(var i = 0; i < PRESETS.length; i++){ if(PRESETS[i].id === id) return PRESETS[i]; }
  return PRESETS[0];
}
function valLabel(el, v){
  for(var i = 0; i < el.levels.length; i++){ if(v <= el.levels[i].max) return el.levels[i].label; }
  return el.levels[el.levels.length - 1].label;
}
function getChecks(){
  var d = lsJson(CHECK_KEY, null);
  var today = todayStr();
  if(!d || d.date !== today || typeof d.items !== 'object') return { date: today, items: {} };
  return d;
}
function renderChecks(){
  var d = getChecks();
  var n = 0;
  ELEMENTS.forEach(function(el){
    var on = !!d.items[el.id];
    if(on) n++;
    var b = document.querySelector('[data-el-chk="' + el.id + '"]');
    if(b){
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.textContent = on ? '✓ 오늘 완료' : '오늘 체크';
    }
  });
  var tc = $('topCheck'); if(tc) tc.textContent = String(n);
}
function toggleCheck(id){
  var d = getChecks();
  if(d.items[id]) delete d.items[id]; else d.items[id] = true;
  lsJsonSet(CHECK_KEY, d);
  renderChecks();
}
function setPreset(id, silent){
  var p = getPreset(id);
  labState.preset = p.id;
  lsSet(PRESET_KEY, p.id);
  var btns = document.querySelectorAll('#presetRow .preset-btn');
  for(var i = 0; i < btns.length; i++){
    var on = btns[i].getAttribute('data-preset') === p.id;
    btns[i].classList.toggle('on', on);
    btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  $('presetName').textContent = p.emoji + ' ' + p.name;
  $('presetDesc').textContent = p.desc;
  $('presetTags').innerHTML = p.tags.map(function(t){ return '<span class="preset-tag">' + esc(t) + '</span>'; }).join('');
  $('presetTip').innerHTML = '<b>' + esc(p.tipTitle) + '</b>' + esc(p.tip);
  $('presetSong').innerHTML = '🎵 어울리는 곡 · <b>' + esc(p.song) + '</b>';
  ELEMENTS.forEach(function(el){
    var v = p.vals[el.id] || 0;
    var val = document.querySelector('[data-el-val="' + el.id + '"]');
    var bar = document.querySelector('[data-el-bar="' + el.id + '"]');
    var pct = document.querySelector('[data-el-pct="' + el.id + '"]');
    if(val) val.textContent = valLabel(el, v);
    if(bar) bar.style.width = v + '%';
    if(pct) pct.textContent = v + '%';
  });
  if(!silent) toast('🎯 목표 톤을 "' + p.name + '"(으)로 바꿨어요');
}

function initLab(){
  var row = $('presetRow');
  row.innerHTML = PRESETS.map(function(p){
    return '<button type="button" class="preset-btn" data-preset="' + p.id + '" aria-pressed="false"><span aria-hidden="true">' + p.emoji + '</span>' + esc(p.name) + '</button>';
  }).join('');
  row.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button[data-preset]') : null;
    if(b) setPreset(b.getAttribute('data-preset'));
  });
  var grid = $('elGrid');
  grid.innerHTML = ELEMENTS.map(function(el, i){
    return '<article class="el-card" data-el-card="' + el.id + '">' +
      '<div class="el-top"><span class="el-name"><span aria-hidden="true">' + el.icon + '</span>' + esc(el.name) + '</span><span class="el-num">0' + (i + 1) + '</span></div>' +
      '<div class="el-val" data-el-val="' + el.id + '"></div>' +
      '<div class="meter" aria-hidden="true"><i data-el-bar="' + el.id + '"></i></div>' +
      '<p class="el-guide">' + esc(el.guide) + '</p>' +
      '<div class="el-foot"><span class="el-pct" data-el-pct="' + el.id + '"></span><button type="button" class="chk" data-el-chk="' + el.id + '" aria-pressed="false">오늘 체크</button></div>' +
    '</article>';
  }).join('');
  grid.addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button[data-el-chk]') : null;
    if(b) toggleCheck(b.getAttribute('data-el-chk'));
  });
  var saved = lsGet(PRESET_KEY, 'fresh');
  setPreset(getPreset(saved).id, true);
  renderChecks();
}

/* ───────────── 매일 5분 루틴 타이머 ───────────── */
var STEPS = [
  { emoji: '👄', name: '립트릴 · 허밍', desc: '입술을 부르르 떨며 "브르르~" 5음 계단을 위아래로. 목 힘을 빼고 숨결로 굴린 다음, 입을 다물고 "음~" 허밍으로 코 위쪽 울림을 찾아요.' },
  { emoji: '👃', name: '비강 공명', desc: '"응~", "냥~"을 3초씩 이어 불러 코와 앞니 뒤가 웅웅 울리게 해요. 그 느낌을 유지한 채 입을 열어 "예·이·에"로 바꿔 불러 봐요.' },
  { emoji: '😊', name: '미소 후두 위치', desc: '거울 보며 입꼬리를 살짝 올린 미소를 만들고, 턱 힘을 뺀 채 후두를 살짝 위로! "응?" 하는 높이에서 "예-이-에"를 가볍게 불러요.' },
  { emoji: '🎵', name: '구간 반복', desc: '오늘 연습 곡의 한 소절(후렴 첫 줄)을 가볍게 3~5번 반복해요. 잘 안 되면 반키 내려서, 무거워지면 숨을 한 번 내쉬고 다시 얇게.' },
  { emoji: '🧊', name: '쿨다운', desc: '"후~" 길게 내쉬며 목을 풀고, "으~" 낮은 음으로 천천히 내려가며 릴리즈. 어깨를 돌리고 물 한 모금으로 마무리해요.' }
];
var STEP_MS = 60000;
var RING_C = 2 * Math.PI * 78;
var ROUTINE_KEY = 'kar.routine.v1';
var tState = { idx: 0, remMs: STEP_MS, running: false, finished: false, endAt: 0, timer: null };

function routineInfo(){
  var d = lsJson(ROUTINE_KEY, null);
  if(!d || typeof d !== 'object') return { lastDate: '', streak: 0, total: 0 };
  return { lastDate: d.lastDate || '', streak: d.streak || 0, total: d.total || 0 };
}
function renderRoutineNote(){
  var info = routineInfo();
  var today = todayStr();
  var y = new Date(); y.setDate(y.getDate() - 1); var yest = todayStr(y);
  var el = $('tNote'); if(!el) return;
  if(!info.lastDate) el.textContent = '아직 루틴 기록이 없어요 · 오늘 첫 5분을 채워 보세요';
  else if(info.lastDate === today) el.textContent = '🔥 오늘 완료! 연속 ' + info.streak + '일 · 총 ' + info.total + '회';
  else if(info.lastDate === yest) el.textContent = '🔥 연속 ' + info.streak + '일 · 총 ' + info.total + '회 · 오늘도 이어 가 볼까요?';
  else el.textContent = '지난 기록 ' + info.lastDate + ' · 오늘 다시 시작해 볼까요?';
}
function completeRoutine(){
  var info = routineInfo();
  var today = todayStr();
  if(info.lastDate !== today){
    var y = new Date(); y.setDate(y.getDate() - 1); var yest = todayStr(y);
    info.streak = (info.lastDate === yest) ? info.streak + 1 : 1;
    info.total = info.total + 1;
    info.lastDate = today;
    lsJsonSet(ROUTINE_KEY, info);
    toast('🎉 오늘의 5분 루틴 완료!');
  } else {
    toast('🎉 5분 루틴 완료! 오늘 기록은 이미 채웠어요');
  }
  renderRoutineNote();
}
function tRender(){
  var sec = Math.max(0, Math.ceil(tState.remMs / 1000));
  $('tTime').textContent = pad2(Math.floor(sec / 60)) + ':' + pad2(sec % 60);
  var frac = 1 - clamp(tState.remMs / STEP_MS, 0, 1);
  $('tRing').style.strokeDashoffset = (RING_C * (1 - frac)).toFixed(1);
  $('tStepNo').textContent = (tState.idx + 1) + ' / ' + STEPS.length + ' 단계';
  $('tCurName').textContent = STEPS[tState.idx].emoji + ' ' + STEPS[tState.idx].name + (tState.finished ? ' · 완료!' : '');
  $('tStart').textContent = tState.running ? '⏸ 일시정지' : (tState.finished ? '↺ 다시 시작' : '▶ 시작');
  var rows = $('tSteps').querySelectorAll('.step');
  for(var i = 0; i < rows.length; i++){
    rows[i].classList.toggle('on', i === tState.idx && !tState.finished);
    rows[i].classList.toggle('done', tState.finished || i < tState.idx);
  }
}
function startTick(){
  if(tState.timer) return;
  tState.timer = setInterval(tTick, 200);
}
function stopTick(){
  if(tState.timer){ clearInterval(tState.timer); tState.timer = null; }
}
function tTick(){
  if(!tState.running) return;
  var now = Date.now();
  tState.remMs = tState.endAt - now;
  if(tState.remMs <= 0){
    if(tState.idx < STEPS.length - 1){
      tState.idx++;
      tState.remMs = STEP_MS;
      tState.endAt = now + STEP_MS;
      toast('다음 단계 · ' + STEPS[tState.idx].name);
    } else {
      tState.remMs = 0;
      tState.running = false;
      tState.finished = true;
      stopTick();
      completeRoutine();
      tRender();
      return;
    }
  }
  tRender();
}
function tToggleStart(){
  if(tState.running){
    tState.remMs = Math.max(0, tState.endAt - Date.now());
    tState.running = false;
    stopTick();
    tRender();
    return;
  }
  if(tState.finished){ tState.finished = false; tState.idx = 0; tState.remMs = STEP_MS; }
  if(tState.remMs <= 0) tState.remMs = STEP_MS;
  tState.running = true;
  tState.endAt = Date.now() + tState.remMs;
  startTick();
  tRender();
}
function tNext(){
  tState.idx = (tState.idx < STEPS.length - 1) ? tState.idx + 1 : 0;
  tState.remMs = STEP_MS;
  tState.finished = false;
  if(tState.running){ tState.endAt = Date.now() + STEP_MS; startTick(); }
  tRender();
}
function tReset(){
  stopTick();
  tState.running = false; tState.finished = false; tState.idx = 0; tState.remMs = STEP_MS; tState.endAt = 0;
  tRender();
}
function tJump(i){
  if(i < 0 || i >= STEPS.length) return;
  tState.idx = i; tState.remMs = STEP_MS; tState.finished = false;
  if(tState.running){ tState.endAt = Date.now() + STEP_MS; startTick(); }
  tRender();
}
function initTimer(){
  $('tSteps').innerHTML = STEPS.map(function(s, i){
    return '<button type="button" class="step" data-step="' + i + '" role="listitem">' +
      '<span class="no">' + (i + 1) + '</span>' +
      '<span class="step-b"><span class="step-name">' + s.emoji + ' ' + esc(s.name) + ' <span class="step-time">1분</span></span>' +
      '<span class="step-desc">' + esc(s.desc) + '</span></span></button>';
  }).join('');
  $('tSteps').addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button[data-step]') : null;
    if(b) tJump(parseInt(b.getAttribute('data-step'), 10));
  });
  $('tStart').addEventListener('click', tToggleStart);
  $('tNext').addEventListener('click', tNext);
  $('tReset').addEventListener('click', tReset);
  tRender();
  renderRoutineNote();
}

/* ═══════════════════════════════════════════════════════════════
   02 톤별 기술 도감 — 데이터
   ═══════════════════════════════════════════════════════════════ */
var DEX = [
  {
    id: 'lip-hum', cat: '기초', icon: '👄', level: '초급', title: '립트릴 · 허밍 워밍업', sub: '연습 전 성대를 깨우는 부드러운 워밍업',
    principle: '립트릴(입술 떨기)과 허밍은 성대에 무리를 주지 않고 공명 위치를 찾게 해 줘요. 노래방 입장 후 첫 곡 전에 1분만 해 두면 목이 훨씬 편해져요.',
    steps: ['입술을 부르르 떨며 "브르르~" 5음 계단을 위아래로 불러요.', '입을 다물고 "음~" 허밍으로 코 위쪽 울림을 찾아요.', '허밍을 점점 크게 했다가 천천히 줄여요.', '립트릴로 노래 첫 소절 멜로디를 불러 봐요.'],
    feel: '목이 부드럽게 풀리고 얼굴 앞이 웅웅 울려요. 첫 음이 훨씬 가볍게 나가요.',
    caution: '입술이 아프면 힘을 빼고 허밍만 해요. 어지러우면 바로 멈추고 쉬세요.',
    songs: '연습 시작 전 · 노래방 첫 곡 넣기 전'
  },
  {
    id: 'breath-support', cat: '기초', icon: '🫁', level: '초급', title: '복식 호흡 · 숨 서포트', sub: '배로 받쳐 주는 얇은 숨으로 가볍게 오래 부르기',
    principle: '어깨는 편하게 두고 배와 옆구리로 숨을 받쳐 주면, 가볍고 얇은 톤을 유지하면서도 소리가 흔들리지 않아요. 귀여운 톤은 얇은 호흡에서 나와요.',
    steps: ['한 손은 배, 한 손은 옆구리에 대고 코로 4초 숨을 마셔요.', '"시~" 또는 "후~" 소리로 8초 동안 얇게 내보내요.', '"툭" 하고 짧게 배를 안으로 모으며 "예"를 발음해요.', '노래 한 줄을 얇게 내보내는 숨으로 불러요.'],
    feel: '배가 살짝 긴장되며 소리가 흔들리지 않고 가볍게 이어져요.',
    caution: '어깨가 들썩이거나 얼굴이 빨개지면 힘 조절이 과한 신호예요. 숨을 참지 말고 자연스럽게 내보내세요.',
    songs: '모든 곡의 기초 · 긴 후렴 이어 부르기'
  },
  {
    id: 'high-larynx', cat: '공명', icon: '🎈', level: '초급', title: '하이 래링스 밝은 톤', sub: '후두를 살짝 올려 목 안을 넓히고 밝게 띄우기',
    principle: '후두가 살짝 올라가고 목 안(인두) 공간이 넓어지면 소리가 밝고 가벼워져요. 중저음 방송톤에서 귀여운 톤으로 넘어가는 핵심 스위치예요.',
    steps: ['"응?" 하고 의문형으로 물어보는 소리를 내요.', '그때 목 앞에 손을 대고 후두가 살짝 올라가는 걸 느껴요.', '그 위치를 유지한 채 "예"로 한 음을 불러요.', '턱은 편하게, 어금니 사이에 손가락 한 마디를 둔 느낌으로 유지해요.'],
    feel: '목이 길어지고 소리가 머리 쪽으로 떠오르는 느낌. 같은 음인데 갑자기 2~3살 어린 목소리처럼 들려요.',
    caution: '후두를 억지로 끌어올리면 목이 아프고 소리가 답답해져요. 힘으로 올리지 말고 하품 직전의 편안함을 이용하세요.',
    songs: "I'm Your Girl - S.E.S, 상큼한 걸그룹 벌스, 아이돌 미성 후렴"
  },
  {
    id: 'nasal', cat: '공명', icon: '👃', level: '초급', title: '비강 공명 · 살짝 콧소리', sub: '코와 앞니 뒤를 울려 소리를 앞으로 밝게 보내기',
    principle: '비강(코 안쪽)과 얼굴 앞 공명을 살짝 섞으면 소리가 얇아지면서도 또렷하게 앞으로 나와요. 콧소리를 살짝 얹는 게 포인트예요.',
    steps: ['입을 다물고 "응~"을 3초간 이어 불러요.', '"냥~"으로 바꿔 코 옆이 웅웅 울리는지 손으로 확인해요.', '그 느낌 그대로 입을 열어 "예·이·에"를 불러요.', '노래 한 소절을 코 울림 30%만 남기고 불러 봐요.'],
    feel: '코 옆과 앞니 뒤가 지글지글 울리고, 소리가 마이크 앞으로 동그랗게 떠요.',
    caution: '코를 막은 듯한 닝닝한 콧소리만 남으면 답답해 보여요. 목이 조이거나 얼굴이 뻣뻣하면 힘을 빼고 "하~" 쉬어 주세요.',
    songs: 'Candy - NCT DREAM, 애니메이션 OST, 청량한 러브송'
  },
  {
    id: 'smile-resonance', cat: '공명', icon: '😊', level: '초급', title: '웃는 입꼬리 공명', sub: '입꼬리를 올린 미소 모양만으로 톤을 밝게 바꾸기',
    principle: '입꼬리를 위로 올리면 입 안 공간이 밝은 "예" 모양이 돼요. 소리를 내는 위치와 모양이 바뀌어 톤이 저절로 상큼해져요.',
    steps: ['거울을 보고 윗니가 살짝 보이게 입꼬리를 올려요.', '그 모양 그대로 "예"를 3초 불러요.', '"예-이-에"를 미소 유지한 채 불러요.', '노래 한 줄을 미소 그대로 불러 보고 녹음으로 비교해요.'],
    feel: '얼굴이 살짝 올라가고 소리가 밝아지는 게 느껴져요. 녹음에서 톤이 확 청량해져요.',
    caution: '볼에 힘을 꽉 주면 얼굴이 굳어요. 윗입술이 아닌 입꼬리만 살짝 올리고, 눈웃음까지 더하면 좋아요.',
    songs: 'Candy - NCT DREAM, 상큼한 러브송, 청량한 걸그룹 곡'
  },
  {
    id: 'vowel-narrow', cat: '공명', icon: '🎯', level: '초급', title: '모음 좁히기 (예·이·에)', sub: '"아" 대신 얇은 모음으로 바꿔 상큼한 톤 만들기',
    principle: '"아" 모음은 입이 크게 열려 흉성 무게가 올라오기 쉬워요. "예·이·에"처럼 입을 가로로 좁힌 모음으로 부르면 입 안 공간이 밝아지고 소리가 앞으로 가벼워져요.',
    steps: ['"아"로 한 음을 부른 다음 같은 음을 "예"로 불러요.', '소리 위치가 얼굴 앞으로 올라가는 걸 느껴요.', '"예" 상태를 유지한 채 가사를 불러요.', '가사는 그대로 두고 입모양만 살짝 "예" 쪽으로 좁혀 불러요.'],
    feel: '같은 음인데 갑자기 밝고 어려 보이는 톤이 나요. "아"로 부를 때보다 목이 편해요.',
    caution: '모음을 너무 좁히면 가사가 뭉개져요. 발음은 또박또박 유지하세요.',
    songs: "Candy - NCT DREAM, I'm Your Girl - S.E.S, 상큼한 아이돌 곡 전반"
  },
  {
    id: 'thin-fold', cat: '성대', icon: '🪶', level: '중급', title: '미성 · 얇은 성대 접촉', sub: '성대를 얇게 맞닿게 해서 가볍고 맑은 소리 만들기',
    principle: '진성과 가성 사이에서 성대를 얇고 길게 늘려 맞닿게 하면, 힘을 들이지 않아도 밝고 얇은 소리가 나요. 흉성의 두꺼운 무게를 빼는 첫 단계예요.',
    steps: ['"이" 모음으로 속삭이듯 아주 가볍게 시작해요.', '숨을 조금씩만 내보내며 소리를 점점 키워요.', '"이 → 에 → 예"로 모음을 바꿔 같은 얇은 느낌을 유지해요.', '그 상태로 "예" 한 음을 5초간 일정하게 이어 불러요.'],
    feel: '목이 편하고, 소리가 목이 아니라 얼굴 앞에서 얇게 떠 있는 느낌. 말하다가 노래로 넘어가도 톤이 확 밝아져요.',
    caution: '목이 조이거나 숨이 막히면 성대를 너무 꽉 짜고 있는 신호예요. 소리가 갈라지거나 기침이 나면 바로 쉬어 주세요.',
    songs: 'Candy - NCT DREAM 후렴, 밝은 아이돌 댄스곡, 상큼한 걸그룹 곡'
  },
  {
    id: 'falsetto', cat: '성대', icon: '☁️', level: '중급', title: '가성 · 팔세토 매끄러운 연결', sub: '진성에서 가성으로 끊김 없이 넘어가기',
    principle: '가성은 성대 가장자리만 얇게 떨려 높은 음도 가볍게 낼 수 있어요. 진성과 가성 사이를 부드럽게 오가면 귀여운 톤의 고음이 편해져요.',
    steps: ['"후~" 숨을 내쉬며 가성으로 "웅~" 높은 음을 가볍게 내요.', '같은 음을 진성 "아"와 가성 "아"로 번갈아 불러요.', '"우~" 글라이드로 낮은 진성에서 높은 가성까지 미끄러져 올라가요.', '연결이 되면 "예" 모음으로 5음 계단을 올라가요.'],
    feel: '고음이 목을 조이지 않고 숨처럼 가볍게 올라가는 느낌. 소리가 투명하고 유리처럼 맑아요.',
    caution: '가성을 억지로 크게 내면 숨이 새고 목이 잠겨요. 소리가 끊기거나 갈라지면 음을 반키 낮춰 주세요.',
    songs: 'Candy - NCT DREAM 프리코러스, 청량한 고음 후렴'
  },
  {
    id: 'airy', cat: '성대', icon: '🌬️', level: '초급', title: '에어리 · 숨 섞기', sub: '소리에 숨결을 살짝 섞어 살랑거리는 질감 만들기',
    principle: '성대가 완전히 닫히기 전에 숨이 살짝 새어 나가면 공기감 있는 부드러운 소리가 돼요. 달달한 발라드와 살랑거리는 벌스에 잘 어울려요.',
    steps: ['"하~" 하고 숨을 길게 내쉬며 목을 편하게 해요.', '숨결 섞인 "아~"를 작게 이어 불러요.', '숨 20~30% 정도만 섞어 "예"로 바꿔요.', '노래 벌스 한 줄을 숨결 살짝 섞어 살랑살랑 불러요.'],
    feel: '소리가 바람에 흩날리듯 부드럽고, 마이크 가까이서 속삭이는 느낌이에요.',
    caution: '숨이 너무 많이 새면 소리가 흐릿해지고 목이 금방 말라요. 10분마다 물 한 모금, 목이 아프면 바로 멈추세요.',
    songs: "I'm Your Girl - S.E.S 벌스, 달달한 발라드, 새벽 감성 곡"
  },
  {
    id: 'down-release', cat: '성대', icon: '🧊', level: '초급', title: '목 풀기 · 다운 릴리즈', sub: '높은 톤 연습 뒤 목을 낮게 내려 천천히 풀기',
    principle: '얇고 높은 톤을 오래 쓰면 성대가 긴장해요. 낮은 음으로 천천히 내려오며 후두와 성대를 릴리스해 주면 다음 연습까지 목이 편하게 유지돼요.',
    steps: ['"후~" 입으로 길게 숨을 내쉬며 어깨를 떨어뜨려요.', '"으~" 낮은 음으로 5초간 천천히 내려가요.', '"우-오-아"로 낮게 굴리며 턱과 혀를 풀어요.', '물 한 모금 마시고 목과 어깨를 부드럽게 돌려요.'],
    feel: '목이 편안하게 따뜻해지고, 다음 날 아침 목이 덜 잠겨요.',
    caution: '쉰 목소리로 억지로 낮은 음을 내면 더 아파요. 목이 아프면 완전히 쉬고 의료기관에 상담하세요.',
    songs: '모든 노래방 연습 · 워밍업 뒤 마무리 코스'
  },
  {
    id: 'aegyo-bend', cat: '표현', icon: '💕', level: '중급', title: '애교 꺾기 · 벤딩', sub: '끝음을 살짝 띄우고 위로 꺾어 올리는 애교 표현',
    principle: '끝음을 짧게 띄운 뒤 반음~온음 위로 미끄러지듯 올리면 사랑스러운 꺾기가 돼요. 목이 아니라 호흡과 후두 높이 변화로 만드는 게 포인트예요.',
    steps: ['"이~응" 하며 끝에서 반음 올라가는 밴딩을 천천히 해요.', '"히잉~" 하듯 코로 살짝 올려 꺾어요.', '한 음절 끝에 작은 꺾기를 한 번만 그려요.', '노래 한 줄 끝에 붙여 보고, 강도를 10~20%로 줄여요.'],
    feel: '끝음이 살짝 들리며 통통 튀는 느낌. 듣는 사람이 "어? 귀엽다" 하고 표정이 풀리는 지점이에요.',
    caution: '목을 꺾어 소리를 지르면 금방 쉬어요. 한 소절에 한두 번만, 성대가 피곤하면 가성을 섞어 가볍게 하세요.',
    songs: "I'm Your Girl - S.E.S 애드리브, 상큼한 러브송 끝음"
  },
  {
    id: 'idol-staccato', cat: '표현', icon: '⚡', level: '중급', title: '아이돌 창법 스타카토', sub: '짧고 통통 끊어 치는 리듬감 있는 발성',
    principle: '복부에서 짧게 "툭" 하고 호흡을 끊어 주며 발음 앞쪽을 또박또박 치는 창법이에요. 얇은 미성과 만나면 상큼한 아이돌 톤이 완성돼요.',
    steps: ['"톡-톡-톡" 배로 짧게 호흡을 치며 "예-예-예"를 말해요.', '같은 리듬으로 "다-다-다", "라-라-라"를 불러요.', '한 소절을 8비트로 또박또박 끊어 불러요.', '끝음을 0.3초 짧게 끊고 다음 음을 바로 이어요.'],
    feel: '소리가 통통 튀고 리듬이 살아나요. 춤을 추면서 불러도 숨이 편하게 유지돼요.',
    caution: '배에 힘을 너무 주면 딱딱해져요. 목으로 "컥컥" 끊지 말고 배에서 "툭" 끊어 주세요.',
    songs: 'Candy - NCT DREAM 후렴, 밝은 댄스곡 훅'
  },
  {
    id: 'bright-belt', cat: '표현', icon: '📣', level: '고급', title: '청량 떼창 벨팅', sub: '가볍게 뻗되 맑고 시원하게 터뜨리는 청량 벨팅',
    principle: '흉성 무게를 빼고 비강·얼굴 앞 공명을 크게 열어 밝고 시원하게 뻗는 소리예요. 떼창의 한가운데에서 목소리가 맑게 살아나요.',
    steps: ['"네!" 하고 밝게 대답하는 소리에서 시작해요.', '입꼬리를 올리고 "예"로 길게 5초 이어 불러요.', '볼륨을 70%로 올리되 목이 아닌 얼굴 앞에서 울리게 해요.', '같은 음을 4번 반복하며 힘이 빠지지 않게 유지해요.'],
    feel: '소리가 맑게 뻗고, 여러 명과 함께 불러도 내 목소리가 또렷하게 들려요.',
    caution: '목을 조르면 금방 쉰 목소리가 나요. 아침에 목이 잠겼을 때는 피하고, 소리를 키우기 전에 충분히 워밍업하세요.',
    songs: '청량한 여름곡 후렴, 떼창 구간, 밝은 아이돌 무대'
  },
  {
    id: 'lift-ending', cat: '표현', icon: '🎈', level: '초급', title: '끝음 살짝 띄우기', sub: '마지막 음을 아래로 떨구지 않고 위로 살짝 띄우기',
    principle: '노래 끝음을 내려 정리하는 습관을 빼고, 호흡을 위로 당기듯 살짝 띄워 끊으면 상큼함이 살아나요. 끝음 하나로 톤 전체가 달라져요.',
    steps: ['"라~"를 낮게 길게 부른 뒤 끝에서 살짝 올려 "라↑"로 끊어요.', '"하-하↑" 리듬으로 마지막 음을 띄워 봐요.', '노래 한 줄을 끝음만 올려 불러요.', '녹음으로 들어 보며 끝음이 떨어지는지 확인해요.'],
    feel: '끝이 살짝 들리며 말끝이 가벼워지는 느낌. 노래가 훨씬 생기 있고 귀여워져요.',
    caution: '모든 끝음을 다 올리면 오그라들 수 있어요. 강약을 주며 한 소절에 한두 번만 쓰세요.',
    songs: "I'm Your Girl - S.E.S, Candy - NCT DREAM, 상큼한 러브송"
  },
  {
    id: 'forward-diction', cat: '표현', icon: '🔤', level: '초급', title: '발음 앞당기기 · 딕션', sub: '입술 앞쪽에서 또박또박 발음해 말갛게 전달하기',
    principle: '혀와 입술을 앞쪽에서 가볍게 움직여 발음을 또박또박 만들어요. 소리가 앞으로 나가야 얇은 톤이 뭉개지지 않아요.',
    steps: ['"바-비-부-베-보"를 입술만 움직여 또박또박 말해요.', '"파-피-푸-페-포"로 숨을 "푹" 내보내며 발음해요.', '"예-야-여-요-유" 모음을 앞니 뒤에서 가볍게 굴려요.', '노래 한 소절을 또박또박 말하듯 읽은 다음 붙여 불러요.'],
    feel: '가사가 선명하게 들리고, 소리가 마이크 앞으로 곧게 나가는 느낌이에요.',
    caution: '발음에 신경 쓰느라 턱에 힘을 주지 마세요. 혀가 뻣뻣하면 혀를 좌우로 풀어 주고요.',
    songs: 'Candy - NCT DREAM 벌스, 빠른 템포 아이돌 곡, 밝은 댄스곡'
  }
];
var DEX_CATS = ['전체', '기초', '공명', '성대', '표현'];
var BM_KEY = 'kar.dex.bm.v1';
var DONE_KEY = 'kar.dex.check.v1';
var dexState = { cat: '전체', q: '', bmOnly: false };
var dexBm = {};
var dexDone = {};
var dexModalId = null;

function dexFind(id){
  for(var i = 0; i < DEX.length; i++){ if(DEX[i].id === id) return DEX[i]; }
  return null;
}
function saveDexFlags(){
  lsJsonSet(BM_KEY, dexBm);
  lsJsonSet(DONE_KEY, dexDone);
}
function renderDexCats(){
  var el = $('dexCats');
  var html = DEX_CATS.map(function(c){
    return '<button type="button" class="chip' + (dexState.cat === c ? ' on' : '') + '" data-cat="' + c + '">' + c + '</button>';
  }).join('');
  html += '<button type="button" class="chip' + (dexState.bmOnly ? ' on' : '') + '" data-bmonly="1">⭐ 북마크만</button>';
  el.innerHTML = html;
}
function dexFiltered(){
  var q = dexState.q.trim().toLowerCase();
  return DEX.filter(function(d){
    if(dexState.cat !== '전체' && d.cat !== dexState.cat) return false;
    if(dexState.bmOnly && !dexBm[d.id]) return false;
    if(q){
      var hay = [d.title, d.sub, d.cat, d.level, d.principle, d.feel, d.caution, d.songs, d.steps.join(' ')].join(' ').toLowerCase();
      if(hay.indexOf(q) < 0) return false;
    }
    return true;
  });
}
function renderDex(){
  var list = dexFiltered();
  $('dexCount').textContent = '전체 ' + DEX.length + '개 중 ' + list.length + '개';
  var grid = $('dexGrid');
  grid.innerHTML = list.map(function(d){
    var bm = !!dexBm[d.id], done = !!dexDone[d.id];
    return '<article class="dex-card' + (done ? ' checked' : '') + '" data-id="' + d.id + '" tabindex="0" role="button" aria-label="' + esc(d.title) + ' 상세 보기">' +
      '<div class="dex-top"><span class="dex-ico" aria-hidden="true">' + d.icon + '</span>' +
      '<span class="badge cat">' + esc(d.cat) + '</span>' +
      (done ? '<span class="badge done">✓ 연습 완료</span>' : '') +
      '<button type="button" class="star' + (bm ? ' on' : '') + '" data-bm="' + d.id + '" aria-label="' + esc(d.title) + ' 북마크" aria-pressed="' + (bm ? 'true' : 'false') + '">' + (bm ? '★' : '☆') + '</button></div>' +
      '<h3 class="dex-title">' + esc(d.title) + '</h3>' +
      '<p class="dex-sub">' + esc(d.sub) + '</p>' +
      '<div class="dex-foot"><span class="dex-lvl">난이도 · ' + esc(d.level) + '</span>' +
      '<button type="button" class="chk' + (done ? ' on' : '') + '" data-done="' + d.id + '" aria-pressed="' + (done ? 'true' : 'false') + '">' + (done ? '✓ 연습 완료' : '연습 체크') + '</button></div>' +
    '</article>';
  }).join('');
  $('dexEmpty').hidden = list.length > 0;
}
function dexRenderModalFlags(){
  if(!dexModalId) return;
  var bm = !!dexBm[dexModalId], done = !!dexDone[dexModalId];
  var bmb = $('dexMBm'), dnb = $('dexMDone');
  bmb.textContent = bm ? '★ 북마크 해제' : '☆ 북마크';
  bmb.classList.toggle('on', bm);
  bmb.setAttribute('aria-pressed', bm ? 'true' : 'false');
  dnb.textContent = done ? '✓ 연습 완료 (다시 누르면 해제)' : '연습 체크';
  dnb.classList.toggle('on', done);
  dnb.setAttribute('aria-pressed', done ? 'true' : 'false');
}
function openDexModal(id){
  var d = dexFind(id); if(!d) return;
  dexModalId = id;
  $('dexMTitle').innerHTML = '<span class="ic" aria-hidden="true">' + d.icon + '</span><span>' + esc(d.title) + '</span>';
  $('dexMSub').textContent = d.sub;
  $('dexMBadges').innerHTML = '<span class="badge cat">' + esc(d.cat) + '</span><span class="badge">난이도 · ' + esc(d.level) + '</span>' + (dexDone[id] ? '<span class="badge done">✓ 연습 완료</span>' : '');
  $('dexMBody').innerHTML =
    '<div class="m-sec"><h4>🧬 원리</h4><p>' + esc(d.principle) + '</p></div>' +
    '<div class="m-sec"><h4>🪜 따라 하는 단계</h4><ol>' + d.steps.map(function(s){ return '<li>' + esc(s) + '</li>'; }).join('') + '</ol></div>' +
    '<div class="m-sec feel"><h4>✨ 잘 될 때 느낌</h4><p>' + esc(d.feel) + '</p></div>' +
    '<div class="m-sec caution"><h4>⚠️ 실수 · 목 무리 주의 신호</h4><p>' + esc(d.caution) + '</p></div>' +
    '<div class="m-sec songs"><h4>🎵 어울리는 곡 느낌</h4><p>' + esc(d.songs) + '</p></div>';
  dexRenderModalFlags();
  openModal('dexModal');
}
function toggleDexBm(id){
  if(dexBm[id]) delete dexBm[id]; else dexBm[id] = true;
  saveDexFlags(); renderDex(); dexRenderModalFlags();
  if(dexModalId === id){
    $('dexMBadges').innerHTML = dexFind(id) ? '<span class="badge cat">' + esc(dexFind(id).cat) + '</span><span class="badge">난이도 · ' + esc(dexFind(id).level) + '</span>' + (dexDone[id] ? '<span class="badge done">✓ 연습 완료</span>' : '') : '';
  }
  toast(dexBm[id] ? '⭐ 북마크에 추가했어요' : '☆ 북마크를 해제했어요');
}
function toggleDexDone(id){
  if(dexDone[id]) delete dexDone[id]; else dexDone[id] = true;
  saveDexFlags(); renderDex(); dexRenderModalFlags();
  if(dexModalId === id && dexFind(id)){
    var d = dexFind(id);
    $('dexMBadges').innerHTML = '<span class="badge cat">' + esc(d.cat) + '</span><span class="badge">난이도 · ' + esc(d.level) + '</span>' + (dexDone[id] ? '<span class="badge done">✓ 연습 완료</span>' : '');
  }
  toast(dexDone[id] ? '✓ 연습 완료로 체크했어요' : '연습 체크를 해제했어요');
}
function initDex(){
  dexBm = lsJson(BM_KEY, {}) || {};
  dexDone = lsJson(DONE_KEY, {}) || {};
  if(typeof dexBm !== 'object') dexBm = {};
  if(typeof dexDone !== 'object') dexDone = {};
  renderDexCats();
  renderDex();
  $('dexCats').addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null;
    if(!b) return;
    if(b.hasAttribute('data-cat')){ dexState.cat = b.getAttribute('data-cat'); }
    else if(b.hasAttribute('data-bmonly')){ dexState.bmOnly = !dexState.bmOnly; }
    renderDexCats(); renderDex();
  });
  var search = $('dexSearch');
  search.addEventListener('input', function(){
    dexState.q = search.value;
    $('dexSearchWrap').classList.toggle('has', !!search.value);
    renderDex();
  });
  $('dexSearchClear').addEventListener('click', function(){
    search.value = ''; dexState.q = ''; $('dexSearchWrap').classList.remove('has'); renderDex(); search.focus();
  });
  $('dexGrid').addEventListener('click', function(e){
    var t = e.target;
    var bm = t.closest ? t.closest('button[data-bm]') : null;
    if(bm){ e.stopPropagation(); toggleDexBm(bm.getAttribute('data-bm')); return; }
    var dn = t.closest ? t.closest('button[data-done]') : null;
    if(dn){ e.stopPropagation(); toggleDexDone(dn.getAttribute('data-done')); return; }
    var card = t.closest ? t.closest('.dex-card') : null;
    if(card) openDexModal(card.getAttribute('data-id'));
  });
  $('dexGrid').addEventListener('keydown', function(e){
    if(e.key !== 'Enter' && e.key !== ' ') return;
    var card = e.target.closest ? e.target.closest('.dex-card') : null;
    if(card && e.target === card){ e.preventDefault(); openDexModal(card.getAttribute('data-id')); }
  });
  $('dexMClose').addEventListener('click', function(){ closeModal('dexModal'); });
  $('dexModal').addEventListener('click', function(e){ if(e.target === $('dexModal')) closeModal('dexModal'); });
  $('dexMBm').addEventListener('click', function(){ if(dexModalId) toggleDexBm(dexModalId); });
  $('dexMDone').addEventListener('click', function(){ if(dexModalId) toggleDexDone(dexModalId); });
}

/* ═══════════════════════════════════════════════════════════════
   03 레퍼런스 곡 & 구간 분석 — 데이터
   ═══════════════════════════════════════════════════════════════ */
var REF_KEY = 'kar.refs.v1';
var SEED_REFS = [
  {
    id: 'ref-seed-candy',
    source: '장발남 "🍬"',
    title: 'Candy',
    artist: 'NCT DREAM',
    url: 'https://z3p.me/eo7hjS2',
    tags: ['아이돌', '청량', '귀여운톤', '중저음반전', '상큼살랑'],
    point: '후렴 훅을 얇은 미성으로 톡톡 끊어 치는 상큼·청량·살랑살랑 톤. 벌스는 낮게 깔리다가 후렴에서 입꼬리와 비강 공명이 확 올라가는 반전이 포인트예요.',
    switchNote: '방송톤의 흉성 무게를 후렴 직전에 확 빼고, 입꼬리 미소 + 비강 공명(코·앞니 뒤)으로 올린 다음 톡톡 스타카토로 끊어요. 끝음은 살짝 띄워 상큼·청량·살랑살랑 느낌을 유지합니다.',
    sections: [
      { name: '인트로', memo: '가볍게 톡 하고 시작하는 카운트감. 첫 음부터 욕심내지 말고 숨을 얇게 내보내듯 살랑살랑 깔아 봐요.' },
      { name: '벌스', memo: '말하듯 또박또박, 발음을 입술 앞쪽에서. 후두를 살짝 올린 채 얇게 불러요.' },
      { name: '프리코러스', memo: '후렴을 위해 톤을 한 단계 올리는 구간. "응?" 하고 물어보는 위치를 기억하고 흉성 무게를 빼요.' },
      { name: '후렴', memo: '상큼·청량·살랑살랑의 핵심! 반복되는 훅을 미소 입꼬리 + 얇은 성대 접촉으로 톡톡 끊어 치고, 끝음은 살짝 위로 띄워요.' },
      { name: '애드리브', memo: '짧게 올리는 꺾기는 애교 꺾기로 가볍게. 길게 끌지 말고 통통 튀게 끊어요.' }
    ]
  },
  {
    id: 'ref-seed-imyourgirl',
    source: '장발남 "새벽에 슬쩍"',
    title: "I'm Your Girl",
    artist: 'S.E.S',
    url: 'https://z3p.me/HSv1eA2',
    tags: ['청량', '러브송', '귀여운톤', '중저음반전', '상큼살랑'],
    point: '숨결을 살짝 섞은 에어리한 벌스에서, 미소 입꼬리와 비강 공명으로 살랑살랑 부드럽게 이어지는 청량 러브송 톤. 끝을 살짝 띄우는 애교가 포인트예요.',
    switchNote: '중저음으로 말하듯 부르다가 벌스 첫 줄에서 톤을 "예" 모양으로 좁히고 입꼬리를 올려요. 숨결 20~30% 섞기 → 비강 공명 살짝 → 후렴은 부드럽게 이어 부르되 끝음만 살짝 띄우는 상큼·청량·살랑살랑 전환.',
    sections: [
      { name: '인트로', memo: '나긋하게 속삭이듯 시작. "하~" 숨을 내쉬고 숨결 살짝 섞은 톤으로 들어가요.' },
      { name: '벌스', memo: '에어리하게 살랑살랑. "예·이" 모음으로 좁히고 입꼬리를 살짝 올린 채 부드럽게.' },
      { name: '프리코러스', memo: '한 단계씩 밀어 올리는 구간. 배로 숨을 받쳐 주며 목은 편하게, 톤은 점점 밝게.' },
      { name: '후렴', memo: '청량하게 이어 부르는 레가토. 웃는 입꼬리 공명을 유지하고, 줄 끝마다 살짝 띄워 상큼함을 살려요.' },
      { name: '애드리브', memo: '끝을 살짝 올려 꺾는 애교 꺾기. 한 번에 한두 군데만, 가볍게.' }
    ]
  },
  {
    id: 'ref-seed-lovesong',
    source: '하곰 habear Ⓖ⋆⁺',
    title: '노래팀 러브송 (#간지크루연말행사)',
    artist: '하곰 habear',
    url: 'https://z3p.me/AYtjw53',
    tags: ['러브송', '청량', '크루', '상큼살랑'],
    point: '크루 연말행사 노래팀 러브송 피드. 상큼·청량·살랑살랑 톤으로 불러 보기 좋은 러브송이에요. 곡 세부 정보는 링크에서 확인하고 파트별로 메모를 채워 보세요.',
    switchNote: '아직 분석 전 템플릿이에요. 링크를 열어 들어 보며 어디서 흉성 무게가 빠지는지, 끝음을 어떻게 띄우는지(띄우기 / 꺾기 / 내리기)를 적어 보세요.',
    sections: [
      { name: '인트로', memo: '링크에서 확인 후 메모 — 첫 소절이 중저음인지 귀여운 톤인지 적어 보기.' },
      { name: '벌스', memo: '상큼·청량·살랑살랑 포인트가 나오는 구간을 찾아 적어 보세요.' },
      { name: '후렴', memo: '후렴 첫 음 어택과 끝음 처리 메모.' },
      { name: '마무리', memo: '마지막 음을 어떻게 끝내는지(띄우기 / 꺾기 / 내리기) 적어 보기.' }
    ]
  }
];

var refs = [];
var refState = { tag: '전체' };
var refEditingId = null;

function normalizeRef(r){
  return {
    id: r.id || uid('ref'),
    source: typeof r.source === 'string' ? r.source : '',
    title: typeof r.title === 'string' && r.title ? r.title : '(제목 없음)',
    artist: typeof r.artist === 'string' ? r.artist : '',
    url: typeof r.url === 'string' ? r.url : '',
    tags: Array.isArray(r.tags) ? r.tags.filter(function(t){ return typeof t === 'string' && t; }) : [],
    point: typeof r.point === 'string' ? r.point : '',
    switchNote: typeof r.switchNote === 'string' ? r.switchNote : '',
    sections: Array.isArray(r.sections) ? r.sections.filter(function(s){ return s && typeof s === 'object'; }).map(function(s){ return { name: String(s.name || ''), memo: String(s.memo || '') }; }) : []
  };
}
function loadRefs(){
  var d = lsJson(REF_KEY, null);
  if(!Array.isArray(d)) return clone(SEED_REFS).map(normalizeRef);
  return d.map(normalizeRef);
}
function saveRefs(){ lsJsonSet(REF_KEY, refs); }
function safeUrl(u){
  u = String(u || '').trim();
  if(!u) return '';
  if(/^https?:\/\//i.test(u)) return u;
  if(/^[\w.-]+\.[a-z]{2,}(\/.*)?$/i.test(u)) return 'https://' + u;
  return '';
}
function parseTags(s){
  var out = [], seen = {};
  String(s || '').split(/[\s,]+/).forEach(function(t){
    t = t.replace(/^#+/, '').trim();
    if(t && !seen[t]){ seen[t] = 1; out.push(t); }
  });
  return out;
}
function allRefTags(){
  var out = [], seen = {};
  refs.forEach(function(r){ (r.tags || []).forEach(function(t){ if(t && !seen[t]){ seen[t] = 1; out.push(t); } }); });
  return out;
}
function renderRefChips(){
  var tags = allRefTags();
  if(refState.tag !== '전체' && tags.indexOf(refState.tag) < 0) refState.tag = '전체';
  var html = '<button type="button" class="chip' + (refState.tag === '전체' ? ' on' : '') + '" data-tag="전체">전체</button>';
  html += tags.map(function(t){
    return '<button type="button" class="chip' + (refState.tag === t ? ' on' : '') + '" data-tag="' + esc(t) + '">#' + esc(t) + '</button>';
  }).join('');
  $('refTags').innerHTML = html;
}
function refCardHtml(r){
  var tags = (r.tags || []).map(function(t){ return '<span class="tag">#' + esc(t) + '</span>'; }).join('');
  var secs = (r.sections || []).filter(function(s){ return (s.name && s.name.trim()) || (s.memo && s.memo.trim()); }).map(function(s){
    return '<div class="ref-sec"><h5>' + esc((s.name || '파트').trim()) + '</h5><p>' + nl2br(esc(s.memo || '—')) + '</p></div>';
  }).join('');
  var url = safeUrl(r.url);
  var link = url ? '<a class="btn primary sm" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">🔗 피드 열기</a>' : '';
  var urlTxt = url ? '<span class="ref-url">' + esc(url.replace(/^https?:\/\//i, '')) + '</span>' : '';
  return '<article class="ref-card" data-id="' + esc(r.id) + '">' +
    '<div class="ref-top"><div class="ref-id">' +
      (r.source ? '<span class="ref-src">🎭 ' + esc(r.source) + '</span>' : '') +
      '<h3 class="ref-title">' + esc(r.title) + '</h3>' +
      '<div class="ref-artist">' + (r.artist ? esc(r.artist) + ' · ' : '') + '귀여운 노래방 톤 레퍼런스</div>' +
      (tags ? '<div class="ref-tags">' + tags + '</div>' : '') +
    '</div>' +
    '<div class="ref-actions">' + link + urlTxt +
      '<button class="btn sm" type="button" data-edit="' + esc(r.id) + '">✏️ 수정</button>' +
      '<button class="btn sm danger" type="button" data-del="' + esc(r.id) + '">🗑 삭제</button>' +
    '</div></div>' +
    (r.point ? '<div class="ref-box point"><b class="h">🎤 발성 포인트</b>' + nl2br(esc(r.point)) + '</div>' : '') +
    (r.switchNote ? '<div class="ref-box switch"><b class="h">🔀 중저음 방송톤 → 귀여운 톤 전환 포인트</b>' + nl2br(esc(r.switchNote)) + '</div>' : '') +
    (secs ? '<div class="ref-secs">' + secs + '</div>' : '') +
  '</article>';
}
function renderRefs(){
  renderRefChips();
  var list = refs.filter(function(r){ return refState.tag === '전체' || (r.tags || []).indexOf(refState.tag) >= 0; });
  $('refList').innerHTML = list.map(refCardHtml).join('');
  $('refEmpty').hidden = list.length > 0;
}
function addRefSecRow(name, memo){
  var wrap = document.createElement('div');
  wrap.className = 'sec-edit';
  wrap.innerHTML = '<input class="inp sm sec-name" type="text" placeholder="파트명 (예: 후렴)" value="' + esc(name || '') + '" aria-label="파트명">' +
    '<textarea class="txt sm sec-memo" rows="1" placeholder="이 파트의 발성 메모" aria-label="파트 메모" style="min-height:34px">' + esc(memo || '') + '</textarea>' +
    '<button class="rm" type="button" aria-label="파트 삭제">✕</button>';
  wrap.querySelector('.rm').addEventListener('click', function(){ wrap.parentNode.removeChild(wrap); });
  $('rfSecs').appendChild(wrap);
}
function openRefModal(id){
  refEditingId = id || null;
  var r = null;
  if(id){ for(var i = 0; i < refs.length; i++){ if(refs[i].id === id){ r = refs[i]; break; } } }
  $('refMTitle').textContent = r ? '✏️ 레퍼런스 곡 수정' : '＋ 새 레퍼런스 곡 추가';
  $('rfTitle').value = r ? r.title : '';
  $('rfArtist').value = r ? r.artist : '';
  $('rfSrc').value = r ? r.source : '';
  $('rfUrl').value = r ? r.url : '';
  $('rfTags').value = r ? (r.tags || []).map(function(t){ return '#' + t; }).join(' ') : '';
  $('rfPoint').value = r ? r.point : '';
  $('rfSwitch').value = r ? r.switchNote : '';
  $('rfSecs').innerHTML = '';
  var secs = (r && r.sections && r.sections.length) ? r.sections : [
    { name: '인트로', memo: '' }, { name: '벌스', memo: '' }, { name: '프리코러스', memo: '' }, { name: '후렴', memo: '' }, { name: '애드리브', memo: '' }
  ];
  secs.forEach(function(s){ addRefSecRow(s.name, s.memo); });
  openModal('refModal');
  setTimeout(function(){ try{ $('rfTitle').focus(); }catch(e){} }, 40);
}
function saveRefModal(){
  var title = $('rfTitle').value.trim();
  if(!title){ toast('곡명을 입력해 주세요'); $('rfTitle').focus(); return; }
  var rows = $('rfSecs').querySelectorAll('.sec-edit');
  var sections = [];
  for(var i = 0; i < rows.length; i++){
    var n = rows[i].querySelector('.sec-name').value.trim();
    var m = rows[i].querySelector('.sec-memo').value.trim();
    if(n || m) sections.push({ name: n || '파트 ' + (i + 1), memo: m });
  }
  var data = {
    source: $('rfSrc').value.trim(),
    title: title,
    artist: $('rfArtist').value.trim(),
    url: $('rfUrl').value.trim(),
    tags: parseTags($('rfTags').value),
    point: $('rfPoint').value.trim(),
    switchNote: $('rfSwitch').value.trim(),
    sections: sections
  };
  if(refEditingId){
    refs = refs.map(function(r){ return r.id === refEditingId ? Object.assign({}, r, data) : r; });
    toast('✏️ 레퍼런스 곡을 수정했어요');
  } else {
    refs.push(Object.assign({ id: uid('ref') }, data));
    toast('🎼 새 레퍼런스 곡을 추가했어요');
  }
  saveRefs();
  closeModal('refModal');
  renderRefs();
}
function deleteRef(id){
  var r = null;
  for(var i = 0; i < refs.length; i++){ if(refs[i].id === id){ r = refs[i]; break; } }
  if(!r) return;
  if(!window.confirm('레퍼런스 곡 "' + r.title + '"을(를) 삭제할까요?')) return;
  refs = refs.filter(function(x){ return x.id !== id; });
  saveRefs();
  renderRefs();
  toast('🗑 레퍼런스 곡을 삭제했어요');
}
function initRefs(){
  refs = loadRefs();
  renderRefs();
  $('refAddBtn').addEventListener('click', function(){ openRefModal(null); });
  $('refTags').addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button[data-tag]') : null;
    if(!b) return;
    refState.tag = b.getAttribute('data-tag');
    renderRefs();
  });
  $('refList').addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null;
    if(!b) return;
    var ed = b.getAttribute('data-edit'), dl = b.getAttribute('data-del');
    if(ed) openRefModal(ed);
    else if(dl) deleteRef(dl);
  });
  $('refMClose').addEventListener('click', function(){ closeModal('refModal'); });
  $('refMCancel').addEventListener('click', function(){ closeModal('refModal'); });
  $('refModal').addEventListener('click', function(e){ if(e.target === $('refModal')) closeModal('refModal'); });
  $('rfAddSec').addEventListener('click', function(){ addRefSecRow('', ''); });
  $('refMSave').addEventListener('click', saveRefModal);
}

/* ═══════════════════════════════════════════════════════════════
   04 내 노래방 노트 — 데이터
   ═══════════════════════════════════════════════════════════════ */
var NOTE_KEY = 'kar.notes.v1';
var STATUSES = ['연습 중', '가능', '애창곡'];
var SEED_NOTES = [
  {
    id: 'note-seed-candy',
    title: 'Candy', artist: 'NCT DREAM', origKey: '', myKey: -1,
    high: '후렴 첫 음 — 가성 살짝 섞어 가볍게',
    status: '연습 중',
    good: '벌스 말하듯 또박또박 부르는 부분',
    weak: '후렴 끝음이 자꾸 무거워져요',
    rec: '입꼬리 올리고 톡톡 끊는 느낌으로. 녹음 들어 보니 후렴이 묵직해서 반키 더 내려도 될 듯',
    cond: '좋음 · 공복 워밍업 후',
    updated: '2026-12-28T03:00:00.000Z'
  },
  {
    id: 'note-seed-imyourgirl',
    title: "I'm Your Girl", artist: 'S.E.S', origKey: '', myKey: 0,
    high: '후렴 — 숨결 섞어 살랑살랑',
    status: '가능',
    good: '벌스 살랑살랑 숨결 섞기',
    weak: '프리코러스에서 톤이 탁해짐',
    rec: '후렴 입꼬리 미소 유지하면 톤이 밝아짐. 프리코러스는 배로 숨 받쳐 주기',
    cond: '보통 · 저녁 연습',
    updated: '2026-12-28T03:05:00.000Z'
  }
];
var notes = [];
var noteState = { q: '', status: '전체', sort: 'recent' };
var noteEditingId = null;
var ntKey = 0;

var NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
var NOTE_BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function transpose(orig, step){
  var m = /^([A-Ga-g])([#b♯♭]?)/.exec(String(orig || '').trim());
  if(!m) return null;
  var acc = (m[2] === '#' || m[2] === '♯') ? 1 : ((m[2] === 'b' || m[2] === '♭') ? -1 : 0);
  var n = ((NOTE_BASE[m[1].toUpperCase()] + acc + step) % 12 + 12) % 12;
  return NOTE_NAMES[n];
}
function keyStepText(n){
  if(!n) return '원키 그대로';
  return n > 0 ? '반키 +' + n + ' ↑' : '반키 ' + n + ' ↓';
}
function keyBadge(note){
  var orig = String(note.origKey || '').trim();
  var t = transpose(orig, note.myKey);
  if(orig && t){
    if(note.myKey === 0) return '원키 ' + orig + ' 그대로';
    return '원키 ' + orig + ' → 내 키 ' + t;
  }
  if(orig) return '원키 ' + orig;
  return '내 키';
}
function normalizeNote(n){
  var st = STATUSES.indexOf(n.status) >= 0 ? n.status : '연습 중';
  var k = parseInt(n.myKey, 10); if(isNaN(k)) k = 0;
  return {
    id: n.id || uid('note'),
    title: typeof n.title === 'string' && n.title ? n.title : '(제목 없음)',
    artist: typeof n.artist === 'string' ? n.artist : '',
    origKey: typeof n.origKey === 'string' ? n.origKey : '',
    myKey: clamp(k, -6, 6),
    high: typeof n.high === 'string' ? n.high : '',
    status: st,
    good: typeof n.good === 'string' ? n.good : '',
    weak: typeof n.weak === 'string' ? n.weak : '',
    rec: typeof n.rec === 'string' ? n.rec : '',
    cond: typeof n.cond === 'string' ? n.cond : '',
    updated: typeof n.updated === 'string' ? n.updated : nowIso()
  };
}
function loadNotes(){
  var d = lsJson(NOTE_KEY, null);
  if(!Array.isArray(d)) return clone(SEED_NOTES).map(normalizeNote);
  return d.map(normalizeNote);
}
function saveNotes(){ lsJsonSet(NOTE_KEY, notes); }
function noteFind(id){
  for(var i = 0; i < notes.length; i++){ if(notes[i].id === id) return notes[i]; }
  return null;
}
function statusCls(s){
  return s === '가능' ? 'st-pos' : (s === '애창곡' ? 'st-fav' : 'st-prac');
}
function noteCardHtml(n){
  var stOpts = STATUSES.map(function(s){ return '<option value="' + s + '"' + (n.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('');
  var meta = '';
  if(n.high) meta += '<div class="meta-box high"><b>🏔️ 최고음 메모</b>' + nl2br(esc(n.high)) + '</div>';
  if(n.good) meta += '<div class="meta-box good"><b>✅ 성공 구간</b>' + nl2br(esc(n.good)) + '</div>';
  if(n.weak) meta += '<div class="meta-box weak"><b>⚠️ 아쉬운 구간</b>' + nl2br(esc(n.weak)) + '</div>';
  if(n.rec) meta += '<div class="meta-box rec"><b>🎙️ 녹음 피드백</b>' + nl2br(esc(n.rec)) + '</div>';
  if(n.cond) meta += '<div class="meta-box cond"><b>🌿 목 컨디션</b>' + nl2br(esc(n.cond)) + '</div>';
  return '<article class="note-card" data-id="' + esc(n.id) + '">' +
    '<div class="note-head"><div class="note-id">' +
      '<h3 class="note-title">' + esc(n.title) + '</h3>' +
      '<div class="note-artist">' + (n.artist ? esc(n.artist) : '가수 미기입') + '</div>' +
    '</div>' +
    '<div class="note-tools">' +
      '<select class="sel st-sel ' + statusCls(n.status) + '" data-st="' + esc(n.id) + '" aria-label="' + esc(n.title) + ' 상태 변경">' + stOpts + '</select>' +
      '<button class="btn sm" type="button" data-edit="' + esc(n.id) + '">✏️ 수정</button>' +
      '<button class="btn sm danger" type="button" data-del="' + esc(n.id) + '">🗑 삭제</button>' +
    '</div></div>' +
    '<div class="key-row">' +
      '<span class="key-badge">🎚️ ' + esc(keyBadge(n)) + '</span>' +
      '<span class="key-pill"><button type="button" data-kd="' + esc(n.id) + '" aria-label="반키 내리기">−</button><span class="kv" data-kv="' + esc(n.id) + '">' + esc(keyStepText(n.myKey)) + '</span><button type="button" data-ku="' + esc(n.id) + '" aria-label="반키 올리기">＋</button></span>' +
    '</div>' +
    (meta ? '<div class="note-meta">' + meta + '</div>' : '') +
    '<div class="note-foot"><span class="note-date">최근 수정 ' + esc(fmtDate(n.updated)) + '</span></div>' +
  '</article>';
}
function noteFiltered(){
  var q = noteState.q.trim().toLowerCase();
  var stOrder = { '애창곡': 0, '가능': 1, '연습 중': 2 };
  var list = notes.filter(function(n){
    if(noteState.status !== '전체' && n.status !== noteState.status) return false;
    if(q){
      var hay = [n.title, n.artist, n.high, n.good, n.weak, n.rec, n.cond, n.origKey].join(' ').toLowerCase();
      if(hay.indexOf(q) < 0) return false;
    }
    return true;
  });
  list.sort(function(a, b){
    if(noteState.sort === 'title') return a.title.localeCompare(b.title, 'ko');
    if(noteState.sort === 'key') return b.myKey - a.myKey || a.title.localeCompare(b.title, 'ko');
    if(noteState.sort === 'status') return (stOrder[a.status] - stOrder[b.status]) || a.title.localeCompare(b.title, 'ko');
    return String(b.updated).localeCompare(String(a.updated));
  });
  return list;
}
function renderNotes(){
  var total = notes.length, prac = 0, pos = 0, fav = 0;
  notes.forEach(function(n){ if(n.status === '가능') pos++; else if(n.status === '애창곡') fav++; else prac++; });
  $('stAll').textContent = String(total);
  $('stPrac').textContent = String(prac);
  $('stPos').textContent = String(pos);
  $('stFav').textContent = String(fav);
  var tf = $('topFav'); if(tf) tf.textContent = String(fav);
  var list = noteFiltered();
  $('noteList').innerHTML = list.map(noteCardHtml).join('');
  $('noteEmpty').hidden = list.length > 0;
}
function touchNote(n){ n.updated = nowIso(); }
function stepKey(id, d){
  var n = noteFind(id); if(!n) return;
  var nk = clamp(n.myKey + d, -6, 6);
  if(nk === n.myKey){ toast('내 키는 -6 ~ +6 반키 범위까지 조절할 수 있어요'); return; }
  n.myKey = nk; touchNote(n); saveNotes(); renderNotes();
  var t = transpose(n.origKey, nk);
  toast('🎚️ ' + n.title + ' · ' + keyStepText(nk) + (t && n.origKey ? ' (내 키 ' + t + ')' : ''));
}
function setNoteStatus(id, st){
  var n = noteFind(id); if(!n || STATUSES.indexOf(st) < 0) return;
  n.status = st; touchNote(n); saveNotes(); renderNotes();
  toast('상태를 "' + st + '"(으)로 바꿨어요');
}
function deleteNote(id){
  var n = noteFind(id); if(!n) return;
  if(!window.confirm('"' + n.title + '" 노래를 삭제할까요?')) return;
  notes = notes.filter(function(x){ return x.id !== id; });
  saveNotes(); renderNotes();
  toast('🗑 노래를 삭제했어요');
}
function refreshNtKey(){
  ntKey = clamp(ntKey, -6, 6);
  $('ntKeyRange').value = String(ntKey);
  var txt = keyStepText(ntKey);
  var orig = $('ntOrig').value.trim();
  var t = transpose(orig, ntKey);
  $('ntKeyVal').textContent = txt;
  if(orig && t) $('ntKeyHint').textContent = '원키 ' + orig + ' → 내 키 ' + t + ' (' + txt + ')';
  else if(orig) $('ntKeyHint').textContent = '원키 칸에 C, D, F#m 처럼 적으면 내 키를 자동으로 계산해요.';
  else $('ntKeyHint').textContent = '반키 = 반음 1칸이에요. 노래방 반주기에 맞춰 -6 ~ +6까지 조절해 보세요.';
}
function openNoteModal(id){
  noteEditingId = id || null;
  var n = id ? noteFind(id) : null;
  $('noteMTitle').textContent = n ? '✏️ 노래 노트 수정' : '＋ 새 노래 추가';
  $('ntTitle').value = n ? n.title : '';
  $('ntArtist').value = n ? n.artist : '';
  $('ntOrig').value = n ? n.origKey : '';
  $('ntStatus').value = n ? n.status : '연습 중';
  ntKey = n ? n.myKey : 0;
  $('ntHigh').value = n ? n.high : '';
  $('ntGood').value = n ? n.good : '';
  $('ntWeak').value = n ? n.weak : '';
  $('ntRec').value = n ? n.rec : '';
  $('ntCond').value = n ? n.cond : '';
  refreshNtKey();
  openModal('noteModal');
  setTimeout(function(){ try{ $('ntTitle').focus(); }catch(e){} }, 40);
}
function saveNoteModal(){
  var title = $('ntTitle').value.trim();
  if(!title){ toast('곡명을 입력해 주세요'); $('ntTitle').focus(); return; }
  var data = {
    title: title,
    artist: $('ntArtist').value.trim(),
    origKey: $('ntOrig').value.trim(),
    myKey: clamp(ntKey, -6, 6),
    high: $('ntHigh').value.trim(),
    status: STATUSES.indexOf($('ntStatus').value) >= 0 ? $('ntStatus').value : '연습 중',
    good: $('ntGood').value.trim(),
    weak: $('ntWeak').value.trim(),
    rec: $('ntRec').value.trim(),
    cond: $('ntCond').value.trim(),
    updated: nowIso()
  };
  if(noteEditingId){
    notes = notes.map(function(n){ return n.id === noteEditingId ? normalizeNote(Object.assign({}, n, data)) : n; });
    toast('✏️ 노래 노트를 수정했어요');
  } else {
    notes.push(normalizeNote(Object.assign({ id: uid('note') }, data)));
    toast('🎵 새 노래를 추가했어요');
  }
  saveNotes();
  closeModal('noteModal');
  renderNotes();
}
function initNotes(){
  notes = loadNotes();
  renderNotes();
  $('noteAddBtn').addEventListener('click', function(){ openNoteModal(null); });
  $('noteList').addEventListener('click', function(e){
    var b = e.target.closest ? e.target.closest('button') : null;
    if(!b) return;
    if(b.hasAttribute('data-kd')) stepKey(b.getAttribute('data-kd'), -1);
    else if(b.hasAttribute('data-ku')) stepKey(b.getAttribute('data-ku'), 1);
    else if(b.hasAttribute('data-edit')) openNoteModal(b.getAttribute('data-edit'));
    else if(b.hasAttribute('data-del')) deleteNote(b.getAttribute('data-del'));
  });
  $('noteList').addEventListener('change', function(e){
    var s = e.target.closest ? e.target.closest('select[data-st]') : null;
    if(s) setNoteStatus(s.getAttribute('data-st'), s.value);
  });
  var search = $('noteSearch');
  search.addEventListener('input', function(){
    noteState.q = search.value;
    $('noteSearchWrap').classList.toggle('has', !!search.value);
    renderNotes();
  });
  $('noteSearchClear').addEventListener('click', function(){
    search.value = ''; noteState.q = ''; $('noteSearchWrap').classList.remove('has'); renderNotes(); search.focus();
  });
  $('noteStatusFilter').addEventListener('change', function(){ noteState.status = this.value; renderNotes(); });
  $('noteSort').addEventListener('change', function(){ noteState.sort = this.value; renderNotes(); });
  $('noteMClose').addEventListener('click', function(){ closeModal('noteModal'); });
  $('noteMCancel').addEventListener('click', function(){ closeModal('noteModal'); });
  $('noteModal').addEventListener('click', function(e){ if(e.target === $('noteModal')) closeModal('noteModal'); });
  $('noteMSave').addEventListener('click', saveNoteModal);
  $('ntKeyRange').addEventListener('input', function(){ ntKey = parseInt(this.value, 10) || 0; refreshNtKey(); });
  $('ntKeyMinus').addEventListener('click', function(){ ntKey = clamp(ntKey - 1, -6, 6); refreshNtKey(); });
  $('ntKeyPlus').addEventListener('click', function(){ ntKey = clamp(ntKey + 1, -6, 6); refreshNtKey(); });
  $('ntOrig').addEventListener('input', refreshNtKey);
}

/* ═══════════════════════════════════════════════════════════════
   JSON 백업 · 복원 (동기화 모달의 버튼이 호출)
   ═══════════════════════════════════════════════════════════════ */
window.karExportJson = function(){
  var out = { app: 'karaoke-atelier', exportedAt: nowIso(), keys: {} };
  for(var i = 0; i < localStorage.length; i++){
    var k = localStorage.key(i);
    if(k && k.indexOf('kar.') === 0) out.keys[k] = localStorage.getItem(k);
  }
  var blob = new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'karaoke-atelier-backup-' + todayStr().replace(/-/g, '') + '.json';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function(){ URL.revokeObjectURL(a.href); }, 2000);
  toast('⤓ JSON 백업 파일을 내려받았어요');
};
window.karImportJson = function(){
  var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.addEventListener('change', function(){
    var f = inp.files && inp.files[0]; if(!f) return;
    var rd = new FileReader();
    rd.onload = function(){
      try{
        var d = JSON.parse(String(rd.result)); var keys = d.keys || d; var n = 0;
        Object.keys(keys).forEach(function(k){
          if(k.indexOf('kar.') === 0 && typeof keys[k] === 'string'){ localStorage.setItem(k, keys[k]); n++; }
        });
        if(n) alert('노래방 아틀리에 데이터 ' + n + '개 항목을 불러왔어요. 새로고침합니다.');
        else alert('불러올 kar.* 항목이 없어요.');
        location.reload();
      }catch(e){ alert('JSON 파일을 읽지 못했어요: ' + e.message); }
    };
    rd.readAsText(f);
  });
  inp.click();
};

/* ═══════════════════════════════════════════════════════════════
   부팅
   ═══════════════════════════════════════════════════════════════ */
function boot(){
  applyTheme(lsGet(THEME_KEY, 'dark'));
  $('themeBtn').addEventListener('click', function(){
    var cur = document.documentElement.getAttribute('data-theme');
    var next = cur === 'light' ? 'dark' : 'light';
    lsSet(THEME_KEY, next);
    applyTheme(next);
  });

  var tabs = document.querySelectorAll('.tab[data-tab]');
  for(var i = 0; i < tabs.length; i++){
    (function(t){ t.addEventListener('click', function(){ showTab(t.getAttribute('data-tab')); }); })(tabs[i]);
  }

  initLab();
  initTimer();
  initDex();
  initRefs();
  initNotes();

  showTab(lsGet(TAB_KEY, 'lab'));

  document.addEventListener('keydown', function(e){
    if(e.key !== 'Escape') return;
    ['dexModal', 'refModal', 'noteModal'].forEach(function(id){
      var m = $(id);
      if(m && m.classList.contains('open')) closeModal(id);
    });
  });
}

if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

/* 디버그 · 확인용 핸들 (읽기 전용) */
window.KarAtelier = {
  version: '1.0',
  presets: function(){ return PRESETS.map(function(p){ return p.id; }); },
  timer: function(){ return { idx: tState.idx, remMs: tState.remMs, running: tState.running, finished: tState.finished }; },
  notes: function(){ return clone(notes); },
  refs: function(){ return clone(refs); },
  _fastFinish: function(){
    /* 확인용: 마지막 단계 50ms 남긴 상태로 달리기 → 완료 기록 검증 */
    tState.idx = STEPS.length - 1; tState.remMs = 50; tState.finished = false;
    tState.running = true; tState.endAt = Date.now() + 50; startTick(); tRender();
  }
};

})();
