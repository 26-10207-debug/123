const BASE_STORAGE_KEY = 'oneuldo-data-v3';
const ACCOUNT_KEY = 'oneuldo-google-account';
let signedAccount = JSON.parse(localStorage.getItem(ACCOUNT_KEY) || 'null');
let STORAGE_KEY = signedAccount ? `${BASE_STORAGE_KEY}:${signedAccount.sub}` : `${BASE_STORAGE_KEY}:guest`;
const today = () => new Date().toISOString().slice(0, 10);
const uid = prefix => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const esc = value => String(value ?? '').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));

const defaults = {
  version: 3,
  profile: { name: '지민', email: 'jimin@example.com', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul', clock: '24', theme: 'light' },
  goals: [
    { id: 'goal-read', title: '매일 30분 독서하기', category: '성장', target: 30, value: 22, unit: '일', due: '', color: '#7c6cf2' },
    { id: 'goal-exercise', title: '주 3회 운동하기', category: '건강', target: 12, value: 5, unit: '회', due: '', color: '#ff8c69' }
  ],
  schedules: [
    { id: 'schedule-vocab', date: today(), start: '09:00', end: '09:40', title: '영어 단어 복습', category: '공부', done: true, color: '#7c6cf2' },
    { id: 'schedule-meeting', date: today(), start: '11:30', end: '12:00', title: '프로젝트 회의', category: '일정', done: false, color: '#4bb7a5' }
  ],
  habits: [
    { id: 'habit-water', title: '물 8잔 마시기', target: 8, unit: '잔', step: 1, color: '#4f9ee8' },
    { id: 'habit-walk', title: '하루 8,000보 걷기', target: 8000, unit: '보', step: 500, color: '#4bb7a5' }
  ],
  habitLogs: {},
  focusSessions: [],
  alarms: [
    { id: 'alarm-morning', time: '06:30', label: '기상 및 스트레칭', days: [1, 2, 3, 4, 5], enabled: true },
    { id: 'alarm-review', time: '21:00', label: '오늘 하루 돌아보기', days: [0, 1, 2, 3, 4, 5, 6], enabled: true }
  ],
  memos: [
    { id: 'memo-week', title: '이번 주에 기억할 것', text: '완벽하게 하려 하지 말고, 매일 조금씩 이어가기.', color: '#fff3c7', updatedAt: Date.now() }
  ],
  blockedApps: [
    { id: 'instagram', enabled: true, dailyLimitMinutes: 30, days: [0, 1, 2, 3, 4, 5, 6], start: '00:00', end: '23:59' },
    { id: 'youtube', enabled: true, dailyLimitMinutes: 60, days: [0, 1, 2, 3, 4, 5, 6], start: '00:00', end: '23:59' }
  ],
  focusBlockedApps: [],
  customApps: [],
  preferences: { defaultFocus: 25, breakMinutes: 5, sound: true, vibration: true }
};

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || (!signedAccount && localStorage.getItem('oneuldo-data-v2')) || 'null');
    if (!saved || typeof saved !== 'object') return structuredClone(defaults);
    const merged = { ...structuredClone(defaults), ...saved, profile: { ...defaults.profile, ...saved.profile }, preferences: { ...defaults.preferences, ...saved.preferences } };
    if (merged.blockedApps.some(item => typeof item === 'string')) merged.blockedApps = merged.blockedApps.map(item => typeof item === 'string' ? { id: item, enabled: true, dailyLimitMinutes: 30, days: [0, 1, 2, 3, 4, 5, 6], start: '00:00', end: '23:59' } : item);
    merged.focusBlockedApps ||= [];
    merged.customApps ||= [];
    merged.focusSessions = (merged.focusSessions || []).map(item => ({ focusedSeconds: item.focusedSeconds ?? Math.round((item.minutes || 0) * 60), goalId: item.goalId || '', status: item.status || 'completed', ...item }));
    return merged;
  } catch { return structuredClone(defaults); }
}

let data = loadData();
let state = { screen: 'home', selectedDate: today(), goalFilter: '전체', memoQuery: '', limitMode: 'always', focusGoalId: data.activeFocus?.goalId || '', focusDuration: data.preferences.defaultFocus, focusRemaining: data.preferences.defaultFocus * 60, focusEndsAt: 0, focusRunning: false, timer: null };
if (data.activeFocus?.running && data.activeFocus.endsAt > Date.now()) { state.focusDuration = data.activeFocus.duration; state.focusRemaining = Math.ceil((data.activeFocus.endsAt - Date.now()) / 1000); }
const root = document.querySelector('#root');
const navItems = [['home', '⌂', '홈'], ['goals', '◎', '목표'], ['focus', '◉', '집중'], ['alarms', '♢', '알람'], ['settings', '⚙', '설정']];
const builtInApps = { instagram: { name: 'Instagram', packageName: 'com.instagram.android' }, youtube: { name: 'YouTube', packageName: 'com.google.android.youtube' }, google: { name: 'Google', packageName: 'com.google.android.googlequicksearchbox' }, chrome: { name: 'Google Chrome', packageName: 'com.android.chrome' }, brawlstars: { name: '브롤스타즈', packageName: 'com.supercell.brawlstars' }, messages: { name: '메시지', packageName: 'com.google.android.apps.messaging' } };
function availableApps() { return [...Object.entries(builtInApps).map(([id, app]) => ({ id, ...app })), ...data.customApps]; }
function appName(id) { return availableApps().find(app => app.id === id)?.name || id; }
function decodeGoogleCredential(credential) {
  const payload = credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(payload), char => char.charCodeAt(0))));
}
function applyAccount(account) {
  signedAccount = account; account ? localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account)) : localStorage.removeItem(ACCOUNT_KEY);
  STORAGE_KEY = account ? `${BASE_STORAGE_KEY}:${account.sub}` : `${BASE_STORAGE_KEY}:guest`;
  data = loadData();
  if (account) { data.profile.name = account.name; data.profile.email = account.email; data.profile.picture = account.picture || ''; save(); }
  state.focusGoalId = ''; state.focusRunning = false; state.screen = 'settings'; renderSettings();
}
function handleGoogleCredential(response) {
  try { const claims = decodeGoogleCredential(response.credential); applyAccount({ sub: claims.sub, name: claims.name, email: claims.email, picture: claims.picture || '' }); toast(`${claims.name} 계정으로 로그인했어요.`); }
  catch { toast('Google 로그인 정보를 확인하지 못했어요.'); }
}
function handleNativeGoogleAccount(account) { applyAccount(account); toast(`${account.name} 계정으로 로그인했어요.`); }
function renderGoogleButton() {
  const target = document.querySelector('#googleSignIn'); if (!target || signedAccount) return;
  if (nativeBridge()?.requestGoogleSignIn) { target.innerHTML = '<button type="button" class="google-native-button" data-native-google>Google 계정으로 계속</button>'; target.querySelector('[data-native-google]').onclick = () => nativeBridge().requestGoogleSignIn(); return; }
  const clientId = window.ONEULDO_CONFIG?.googleClientId;
  if (!clientId) { target.innerHTML = '<small>ONEULDO_GOOGLE_CLIENT_ID를 설정하면 Google 로그인을 사용할 수 있어요.</small>'; return; }
  if (!window.google?.accounts?.id) return;
  google.accounts.id.initialize({ client_id: clientId, callback: handleGoogleCredential, auto_select: false });
  google.accounts.id.renderButton(target, { theme: 'outline', size: 'large', width: 330, text: 'signin_with' });
}
function loadGoogleIdentity() {
  if (document.querySelector('#googleIdentityScript')) return;
  const script = document.createElement('script'); script.id = 'googleIdentityScript'; script.src = 'https://accounts.google.com/gsi/client'; script.async = true; script.onload = renderGoogleButton; document.head.append(script);
}

