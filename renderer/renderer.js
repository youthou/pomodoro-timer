const CIRCUMFERENCE = 2 * Math.PI * 84;

const IS_DEBUG = new URLSearchParams(window.location.search).has('dev');

const WORK_SECONDS = IS_DEBUG ? 10 : 25 * 60;
const SHORT_BREAK_SECONDS = IS_DEBUG ? 5 : 5 * 60;
const LONG_BREAK_SECONDS = IS_DEBUG ? 8 : 15 * 60;
const POMODOROS_BEFORE_LONG_BREAK = IS_DEBUG ? 2 : 4;

const PHASE = { WORK: 'work', SHORT_BREAK: 'shortBreak', LONG_BREAK: 'longBreak' };
const STATE = { IDLE: 'idle', RUNNING: 'running', PAUSED: 'paused' };

const PHASE_LABEL = {
  [PHASE.WORK]: '专注',
  [PHASE.SHORT_BREAK]: '短休',
  [PHASE.LONG_BREAK]: '长休'
};

const PHASE_SECONDS = {
  [PHASE.WORK]: WORK_SECONDS,
  [PHASE.SHORT_BREAK]: SHORT_BREAK_SECONDS,
  [PHASE.LONG_BREAK]: LONG_BREAK_SECONDS
};

const TRAY_UPDATE_INTERVAL = 30; // 每 30 秒更新一次托盘 tooltip

const timeText       = document.getElementById('timeText');
const phaseLabel     = document.getElementById('phaseLabel');
const progressCircle = document.getElementById('progressCircle');
const btnStart       = document.getElementById('btnStart');
const btnPause       = document.getElementById('btnPause');
const btnReset       = document.getElementById('btnReset');
const chkAlwaysOnTop = document.getElementById('chkAlwaysOnTop');
const btnTheme       = document.getElementById('btnTheme');
const segments       = document.querySelectorAll('.segment');

let phase         = PHASE.WORK;
let state         = STATE.IDLE;
let remaining     = WORK_SECONDS;
let pomodoroCount = 0;
let timerId       = null;
let tickCount     = 0;

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function updateDisplay() {
  timeText.textContent = formatTime(remaining);
  const progress = 1 - remaining / PHASE_SECONDS[phase];
  progressCircle.style.strokeDashoffset = CIRCUMFERENCE * (1 - progress);
}

function updateTray() {
  window.pomodoro.updateTrayTooltip(
    `番茄钟 - ${PHASE_LABEL[phase]} ${formatTime(remaining)}`
  );
}

function updatePhaseUI() {
  const isWork = phase === PHASE.WORK;
  const isLong = phase === PHASE.LONG_BREAK;

  phaseLabel.textContent = PHASE_LABEL[phase];
  phaseLabel.classList.toggle('break', !isWork);
  phaseLabel.classList.toggle('long', isLong);
  progressCircle.classList.toggle('break', !isWork);
  progressCircle.classList.toggle('long', isLong);

  segments.forEach(seg => {
    seg.classList.toggle('active', seg.dataset.phase === phase);
  });

  progressCircle.style.strokeDashoffset = '0';
  timeText.textContent = formatTime(remaining);
}

function setButtons(running) {
  btnStart.disabled = running;
  btnPause.disabled = !running;
}

function tick() {
  // 窗口不可见时暂停计时（Page Visibility API）
  if (document.hidden) return;

  remaining--;
  if (remaining > 0) {
    updateDisplay();
    tickCount++;
    if (tickCount % TRAY_UPDATE_INTERVAL === 0) updateTray();
    return;
  }

  clearInterval(timerId);
  timerId = null;

  const workMinutes = WORK_SECONDS / 60;
  const shortBreakMinutes = SHORT_BREAK_SECONDS / 60;
  const longBreakMinutes = LONG_BREAK_SECONDS / 60;

  let title, body;

  if (phase === PHASE.WORK) {
    pomodoroCount++;
    if (pomodoroCount >= POMODOROS_BEFORE_LONG_BREAK) {
      phase = PHASE.LONG_BREAK;
      pomodoroCount = 0;
      title = '长休时间！';
      body = `已完成 ${POMODOROS_BEFORE_LONG_BREAK} 个番茄，休息 ${longBreakMinutes} 分钟吧。`;
    } else {
      phase = PHASE.SHORT_BREAK;
      title = '短休时间！';
      body = `已完成 ${pomodoroCount} 个番茄，休息 ${shortBreakMinutes} 分钟吧。`;
    }
  } else {
    const wasLong = phase === PHASE.LONG_BREAK;
    phase = PHASE.WORK;
    title = '开始专注！';
    body = wasLong
      ? `长休结束，继续专注 ${workMinutes} 分钟。`
      : `休息结束，继续专注 ${workMinutes} 分钟。`;
  }

  remaining = PHASE_SECONDS[phase];

  window.pomodoro.showNotification(title, body);
  updatePhaseUI();
  updateTray();

  state = STATE.RUNNING;
  setButtons(true);
  tickCount = 0;
  timerId = setInterval(tick, 1000);
}

function startTimer() {
  if (state === STATE.RUNNING) return;

  if (state === STATE.IDLE) {
    remaining = PHASE_SECONDS[phase];
    updateDisplay();
  }

  state = STATE.RUNNING;
  setButtons(true);
  tickCount = 0;
  updateTray();
  timerId = setInterval(tick, 1000);
}

function pauseTimer() {
  clearInterval(timerId);
  timerId = null;
  state = STATE.PAUSED;
  setButtons(false);
}

function resetTimer() {
  clearInterval(timerId);
  timerId = null;
  state = STATE.IDLE;
  phase = PHASE.WORK;
  pomodoroCount = 0;
  remaining = WORK_SECONDS;
  updatePhaseUI();
  setButtons(false);
}

function switchPhase(newPhase) {
  clearInterval(timerId);
  timerId = null;
  state = STATE.IDLE;
  phase = newPhase;
  remaining = PHASE_SECONDS[phase];
  updatePhaseUI();
  setButtons(false);
}

segments.forEach(seg => {
  seg.addEventListener('click', () => switchPhase(seg.dataset.phase));
});

btnStart.addEventListener('click', startTimer);
btnPause.addEventListener('click', pauseTimer);
btnReset.addEventListener('click', resetTimer);

document.getElementById('btnClose').addEventListener('click', () => {
  window.pomodoro.closeWindow();
});

chkAlwaysOnTop.addEventListener('change', () => {
  window.pomodoro.setAlwaysOnTop(chkAlwaysOnTop.checked);
});

btnTheme.addEventListener('click', () => {
  const isDark = document.body.classList.contains('dark');
  const nextTheme = isDark ? 'light' : 'dark';
  document.body.classList.remove('dark', 'light');
  document.body.classList.add(nextTheme);
  localStorage.setItem('pomodoro-theme', nextTheme);
});

const savedTheme = localStorage.getItem('pomodoro-theme') || 'dark';
document.body.classList.remove('dark', 'light');
document.body.classList.add(savedTheme);

window.pomodoro.getAlwaysOnTop().then(flag => { chkAlwaysOnTop.checked = flag; });
window.pomodoro.onSyncAlwaysOnTop((flag) => { chkAlwaysOnTop.checked = flag; });

updatePhaseUI();
