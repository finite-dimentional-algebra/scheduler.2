// PWA init
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(console.error);
  });
}

// Simple state
const state = {
  viewIndex: 0, // 0: chat, 1: calendar
  touchStartX: null,
  currentYear: null,
  currentMonth: null, // 0-11
  events: {} // { 'YYYY-MM-DD': ['event1','event2'] }
};

// ---- Utilities ----
const $ = (s) => document.querySelector(s);
const fmtDateKey = (y,m,d) => `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
const save = () => localStorage.setItem('pwa-events', JSON.stringify(state.events));
const load = () => { try { state.events = JSON.parse(localStorage.getItem('pwa-events')||'{}'); } catch { state.events = {}; } };

function setView(index) {
  state.viewIndex = index;
  const slider = $('#slider');
  slider.style.transform = `translateX(-${index*50}%)`;
  document.querySelectorAll('.dot').forEach((d,i)=>d.classList.toggle('active', i===index));
  // Header title & month nav
  $('#viewTitle').textContent = index === 0 ? 'チャット' : '予定表';
  $('#monthNav').classList.toggle('hidden', index !== 1);
}

function setupSwipe() {
  const slider = $('#slider');
  slider.addEventListener('touchstart', (e)=> { state.touchStartX = e.touches[0].clientX; }, {passive:true});
  slider.addEventListener('touchmove', ()=>{}, {passive:true});
  slider.addEventListener('touchend', (e)=> {
    if (state.touchStartX == null) return;
    const dx = e.changedTouches[0].clientX - state.touchStartX;
    const threshold = 50;
    if (dx < -threshold && state.viewIndex === 0) setView(1);
    if (dx > threshold && state.viewIndex === 1) setView(0);
    state.touchStartX = null;
  });
  document.querySelectorAll('.dot').forEach(dot => {
    dot.addEventListener('click', ()=> setView(Number(dot.dataset.index)));
  });
}

// ---- Chat ----
function renderMessages() {
  const container = $('#messages');
  const msgs = JSON.parse(localStorage.getItem('pwa-chat') || '[]');
  container.innerHTML = '';
  msgs.forEach(m => {
    const div = document.createElement('div');
    div.className = `bubble ${m.role}`;
    div.textContent = m.text;
    container.appendChild(div);
  });
  container.scrollTop = container.scrollHeight;
}

function pushMessage(role, text) {
  const msgs = JSON.parse(localStorage.getItem('pwa-chat') || '[]');
  msgs.push({ role, text, t: Date.now() });
  localStorage.setItem('pwa-chat', JSON.stringify(msgs));
  renderMessages();
}

function setupChat() {
  renderMessages();
  $('#chatForm').addEventListener('submit', (e)=>{
    e.preventDefault();
    const input = $('#chatInput');
    const text = input.value.trim();
    if (!text) return;
    pushMessage('user', text);
    input.value='';
    setTimeout(()=>{
      pushMessage('bot', 'メッセージを受け取りました。');
    }, 150);
  });
}

// ---- Calendar ----
const WEEKDAYS = ['日','月','火','水','木','金','土'];

function firstDayOfMonth(y,m){ return new Date(y,m,1).getDay(); }
function daysInMonth(y,m){ return new Date(y,m+1,0).getDate(); }

function renderCalendar() {
  const cal = $('#calendar');
  cal.innerHTML = '';

  // Header row: weekdays
  const grid = document.createElement('div');
  grid.className = 'calendar-grid';

  WEEKDAYS.forEach(w => {
    const el = document.createElement('div');
    el.className = 'weekday';
    el.textContent = w;
    grid.appendChild(el);
  });

  const y = state.currentYear;
  const m = state.currentMonth;
  const start = firstDayOfMonth(y,m);
  const total = daysInMonth(y,m);

  // Blank cells before first day
  for(let i=0;i<start;i++){
    const blank = document.createElement('div');
    grid.appendChild(blank);
  }

  const today = new Date();
  for(let d=1; d<=total; d++){
    const cell = document.createElement('div');
    cell.className = 'day';
    const key = fmtDateKey(y,m,d);
    if (today.getFullYear()===y && today.getMonth()===m && today.getDate()===d){
      cell.classList.add('today');
    }

    const num = document.createElement('div');
    num.className = 'date-num';
    num.textContent = d;
    cell.appendChild(num);

    const evWrap = document.createElement('div');
    evWrap.className = 'events';
    (state.events[key] || []).forEach(txt => {
      const pill = document.createElement('div');
      pill.className = 'event-pill';
      pill.textContent = txt;
      evWrap.appendChild(pill);
    });
    cell.appendChild(evWrap);

    cell.addEventListener('click', ()=> openEventDialog(key));
    grid.appendChild(cell);
  }

  // Month label
  $('#monthLabel').textContent = `${y}年 ${m+1}月`;

  cal.appendChild(grid);
}

function openEventDialog(key){
  const dlg = $('#eventDialog');
  const list = $('#eventList');
  list.innerHTML='';
  $('#dialogTitle').textContent = `予定：${key}`;

  const items = state.events[key] || [];
  items.forEach((txt, idx)=>{
    const row = document.createElement('div');
    row.className = 'event-row';
    const span = document.createElement('span');
    span.textContent = txt;
    const del = document.createElement('button');
    del.textContent = '削除';
    del.addEventListener('click', ()=>{
      (state.events[key]||[]).splice(idx,1);
      if (state.events[key].length === 0) delete state.events[key];
      save();
      openEventDialog(key); // rerender
      renderCalendar();
    });
    row.appendChild(span);
    row.appendChild(del);
    list.appendChild(row);
  });

  $('#addEventBtn').onclick = ()=>{
    const v = $('#eventText').value.trim();
    if (!v) return;
    state.events[key] = state.events[key] || [];
    state.events[key].push(v);
    $('#eventText').value='';
    save();
    openEventDialog(key);
    renderCalendar();
  };

  dlg.showModal();
}

function setupCalendar(){
  load();
  const now = new Date();
  state.currentYear = now.getFullYear();
  state.currentMonth = now.getMonth();
  $('#prevMonthBtn').addEventListener('click', ()=>{
    state.currentMonth--;
    if (state.currentMonth < 0){ state.currentMonth = 11; state.currentYear--; }
    renderCalendar();
  });
  $('#nextMonthBtn').addEventListener('click', ()=>{
    state.currentMonth++;
    if (state.currentMonth > 11){ state.currentMonth = 0; state.currentYear++; }
    renderCalendar();
  });
  renderCalendar();
}

// Init
window.addEventListener('DOMContentLoaded', ()=>{
  setupSwipe();
  setupChat();
  setupCalendar();
  setView(0);
});