function nativeBridge() { return window.OneuldoNative || window.AndroidOneuldo || null; }
function nativePermission(name) {
  try { return Boolean(nativeBridge()?.hasPermission?.(name)); } catch { return false; }
}
function nativeUsageMinutes(id) {
  try { const bridge = nativeBridge(); if (!bridge?.getUsageMinutes) return null; const value = Number(bridge.getUsageMinutes(id)); return value < 0 ? null : value; } catch { return null; }
}
function syncNative() {
  const bridge = nativeBridge();
  if (!bridge) return false;
  try { bridge.syncAlarms?.(JSON.stringify(data.alarms)); bridge.syncAppLimits?.(JSON.stringify({ always: data.blockedApps, focus: data.focusBlockedApps, focusActive: state.focusRunning, focusGoalId: state.focusGoalId, focusEndsAt: state.focusEndsAt })); return true; } catch { return false; }
}
function goalOptions(selected = '') { return `<option value="">연결하지 않음</option>${data.goals.map(goal => `<option value="${goal.id}" ${goal.id === selected ? 'selected' : ''}>${esc(goal.title)}</option>`).join('')}`; }
function goalTitle(goalId) { return data.goals.find(goal => goal.id === goalId)?.title || ''; }
function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); syncNative(); }
function go(screen) { state.screen = screen; render(); scrollTo({ top: 0, behavior: 'smooth' }); }
function formatDate(date = new Date()) { return new Intl.DateTimeFormat('ko-KR', { timeZone: data.profile.timeZone, month: 'long', day: 'numeric', weekday: 'long' }).format(date); }
function showTime(time) {
  if (data.profile.clock === '24') return time;
  const [hour, minute, second] = time.split(':').map(Number);
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}:${String(minute).padStart(2, '0')}${second == null ? '' : `:${String(second).padStart(2, '0')}`}`;
}
function timeInSeconds(value) { const [hour = 0, minute = 0, second = 0] = value.split(':').map(Number); return hour * 3600 + minute * 60 + second; }
function schedulesForDate(date) { return data.schedules.filter(item => item.date === date || (item.recurrence === 'daily' && item.date <= date && (!item.recurrenceEnd || date <= item.recurrenceEnd))).map(item => ({ ...item, occurrenceDate: date, done: item.recurrence === 'daily' ? (item.completedDates || []).includes(date) : item.done })).sort((a, b) => a.start.localeCompare(b.start)); }
function alarmOccurrence(alarm, now = new Date()) {
  const [hour, minute] = alarm.time.split(':').map(Number);
  for (let offset = 0; offset < 8; offset += 1) { const candidate = new Date(now); candidate.setDate(now.getDate() + offset); candidate.setHours(hour, minute, 0, 0); if (alarm.days.includes(candidate.getDay()) && candidate > now) return candidate; }
  return null;
}
function fireWebAlarm(alarm) {
  if ('Notification' in window && Notification.permission === 'granted') new Notification(alarm.label, { body: `ONEULDO 알람 · ${alarm.time}`, tag: alarm.id });
  navigator.vibrate?.([500, 200, 500, 200, 500]);
  try { if (alarm.soundData) new Audio(alarm.soundData).play(); else if (alarm.soundPreset !== 'silent') { const context = new AudioContext(); const oscillator = context.createOscillator(); oscillator.connect(context.destination); oscillator.frequency.value = alarm.soundPreset === 'bright' ? 1100 : 880; oscillator.start(); oscillator.stop(context.currentTime + 1.2); } } catch { /* User gesture may be required by the browser. */ }
  toast(`${alarm.label} 알람 시간이에요!`);
}
function startWebAlarmMonitor() {
  setInterval(() => { const now = new Date(); const stamp = `${today()}-${now.getHours()}:${now.getMinutes()}`; data.alarms.filter(item => item.enabled && item.days.includes(now.getDay()) && item.time === `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`).forEach(alarm => { if (alarm.lastFired !== stamp) { alarm.lastFired = stamp; save(); fireWebAlarm(alarm); } }); }, 1000);
}
function header(title, eyebrow, action = '') { return `<header class="page-header"><div><p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(title)}</h1></div>${action}</header>`; }
function shell(content) {
  root.innerHTML = `<div class="app-shell ${data.profile.theme === 'dark' ? 'dark' : ''}"><main>${content}</main><nav class="bottom-nav" aria-label="주요 메뉴">${navItems.map(([id, icon, label]) => `<button class="${state.screen === id ? 'active' : ''}" data-go="${id}"><span>${icon}</span>${label}</button>`).join('')}</nav><div id="modalRoot"></div></div>`;
  bindGlobal();
}
function toast(message) { const node = document.createElement('div'); node.className = 'toast'; node.textContent = message; document.querySelector('.app-shell').append(node); setTimeout(() => node.remove(), 1800); }
function modal(title, body, submitLabel = '저장') {
  document.querySelector('#modalRoot').innerHTML = `<div class="modal-backdrop" data-close-modal><section class="modal" role="dialog" aria-modal="true"><header><h2>${esc(title)}</h2><button type="button" data-close-modal>×</button></header><form id="modalForm">${body}<div class="modal-actions"><button type="button" class="secondary" data-close-modal>취소</button><button class="primary" type="submit">${esc(submitLabel)}</button></div></form></section></div>`;
  document.querySelectorAll('[data-close-modal]').forEach(el => el.onclick = event => { if (event.target === el) document.querySelector('#modalRoot').innerHTML = ''; });
}
function field(label, name, value = '', type = 'text', extra = '') { return `<label class="form-field"><span>${label}</span><input type="${type}" name="${name}" value="${esc(value)}" ${extra}></label>`; }
function selectField(label, name, options, selected) { return `<label class="form-field"><span>${label}</span><select name="${name}">${options.map(value => `<option ${value === selected ? 'selected' : ''}>${esc(value)}</option>`).join('')}</select></label>`; }
function progress(value, target) { return target ? Math.min(100, Math.round(value / target * 100)) : 0; }

function renderHome() {
  const schedules = schedulesForDate(today());
  const habitComplete = data.habits.filter(habit => (data.habitLogs[`${today()}:${habit.id}`] || 0) >= habit.target).length;
  const total = schedules.length + data.habits.length;
  const complete = schedules.filter(item => item.done).length + habitComplete;
  const percent = total ? Math.round(complete / total * 100) : 0;
  shell(`${header(`좋은 하루예요, ${data.profile.name}님`, formatDate(), '<button class="avatar" data-go="settings">' + esc(data.profile.name.slice(0, 2)) + '</button>')}
    <section class="summary-card"><div class="progress-ring" style="--value:${percent * 3.6}deg"><div><strong>${percent}%</strong><small>오늘 달성</small></div></div><div><span class="pill light">오늘의 진행 상황</span><h2>${complete ? '차근차근 해내고 있어요!' : '오늘을 시작해 볼까요?'}</h2><p>일정과 습관 ${total}개 중 ${complete}개를 완료했어요.</p></div></section>
    <section><div class="section-title"><h2>오늘의 일정</h2><button data-go="calendar">전체보기</button></div>${renderTimeline(schedules.slice(0, 3))}<button class="today-schedule-add" data-add-today-schedule>＋<span>오늘 일정 추가</span></button></section>
    <section><div class="section-title"><h2>모든 기능</h2></div><div class="quick-grid"><button data-go="calendar"><b class="quick-icon purple">▦</b><span>일정</span><small>추가·수정</small></button><button data-go="habits"><b class="quick-icon yellow">↻</b><span>습관</span><small>${habitComplete}/${data.habits.length} 완료</small></button><button data-go="focus"><b class="quick-icon purple">◉</b><span>공부 모드</span><small>자유 타이머</small></button><button data-go="blocker"><b class="quick-icon coral">⊘</b><span>앱 차단</span><small>${data.blockedApps.length}개 선택</small></button><button data-go="memos"><b class="quick-icon mint">▤</b><span>메모</span><small>${data.memos.length}개</small></button><button data-go="goals"><b class="quick-icon yellow">◎</b><span>목표</span><small>${data.goals.length}개 진행</small></button></div></section>`);
}
function renderTimeline(items) {
  if (!items.length) return '<div class="empty"><b>일정이 없어요</b><p>＋ 버튼으로 새 일정을 추가해 보세요.</p></div>';
  return `<div class="timeline">${items.map(item => `<article class="schedule-item ${item.done ? 'done' : ''}"><time>${showTime(item.start)}</time><i style="--dot:${item.color}"></i><button class="item-main" data-edit-schedule="${item.id}"><strong>${esc(item.title)}</strong><small>${item.recurrence === 'daily' ? `매일${item.recurrenceEnd ? ` · ${item.recurrenceEnd}까지` : ''} · ` : ''}${goalTitle(item.goalId) ? `${esc(goalTitle(item.goalId))} · ` : ''}${esc(item.category)} · ${showTime(item.start)}–${showTime(item.end)}</small></button><button data-toggle-schedule="${item.id}" data-occurrence-date="${item.occurrenceDate || item.date}">${item.done ? '✓' : '○'}</button></article>`).join('')}</div>`;
}

function renderGoals() {
  const items = state.goalFilter === '전체' ? data.goals : data.goals.filter(goal => goal.category === state.goalFilter);
  shell(`${header('나의 목표', '목표에 일정·집중·알람·차단을 연결해요', '<button class="round" data-add-goal>＋</button>')}<div class="filter-row">${['전체', '성장', '건강', '공부', '생활'].map(filter => `<button class="${state.goalFilter === filter ? 'selected' : ''}" data-goal-filter="${filter}">${filter}</button>`).join('')}</div><section class="goal-list">${items.length ? items.map(goal => { const value = progress(goal.value, goal.target); const seconds = data.focusSessions.filter(row => row.goalId === goal.id).reduce((sum, row) => sum + (row.focusedSeconds || 0), 0); const linked = data.schedules.filter(row => row.goalId === goal.id).length; return `<article class="goal-card"><div class="goal-top"><span class="goal-icon" style="--goal:${goal.color}">◎</span><button class="item-main" data-edit-goal="${goal.id}"><span class="pill">${esc(goal.category)}</span><h2>${esc(goal.title)}</h2><small>${goal.value}/${goal.target}${esc(goal.unit)}${goal.due ? ` · ${goal.due}까지` : ''}</small></button><button data-delete-goal="${goal.id}">×</button></div><div class="bar"><i style="width:${value}%;background:${goal.color}"></i></div><div class="goal-stats"><span>집중 ${Math.round(seconds / 60)}분 · 일정 ${linked}개</span><strong>${value}%</strong></div><button class="goal-focus" data-focus-goal="${goal.id}">이 목표에 집중하기</button></article>`; }).join('') : '<div class="empty">해당 목표가 없어요.</div>'}</section><button class="primary floating" data-add-goal>＋ 새 목표 만들기</button>`);
}
function goalForm(goal = {}) {
  modal(goal.id ? '목표 수정' : '새 목표', field('목표명', 'title', goal.title, 'text', 'required maxlength="50"') + selectField('카테고리', 'category', ['성장', '건강', '공부', '생활'], goal.category || '성장') + `<div class="form-row">${field('시작일', 'startDate', goal.startDate || today(), 'date', 'required')}${field('마감일', 'due', goal.due, 'date')}</div><div class="form-row">${field('현재 값', 'value', goal.value ?? 0, 'number', 'min="0" required')}${field('목표 값', 'target', goal.target ?? 1, 'number', 'min="1" required')}</div>` + field('단위', 'unit', goal.unit || '회', 'text', 'required') + field('하루 집중 목표(분)', 'dailyFocusMinutes', goal.dailyFocusMinutes || 30, 'number', 'min="0" max="720"') + field('색상', 'color', goal.color || '#7c6cf2', 'color'));
  document.querySelector('#modalForm').onsubmit = event => { event.preventDefault(); const form = new FormData(event.target); const next = { id: goal.id || uid('goal'), title: form.get('title').trim(), category: form.get('category'), startDate: form.get('startDate'), dailyFocusMinutes: Number(form.get('dailyFocusMinutes')), value: Number(form.get('value')), target: Number(form.get('target')), unit: form.get('unit').trim(), due: form.get('due'), color: form.get('color') }; goal.id ? data.goals.splice(data.goals.findIndex(item => item.id === goal.id), 1, next) : data.goals.push(next); save(); renderGoals(); };
}

function renderCalendar() {
  const items = schedulesForDate(state.selectedDate);
  shell(`${header('일정', new Intl.DateTimeFormat('ko-KR', { dateStyle: 'full', timeZone: data.profile.timeZone }).format(new Date(`${state.selectedDate}T12:00:00`)), '<button class="round" data-add-schedule>＋</button>')}<div class="date-control"><button data-date-step="-1">‹</button><input id="selectedDate" type="date" value="${state.selectedDate}"><button data-date-step="1">›</button></div>${renderTimeline(items)}<button class="primary floating" data-add-schedule>＋ 새 일정 추가</button>`);
}
function scheduleForm(item = {}) {
  const returnToHome = !item.id && state.screen === 'home';
  modal(item.id ? '일정 수정' : '새 일정', field('일정명', 'title', item.title, 'text', 'required maxlength="60"') + `<label class="form-field"><span>연결 목표</span><select name="goalId">${goalOptions(item.goalId)}</select></label>` + field('시작 날짜', 'date', item.date || state.selectedDate, 'date', 'required') + `<div class="form-row">${field('시작 (초 단위)', 'start', item.start || '09:00:00', 'time', 'required step="1"')}${field('종료 (초 단위)', 'end', item.end || '10:00:00', 'time', 'required step="1"')}</div><label class="form-field"><span>반복</span><select name="recurrence"><option value="none" ${item.recurrence !== 'daily' ? 'selected' : ''}>반복 안 함</option><option value="daily" ${item.recurrence === 'daily' ? 'selected' : ''}>매일 반복</option></select></label>` + field('반복 종료일', 'recurrenceEnd', item.recurrenceEnd, 'date') + selectField('카테고리', 'category', ['일정', '공부', '건강', '생활'], item.category || '일정') + field('색상', 'color', item.color || '#4bb7a5', 'color') + (item.id ? '<button type="button" class="danger full" data-delete-schedule>일정 삭제</button>' : ''));
  document.querySelector('[data-delete-schedule]')?.addEventListener('click', () => { data.schedules = data.schedules.filter(row => row.id !== item.id); save(); renderCalendar(); });
  document.querySelector('#modalForm').onsubmit = event => { event.preventDefault(); const form = new FormData(event.target); if (timeInSeconds(form.get('end')) <= timeInSeconds(form.get('start'))) return toast('종료 시간은 시작 시간보다 늦어야 해요.'); const recurrence = form.get('recurrence'), recurrenceEnd = form.get('recurrenceEnd'); if (recurrence === 'daily' && !recurrenceEnd) return toast('매일 반복 일정의 종료일을 선택하세요.'); if (recurrenceEnd && recurrenceEnd < form.get('date')) return toast('반복 종료일은 시작 날짜 이후여야 해요.'); const next = { id: item.id || uid('schedule'), goalId: form.get('goalId'), title: form.get('title').trim(), date: form.get('date'), start: form.get('start'), end: form.get('end'), recurrence, recurrenceEnd: recurrence === 'daily' ? recurrenceEnd : '', completedDates: item.completedDates || [], category: form.get('category'), color: form.get('color'), done: item.done || false }; item.id ? data.schedules.splice(data.schedules.findIndex(row => row.id === item.id), 1, next) : data.schedules.push(next); save(); state.selectedDate = next.date; returnToHome && next.date === today() ? renderHome() : renderCalendar(); };
}

function renderHabits() {
  shell(`${header('습관 체크', '작은 반복이 큰 변화를 만들어요', '<button class="round" data-add-habit>＋</button>')}<section class="habit-list">${data.habits.length ? data.habits.map(habit => { const key = `${today()}:${habit.id}`; const value = data.habitLogs[key] || 0; const percent = progress(value, habit.target); return `<article><span class="habit-icon" style="--habit:${habit.color}">↻</span><button class="item-main" data-edit-habit="${habit.id}"><h2>${esc(habit.title)}</h2><p><b>${value.toLocaleString()}</b> / ${habit.target.toLocaleString()}${esc(habit.unit)}</p><div class="bar"><i style="width:${percent}%;background:${habit.color}"></i></div></button><button class="habit-plus ${percent >= 100 ? 'complete' : ''}" data-log-habit="${habit.id}">${percent >= 100 ? '✓' : '＋'}</button></article>`; }).join('') : '<div class="empty">등록된 습관이 없어요.</div>'}</section><button class="primary floating" data-add-habit>＋ 새 습관 만들기</button>`);
}
function habitForm(habit = {}) {
  modal(habit.id ? '습관 수정' : '새 습관', field('습관명', 'title', habit.title, 'text', 'required maxlength="50"') + `<div class="form-row">${field('목표량', 'target', habit.target || 1, 'number', 'min="1" required')}${field('한 번 증가량', 'step', habit.step || 1, 'number', 'min="1" required')}</div>` + field('단위', 'unit', habit.unit || '회', 'text', 'required') + field('색상', 'color', habit.color || '#4bb7a5', 'color') + (habit.id ? '<button type="button" class="danger full" data-delete-habit>습관 삭제</button>' : ''));
  document.querySelector('[data-delete-habit]')?.addEventListener('click', () => { data.habits = data.habits.filter(row => row.id !== habit.id); save(); renderHabits(); });
  document.querySelector('#modalForm').onsubmit = event => { event.preventDefault(); const form = new FormData(event.target); const next = { id: habit.id || uid('habit'), title: form.get('title').trim(), target: Number(form.get('target')), step: Number(form.get('step')), unit: form.get('unit').trim(), color: form.get('color') }; habit.id ? data.habits.splice(data.habits.findIndex(row => row.id === habit.id), 1, next) : data.habits.push(next); save(); renderHabits(); };
}

function formatSeconds(seconds) { return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`; }
function renderFocus() {
  const todaySessions = data.focusSessions.filter(item => item.date === today());
  shell(`${header('공부 모드', '목표를 선택하고 집중을 기록해요')}<label class="focus-goal"><span>집중할 목표</span><select id="focusGoal" ${state.focusRunning ? 'disabled' : ''}>${goalOptions(state.focusGoalId)}</select></label><section class="focus-card"><div class="timer-ring"><div><strong id="timerValue">${formatSeconds(state.focusRemaining)}</strong><small>${state.focusRunning ? '집중하는 중' : '집중 시간'}</small></div></div><div class="timer-controls"><button class="focus-start" id="focusToggle">${state.focusRunning ? '■ 종료하고 기록' : '▶ 시작'}</button><button class="focus-reset" id="focusReset" ${state.focusRunning ? 'disabled' : ''}>↺</button></div></section><div class="duration-row">${[15, 25, 45, 60].map(minute => `<button class="${state.focusDuration === minute ? 'selected' : ''}" data-focus-minute="${minute}" ${state.focusRunning ? 'disabled' : ''}>${minute}분</button>`).join('')}<button data-custom-focus ${state.focusRunning ? 'disabled' : ''}>직접 설정</button></div><section class="stats-card"><div><strong>${Math.round(todaySessions.reduce((sum, item) => sum + (item.focusedSeconds || 0), 0) / 60)}분</strong><small>오늘 집중</small></div><div><strong>${todaySessions.length}회</strong><small>기록 세션</small></div><div><strong>${data.preferences.breakMinutes}분</strong><small>기본 휴식</small></div></section><button class="block-link" data-go="focusRecords">▤ 공부 기록과 분석 <span>›</span></button><button class="block-link" data-limit-mode="focus">⊘ 공부 모드 차단 앱 <span>›</span></button>`);
}
function setFocus(minutes) { clearInterval(state.timer); state.focusRunning = false; state.focusDuration = minutes; state.focusRemaining = minutes * 60; data.activeFocus = null; save(); renderFocus(); }
function startFocus() {
  if (state.focusRunning) { state.focusRemaining = Math.max(0, Math.ceil((state.focusEndsAt - Date.now()) / 1000)); clearInterval(state.timer); const focusedSeconds = state.focusDuration * 60 - state.focusRemaining; state.focusRunning = false; if (focusedSeconds > 0) data.focusSessions.push({ id: uid('focus'), goalId: state.focusGoalId, date: today(), startedAt: Date.now() - focusedSeconds * 1000, finishedAt: Date.now(), focusedSeconds, status: 'stopped' }); data.activeFocus = null; save(); return renderFocus(); }
  state.focusRunning = true; state.focusEndsAt = Date.now() + state.focusRemaining * 1000;
  data.activeFocus = { duration: state.focusDuration, goalId: state.focusGoalId, startedAt: Date.now(), endsAt: state.focusEndsAt, running: true }; save();
  state.timer = setInterval(() => { state.focusRemaining = Math.max(0, Math.ceil((state.focusEndsAt - Date.now()) / 1000)); const node = document.querySelector('#timerValue'); if (node) node.textContent = formatSeconds(state.focusRemaining); if (!state.focusRemaining) { clearInterval(state.timer); state.focusRunning = false; data.focusSessions.push({ id: uid('focus'), goalId: state.focusGoalId, date: today(), startedAt: data.activeFocus?.startedAt, finishedAt: Date.now(), focusedSeconds: state.focusDuration * 60, status: 'completed' }); data.activeFocus = null; save(); if (data.preferences.sound) navigator.vibrate?.(data.preferences.vibration ? [200, 100, 200] : 0); toast('집중 세션을 완료했어요!'); setFocus(state.focusDuration); } }, 250);
  renderFocus();
}

