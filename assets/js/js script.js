// ==================== AUDIO (WEB AUDIO API) ====================
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
function playTone({ freq, start = 0, dur = 0.18, type = 'sine', gain = 0.18, slideTo }) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t + dur);
  g.gain.setValueAtTime(1e-4, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(1e-4, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}
const sfx = {
  click: () => playTone({ freq: 620, dur: 0.07, type: 'square', gain: 0.09 }),
  step: () => {
    playTone({ freq: 520, dur: 0.1, type: 'triangle', gain: 0.12 });
    playTone({ freq: 780, start: 0.09, dur: 0.12, type: 'triangle', gain: 0.12 });
  },
  tick: () => playTone({ freq: 1200, dur: 0.03, type: 'square', gain: 0.05 }),
  error: () => {
    playTone({ freq: 300, dur: 0.22, type: 'sawtooth', gain: 0.16, slideTo: 140 });
    playTone({ freq: 180, start: 0.2, dur: 0.35, type: 'sawtooth', gain: 0.14, slideTo: 90 });
  },
  success: () => [523.25, 659.25, 783.99].forEach((f, i) => playTone({ freq: f, start: i * 0.1, dur: 0.22, type: 'triangle', gain: 0.16 })),
  celebrate: () => [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => playTone({ freq: f, start: i * 0.12, dur: 0.3, type: 'triangle', gain: 0.18 })),
  whatsapp: () => {
    playTone({ freq: 880, dur: 0.1, type: 'sine', gain: 0.16 });
    playTone({ freq: 1174.7, start: 0.1, dur: 0.18, type: 'sine', gain: 0.16 });
  }
};

// ==================== STATE & PERSISTENCE ====================
const STORAGE_KEY = 'telepremio_state_v2';
const state = {
  nome: '', celular: '', idade: '', provincia: '',
  currentScreen: 'cadastro',
  attempt: 1, guess: '', drawnNumber: null,
  paymentMethod: 'emola',
  premioPhone: '', premioProvince: '',
  vslActivated: false, vslSoundOn: false, vslUnlocked: false, vslRemaining: 162, dataConfirmed: false,
  drawingInterval: null, drawingTimeout: null, vslCountdown: null,
};

function saveState() {
  try {
    const data = {
      nome: state.nome,
      celular: state.celular,
      idade: state.idade,
      provincia: state.provincia,
      currentScreen: state.currentScreen === 'drawing' ? 'sorteio-input' : state.currentScreen,
      attempt: state.attempt,
      guess: state.guess,
      drawnNumber: state.drawnNumber,
      paymentMethod: state.paymentMethod,
      premioPhone: state.premioPhone,
      premioProvince: state.premioProvince,
      vslUnlocked: state.vslUnlocked,
      vslRemaining: state.vslRemaining,
      dataConfirmed: state.dataConfirmed,
    };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {}
}

// ==================== STEP ICONS ====================
const checkSVG = `<svg width="20" height="20" fill="none" stroke="white" stroke-width="2.5" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>`;

// ==================== STEPS RENDER ====================
const STEPS = ['Cadastro', 'Sorteio', 'Dados', 'VSL + WhatsApp'];
function getStepIndex(screen) {
  if (screen === 'cadastro') return 1;
  if (['intro','sorteio-input','drawing','win','loss'].includes(screen)) return 2;
  if (screen === 'dados-premio') return 3;
  if (screen === 'premio') return 4;
  return 1;
}
function renderSteps() {
  const current = getStepIndex(state.currentScreen);
  const track = document.getElementById('steps-track');
  if (!track) return;
  track.innerHTML = '';
  STEPS.forEach((label, idx) => {
    const step = idx + 1;
    const done = step < current, active = step === current;
    const cls = done ? 'done' : active ? 'active' : 'pending';
    const item = document.createElement('div');
    item.className = 'step-item';
    item.innerHTML = `
      <div class="step-col">
        <div class="step-circle ${cls}">${done ? checkSVG : step}</div>
        <div class="step-label ${cls}">${label}</div>
      </div>
      ${idx < STEPS.length - 1 ? `<div class="step-connector ${done ? 'done' : 'pending'}"></div>` : ''}`;
    track.appendChild(item);
  });
}

// ==================== SCREEN MANAGEMENT ====================
const ALL_SCREENS = ['cadastro','intro','sorteio-input','drawing','win','loss','dados-premio','premio'];
function showScreen(id, shouldScroll = true) {
  ALL_SCREENS.forEach(s => {
    const el = document.getElementById('screen-' + s);
    if (el) el.classList.remove('active');
  });
  const target = document.getElementById('screen-' + id);
  if (target) target.classList.add('active');
  const footer = document.getElementById('main-footer');
  if (footer) footer.style.display = id === 'premio' ? 'none' : '';
  state.currentScreen = id;
  saveState();
  renderSteps();
  if (id === 'premio') {
    loadVturbPlayer();
    startVslCountdown();
  }
  if (shouldScroll) window.scrollTo({ top: 0, behavior: 'smooth' });
}
window.goTo = showScreen;

// ==================== LOADING ====================
function showLoading(title, sub, cb) {
  const overlay = document.getElementById('loading-overlay');
  document.getElementById('loading-title').textContent = title;
  document.getElementById('loading-sub').textContent = sub;
  document.getElementById('loading-bar').style.width = '0%';
  document.getElementById('loading-pct').textContent = '0%';
  overlay.classList.remove('hidden');
  let pct = 0;
  const iv = setInterval(() => {
    pct += 8 + Math.random() * 14;
    if (pct >= 100) {
      pct = 100;
      document.getElementById('loading-bar').style.width = '100%';
      document.getElementById('loading-pct').textContent = '100%';
      clearInterval(iv);
      setTimeout(() => { overlay.classList.add('hidden'); cb(); }, 400);
    } else {
      document.getElementById('loading-bar').style.width = pct + '%';
      document.getElementById('loading-pct').textContent = Math.round(pct) + '%';
    }
  }, 180);
}

// ==================== CADASTRO ====================
function validateCadastro() {
  const nome = document.getElementById('inp-nome').value.trim();
  const cel  = document.getElementById('inp-celular').value;
  const idade = parseInt(document.getElementById('inp-idade').value || '0', 10);
  const prov  = document.getElementById('sel-provincia').value;
  return nome.length > 2 && cel.replace(/\D/g,'').length >= 8 && idade >= 18 && prov !== '';
}
function setupCadastroListeners() {
  ['inp-nome','inp-celular','inp-idade','sel-provincia'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input',  () => document.getElementById('btn-cadastro').disabled = !validateCadastro());
    el.addEventListener('change', () => document.getElementById('btn-cadastro').disabled = !validateCadastro());
  });
  document.getElementById('inp-celular')?.addEventListener('input', e => {
    e.target.value = e.target.value.replace(/[^\d ]/g, '');
  });
}
window.onCadastroSubmit = function() {
  if (!validateCadastro()) return;
  state.nome     = document.getElementById('inp-nome').value.trim();
  state.celular  = document.getElementById('inp-celular').value;
  state.idade    = document.getElementById('inp-idade').value;
  state.provincia = document.getElementById('sel-provincia').value;
  sfx.step();
  showLoading('Confirmando cadastro...', 'Estamos a preparar o seu sorteio', () => showScreen('intro'));
};

// ==================== SORTEIO INPUT ====================
function updateAttemptsUI() {
  const remaining = 3 - (state.attempt - 1);
  const lbl = document.getElementById('attempts-label');
  const cnt = document.getElementById('attempts-count');
  const mini = document.getElementById('attempt-label-mini');
  if (lbl)  lbl.textContent  = `Você tem apenas ${remaining} tentativa${remaining > 1 ? 's' : ''}!`;
  if (cnt)  cnt.textContent  = remaining;
  if (mini) mini.textContent = `Tentativa ${state.attempt} de 3`;
}
window.onNumeroInput = function() {
  const el = document.getElementById('inp-numero');
  el.value = el.value.replace(/\D/g,'').slice(0,4);
  state.guess = el.value;
  const valid = /^\d+$/.test(state.guess) && +state.guess >= 1 && +state.guess <= 1000;
  document.getElementById('btn-sortear').disabled = !valid;
};
window.onSortear = function() {
  if (!state.guess || +state.guess < 1 || +state.guess > 1000) return;
  sfx.click();
  showScreen('drawing');
  startDrawing();
};
function startDrawing() {
  document.getElementById('draw-your-num').textContent = state.guess;
  document.getElementById('draw-attempt').textContent  = `${state.attempt}/3`;
  let spinVal = 0;
  state.drawingInterval = setInterval(() => {
    spinVal = Math.floor(Math.random() * 1000) + 1;
    document.getElementById('spin-display').textContent = spinVal;
    sfx.tick();
  }, 80);
  const forceWin = state.attempt >= 3;
  state.drawingTimeout = setTimeout(() => {
    clearInterval(state.drawingInterval);
    const drawn = forceWin ? parseInt(state.guess, 10) : Math.floor(Math.random() * 1000) + 1;
    state.drawnNumber = drawn;
    document.getElementById('spin-display').textContent = drawn;
    setTimeout(() => {
      const won = drawn === parseInt(state.guess, 10);
      if (won) {
        sfx.celebrate();
        document.getElementById('win-drawn').textContent = drawn;
        document.getElementById('win-guess').textContent = state.guess;
        showScreen('win');
      } else {
        sfx.error();
        document.getElementById('loss-drawn').textContent = drawn;
        document.getElementById('loss-guess').textContent = state.guess;
        const rem = 3 - state.attempt;
        document.getElementById('loss-remaining').textContent =
          `${rem} tentativa${rem === 1 ? '' : 's'} restante${rem === 1 ? '' : 's'}`;
        showScreen('loss');
      }
    }, 600);
  }, 3200);
}
window.onRetry = function() {
  state.attempt++;
  state.guess = '';
  state.drawnNumber = null;
  document.getElementById('inp-numero').value = '';
  document.getElementById('btn-sortear').disabled = true;
  updateAttemptsUI();
  showScreen('sorteio-input');
};

// ==================== DADOS ====================
window.onDadosInput = function() {
  const phone = document.getElementById('inp-numero-premio').value.replace(/\D/g,'');
  const prov  = document.getElementById('sel-provincia-premio').value;
  state.premioPhone   = phone;
  state.premioProvince = prov;
  document.getElementById('btn-continuar').disabled = !(phone.length >= 9 && prov !== '');
};
function setupDadosListeners() {
  document.getElementById('inp-numero-premio')?.addEventListener('input', e => {
    e.target.value = e.target.value.replace(/[^\d ]/g,'').slice(0,12);
  });
}
window.onDadosContinue = function() {
  sfx.step();
  showLoading('Confirmando seus dados...', 'A preparar as instruções do seu prêmio', () => {
    document.getElementById('vsl-nome').value  = state.nome;
    document.getElementById('vsl-phone').value = state.premioPhone;
    showScreen('premio');
  });
};

// ==================== VSL ====================
let vturbLoaded = false;
function loadVturbPlayer() {
  if (vturbLoaded) return;
  vturbLoaded = true;
  const s = document.createElement('script');
  s.src = 'https://scripts.converteai.net/b84a3569-ff0c-4d02-84fd-238d1b43388e/players/6b085afffce408bc4f68c942/v4/player.js';
  s.async = true;
  s.onload = () => {
    const playerEl = document.getElementById('vid-6b085afffce408bc4f68c942');
    if (playerEl && !state.vslActivated) {
      playerEl.addEventListener('player:ready', () => {
        try {
          if (typeof playerEl.mute === 'function') playerEl.mute();
        } catch (e) {}
      });
    }
  };
  document.head.appendChild(s);
}
function formatTimer(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`;
}
function startVslCountdown() {
  if (state.vslUnlocked) {
    unlockActivation();
    return;
  }
  if (state.vslCountdown) return;
  let remaining = typeof state.vslRemaining === 'number' && state.vslRemaining > 0 ? state.vslRemaining : 162;
  const timerEl = document.getElementById('unlock-timer');
  if (timerEl) timerEl.textContent = `Liberação em ${formatTimer(remaining)}`;
  state.vslCountdown = setInterval(() => {
    remaining--;
    state.vslRemaining = remaining;
    saveState();
    if (remaining <= 0) {
      clearInterval(state.vslCountdown);
      state.vslCountdown = null;
      unlockActivation();
    } else if (timerEl) {
      timerEl.textContent = `Liberação em ${formatTimer(remaining)}`;
    }
  }, 1000);
}
function getVturbInstance() {
  const el = document.getElementById('vid-6b085afffce408bc4f68c942');
  if (el && (typeof el.mute === 'function' || typeof el.unmute === 'function')) return el;
  if (window.smartplayer && Array.isArray(window.smartplayer.instances) && window.smartplayer.instances[0]) {
    return window.smartplayer.instances[0];
  }
  return el;
}
function updateSoundButtonUI(isSoundOn) {
  const btn = document.getElementById('btn-toggle-sound');
  const lbl = document.getElementById('btn-sound-label');
  if (!btn || !lbl) return;
  if (isSoundOn) {
    lbl.textContent = 'DESATIVAR SOM';
    btn.style.background = '#0d1b2a';
  } else {
    lbl.textContent = state.vslActivated ? 'ATIVAR SOM' : 'ATIVAR SOM E INICIAR O VÍDEO';
    btn.style.background = '#00994d';
  }
}
window.toggleVideoSound = function() {
  sfx.click();
  const player = getVturbInstance();
  const turningOn = !state.vslSoundOn;
  state.vslSoundOn = turningOn;
  state.vslActivated = true;
  try {
    if (player) {
      if (turningOn) {
        if (typeof player.unmute === 'function') player.unmute();
        if (typeof player.play === 'function') player.play();
        if (player.video) { player.video.muted = false; player.video.play?.(); }
      } else {
        if (typeof player.mute === 'function') player.mute();
        if (player.video) { player.video.muted = true; }
      }
    }
  } catch (e) {}
  updateSoundButtonUI(turningOn);
  startVslCountdown();
};
window.activateVideo = window.toggleVideoSound;
function unlockActivation() {
  state.vslUnlocked = true;
  saveState();
  document.getElementById('unlock-pending').classList.add('hidden');
  document.getElementById('activation-form').classList.remove('hidden');
  if (state.nome && !document.getElementById('vsl-nome').value) document.getElementById('vsl-nome').value = state.nome;
  if (state.premioPhone && !document.getElementById('vsl-phone').value) document.getElementById('vsl-phone').value = state.premioPhone;
  onVslInput();
}
window.selectMethod = function(method) {
  state.paymentMethod = method;
  document.getElementById('btn-mpesa').classList.toggle('selected', method === 'mpesa');
  document.getElementById('btn-emola').classList.toggle('selected', method === 'emola');
  document.getElementById('vsl-method-label').textContent = `Número ${method === 'mpesa' ? 'M-Pesa' : 'E-Mola'}`;
  onVslInput();
};
window.onVslInput = function() {
  const nome  = document.getElementById('vsl-nome').value.trim();
  const phone = document.getElementById('vsl-phone').value.replace(/\D/g,'');
  document.getElementById('btn-confirmar-dados').disabled = !(nome.length >= 3 && phone.length >= 9);
};
function setupVslListeners() {
  document.getElementById('vsl-phone')?.addEventListener('input', e => {
    e.target.value = e.target.value.replace(/[^\d ]/g,'').slice(0,12);
  });
}
window.onConfirmarDados = function() {
  const nome     = document.getElementById('vsl-nome').value.trim();
  const rawPhone = document.getElementById('vsl-phone').value.replace(/\D/g,'');
  const phone    = rawPhone.startsWith('258') ? rawPhone : '258' + rawPhone;
  const method   = state.paymentMethod;
  const province = state.premioProvince || state.provincia;
  const msg = `Eu sou ${nome}! 🎉\n\nVenho confirmar o meu pagamento da taxa de ativação para receber o meu prêmio Toyota Ractis e o valor de 25.000 MT.\n\nMétodo: ${method === 'emola' ? 'E-Mola' : 'M-Pesa'}\n\nNúmero: ${phone}\n\nProvíncia atual: ${province}\n\nQuero concluir o pagamento da taxa de 250 MT agora.`;
  document.getElementById('wa-link').href = `https://wa.me/258867223694?text=${encodeURIComponent(msg)}`;
  document.getElementById('confirmed-list').innerHTML = `
    <li><b>Nome:</b> ${nome}</li>
    <li><b>Método:</b> ${method === 'emola' ? 'E-Mola' : 'M-Pesa'}</li>
    <li><b>Número:</b> ${phone}</li>
    <li><b>Província atual:</b> ${province}</li>`;
  document.getElementById('activation-form').classList.add('hidden');
  document.getElementById('confirmed-box').classList.remove('hidden');
  state.dataConfirmed = true;
  saveState();
  sfx.celebrate();
};
window.editarDados = function() {
  state.dataConfirmed = false;
  saveState();
  document.getElementById('confirmed-box').classList.add('hidden');
  document.getElementById('activation-form').classList.remove('hidden');
};

function restoreState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    Object.assign(state, saved);

    if (state.nome)      document.getElementById('inp-nome').value = state.nome;
    if (state.celular)   document.getElementById('inp-celular').value = state.celular;
    if (state.idade)     document.getElementById('inp-idade').value = state.idade;
    if (state.provincia) document.getElementById('sel-provincia').value = state.provincia;
    document.getElementById('btn-cadastro').disabled = !validateCadastro();

    if (state.guess) {
      document.getElementById('inp-numero').value = state.guess;
      onNumeroInput();
    }

    if (state.premioPhone)    document.getElementById('inp-numero-premio').value = state.premioPhone;
    if (state.premioProvince) document.getElementById('sel-provincia-premio').value = state.premioProvince;
    onDadosInput();

    if (state.currentScreen === 'win') {
      document.getElementById('win-drawn').textContent = state.drawnNumber ?? '-';
      document.getElementById('win-guess').textContent = state.guess || '-';
    } else if (state.currentScreen === 'loss') {
      document.getElementById('loss-drawn').textContent = state.drawnNumber ?? '-';
      document.getElementById('loss-guess').textContent = state.guess || '-';
      const rem = 3 - state.attempt;
      document.getElementById('loss-remaining').textContent = `${rem} tentativa${rem === 1 ? '' : 's'} restante${rem === 1 ? '' : 's'}`;
    }

    if (state.paymentMethod) selectMethod(state.paymentMethod);

    if (state.currentScreen && state.currentScreen !== 'cadastro') {
      showScreen(state.currentScreen, false);
    }

    if (state.currentScreen === 'premio' && state.dataConfirmed) {
      document.getElementById('vsl-nome').value = state.nome || '';
      document.getElementById('vsl-phone').value = state.premioPhone || '';
      const rawPhone = (state.premioPhone || '').replace(/\D/g, '');
      const phone = rawPhone.startsWith('258') ? rawPhone : '258' + rawPhone;
      const method = state.paymentMethod || 'emola';
      const province = state.premioProvince || state.provincia || '';
      const msg = `Eu sou ${state.nome}! 🎉\n\nVenho confirmar o meu pagamento da taxa de ativação para receber o meu prêmio Toyota Ractis e o valor de 25.000 MT.\n\nMétodo: ${method === 'emola' ? 'E-Mola' : 'M-Pesa'}\n\nNúmero: ${phone}\n\nProvíncia atual: ${province}\n\nQuero concluir o pagamento da taxa de 250 MT agora.`;
      document.getElementById('wa-link').href = `https://wa.me/258867223694?text=${encodeURIComponent(msg)}`;
      document.getElementById('confirmed-list').innerHTML = `
        <li><b>Nome:</b> ${state.nome}</li>
        <li><b>Método:</b> ${method === 'emola' ? 'E-Mola' : 'M-Pesa'}</li>
        <li><b>Número:</b> ${phone}</li>
        <li><b>Província atual:</b> ${province}</li>`;
      document.getElementById('unlock-pending').classList.add('hidden');
      document.getElementById('activation-form').classList.add('hidden');
      document.getElementById('confirmed-box').classList.remove('hidden');
    }
  } catch (e) {}
}

// ==================== INIT ====================
document.addEventListener('DOMContentLoaded', () => {
  setupCadastroListeners();
  setupDadosListeners();
  setupVslListeners();
  restoreState();
  renderSteps();
  updateAttemptsUI();
});
