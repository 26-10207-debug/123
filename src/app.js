const goals = [
  { title: '매일 30분 독서하기', category: '성장', progress: 72, streak: 12, color: '#7c6cf2' },
  { title: '주 3회 운동하기', category: '건강', progress: 45, streak: 5, color: '#ff8c69' },
  { title: '토익 단어 1,000개', category: '공부', progress: 61, streak: 8, color: '#4bb7a5' }
];
const schedule = [
  { time: '09:00', title: '영어 단어 복습', meta: '공부 · 40분', color: '#7c6cf2', done: true },
  { time: '11:30', title: '프로젝트 회의', meta: '일정 · 온라인', color: '#4bb7a5' },
  { time: '15:00', title: '집중 공부 세션', meta: '공부 · 90분', color: '#ffb648' },
  { time: '19:30', title: '저녁 러닝', meta: '건강 · 30분', color: '#ff8c69' }
];
const memos = [
  { title: '이번 주에 기억할 것', text: '완벽하게 하려 하지 말고, 매일 조금씩 이어가기.', date: '오늘', color: '#fff3c7' },
  { title: '읽고 싶은 책', text: '몰입의 즐거움 · 아주 작은 습관의 힘', date: '8월 7일', color: '#e5f4ef' }
];
const habits = [
  { id: 'water', icon: '◌', title: '물 8잔 마시기', target: 8, unit: '잔', value: 6, color: '#4f9ee8' },
  { id: 'walk', icon: '♧', title: '하루 8,000보 걷기', target: 8000, unit: '보', value: 6240, color: '#4bb7a5' },
  { id: 'stretch', icon: '◇', title: '저녁 스트레칭', target: 1, unit: '회', value: 0, color: '#ff8c69' }
];

const saved = JSON.parse(localStorage.getItem('oneuldo-state') || '{}');
let state = { screen: 'home', focusMinutes: 25, running: false, remaining: 1500, timer: null, blocked: new Set(saved.blocked || ['instagram', 'youtube']), alarmOn: saved.alarmOn ?? true, habitValues: saved.habitValues || {} };
const root = document.querySelector('#root');
const icons = { home: '⌂', goals: '◎', focus: '◉', alarms: '♢', settings: '⚙' };