function renderFocusRecords() {
  const total = data.focusSessions.reduce((sum, item) => sum + (item.focusedSeconds || 0), 0); const weekStart = Date.now() - 7 * 86400000; const weekly = data.focusSessions.filter(item => (item.finishedAt || 0) >= weekStart).reduce((sum, item) => sum + (item.focusedSeconds || 0), 0);
  const byGoal = data.goals.map(goal => ({ goal, seconds: data.focusSessions.filter(item => item.goalId === goal.id).reduce((sum, item) => sum + (item.focusedSeconds || 0), 0) })).filter(row => row.seconds);
  shell(`${header('공부 기록', '집중 흐름을 확인하고 목표를 조정해요')}<section class="record-summary"><div><strong>${Math.round(total / 60)}분</strong><small>누적 집중</small></div><div><strong>${Math.round(weekly / 60)}분</strong><small>최근 7일</small></div><div><strong>${data.focusSessions.length}회</strong><small>전체 세션</small></div></section><h2 class="list-heading">목표별 분석</h2><section class="record-list">${byGoal.length ? byGoal.map(row => `<article><strong>${esc(row.goal.title)}</strong><span>${Math.round(row.seconds / 60)}분</span></article>`).join('') : '<div class="empty">목표에 연결된 기록이 없어요.</div>'}</section><h2 class="list-heading">최근 기록</h2><section class="record-list">${[...data.focusSessions].reverse().slice(0, 20).map(item => { const goal = data.goals.find(row => row.id === item.goalId); return `<article><div><strong>${goal ? esc(goal.title) : '자유 집중'}</strong><small>${new Date(item.finishedAt).toLocaleString('ko-KR')} · ${item.status === 'completed' ? '완료' : '종료'}</small></div><span>${Math.round((item.focusedSeconds || 0) / 60)}분</span></article>`; }).join('') || '<div class="empty">아직 공부 기록이 없어요.</div>'}</section>`);
}

