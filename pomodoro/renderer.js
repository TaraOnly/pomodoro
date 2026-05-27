// 番茄钟核心逻辑
const CIRCUMFERENCE = 2 * Math.PI * 85; // ~534.07

const state = {
  mode: 'work',
  duration: 25 * 60,
  remaining: 25 * 60,
  total: 25 * 60,
  running: false,
  intervalId: null,
  pomodorosToday: 0,
  round: 1
};

const $ring = document.getElementById('ring-progress');
const $display = document.getElementById('timer-display');
const $btnStart = document.getElementById('btn-start');
const $statToday = document.getElementById('stat-today');
const $statRound = document.getElementById('stat-round');

$ring.style.strokeDasharray = CIRCUMFERENCE;
$ring.style.strokeDashoffset = '0';

// 请求通知权限
function requestNotification() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

function sendNotification(title, body) {
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification(title, { body, silent: false, icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y="80" font-size="80">🍅</text></svg>' });
  }
}

// === 音效（Web Audio API）===
function playAlarm() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [880, 1108, 880, 1108, 1318].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.2);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.2 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.2);
      osc.stop(ctx.currentTime + i * 0.2 + 0.25);
    });
  } catch (_) {}
}

function playClick() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 660;
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.06);
  } catch (_) {}
}

// === 计时器 ===
function setRingOffset(ratio) {
  $ring.style.strokeDashoffset = CIRCUMFERENCE * (1 - ratio);
}

function pad(n) { return String(n).padStart(2, '0'); }

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${pad(m)}:${pad(s)}`;
}

function updateDisplay() {
  $display.textContent = formatTime(state.remaining);
  setRingOffset(state.remaining / state.total);
  document.title = `${formatTime(state.remaining)} - 番茄钟`;
}

function tick() {
  if (state.remaining <= 0) return;
  state.remaining--;
  updateDisplay();
  if (state.remaining <= 0) finish();
}

function finish() {
  clearInterval(state.intervalId);
  state.running = false;
  $btnStart.textContent = '开始';
  $display.classList.add('completed');
  setTimeout(() => $display.classList.remove('completed'), 500);

  playAlarm();

  if (state.mode === 'work') {
    state.pomodorosToday++;
    $statToday.textContent = state.pomodorosToday;
    $statRound.textContent = state.round + 1;
    sendNotification('番茄钟', '工作时间结束！休息一下吧 🍅');
    localStorage.setItem('pomodoro_' + new Date().toDateString(), state.pomodorosToday);

    state.round % 4 === 0 ? switchMode('longBreak') : switchMode('shortBreak');
  } else {
    state.round++;
    $statRound.textContent = state.round;
    sendNotification('番茄钟', '休息结束！开始新的番茄吧 💪');
    switchMode('work');
  }
}

function switchMode(mode) {
  state.mode = mode;
  const btn = document.querySelector(`[data-mode="${mode}"]`);
  if (btn) {
    state.duration = parseInt(btn.dataset.duration) * 60;
  }
  state.remaining = state.duration;
  state.total = state.duration;
  state.running = false;
  clearInterval(state.intervalId);
  $btnStart.textContent = '开始';

  document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');

  if (mode === 'work') {
    $ring.style.stroke = '#ff6b6b';
    $btnStart.style.background = 'linear-gradient(135deg, #ff6b6b, #ee5a24)';
  } else {
    $ring.style.stroke = '#4ecdc4';
    $btnStart.style.background = 'linear-gradient(135deg, #4ecdc4, #2ecc71)';
  }

  updateDisplay();
}

function startPause() {
  requestNotification();
  if (state.running) {
    state.running = false;
    clearInterval(state.intervalId);
    $btnStart.textContent = '继续';
  } else {
    state.running = true;
    state.intervalId = setInterval(tick, 1000);
    $btnStart.textContent = '暂停';
  }
  playClick();
}

function reset() {
  state.running = false;
  clearInterval(state.intervalId);
  state.remaining = state.duration;
  state.total = state.duration;
  $btnStart.textContent = '开始';
  updateDisplay();
  playClick();
}

// === 事件绑定 ===
$btnStart.addEventListener('click', startPause);
document.getElementById('btn-reset').addEventListener('click', reset);

document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    if (state.running) {
      clearInterval(state.intervalId);
      state.running = false;
    }
    switchMode(btn.dataset.mode);
    playClick();
  });
});

// 键盘快捷键
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    startPause();
  } else if (e.code === 'KeyR') {
    e.preventDefault();
    reset();
  }
});

// 初始化
updateDisplay();

// 加载今日番茄数
const today = new Date().toDateString();
const saved = localStorage.getItem('pomodoro_' + today);
if (saved) {
  state.pomodorosToday = parseInt(saved);
  $statToday.textContent = state.pomodorosToday;
}