function persist() { localStorage.setItem('oneuldo-state', JSON.stringify({ blocked: [...state.blocked], alarmOn: state.alarmOn, habitValues: state.habitValues })); }
function go(screen) { state.screen = screen; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
function header(title, eyebrow, action = '') { return `<header class="page-header"><div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1></div>${action}</header>`; }
function shell(content) {
  const nav = [['home', '홈'], ['goals', '목표'], ['focus', '집중'], ['alarms', '알람'], ['settings', '설정']];
  root.innerHTML = `<div class="app-shell"><main>${content}</main><nav class="bottom-nav" aria-label="주요 메뉴">${nav.map(([id, label]) => `<button class="${state.screen === id ? 'active' : ''}" data-go="${id}" aria-label="${label}"><span>${icons[id]}</span>${label}</button>`).join('')}</nav></div>`;
  bind();
}
function progressRing(value) { return `<div class="progress-ring" style="--value:${value * 3.6}deg"><div><strong>${value}%</strong><small>오늘 달성</small></div></div>`; }
function timeline(items = schedule) { return `<div class="timeline">${items.map(item => `<article class="schedule-item ${item.done ? 'done' : ''}"><time>${item.time}</time><i style="--dot:${item.color}"></i><div><strong>${item.title}</strong><small>${item.meta}</small></div><button aria-label="완료 표시">${item.done ? '✓' : '○'}</button></article>`).join('')}</div>`; }

function renderHome() {
  shell(`${header('좋은 아침이에요, 지민님', '8월 8일 토요일', '<button class="avatar" aria-label="프로필">JM</button>')}
    <section class="summary-card">${progressRing(68)}<div><span class="pill light">12일째 연속 기록</span><h2>오늘도 잘하고 있어요!</h2><p>할 일 6개 중 4개를 완료했어요.<br>조금만 더 힘내볼까요?</p></div></section>
    <section><div class="section-title"><h2>오늘의 일정</h2><button data-go="calendar">전체보기</button></div>${timeline(schedule.slice(0, 3))}</section>
    <section><div class="section-title"><h2>빠른 실행</h2></div><div class="quick-grid"><button data-go="focus"><b class="quick-icon purple">◉</b><span>공부 모드</span><small>25분 집중</small></button><button data-go="blocker"><b class="quick-icon coral">⊘</b><span>앱 차단</span><small>${state.blocked.size}개 차단 중</small></button><button data-go="memos"><b class="quick-icon mint">▤</b><span>메모</span><small>빠른 기록</small></button><button data-go="habits"><b class="quick-icon yellow">↻</b><span>습관</span><small>오늘 3개</small></button></div></section>
    <blockquote>“작은 진전도 진전이에요.”<cite>오늘의 한마디</cite></blockquote>`);
}
function renderGoals() {
  shell(`${header('나의 목표', '꾸준함이 변화를 만들어요', '<button class="round add-goal">＋</button>')}<div class="filter-row"><button class="selected">전체</button><button>성장</button><button>건강</button><button>공부</button></div><section class="goal-list">${goals.map(goal => `<article class="goal-card"><div class="goal-top"><span class="goal-icon" style="--goal:${goal.color}">◎</span><div><span class="pill">${goal.category}</span><h2>${goal.title}</h2><small>🔥 ${goal.streak}일 연속 실천 중</small></div><button>•••</button></div><div class="bar"><i style="width:${goal.progress}%;background:${goal.color}"></i></div><div class="goal-stats"><span>이번 달 진행률</span><strong>${goal.progress}%</strong></div></article>`).join('')}</section><button class="primary floating add-goal">＋ 새 목표 만들기</button>`);
}
function renderCalendar() {
  shell(`${header('오늘의 일정', '8월 8일 토요일', '<button class="round">＋</button>')}<div class="week">${['월|3', '화|4', '수|5', '목|6', '금|7', '토|8', '일|9'].map((d, i) => { const [day, date] = d.split('|'); return `<button class="${i === 5 ? 'today' : ''}"><small>${day}</small><b>${date}</b></button>`; }).join('')}</div>${timeline()}`);
}
function renderHabits() {
  const valueOf = habit => state.habitValues[habit.id] ?? habit.value;
  const completed = habits.filter(habit => valueOf(habit) >= habit.target).length;
  shell(`${header('습관 체크', '작은 반복이 큰 변화를 만들어요', '<button class="round add-habit">＋</button>')}
    <section class="habit-summary"><div><strong>${completed}<small> / ${habits.length}</small></strong><span>오늘 완료한 습관</span></div><div class="habit-week">${['월', '화', '수', '목', '금', '토', '일'].map((day, index) => `<span class="${index < 5 ? 'checked' : index === 5 ? 'today' : ''}"><i>${index < 5 ? '✓' : index === 5 ? completed : '·'}</i><small>${day}</small></span>`).join('')}</div></section>
    <section class="habit-list">${habits.map(habit => { const value = valueOf(habit); const percent = Math.min(100, Math.round(value / habit.target * 100)); return `<article><span class="habit-icon" style="--habit:${habit.color}">${habit.icon}</span><div><h2>${habit.title}</h2><p><b>${value.toLocaleString('ko-KR')}</b> / ${habit.target.toLocaleString('ko-KR')}${habit.unit}</p><div class="bar"><i style="width:${percent}%;background:${habit.color}"></i></div></div><button class="habit-plus ${percent === 100 ? 'complete' : ''}" data-habit="${habit.id}" aria-label="${habit.title} 기록">${percent === 100 ? '✓' : '＋'}</button></article>`; }).join('')}</section>
    <button class="primary floating add-habit">＋ 새 습관 만들기</button>`);
}
function formatTime(seconds) { return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`; }
function renderFocus() {
  shell(`${header('공부 모드', '방해 없이 온전히 집중해요')}<section class="focus-card"><span class="pill light">오늘의 세 번째 세션</span><div class="timer-ring"><div><strong id="timerValue">${formatTime(state.remaining)}</strong><small>집중 시간</small></div></div><h2>${state.running ? '지금, 한 가지에만 집중해요' : '집중할 준비가 되었나요?'}</h2><p>알림과 선택한 앱이 자동으로 차단됩니다.</p><button class="focus-start" id="focusToggle">${state.running ? 'Ⅱ 잠시 멈추기' : '▶ 집중 시작'}</button></section><div class="duration-row">${[25, 45, 60].map(m => `<button class="${state.focusMinutes === m ? 'selected' : ''}" data-minutes="${m}">${m}분</button>`).join('')}</div><section class="stats-card"><div><strong>2시간 35분</strong><small>오늘 집중</small></div><div><strong>6회</strong><small>완료 세션</small></div><div><strong>92%</strong><small>집중도</small></div></section><button class="block-link" data-go="blocker">⊘ 차단할 앱 관리하기 <span>›</span></button>`);
}
function renderBlocker() {
  const apps = [['instagram', '◎', 'Instagram', '하루 평균 52분'], ['youtube', '▶', 'YouTube', '하루 평균 38분'], ['messages', '✉', '메시지', '항상 허용'], ['browser', '⌁', '웹 브라우저', '하루 평균 24분']];
  shell(`${header('앱 차단', '집중을 방해하는 앱을 잠시 멀리해요')}<section class="block-summary"><b>⊘</b><div><h2>${state.blocked.size}개 앱 차단 중</h2><p>공부 모드가 시작되면 자동 차단돼요.</p></div></section><h2 class="list-heading">차단 앱 선택</h2><section class="settings-list">${apps.map(([id, icon, name, sub]) => `<div><span class="app-icon">${icon}</span><p><strong>${name}</strong><small>${sub}</small></p><button class="toggle ${state.blocked.has(id) ? 'on' : ''}" data-block="${id}" aria-label="${name} 차단 전환"><i></i></button></div>`).join('')}</section><p class="notice">집중 중에도 전화와 긴급 알림은 받을 수 있어요.</p>`);
}
function renderAlarms() {
  shell(`${header('알람', '좋은 습관을 잊지 않도록', '<button class="round">＋</button>')}<section class="next-alarm"><small>다음 알람</small><strong>06:30</strong><p>내일 아침 · 기상 및 스트레칭</p></section><h2 class="list-heading">나의 알람</h2><section class="settings-list alarms"><div><time>06:30</time><p><strong>기상 및 스트레칭</strong><small>월 화 수 목 금</small></p><button class="toggle ${state.alarmOn ? 'on' : ''}" id="alarmToggle"><i></i></button></div><div><time>21:00</time><p><strong>오늘 하루 돌아보기</strong><small>매일 · 메모 작성</small></p><button class="toggle on"><i></i></button></div><div><time>23:00</time><p><strong>취침 준비</strong><small>일 월 화 수 목</small></p><button class="toggle"><i></i></button></div></section>`);
}
function renderMemos() {
  shell(`${header('메모', '생각을 가볍게 기록해요', '<button class="round add-memo">＋</button>')}<label class="search">⌕<input placeholder="메모 검색"></label><section class="memo-grid">${memos.map(memo => `<article style="--paper:${memo.color}"><small>${memo.date}</small><h2>${memo.title}</h2><p>${memo.text}</p><button>•••</button></article>`).join('')}<button class="new-memo add-memo">＋<span>새 메모</span></button></section>`);
}
function renderSettings() {
  shell(`${header('설정', '나에게 맞게 관리해요')}<section class="profile-card"><div class="avatar">JM</div><div><h2>김지민</h2><p>jimin@example.com</p></div><button>›</button></section>${[['계정', ['프로필 관리', '데이터 백업']], ['앱 설정', ['알림 설정', '화면 및 테마', '집중 모드 설정']], ['지원', ['도움말', '개인정보 처리방침', '앱 정보 1.0.0']]].map(([title, rows]) => `<h2 class="setting-title">${title}</h2><section class="plain-list">${rows.map(row => `<button><span>${row}</span><b>›</b></button>`).join('')}</section>`).join('')}<p class="version">오늘도 · 매일 더 나은 나를 만나요.</p>`);
}
function toast(message) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = message; document.querySelector('.app-shell').append(el); setTimeout(() => el.remove(), 1800); }
function bind() {
  document.querySelectorAll('[data-go]').forEach(el => el.onclick = () => go(el.dataset.go));
  document.querySelectorAll('[data-minutes]').forEach(el => el.onclick = () => { state.focusMinutes = Number(el.dataset.minutes); state.remaining = state.focusMinutes * 60; state.running = false; clearInterval(state.timer); renderFocus(); });
  document.querySelector('#focusToggle')?.addEventListener('click', () => { state.running = !state.running; clearInterval(state.timer); if (state.running) state.timer = setInterval(() => { state.remaining = Math.max(0, state.remaining - 1); const value = document.querySelector('#timerValue'); if (value) value.textContent = formatTime(state.remaining); if (!state.remaining) { clearInterval(state.timer); state.running = false; toast('집중 세션을 완료했어요!'); } }, 1000); renderFocus(); });
  document.querySelectorAll('[data-block]').forEach(el => el.onclick = () => { const id = el.dataset.block; state.blocked.has(id) ? state.blocked.delete(id) : state.blocked.add(id); persist(); renderBlocker(); });
  document.querySelector('#alarmToggle')?.addEventListener('click', () => { state.alarmOn = !state.alarmOn; persist(); renderAlarms(); });
  document.querySelectorAll('[data-habit]').forEach(el => el.onclick = () => { const habit = habits.find(item => item.id === el.dataset.habit); const current = state.habitValues[habit.id] ?? habit.value; state.habitValues[habit.id] = current >= habit.target ? 0 : Math.min(habit.target, current + (habit.target > 10 ? 1000 : 1)); persist(); renderHabits(); });
  document.querySelectorAll('.add-goal').forEach(el => el.onclick = () => toast('새 목표 작성 화면을 준비했어요.'));
  document.querySelectorAll('.add-memo').forEach(el => el.onclick = () => toast('새 메모를 바로 작성해 보세요.'));
  document.querySelectorAll('.add-habit').forEach(el => el.onclick = () => toast('새 습관을 추가할 수 있어요.'));
}
const views = { home: renderHome, goals: renderGoals, calendar: renderCalendar, habits: renderHabits, focus: renderFocus, blocker: renderBlocker, alarms: renderAlarms, memos: renderMemos, settings: renderSettings };
function render() { (views[state.screen] || renderHome)(); }
render();