function renderBlocker() {
  const rules = state.limitMode === 'focus' ? data.focusBlockedApps : data.blockedApps;
  shell(`${header('앱 제한', state.limitMode === 'focus' ? '공부하는 동안만 적용해요' : '평소 사용 습관을 관리해요', '<button class="round" data-add-app>＋</button>')}<div class="limit-tabs"><button class="${state.limitMode === 'always' ? 'selected' : ''}" data-limit-mode="always">평소 제한</button><button class="${state.limitMode === 'focus' ? 'selected' : ''}" data-limit-mode="focus">공부 모드 제한</button></div><div class="native-notice"><b>${nativeBridge() ? 'Android 차단 서비스 연결됨' : '웹 미리보기 모드'}</b><p>${state.limitMode === 'focus' ? '공부 타이머가 실행되는 동안에만 이 목록을 차단합니다.' : 'Google Chrome·브롤스타즈 같은 기본 앱 또는 직접 추가한 앱을 제한할 수 있습니다.'}</p></div><section class="settings-list">${availableApps().map(app => { const rule = rules.find(item => item.id === app.id); const used = nativeUsageMinutes(app.id); const remaining = rule && used != null ? Math.max(0, rule.dailyLimitMinutes - used) : null; const usage = rule?.enabled && used != null ? ` · 사용 ${used}분 · ${rule.dailyLimitMinutes === 0 ? '완전 금지' : `남음 ${remaining}분`}` : ''; return `<div><span class="app-icon">${esc(app.name.slice(0, 1))}</span><button class="limit-main" data-edit-limit="${app.id}"><strong>${esc(app.name)}</strong><small>${rule ? `${rule.dailyLimitMinutes === 0 ? '완전 금지' : `하루 ${rule.dailyLimitMinutes}분`} · ${rule.start}–${rule.end}${usage}` : `제한 없음 · ${esc(app.packageName)}`}</small></button><button class="toggle ${rule?.enabled ? 'on' : ''}" data-block-app="${app.id}"><i></i></button></div>`; }).join('')}</section><button class="secondary floating" data-add-app>＋ 다른 앱 추가</button><button class="primary floating" data-go="permissions">권한 및 서비스 확인</button>`);
}
function appLimitForm(id) {
  const app = availableApps().find(row => row.id === id); const rules = state.limitMode === 'focus' ? data.focusBlockedApps : data.blockedApps; const rule = rules.find(item => item.id === id) || { id, packageName: app?.packageName, enabled: true, dailyLimitMinutes: state.limitMode === 'focus' ? 0 : 30, days: [1, 2, 3, 4, 5], start: '00:00', end: '23:59' };
  modal(`${appName(id)} ${state.limitMode === 'focus' ? '공부 모드' : '평소'} 제한`, `<label class="form-field"><span>연결 목표</span><select name="goalId">${goalOptions(rule.goalId)}</select></label>` + field('하루 사용 가능 시간(분) · 0은 완전 금지', 'limit', rule.dailyLimitMinutes, 'number', 'min="0" max="1440" required') + `<div class="form-row">${field('제한 시작', 'start', rule.start, 'time', 'required')}${field('제한 종료', 'end', rule.end, 'time', 'required')}</div><fieldset><legend>적용 요일</legend><div class="day-picker">${['일','월','화','수','목','금','토'].map((day, index) => `<label><input type="checkbox" name="days" value="${index}" ${rule.days.includes(index) ? 'checked' : ''}><span>${day}</span></label>`).join('')}</div></fieldset>`);
  document.querySelector('#modalForm').onsubmit = event => { event.preventDefault(); const form = new FormData(event.target); const days = form.getAll('days').map(Number); if (!days.length) return toast('적용 요일을 선택하세요.'); const next = { ...rule, packageName: app?.packageName, goalId: form.get('goalId'), enabled: true, dailyLimitMinutes: Number(form.get('limit')), start: form.get('start'), end: form.get('end'), days }; const index = rules.findIndex(item => item.id === id); index < 0 ? rules.push(next) : rules.splice(index, 1, next); save(); renderBlocker(); };
}
function customAppForm() {
  modal('차단할 앱 추가', field('앱 이름', 'name', '', 'text', 'required maxlength="50"') + field('Android 패키지 이름', 'packageName', '', 'text', 'required pattern="[A-Za-z0-9_.]+" placeholder="com.example.app"') + '<p class="notice">Android 앱 정보 화면 또는 Play 스토어 주소에서 패키지 이름을 확인할 수 있어요.</p>', '앱 추가');
  document.querySelector('#modalForm').onsubmit = event => { event.preventDefault(); const form = new FormData(event.target); const packageName = form.get('packageName').trim(); if (availableApps().some(app => app.packageName === packageName)) return toast('이미 추가된 앱이에요.'); data.customApps.push({ id: uid('app'), name: form.get('name').trim(), packageName }); save(); renderBlocker(); };
}

function nextAlarm() { return data.alarms.filter(item => item.enabled).map(alarm => ({ ...alarm, occurrence: alarmOccurrence(alarm) })).filter(item => item.occurrence).sort((a, b) => a.occurrence - b.occurrence)[0]; }
function renderAlarms() {
  const next = nextAlarm(); shell(`${header('알람', '원하는 시간·목표·소리를 설정해요', '<button class="round" data-add-alarm>＋</button>')}${next ? `<section class="next-alarm"><small>다음 활성 알람</small><strong>${showTime(next.time)}</strong><p>${esc(next.label)}</p></section>` : '<div class="empty">활성화된 알람이 없어요.</div>'}<h2 class="list-heading">나의 알람</h2><section class="settings-list alarms">${data.alarms.map(alarm => `<div><button class="alarm-main" data-edit-alarm="${alarm.id}"><time>${showTime(alarm.time)}</time><p><strong>${esc(alarm.label)}</strong><small>${alarm.soundName || ({ default: '기본음', bright: '활기찬 벨', silent: '무음' }[alarm.soundPreset] || '기본음')} · ${alarm.days.length === 7 ? '매일' : ['일','월','화','수','목','금','토'].filter((_, index) => alarm.days.includes(index)).join(' ')}</small></p></button><button class="toggle ${alarm.enabled ? 'on' : ''}" data-toggle-alarm="${alarm.id}"><i></i></button></div>`).join('')}</section><button class="primary floating" data-add-alarm>＋ 새 알람 추가</button>`);
}
function alarmForm(alarm = {}) {
  const selected = alarm.days || [1, 2, 3, 4, 5]; modal(alarm.id ? '알람 수정' : '새 알람', field('알람 이름', 'label', alarm.label, 'text', 'required maxlength="50"') + `<label class="form-field"><span>연결 목표</span><select name="goalId">${goalOptions(alarm.goalId)}</select></label>` + field('시간', 'time', alarm.time || '07:00', 'time', 'required') + `<label class="form-field"><span>알람 소리</span><select name="soundPreset"><option value="default" ${(alarm.soundPreset || 'default') === 'default' ? 'selected' : ''}>기본 알람음</option><option value="bright" ${alarm.soundPreset === 'bright' ? 'selected' : ''}>활기찬 벨</option><option value="silent" ${alarm.soundPreset === 'silent' ? 'selected' : ''}>무음</option><option value="music" ${alarm.soundPreset === 'music' ? 'selected' : ''}>내 음악</option></select></label><label class="form-field"><span>내 음악 추가 (3MB 이하)</span><input type="file" name="soundFile" accept="audio/*"><small>${esc(alarm.soundName || '선택된 음악 없음')}</small></label><fieldset><legend>반복 요일</legend><div class="day-picker">${['일','월','화','수','목','금','토'].map((day, index) => `<label><input type="checkbox" name="days" value="${index}" ${selected.includes(index) ? 'checked' : ''}><span>${day}</span></label>`).join('')}</div></fieldset>${alarm.id ? '<button type="button" class="danger full" data-delete-alarm>알람 삭제</button>' : ''}`);
  document.querySelector('[data-delete-alarm]')?.addEventListener('click', () => { data.alarms = data.alarms.filter(item => item.id !== alarm.id); save(); renderAlarms(); });
  document.querySelector('#modalForm').onsubmit = async event => { event.preventDefault(); const form = new FormData(event.target); const days = form.getAll('days').map(Number); if (!days.length) return toast('반복 요일을 하나 이상 선택하세요.'); const file = form.get('soundFile'); if (file?.size > 3 * 1024 * 1024) return toast('음악 파일은 3MB 이하만 추가할 수 있어요.'); const soundPreset = file?.size ? 'music' : form.get('soundPreset'); let soundData = soundPreset === 'music' ? (alarm.soundData || '') : '', soundName = soundPreset === 'music' ? (alarm.soundName || '') : ''; if (file?.size) { soundData = await new Promise(resolve => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.readAsDataURL(file); }); soundName = file.name; } if (soundPreset === 'music' && !soundData) return toast('사용할 음악 파일을 선택하세요.'); const next = { id: alarm.id || uid('alarm'), goalId: form.get('goalId'), label: form.get('label').trim(), time: form.get('time'), soundPreset, soundData, soundName, days, enabled: alarm.enabled ?? true }; alarm.id ? data.alarms.splice(data.alarms.findIndex(item => item.id === alarm.id), 1, next) : data.alarms.push(next); save(); renderAlarms(); };
}

function renderMemos() {
  const query = state.memoQuery.toLowerCase(); const items = data.memos.filter(memo => `${memo.title} ${memo.text}`.toLowerCase().includes(query)).sort((a, b) => b.updatedAt - a.updatedAt);
  shell(`${header('메모', '생각을 바로 기록하고 수정해요', '<button class="round" data-add-memo>＋</button>')}<label class="search">⌕<input id="memoSearch" value="${esc(state.memoQuery)}" placeholder="메모 검색"></label><section class="memo-grid">${items.map(memo => `<article style="--paper:${memo.color}" data-edit-memo="${memo.id}"><small>${new Date(memo.updatedAt).toLocaleDateString('ko-KR')}</small><h2>${esc(memo.title || '제목 없음')}</h2><p>${esc(memo.text).replace(/\n/g, '<br>')}</p></article>`).join('')}<button class="new-memo" data-add-memo>＋<span>새 메모</span></button></section>`);
}
function memoForm(memo = {}) {
  modal(memo.id ? '메모 수정' : '새 메모', field('제목', 'title', memo.title, 'text', 'maxlength="80"') + `<label class="form-field"><span>내용</span><textarea name="text" rows="8" required>${esc(memo.text)}</textarea></label>` + field('메모 색상', 'color', memo.color || '#fff3c7', 'color') + (memo.id ? '<button type="button" class="danger full" data-delete-memo>메모 삭제</button>' : ''));
  document.querySelector('[data-delete-memo]')?.addEventListener('click', () => { data.memos = data.memos.filter(item => item.id !== memo.id); save(); renderMemos(); });
  document.querySelector('#modalForm').onsubmit = event => { event.preventDefault(); const form = new FormData(event.target); const next = { id: memo.id || uid('memo'), title: form.get('title').trim(), text: form.get('text').trim(), color: form.get('color'), updatedAt: Date.now() }; memo.id ? data.memos.splice(data.memos.findIndex(item => item.id === memo.id), 1, next) : data.memos.push(next); save(); renderMemos(); };
}

function renderSettings() {
  shell(`${header('설정', '나에게 맞게 앱을 관리해요')}<section class="profile-card"><div class="avatar">${esc(data.profile.name.slice(0, 2))}</div><div><h2>${esc(data.profile.name)}</h2><p>${esc(data.profile.email)}</p></div><button data-edit-profile>›</button></section><h2 class="setting-title">Google 계정</h2>${signedAccount ? `<section class="account-card"><img src="${esc(signedAccount.picture)}" alt=""><div><strong>${esc(signedAccount.name)}</strong><small>${esc(signedAccount.email)}</small><small>이 기기에서 계정별 데이터 사용 중</small></div><button data-google-signout>로그아웃</button></section>` : '<section class="account-card google-login"><div><strong>Google로 로그인</strong><small>이메일과 ONEULDO 데이터를 계정별로 분리합니다.</small><div id="googleSignIn"></div></div></section>'}<h2 class="setting-title">권한과 서비스</h2><section class="plain-list"><button data-go="permissions"><span>권한 설정 센터</span><b>${nativeBridge() ? 'Android 연결됨' : '확인 필요'} ›</b></button><button id="appUpdate"><span>앱 업데이트</span><b>${nativeBridge() ? '확인 및 설치 ›' : 'Android 앱 전용'}</b></button></section><h2 class="setting-title">시간과 집중</h2><section class="plain-list"><button data-setting="timezone"><span>시간대</span><b>${esc(data.profile.timeZone)} ›</b></button><button data-setting="clock"><span>시간 표시</span><b>${data.profile.clock}시간제 ›</b></button><button data-setting="focus"><span>기본 집중·휴식</span><b>${data.preferences.defaultFocus}/${data.preferences.breakMinutes}분 ›</b></button></section><h2 class="setting-title">화면과 데이터</h2><section class="plain-list"><button data-setting="theme"><span>테마</span><b>${data.profile.theme === 'dark' ? '어둡게' : '밝게'} ›</b></button><button id="exportData"><span>데이터 백업</span><b>내보내기 ›</b></button><button id="importData"><span>데이터 복원</span><b>가져오기 ›</b></button><button id="resetData"><span>현재 계정 데이터 초기화</span><b>›</b></button></section><input id="importFile" type="file" accept="application/json" hidden><p class="version">ONEULDO · ${signedAccount ? esc(signedAccount.email) : '게스트'} 데이터</p>`);
  renderGoogleButton();
}
function renderPermissions() {
  const native = Boolean(nativeBridge()); const notification = native ? nativePermission('notification') : ('Notification' in window && Notification.permission === 'granted');
  const permissionRow = (title, detail, name) => { const allowed = nativePermission(name); return `<article><div><strong>${title}</strong><small>${detail}</small></div><b class="status ${allowed ? 'ok' : ''}">${native ? (allowed ? '허용됨' : '필요함') : 'Android 필요'}</b><button data-native-permission="${name}">설정</button></article>`; };
  shell(`${header('권한 설정 센터', '알람과 앱 제한에 필요한 상태예요')}<section class="permission-list"><article><div><strong>알림</strong><small>알람과 제한 도달 알림</small></div><b class="status ${notification ? 'ok' : ''}">${notification ? '허용됨' : '필요함'}</b><button data-request-notification>설정</button></article><article><div><strong>Android 네이티브 연결</strong><small>정확한 알람과 백그라운드 서비스</small></div><b class="status ${native ? 'ok' : ''}">${native ? '연결됨' : '웹 모드'}</b></article>${permissionRow('사용 정보 접근', '앱별 실제 사용 시간 측정', 'usage')}${permissionRow('다른 앱 위에 표시', '제한 초과 시 차단 화면 표시', 'overlay')}${permissionRow('정확한 알람', '화면이 꺼져도 지정 시간에 실행', 'alarm')}</section><div class="native-notice"><b>중요</b><p>Chrome/Termux 웹 실행에서는 운영체제 권한을 받을 수 없습니다. 설치형 Android 빌드에서는 위 버튼이 시스템 권한 화면을 엽니다.</p></div>`);
}
function profileForm() {
  modal('프로필 수정', field('이름', 'name', data.profile.name, 'text', 'required maxlength="30"') + field('이메일', 'email', data.profile.email, 'email'));
  document.querySelector('#modalForm').onsubmit = event => { event.preventDefault(); const form = new FormData(event.target); data.profile.name = form.get('name').trim(); data.profile.email = form.get('email').trim(); save(); renderSettings(); };
}
function preferenceForm(type) {
  let content = '', title = '설정';
  if (type === 'timezone') { title = '시간대 설정'; content = field('IANA 시간대', 'timeZone', data.profile.timeZone, 'text', 'required list="zones"') + '<datalist id="zones"><option>Asia/Seoul</option><option>Asia/Tokyo</option><option>UTC</option><option>Europe/London</option><option>America/New_York</option></datalist>'; }
  if (type === 'clock') { title = '시간 표시'; content = selectField('표시 방식', 'clock', ['24', '12'], data.profile.clock); }
  if (type === 'focus') { title = '집중 기본값'; content = `<div class="form-row">${field('집중 시간(분)', 'defaultFocus', data.preferences.defaultFocus, 'number', 'min="1" max="720" required')}${field('휴식 시간(분)', 'breakMinutes', data.preferences.breakMinutes, 'number', 'min="1" max="120" required')}</div>`; }
  if (type === 'theme') { title = '테마'; content = selectField('화면 테마', 'theme', ['light', 'dark'], data.profile.theme); }
  modal(title, content); document.querySelector('#modalForm').onsubmit = event => { event.preventDefault(); const form = new FormData(event.target); if (type === 'timezone') { try { new Intl.DateTimeFormat('ko', { timeZone: form.get('timeZone') }).format(); data.profile.timeZone = form.get('timeZone'); } catch { return toast('올바른 IANA 시간대를 입력하세요.'); } } if (type === 'clock') data.profile.clock = form.get('clock'); if (type === 'focus') { data.preferences.defaultFocus = Number(form.get('defaultFocus')); data.preferences.breakMinutes = Number(form.get('breakMinutes')); state.focusDuration = data.preferences.defaultFocus; state.focusRemaining = state.focusDuration * 60; } if (type === 'theme') data.profile.theme = form.get('theme'); save(); renderSettings(); };
}

function bindGlobal() {
  document.querySelectorAll('[data-go]').forEach(el => el.onclick = () => go(el.dataset.go));
  document.querySelectorAll('[data-goal-filter]').forEach(el => el.onclick = () => { state.goalFilter = el.dataset.goalFilter; renderGoals(); });
  document.querySelectorAll('[data-add-goal]').forEach(el => el.onclick = () => goalForm());
  document.querySelectorAll('[data-edit-goal]').forEach(el => el.onclick = () => goalForm(data.goals.find(item => item.id === el.dataset.editGoal)));
  document.querySelectorAll('[data-delete-goal]').forEach(el => el.onclick = () => { if (confirm('이 목표를 삭제할까요?')) { data.goals = data.goals.filter(item => item.id !== el.dataset.deleteGoal); save(); renderGoals(); } });
  document.querySelectorAll('[data-focus-goal]').forEach(el => el.onclick = () => { state.focusGoalId = el.dataset.focusGoal; go('focus'); });
  document.querySelectorAll('[data-add-schedule]').forEach(el => el.onclick = () => scheduleForm());
  document.querySelectorAll('[data-add-today-schedule]').forEach(el => el.onclick = () => { state.selectedDate = today(); scheduleForm(); });
  document.querySelectorAll('[data-edit-schedule]').forEach(el => el.onclick = () => scheduleForm(data.schedules.find(item => item.id === el.dataset.editSchedule)));
  document.querySelectorAll('[data-toggle-schedule]').forEach(el => el.onclick = () => { const item = data.schedules.find(row => row.id === el.dataset.toggleSchedule); if (item.recurrence === 'daily') { item.completedDates ||= []; const date = el.dataset.occurrenceDate; item.completedDates = item.completedDates.includes(date) ? item.completedDates.filter(value => value !== date) : [...item.completedDates, date]; } else item.done = !item.done; save(); render(); });
  document.querySelector('#selectedDate')?.addEventListener('change', event => { state.selectedDate = event.target.value; renderCalendar(); });
  document.querySelectorAll('[data-date-step]').forEach(el => el.onclick = () => { const date = new Date(`${state.selectedDate}T12:00:00`); date.setDate(date.getDate() + Number(el.dataset.dateStep)); state.selectedDate = date.toISOString().slice(0, 10); renderCalendar(); });
  document.querySelectorAll('[data-add-habit]').forEach(el => el.onclick = () => habitForm());
  document.querySelectorAll('[data-edit-habit]').forEach(el => el.onclick = () => habitForm(data.habits.find(item => item.id === el.dataset.editHabit)));
  document.querySelectorAll('[data-log-habit]').forEach(el => el.onclick = () => { const habit = data.habits.find(item => item.id === el.dataset.logHabit); const key = `${today()}:${habit.id}`; const value = data.habitLogs[key] || 0; data.habitLogs[key] = value >= habit.target ? 0 : Math.min(habit.target, value + habit.step); save(); renderHabits(); });
  document.querySelectorAll('[data-focus-minute]').forEach(el => el.onclick = () => setFocus(Number(el.dataset.focusMinute)));
  document.querySelector('[data-custom-focus]')?.addEventListener('click', () => { modal('집중 시간 직접 설정', field('집중 시간(분)', 'minutes', state.focusDuration, 'number', 'min="1" max="720" required')); document.querySelector('#modalForm').onsubmit = event => { event.preventDefault(); setFocus(Number(new FormData(event.target).get('minutes'))); }; });
  document.querySelector('#focusToggle')?.addEventListener('click', startFocus);
  document.querySelector('#focusGoal')?.addEventListener('change', event => { state.focusGoalId = event.target.value; });
  document.querySelector('#focusReset')?.addEventListener('click', () => setFocus(state.focusDuration));
  document.querySelectorAll('[data-edit-limit]').forEach(el => el.onclick = () => appLimitForm(el.dataset.editLimit));
  document.querySelectorAll('[data-limit-mode]').forEach(el => el.onclick = () => { state.limitMode = el.dataset.limitMode; go('blocker'); });
  document.querySelectorAll('[data-add-app]').forEach(el => el.onclick = customAppForm);
  document.querySelectorAll('[data-block-app]').forEach(el => el.onclick = () => { const id = el.dataset.blockApp; const app = availableApps().find(row => row.id === id); const rules = state.limitMode === 'focus' ? data.focusBlockedApps : data.blockedApps; const rule = rules.find(item => item.id === id); if (rule) rule.enabled = !rule.enabled; else rules.push({ id, packageName: app?.packageName, enabled: true, dailyLimitMinutes: state.limitMode === 'focus' ? 0 : 30, days: [0,1,2,3,4,5,6], start: '00:00', end: '23:59' }); save(); renderBlocker(); });
  document.querySelectorAll('[data-add-alarm]').forEach(el => el.onclick = () => alarmForm());
  document.querySelectorAll('[data-edit-alarm]').forEach(el => el.onclick = () => alarmForm(data.alarms.find(item => item.id === el.dataset.editAlarm)));
  document.querySelectorAll('[data-toggle-alarm]').forEach(el => el.onclick = () => { const alarm = data.alarms.find(item => item.id === el.dataset.toggleAlarm); alarm.enabled = !alarm.enabled; save(); renderAlarms(); });
  document.querySelectorAll('[data-add-memo]').forEach(el => el.onclick = () => memoForm());
  document.querySelectorAll('[data-edit-memo]').forEach(el => el.onclick = () => memoForm(data.memos.find(item => item.id === el.dataset.editMemo)));
  document.querySelector('#memoSearch')?.addEventListener('input', event => { state.memoQuery = event.target.value; renderMemos(); document.querySelector('#memoSearch')?.focus(); });
  document.querySelector('[data-edit-profile]')?.addEventListener('click', profileForm);
  document.querySelector('[data-google-signout]')?.addEventListener('click', () => { window.google?.accounts?.id?.disableAutoSelect(); nativeBridge()?.signOutGoogle?.(); applyAccount(null); toast('게스트 데이터로 전환했어요.'); });
  document.querySelector('#appUpdate')?.addEventListener('click', () => { const bridge = nativeBridge(); if (!bridge?.requestAppUpdate) return toast('설치형 Android 앱에서 업데이트할 수 있어요.'); bridge.requestAppUpdate(); });
  document.querySelector('[data-request-notification]')?.addEventListener('click', async () => { const bridge = nativeBridge(); if (bridge?.requestPermission) return bridge.requestPermission('notification'); if (!('Notification' in window)) return toast('이 브라우저는 알림을 지원하지 않아요.'); await Notification.requestPermission(); renderPermissions(); });
  document.querySelectorAll('[data-native-permission]').forEach(el => el.onclick = () => { const bridge = nativeBridge(); if (!bridge?.requestPermission) return toast('설치형 Android 앱에서 설정할 수 있어요.'); bridge.requestPermission(el.dataset.nativePermission); });
  document.querySelectorAll('[data-setting]').forEach(el => el.onclick = () => preferenceForm(el.dataset.setting));
  document.querySelector('#exportData')?.addEventListener('click', () => { const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); link.download = `oneuldo-backup-${today()}.json`; link.click(); URL.revokeObjectURL(link.href); });
  document.querySelector('#importData')?.addEventListener('click', () => document.querySelector('#importFile').click());
  document.querySelector('#importFile')?.addEventListener('change', async event => { try { const restored = JSON.parse(await event.target.files[0].text()); if (!restored.profile || !Array.isArray(restored.goals)) throw new Error(); data = restored; save(); renderSettings(); toast('데이터를 복원했어요.'); } catch { toast('올바른 백업 파일이 아니에요.'); } });
  document.querySelector('#resetData')?.addEventListener('click', () => { if (confirm('모든 데이터를 초기화할까요? 이 작업은 되돌릴 수 없어요.')) { data = structuredClone(defaults); save(); renderSettings(); } });
}

const views = { home: renderHome, goals: renderGoals, calendar: renderCalendar, habits: renderHabits, focus: renderFocus, focusRecords: renderFocusRecords, blocker: renderBlocker, alarms: renderAlarms, memos: renderMemos, settings: renderSettings, permissions: renderPermissions };
function render() { (views[state.screen] || renderHome)(); }
render();
startWebAlarmMonitor();
syncNative();
loadGoogleIdentity();
