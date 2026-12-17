// ===================================
// ELEMENTOS DO CRONÔMETRO E SEQUÊNCIA
// ===================================
const displayTempo = document.querySelector('.cronometro h1');
const labelStatus = document.getElementById('label-status');
const btnAlternar = document.querySelector('.btn-alternar');
const btnReiniciar = document.querySelector('.btn-reiniciar');
const circuloProgresso = document.getElementById('circulo-progresso');

const btnModoFoco = document.getElementById('modo-foco');
const btnModoCurto = document.getElementById('modo-curto');
const btnModoLongo = document.getElementById('modo-longo');

// Sequências concluídas
let sequencia = { foco: 0, curto: 0, longo: 0 };

// Configurações padrão
let config = {
  pomodoro: 25,
  shortBreak: 5,
  longBreak: 15,
  longBreakInterval: 4,
  autoStartBreaks: false,
  autoStartPomodoros: false,
  alarmSound: 'bell',
  alarmVolume: 80,
  theme: 'aquarela',
  accentColor: '#ffa500',
  bgImageUrl: '',
  bgMediaType: 'image',
  bgOverlayOpacity: 0.35,
  bgBrightness: 100,
  bgBlur: 0,
  userAge: 8,
  userGender: 'all',
  userBirthday: '',
  timerHours: 0,
  timerMinutes: 5,
  timerSeconds: 0,
  countdownMode: false,
  stopwatchLimit: 0
};

let tempoTotalSegundos = config.pomodoro * 60;
let tempoRestanteMS = tempoTotalSegundos * 1000;
let cronometroIntervalo = null;
let ultimaAtualizacao = null;
let modoAtual = 'foco';
let cronometroDirection = 'up'; // 'up' for stopwatch, 'down' for countdown
let cronometroOffsetMs = 0; // elapsed (for up) or remaining base (for down)

function getCoresModo() {
  return {
    foco: config.accentColor || '#ffa500',
    curto: '#28a745',
    longo: '#007bff',
    temporizador: '#9333ea',
    cronometro: '#ea00ff'
  };
}

// ===================================
// LÓGICA DO CRONÔMETRO
// ===================================
const PERIMETRO_CIRCULO = 2 * Math.PI * 215;

function atualizarTela() {
  if (!displayTempo) return;

  const coresModo = getCoresModo();
  const corAtiva = coresModo[modoAtual] || coresModo.foco;

  if (cronometroDirection === 'up') {
    const elapsedSeg = Math.ceil(tempoRestanteMS / 1000);
    const minutos = Math.floor(elapsedSeg / 60);
    const segundos = elapsedSeg % 60;
    displayTempo.textContent = `${String(minutos).padStart(2, '0')}:${String(segundos).padStart(2, '0')}`;
    // progress ring fills from center outward; just show full ring
    if (circuloProgresso) {
      circuloProgresso.style.strokeDashoffset = 0;
      circuloProgresso.style.stroke = corAtiva;
    }
  } else {
    const totalSegundos = Math.ceil(tempoRestanteMS / 1000);
    const minutos = Math.floor(totalSegundos / 60);
    const segundos = totalSegundos % 60;
    displayTempo.textContent = `${String(minutos).padStart(2, '0')}:${String(segundos).padStart(2, '0')}`;

    const porcentagem = Math.max(0, tempoRestanteMS / (tempoTotalSegundos * 1000));
    const desvio = PERIMETRO_CIRCULO - (porcentagem * PERIMETRO_CIRCULO);
    if (circuloProgresso) {
      circuloProgresso.style.strokeDashoffset = desvio;
      circuloProgresso.style.stroke = corAtiva;
    }
  }

  if (labelStatus) {
    labelStatus.style.color = corAtiva;
  }

  document.documentElement.style.setProperty('--ambient-color', corAtiva);
}

function pausarIntervalo() {
  clearInterval(cronometroIntervalo);
  cronometroIntervalo = null;

  if (btnAlternar) {
    btnAlternar.innerHTML = `<span class="material-symbols-rounded">play_arrow</span> Iniciar`;
  }
}

function definirModo(novoModo) {
  pausarIntervalo();
  modoAtual = novoModo;

  // Reseta visibilidade de botões de sub-modo
  if (btnModoFoco) btnModoFoco.classList.remove('ativo');
  if (btnModoCurto) btnModoCurto.classList.remove('ativo');
  if (btnModoLongo) btnModoLongo.classList.remove('ativo');
  esconderSubModos();

  const coresModo = getCoresModo();
  const corAtiva = coresModo[modoAtual] || coresModo.foco;

  if (novoModo === 'foco') {
    if (btnModoFoco) { btnModoFoco.classList.add('ativo'); mostrarSubModos(); }
    tempoTotalSegundos = config.pomodoro * 60;
    cronometroDirection = 'down';
    if (labelStatus) {
      labelStatus.textContent = "Foco 💪";
      labelStatus.style.color = coresModo.foco;
    }
  } else if (novoModo === 'curto') {
    if (btnModoCurto) { btnModoCurto.classList.add('ativo'); mostrarSubModos(); }
    tempoTotalSegundos = config.shortBreak * 60;
    cronometroDirection = 'down';
    if (labelStatus) {
      labelStatus.textContent = "Pausa Curta ☕";
      labelStatus.style.color = coresModo.curto;
    }
  } else if (novoModo === 'longo') {
    if (btnModoLongo) { btnModoLongo.classList.add('ativo'); mostrarSubModos(); }
    tempoTotalSegundos = config.longBreak * 60;
    cronometroDirection = 'down';
    if (labelStatus) {
      labelStatus.textContent = "Pausa Longa 🌴";
      labelStatus.style.color = coresModo.longo;
    }
  } else if (novoModo === 'temporizador') {
    // Countdown timer using timer-* config
    tempoTotalSegundos =
      (config.timerHours * 3600) +
      (config.timerMinutes * 60) +
      config.timerSeconds;
    tempoTotalSegundos = Math.max(1, tempoTotalSegundos);
    cronometroDirection = 'down';
    if (labelStatus) {
      labelStatus.textContent = "Temporizador";
      labelStatus.style.color = coresModo.temporizador;
    }
    esconderSubModos();
  } else if (novoModo === 'cronometro') {
    // Stopwatch: count up from 0 (or down to a limit if countdownMode)
    const temLimite = config.countdownMode && config.stopwatchLimit > 0;
    cronometroDirection = temLimite ? 'down' : 'up';
    if (temLimite) {
      tempoTotalSegundos = config.stopwatchLimit;
    } else {
      tempoTotalSegundos = 0;
    }
    if (labelStatus) {
      labelStatus.textContent = temLimite ? "Contagem Regressiva" : "Cronômetro";
      labelStatus.style.color = coresModo.cronometro;
    }
    esconderSubModos();
  }

  // Reset tempoRestanteMS: for stopwatch up mode, restart from 0 (elapsed)
  if (novoModo === 'cronometro' && cronometroDirection === 'up') {
    tempoRestanteMS = 0;
  } else {
    tempoRestanteMS = tempoTotalSegundos * 1000;
  }
  cronometroOffsetMs = 0;
  atualizarTela();

  // Update brand subtitle based on mode
  if (brandSubtitle) {
    const subtitles = {
      foco: 'Foco concentrado',
      curto: 'Pausa curta',
      longo: 'Pausa longa',
      temporizador: 'Temporizador customizado',
      cronometro: cronometroDirection === 'down' ? 'Contagem regressiva' : 'Cronômetro'
    };
    brandSubtitle.textContent = subtitles[novoModo] || 'Foco • Pausas • Tarefas';
  }
}

function esconderSubModos() {
  const subRow = document.getElementById('modos-timer-externo');
  if (subRow) subRow.classList.add('oculto-sub');
}
function mostrarSubModos() {
  const subRow = document.getElementById('modos-timer-externo');
  if (subRow) subRow.classList.remove('oculto-sub');
}

function incrementarSequencia() {
  if (modoAtual === 'foco') sequencia.foco++;
  else if (modoAtual === 'curto') sequencia.curto++;
  else if (modoAtual === 'longo') sequencia.longo++;
  atualizarFireBtn();
}

function concluirContagem() {
  pausarIntervalo();
  playAlarm();

  if (modoAtual === 'foco') {
    incrementarSequencia();
    const intervalo = Math.max(1, config.longBreakInterval || 4);
    const proximaPausa = sequencia.foco % intervalo === 0 ? 'longo' : 'curto';
    definirModo(proximaPausa);
    if (config.autoStartBreaks) alternarCronometro();
  } else if (modoAtual === 'curto' || modoAtual === 'longo') {
    incrementarSequencia();
    definirModo('foco');
    if (config.autoStartPomodoros) alternarCronometro();
  }
}

function atualizarFireBtn() {
  const fireCount = document.getElementById('fire-count');
  if (fireCount) {
    const total = (sequencia.foco || 0) + (sequencia.curto || 0) + (sequencia.longo || 0);
    fireCount.textContent = total;
  }
}

let audioContext = null;

function getAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }
  return audioContext;
}

function playAlarm() {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const volume = Math.max(0, Math.min(1, (config.alarmVolume ?? 80) / 100));
    const sound = config.alarmSound || 'bell';
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.connect(ctx.destination);

    if (sound === 'digital') {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.4);
    } else if (sound === 'birds') {
      const notas = [1200, 1600, 1800, 2000, 1600];
      const duracao = 0.12;
      const inicio = now;
      notas.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, inicio + i * duracao);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, inicio + i * duracao);
        g.gain.linearRampToValueAtTime(volume, inicio + i * duracao + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, inicio + i * duracao + duracao);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(inicio + i * duracao);
        osc.stop(inicio + i * duracao + duracao);
      });
    } else {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.6);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.9);
    }
  } catch (e) {
    console.error('Erro ao tocar alarme:', e);
  }
}

function alternarCronometro() {
  if (!btnAlternar) return;

  if (cronometroIntervalo === null) {
    ultimaAtualizacao = Date.now();
    cronometroOffsetMs = tempoRestanteMS;

    cronometroIntervalo = setInterval(() => {
      const agora = Date.now();
      const delta = agora - ultimaAtualizacao;
      ultimaAtualizacao = agora;

      if (cronometroDirection === 'up') {
        tempoRestanteMS += delta;
        atualizarTela();
      } else {
        // countdown
        if (tempoRestanteMS > 0) {
          tempoRestanteMS -= delta;
          atualizarTela();
        } else {
          tempoRestanteMS = 0;
          atualizarTela();
          concluirContagem();
        }
      }
    }, 50);

    btnAlternar.innerHTML = `<span class="material-symbols-rounded">pause</span> Pausar`;
  } else {
    pausarIntervalo();
  }
}

function reiniciarCronometro() {
  pausarIntervalo();
  if (cronometroDirection === 'up') {
    tempoRestanteMS = 0;
  } else {
    tempoRestanteMS = tempoTotalSegundos * 1000;
  }
  atualizarTela();
}

if (btnModoFoco) btnModoFoco.addEventListener('click', () => definirModo('foco'));
if (btnModoCurto) btnModoCurto.addEventListener('click', () => definirModo('curto'));
if (btnModoLongo) btnModoLongo.addEventListener('click', () => definirModo('longo'));
if (btnAlternar) btnAlternar.addEventListener('click', alternarCronometro);
if (btnReiniciar) btnReiniciar.addEventListener('click', reiniciarCronometro);

// ===================================
// CONTROLE DOS PAINÉIS LATERAIS
// ===================================
function fecharPaineis() {
  const painelPomodoro = document.getElementById('painel-pomodoro');
  const painelTemporizador = document.getElementById('painel-temporizador');
  const painelCronometro = document.getElementById('painel-cronometro');
  const painelTarefas = document.getElementById('painel-tarefas');
  const painelMusica = document.getElementById('painel-musica');
  const painelConfig = document.getElementById('painel-config');
  const painelTemas = document.getElementById('painel-temas');

  if (painelTarefas) painelTarefas.classList.add('oculto');
  if (painelMusica) painelMusica.classList.add('oculto');
  if (painelConfig) painelConfig.classList.add('oculto');
  if (painelTemas) painelTemas.classList.add('oculto');
  if (painelPomodoro) painelPomodoro.classList.add('oculto');
  if (painelTemporizador) painelTemporizador.classList.add('oculto');
  if (painelCronometro) painelCronometro.classList.add('oculto');
}

function fecharModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.add('oculto');
}

function abrirModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.remove('oculto');
}

function fecharConfig() {
  const painelConfig = document.getElementById('painel-config');
  if (painelConfig) painelConfig.classList.add('oculto');
}

const btnTarefas = document.getElementById('btn-tarefas');
const btnMusica = document.getElementById('btn-musica');
const btnConfig = document.getElementById('open-settings-btn');

if (btnTarefas) {
  btnTarefas.addEventListener('click', () => {
    fecharPaineis();
    const painelTarefas = document.getElementById('painel-tarefas');
    if (painelTarefas) painelTarefas.classList.remove('oculto');
  });
}

if (btnMusica) {
  btnMusica.addEventListener('click', () => {
    fecharPaineis();
    const painelMusica = document.getElementById('painel-musica');
    if (painelMusica) painelMusica.classList.remove('oculto');
  });
}

// Configurações de Temporizador / Cronômetro
const inputTimerHours = document.getElementById('timer-hours');
const inputTimerMinutes = document.getElementById('timer-minutes');
const inputTimerSeconds = document.getElementById('timer-seconds');
const cbCountdownMode = document.getElementById('countdown-mode');
const inputStopwatchLimit = document.getElementById('stopwatch-limit');

function lerConfigTimer() {
  config.timerHours = parseInt(inputTimerHours?.value || '0', 10) || 0;
  config.timerMinutes = parseInt(inputTimerMinutes?.value || '0', 10) || 0;
  config.timerSeconds = parseInt(inputTimerSeconds?.value || '0', 10) || 0;
  config.countdownMode = !!cbCountdownMode?.checked;
  config.stopwatchLimit = parseInt(inputStopwatchLimit?.value || '0', 10) || 0;
}
if (inputTimerHours) inputTimerHours.addEventListener('change', () => { lerConfigTimer(); definirModo(modoAtual); });
if (inputTimerMinutes) inputTimerMinutes.addEventListener('change', () => { lerConfigTimer(); definirModo(modoAtual); });
if (inputTimerSeconds) inputTimerSeconds.addEventListener('change', () => { lerConfigTimer(); definirModo(modoAtual); });
if (cbCountdownMode) cbCountdownMode.addEventListener('change', () => { lerConfigTimer(); definirModo(modoAtual); });
if (inputStopwatchLimit) inputStopwatchLimit.addEventListener('change', () => { lerConfigTimer(); definirModo(modoAtual); });

const btnModoPomodoro = document.getElementById('btn-pomodoro');
const btnModoTemporizador = document.getElementById('btn-temporizador');
const btnModoCronometro = document.getElementById('btn-cronometro');

document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    // Marca o modo ativo visualmente
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const id = btn.id;
    fecharPaineis();

    if (id === 'btn-temporizador') {
      lerConfigTimer();
      definirModo('temporizador');
      const targetPanel = document.getElementById('painel-temporizador');
      if (targetPanel) targetPanel.classList.remove('oculto');
    } else if (id === 'btn-cronometro') {
      lerConfigTimer();
      definirModo('cronometro');
      const targetPanel = document.getElementById('painel-cronometro');
      if (targetPanel) targetPanel.classList.remove('oculto');
    } else {
      definirModo('foco');
      const targetId = btn.getAttribute('data-target');
      if (targetId) {
        const targetPanel = document.getElementById(targetId);
        if (targetPanel) targetPanel.classList.remove('oculto');
      }
    }
  });
});

if (btnConfig) {
  btnConfig.addEventListener('click', () => {
    fecharPaineis();
    const painelConfig = document.getElementById('painel-config');
    if (painelConfig) painelConfig.classList.remove('oculto');
  });
}

const btnTemas = document.getElementById('btn-temas');
const btnLang = document.getElementById('btn-lang');
if (btnTemas) {
  btnTemas.addEventListener('click', () => {
    fecharPaineis();
    const painelTemas = document.getElementById('painel-temas');
    if (painelTemas) painelTemas.classList.remove('oculto');
    renderCustomMedia();
  });
}

if (btnLang) {
  btnLang.addEventListener('click', () => {
    abrirModal('modal-idioma');
  });
}

// ===================================
// LÓGICA DAS TAREFAS
// ===================================
const inputTarefa = document.getElementById('nova-tarefa');
const btnAddTarefa = document.getElementById('btn-add-tarefa');
const listaTarefas = document.getElementById('lista-tarefas');
const tarefasStatus = document.getElementById('tarefas-status');

let tarefas = [];
let tarefaFocoId = null;

function salvarTarefas() {
  try { localStorage.setItem('studyTimerTasks', JSON.stringify(tarefas)); } catch (e) {}
}
function carregarTarefas() {
  try {
    const raw = localStorage.getItem('studyTimerTasks');
    if (raw) tarefas = JSON.parse(raw);
  } catch (e) { tarefas = []; }
}
function renderizarTarefas() {
  if (!listaTarefas) return;
  listaTarefas.innerHTML = '';
  tarefas.forEach((t, idx) => {
    const li = document.createElement('li');
    li.className = 'task-item' + (t.feita ? ' feita' : '') + (t.id === tarefaFocoId ? ' em-foco' : '');
    li.innerHTML = `
      <div class="task-main" data-id="${t.id}">
        <button class="task-check" data-id="${t.id}" aria-label="Concluir">${t.feita ? '✓' : '○'}</button>
        <span class="task-text" data-id="${t.id}">${t.texto}</span>
      </div>
      <div class="task-actions">
        <button class="task-foco-btn" data-id="${t.id}" title="Focar nesta tarefa">🎯</button>
        <button class="task-del" data-id="${t.id}" title="Remover">✖</button>
      </div>
    `;
    listaTarefas.appendChild(li);
  });
  if (tarefasStatus) {
    const pendentes = tarefas.filter(t => !t.feita).length;
    tarefasStatus.textContent = `${tarefas.length} tarefa${tarefas.length !== 1 ? 's' : ''} · ${pendentes} pendente${pendentes !== 1 ? 's' : ''}`;
  }
}

function adicionarTarefa() {
  const texto = inputTarefa.value.trim();
  if (!texto) return;
  tarefas.push({ id: Date.now().toString(), texto, feita: false });
  inputTarefa.value = '';
  salvarTarefas();
  renderizarTarefas();
}

function toggleFeita(id) {
  const t = tarefas.find(x => x.id === id);
  if (t) { t.feita = !t.feita; salvarTarefas(); renderizarTarefas(); }
}
function removerTarefa(id) {
  tarefas = tarefas.filter(x => x.id !== id);
  if (tarefaFocoId === id) tarefaFocoId = null;
  salvarTarefas();
  renderizarTarefas();
}
function setTarefaFoco(id) {
  tarefaFocoId = id;
  salvarTarefas();
  renderizarTarefas();
}

if (btnAddTarefa) btnAddTarefa.addEventListener('click', adicionarTarefa);
if (inputTarefa) {
  inputTarefa.addEventListener('keydown', (e) => { if (e.key === 'Enter') adicionarTarefa(); });
}
if (listaTarefas) {
  listaTarefas.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const id = btn.getAttribute('data-id');
    if (btn.classList.contains('task-del')) removerTarefa(id);
    else if (btn.classList.contains('task-check')) toggleFeita(id);
    else if (btn.classList.contains('task-foco-btn')) setTarefaFoco(id);
  });
  listaTarefas.addEventListener('click', (e) => {
    const span = e.target.closest('.task-text');
    if (!span) return;
    const id = span.getAttribute('data-id');
    setTarefaFoco(id);
  });
}

carregarTarefas();
renderizarTarefas();

// ===================================
// PLAYER DE MÚSICA (WIDGET)
// ===================================
const btnCarregarEmbed = document.getElementById('btn-carregar-embed');
const embedUrlInput = document.getElementById('embed-url');
const ytEmbed = document.getElementById('yt-embed');

console.log('[Music Widget] Elements:', { btnCarregarEmbed, embedUrlInput, ytEmbed });

function parseYoutubeUrl(url) {
  console.log('[Music Widget] parseYoutubeUrl called with:', url);
  if (!url) return null;
  let parsed;
  try {
    parsed = new URL(url);
  } catch (e) {
    console.log('[Music Widget] Invalid URL');
    return null;
  }
  const host = parsed.hostname.replace(/^www\./, '');
  console.log('[Music Widget] Host:', host);
  if (host === 'youtube.com' || host === 'music.youtube.com') {
    const list = parsed.searchParams.get('list');
    if (list) {
      console.log('[Music Widget] Found playlist:', list);
      return { type: 'playlist', id: list };
    }
    const v = parsed.searchParams.get('v');
    if (v) {
      console.log('[Music Widget] Found video:', v);
      return { type: 'video', id: v };
    }
    const pathParts = parsed.pathname.split('/').filter(Boolean);
    if (pathParts[0] === 'shorts' && pathParts[1]) {
      console.log('[Music Widget] Found shorts:', pathParts[1]);
      return { type: 'video', id: pathParts[1] };
    }
  }
  if (host === 'youtu.be') {
    const id = parsed.pathname.slice(1);
    if (id) {
      console.log('[Music Widget] Found youtu.be video:', id);
      return { type: 'video', id };
    }
  }
  console.log('[Music Widget] No match found');
  return null;
}

function buildYoutubeUrl(type, id) {
  if (type === 'playlist') {
    return `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(id)}&autoplay=1`;
  }
  return `https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1`;
}

function loadYoutubeFromUrl(url) {
  const info = parseYoutubeUrl(url);
  console.log('[Music Widget] loadYoutubeFromUrl result:', info);
  if (!info) return false;
  if (!ytEmbed) {
    console.log('[Music Widget] ytEmbed not found');
    return false;
  }
  const embedUrl = buildYoutubeUrl(info.type, info.id);
  console.log('[Music Widget] Setting src to:', embedUrl);
  ytEmbed.src = embedUrl;
  return true;
}

if (btnCarregarEmbed && embedUrlInput) {
  btnCarregarEmbed.addEventListener('click', () => {
    console.log('[Music Widget] btnCarregarEmbed clicked');
    const url = embedUrlInput.value.trim();
    console.log('[Music Widget] URL input value:', url);
    if (!url) return;
    const success = loadYoutubeFromUrl(url);
    console.log('[Music Widget] Load success:', success);
    if (!success) {
      embedUrlInput.classList.add('invalid');
    } else {
      embedUrlInput.classList.remove('invalid');
    }
  });
  embedUrlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const url = embedUrlInput.value.trim();
      if (!url) return;
      const success = loadYoutubeFromUrl(url);
      if (!success) {
        embedUrlInput.classList.add('invalid');
      } else {
        embedUrlInput.classList.remove('invalid');
      }
    }
  });
}

// ===================================
// PAINEL LATERAL DE CONFIGURAÇÕES
// ===================================
const userNameInput = document.getElementById("input-user-name");
const userGreeting = document.getElementById("user-greeting");
const brandSubtitle = document.getElementById("brand-subtitle");
const inputPomodoro = document.getElementById("pomodoro-time");
const inputShort = document.getElementById("short-break");
const inputLong = document.getElementById("long-break");
const selectAccent = document.getElementById("accent-color");
const selectAlarmSound = document.getElementById("alarm-sound");
const rangeAlarmVolume = document.getElementById("alarm-volume");
const bgImageUrlInput = document.getElementById("bg-image-url");
const cbAutoStartBreaks = document.getElementById("auto-start-breaks");
const cbAutoStartPomodoros = document.getElementById("auto-start-pomodoros");
const inputLongBreakInterval = document.getElementById("long-break-interval");
const userAgeInput = document.getElementById("user-age");
const userGenderSelect = document.getElementById("user-gender");
const userBirthdayInput = document.getElementById("user-birthday");
const themeFilterBtns = document.querySelectorAll('.theme-filter-btn');
const themeItems = document.querySelectorAll('.theme-item');
const profilesList = document.getElementById('profiles-list');
const btnAddProfile = document.getElementById('btn-add-profile');

function calculateAge(birthday) {
  if (!birthday || birthday.length !== 10) return null;
  const parts = birthday.split('/');
  if (parts.length !== 3) return null;
  const day = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const year = parseInt(parts[2], 10);
  if (isNaN(day) || isNaN(month) || isNaN(year)) return null;
  const birthDate = new Date(year, month, day);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  if (age < 4) age = 4;
  if (age > 14) age = 14;
  return age;
}

function formatBirthday(value) {
  if (!value) return '';
  const numbers = value.replace(/\D/g, '').slice(0, 8);
  if (numbers.length <= 2) return numbers;
  if (numbers.length <= 4) return `${numbers.slice(0, 2)}/${numbers.slice(2)}`;
  return `${numbers.slice(0, 2)}/${numbers.slice(2, 4)}/${numbers.slice(4)}`;
}

function getProfiles() {
  try {
    return JSON.parse(localStorage.getItem('studyTimerProfiles') || '[]');
  } catch (e) {
    return [];
  }
}

function saveProfiles(profiles) {
  localStorage.setItem('studyTimerProfiles', JSON.stringify(profiles));
  if (window.__cloudSync) window.__cloudSync();
}

const CUSTOM_MEDIA_BG_PREFIX = 'custom-media:';

function addProfile(name, age, gender, birthday) {
  const profiles = getProfiles();
  const savedBgReference = localStorage.getItem('studyTimerBgImageUrl') || '';
  profiles.push({
    id: Date.now().toString(),
    name: name || 'Perfil',
    age: age || 8,
    gender: gender || 'all',
    birthday: birthday || '',
    bgImageUrl: config.bgImageUrl.startsWith('data:') ? savedBgReference : config.bgImageUrl || '',
    bgMediaType: config.bgMediaType || 'image',
    bgOverlayOpacity: config.bgOverlayOpacity ?? 0.35,
    createdAt: new Date().toISOString()
  });
  saveProfiles(profiles);
  renderProfiles();
}

function removeProfile(id) {
  let profiles = getProfiles();
  profiles = profiles.filter(p => p.id !== id);
  saveProfiles(profiles);
  if (profiles.length === 0) {
    addProfile('Perfil 1', 8, 'all', '');
  }
  renderProfiles();
}

function selectProfile(id) {
  const profiles = getProfiles();
  const profile = profiles.find(p => p.id === id);
  if (!profile) return;
  localStorage.setItem('studyTimerActiveProfileId', id);
  if (userNameInput) userNameInput.value = profile.name;
  if (userGreeting) userGreeting.textContent = profile.name;
  if (userAgeInput) userAgeInput.value = profile.age;
  if (userGenderSelect) userGenderSelect.value = profile.gender;
  if (userBirthdayInput) userBirthdayInput.value = profile.birthday || '';
  const profileMediaReference = profile.bgImageUrl?.startsWith(CUSTOM_MEDIA_BG_PREFIX);
  const profileMedia = profileMediaReference
    ? carregarCustomMedia().find(item => item.id === profile.bgImageUrl.slice(CUSTOM_MEDIA_BG_PREFIX.length))
    : null;
  const profileBgImageUrl = profileMedia?.url || (profileMediaReference ? '' : profile.bgImageUrl);
  if (profileBgImageUrl) {
    config.bgImageUrl = profileBgImageUrl;
    config.bgMediaType = profileMedia
      ? (profileMedia.type?.startsWith('video/') ? 'video' : 'image')
      : profile.bgMediaType || 'image';
    config.bgOverlayOpacity = profile.bgOverlayOpacity ?? 0.35;
    aplicarBgImage(profileBgImageUrl, config.bgOverlayOpacity, config.bgMediaType);
    const savedReference = profileMedia
      ? profile.bgImageUrl
      : profileBgImageUrl;
    localStorage.setItem('studyTimerBgImageUrl', savedReference);
    localStorage.setItem('studyTimerBgMediaType', config.bgMediaType);
    localStorage.setItem('studyTimerBgOverlayOpacity', String(config.bgOverlayOpacity));
    if (bgImageUrlInput) bgImageUrlInput.value = profileMedia || profileBgImageUrl.startsWith('data:') ? '' : profileBgImageUrl;
    renderCustomMedia();
  }
}

function carregarCustomMedia() {
  try {
    const raw = localStorage.getItem('studyTimerCustomMedia');
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

function salvarCustomMedia(lista) {
  localStorage.setItem('studyTimerCustomMedia', JSON.stringify(lista));
}

function setCustomMediaStatus(message) {
  const status = document.getElementById('custom-media-status');
  if (status) status.textContent = message;
}

function renderCustomMedia() {
  const container = document.getElementById('custom-media-list');
  if (!container) return;
  const lista = carregarCustomMedia();
  container.innerHTML = '';
  if (lista.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'custom-media-empty';
    empty.textContent = 'Sua coleção está vazia. Adicione uma imagem ou vídeo para começar.';
    container.appendChild(empty);
    return;
  }

  lista.forEach((item, idx) => {
    if (!item || typeof item.url !== 'string') return;
    const isVideo = typeof item.type === 'string' && item.type.startsWith('video/');
    const div = document.createElement('div');
    const mediaType = isVideo ? 'video' : 'image';
    const isActive = config.bgImageUrl === item.url && config.bgMediaType === mediaType;
    div.className = `custom-media-item${isActive ? ' active' : ''}`;

    const preview = document.createElement('div');
    preview.className = 'media-preview';
    if (isVideo) {
      const video = document.createElement('video');
      video.src = item.url;
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';
      preview.appendChild(video);
    } else {
      const image = document.createElement('img');
      image.src = item.url;
      image.alt = '';
      image.loading = 'lazy';
      preview.appendChild(image);
    }

    const details = document.createElement('div');
    details.className = 'media-details';
    const name = document.createElement('span');
    name.className = 'media-info';
    name.textContent = item.name || 'Mídia sem nome';
    const type = document.createElement('span');
    type.className = 'media-kind';
    type.textContent = isVideo ? 'Vídeo' : 'Imagem';
    details.append(name, type);

    const actions = document.createElement('div');
    actions.className = 'media-actions';
    const applyButton = document.createElement('button');
    applyButton.className = 'media-apply';
    applyButton.type = 'button';
    applyButton.dataset.index = String(idx);
    applyButton.textContent = isActive ? 'Em uso' : 'Usar no fundo';
    applyButton.setAttribute('aria-pressed', String(isActive));
    const removeButton = document.createElement('button');
    removeButton.className = 'media-remove';
    removeButton.type = 'button';
    removeButton.dataset.index = String(idx);
    removeButton.textContent = 'Remover';
    removeButton.setAttribute('aria-label', `Remover ${item.name || 'mídia'}`);
    actions.append(applyButton, removeButton);

    div.append(preview, details, actions);
    container.appendChild(div);
  });
}

function adicionarCustomMedia(files) {
  const MAX_FILES = 8;
  const MAX_SIZE = 20 * 1024 * 1024;
  const lista = carregarCustomMedia();
  const remaining = MAX_FILES - lista.length;
  if (remaining <= 0) {
    setCustomMediaStatus('Limite de 8 arquivos atingido. Remova um arquivo antes de adicionar outro.');
    return;
  }
  const toProcess = Array.from(files).slice(0, remaining);
  toProcess.forEach(file => {
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      setCustomMediaStatus(`O arquivo "${file.name}" não é uma imagem ou vídeo compatível.`);
      return;
    }
    if (file.size > MAX_SIZE) {
      setCustomMediaStatus(`O arquivo "${file.name}" ultrapassa o limite de 20 MB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setCustomMediaStatus(`Não foi possível ler "${file.name}". Tente outro arquivo.`);
        return;
      }
      lista.push({
        id: `media-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name,
        url: reader.result,
        type: file.type
      });
      try {
        salvarCustomMedia(lista);
      } catch (error) {
        lista.pop();
        console.error('Não foi possível salvar a mídia no armazenamento do navegador.', error);
        setCustomMediaStatus('Não foi possível salvar este arquivo. O armazenamento do navegador pode estar cheio; tente uma mídia menor.');
        return;
      }
      renderCustomMedia();
      setCustomMediaStatus(`"${file.name}" foi adicionada. Clique em “Usar no fundo” para aplicá-la.`);
    };
    reader.onerror = () => {
      setCustomMediaStatus(`Não foi possível ler "${file.name}". Tente outro arquivo.`);
    };
    reader.readAsDataURL(file);
  });
}

function aplicarAjustesFundo() {
  const brightnessInput = document.getElementById('bg-brightness');
  const blurInput = document.getElementById('bg-blur');
  const brightness = Math.max(0, Math.min(100, Number(brightnessInput?.value ?? 100)));
  const blur = Math.max(0, Math.min(20, Number(blurInput?.value ?? 0)));
  if (!Number.isFinite(brightness) || !Number.isFinite(blur)) return;

  config.bgBrightness = brightness;
  config.bgBlur = blur;
  document.documentElement.style.setProperty('--bg-brightness', String(brightness / 100));
  document.documentElement.style.setProperty('--bg-blur', `${blur}px`);
  const brightnessOutput = document.getElementById('bg-brightness-value');
  const blurOutput = document.getElementById('bg-blur-value');
  if (brightnessOutput) brightnessOutput.value = `${brightness}%`;
  if (blurOutput) blurOutput.value = `${blur} px`;
  try {
    localStorage.setItem('studyTimerBgBrightness', String(brightness));
    localStorage.setItem('studyTimerBgBlur', String(blur));
  } catch (error) {
    console.error('Não foi possível salvar os ajustes do fundo.', error);
    setCustomMediaStatus('Os ajustes foram aplicados, mas não puderam ser salvos. O armazenamento do navegador pode estar cheio.');
  }
}

const bgBrightnessInput = document.getElementById('bg-brightness');
const bgBlurInput = document.getElementById('bg-blur');
const customMediaUpload = document.getElementById('custom-media-upload');

if (bgBrightnessInput) {
  bgBrightnessInput.addEventListener('input', aplicarAjustesFundo);
}
if (bgBlurInput) {
  bgBlurInput.addEventListener('input', aplicarAjustesFundo);
}
document.getElementById('bg-adjustments-reset')?.addEventListener('click', () => {
  if (bgBrightnessInput) bgBrightnessInput.value = '100';
  if (bgBlurInput) bgBlurInput.value = '0';
  aplicarAjustesFundo();
});
if (customMediaUpload) {
  customMediaUpload.addEventListener('change', (e) => {
    if (e.target.files && e.target.files.length) {
      adicionarCustomMedia(e.target.files);
      e.target.value = '';
    }
  });
}

document.getElementById('custom-media-list')?.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const index = parseInt(btn.dataset.index || '0', 10);
  const lista = carregarCustomMedia();
  if (!Number.isInteger(index) || index < 0 || index >= lista.length) return;

  if (btn.classList.contains('media-apply')) {
    const item = lista[index];
    const mediaType = item.type?.startsWith('video/') ? 'video' : 'image';
    if (!item.id) item.id = `media-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    try {
      salvarCustomMedia(lista);
      localStorage.setItem('studyTimerBgImageUrl', `${CUSTOM_MEDIA_BG_PREFIX}${item.id}`);
      localStorage.setItem('studyTimerBgMediaType', mediaType);
      localStorage.setItem('studyTimerBgOverlayOpacity', String(config.bgOverlayOpacity ?? 0));
    } catch (error) {
      console.error('Não foi possível salvar a seleção de fundo.', error);
      setCustomMediaStatus('A mídia foi carregada, mas não foi possível salvar a seleção. O armazenamento do navegador pode estar cheio.');
      return;
    }
    config.bgImageUrl = item.url;
    config.bgMediaType = mediaType;
    config.bgOverlayOpacity = config.bgOverlayOpacity ?? 0;
    if (bgImageUrlInput) bgImageUrlInput.value = '';
    aplicarBgImage(config.bgImageUrl, config.bgOverlayOpacity, mediaType);
    renderCustomMedia();
    setCustomMediaStatus(`"${item.name || 'Mídia'}" está sendo usada como fundo.`);
  } else if (btn.classList.contains('media-remove')) {
    const removed = lista[index];
    const savedBgReference = localStorage.getItem('studyTimerBgImageUrl');
    const wasActive = savedBgReference === `${CUSTOM_MEDIA_BG_PREFIX}${removed.id}`
      || (savedBgReference?.startsWith('data:') && config.bgImageUrl === removed.url);
    lista.splice(index, 1);
    try {
      salvarCustomMedia(lista);
    } catch (error) {
      console.error('Não foi possível remover a mídia do armazenamento do navegador.', error);
      setCustomMediaStatus('Não foi possível remover este arquivo. Tente novamente.');
      return;
    }
    if (wasActive) {
      config.bgImageUrl = '';
      localStorage.removeItem('studyTimerBgImageUrl');
      aplicarBgImage('', config.bgOverlayOpacity, config.bgMediaType);
      if (bgImageUrlInput) bgImageUrlInput.value = '';
    }
    renderCustomMedia();
  }
});

function renderProfiles() {
  if (!profilesList) return;
  const profiles = getProfiles();
  const activeId = localStorage.getItem('studyTimerActiveProfileId');
  profilesList.innerHTML = profiles.map(p => `
    <div class="profile-card ${p.id === activeId ? 'active' : ''}" data-id="${p.id}">
      <div class="profile-avatar" data-gender="${p.gender}">
        <span class="material-symbols-rounded">person</span>
      </div>
      <div class="profile-info">
        <span class="profile-name">${escapeHtml(p.name)}</span>
        <span class="profile-meta">${p.age} anos</span>
      </div>
      <button class="profile-select-btn" data-id="${p.id}">Abrir</button>
      <button class="profile-remove-btn" data-id="${p.id}">✖</button>
    </div>
  `).join('');

  profilesList.querySelectorAll('.profile-card').forEach((card) => {
    const id = card.dataset.id;
    card.querySelector('.profile-select-btn').addEventListener('click', () => selectProfile(id));
    card.querySelector('.profile-remove-btn').addEventListener('click', () => removeProfile(id));
  });
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

if (btnAddProfile) {
  btnAddProfile.addEventListener('click', () => {
    const name = userNameInput ? userNameInput.value.trim() : '';
    const age = userAgeInput ? parseInt(userAgeInput.value, 10) || 8 : 8;
    const gender = userGenderSelect ? userGenderSelect.value : 'all';
    const birthday = userBirthdayInput ? userBirthdayInput.value : '';
    addProfile(name || 'Novo Perfil', age, gender, birthday);
  });
}

function applySettings() {
  if (userNameInput && userGreeting) {
    const nomeFinal = userNameInput.value.trim() || "Estudante";
    userGreeting.textContent = nomeFinal;
    localStorage.setItem("studyTimerName", nomeFinal);
  }

  if (userAgeInput) {
    const age = parseInt(userAgeInput.value, 10) || 8;
    config.userAge = Math.max(4, Math.min(14, age));
    localStorage.setItem("studyTimerAge", config.userAge);
  }
  if (userGenderSelect) {
    config.userGender = userGenderSelect.value;
    localStorage.setItem("studyTimerGender", config.userGender);
  }

  if (inputPomodoro) {
    config.pomodoro = parseInt(inputPomodoro.value, 10) || 25;
    localStorage.setItem("studyTimerPomodoro", config.pomodoro);
  }
  if (inputShort) {
    config.shortBreak = parseInt(inputShort.value, 10) || 5;
    localStorage.setItem("studyTimerShortBreak", config.shortBreak);
  }
  if (inputLong) {
    config.longBreak = parseInt(inputLong.value, 10) || 15;
    localStorage.setItem("studyTimerLongBreak", config.longBreak);
  }
  if (selectAccent) {
    config.accentColor = selectAccent.value;
    document.documentElement.style.setProperty('--primary-color', config.accentColor);
    localStorage.setItem("studyTimerAccentColor", config.accentColor);
    updateActiveColorPill();
  }
  if (selectAlarmSound) {
    config.alarmSound = selectAlarmSound.value;
    localStorage.setItem("studyTimerAlarmSound", config.alarmSound);
  }
  if (rangeAlarmVolume) {
    config.alarmVolume = Math.max(0, Math.min(100, parseInt(rangeAlarmVolume.value, 10)));
    localStorage.setItem("studyTimerAlarmVolume", config.alarmVolume);
  }
  if (cbAutoStartBreaks) {
    config.autoStartBreaks = cbAutoStartBreaks.checked;
    localStorage.setItem("studyTimerAutoStartBreaks", cbAutoStartBreaks.checked);
  }
  if (cbAutoStartPomodoros) {
    config.autoStartPomodoros = cbAutoStartPomodoros.checked;
    localStorage.setItem("studyTimerAutoStartPomodoros", cbAutoStartPomodoros.checked);
  }
  if (inputLongBreakInterval) {
    config.longBreakInterval = parseInt(inputLongBreakInterval.value, 10) || 4;
    localStorage.setItem("studyTimerLongBreakInterval", config.longBreakInterval);
  }

  if (window.__cloudSync) window.__cloudSync();
}

if (userAgeInput) userAgeInput.addEventListener('input', applySettings);
if (userGenderSelect) userGenderSelect.addEventListener('change', applySettings);
if (userNameInput) userNameInput.addEventListener('input', applySettings);
if (inputPomodoro) inputPomodoro.addEventListener('change', () => { applySettings(); definirModo(modoAtual); });
if (inputShort) inputShort.addEventListener('change', () => { applySettings(); definirModo(modoAtual); });
if (inputLong) inputLong.addEventListener('change', () => { applySettings(); definirModo(modoAtual); });
if (selectAccent) selectAccent.addEventListener('change', applySettings);
if (selectAlarmSound) selectAlarmSound.addEventListener('change', applySettings);
if (rangeAlarmVolume) rangeAlarmVolume.addEventListener('input', applySettings);
if (cbAutoStartBreaks) cbAutoStartBreaks.addEventListener('change', applySettings);
if (cbAutoStartPomodoros) cbAutoStartPomodoros.addEventListener('change', applySettings);
if (inputLongBreakInterval) inputLongBreakInterval.addEventListener('change', applySettings);
if (bgImageUrlInput) {
  bgImageUrlInput.addEventListener('input', () => {
    config.bgImageUrl = bgImageUrlInput.value.trim();
    config.bgMediaType = 'image';
    try {
      localStorage.setItem('studyTimerBgImageUrl', config.bgImageUrl);
      localStorage.setItem('studyTimerBgMediaType', 'image');
    } catch (error) {
      console.error('Não foi possível salvar a imagem de fundo.', error);
      setCustomMediaStatus('O fundo foi aplicado, mas não pôde ser salvo. O armazenamento do navegador pode estar cheio.');
    }
    aplicarBgImage(config.bgImageUrl, config.bgOverlayOpacity, 'image');
    renderCustomMedia();
  });
}

if (userBirthdayInput) {
  userBirthdayInput.addEventListener('input', () => {
    const formatted = formatBirthday(userBirthdayInput.value);
    userBirthdayInput.value = formatted;
    const age = calculateAge(formatted);
    if (age !== null) {
      if (userAgeInput) userAgeInput.value = age;
      config.userAge = age;
    }
    config.userBirthday = formatted;
    localStorage.setItem("studyTimerBirthday", formatted);
    applySettings();
  });
}

themeFilterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    themeFilterBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const filter = btn.dataset.filter || 'menina';
    themeItems.forEach((item) => {
      const gender = item.dataset.gender || 'all';
      if (filter === 'all' || gender === filter) {
        item.style.display = '';
      } else {
        item.style.display = 'none';
      }
    });
  });
});

document.querySelectorAll('.language-option').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.language-option').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const lang = btn.dataset.lang;
    localStorage.setItem('studyTimerLanguage', lang);
    aplicarIdioma(lang);
    fecharModal('modal-idioma');
  });
});

function aplicarIdioma(lang) {
  // A ser implementado com um objeto de traduções
  console.log('Idioma selecionado:', lang);
}

document.querySelectorAll('.color-pill').forEach((pill) => {
  pill.addEventListener('click', () => {
    const color = pill.dataset.color;
    const sel = document.getElementById('accent-color');
    if (sel) {
      sel.value = color;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    document.querySelectorAll('.color-pill').forEach(p => p.classList.toggle('active', p === pill));
  });
});

function updateActiveColorPill() {
  const current = document.getElementById('accent-color')?.value;
  if (!current) return;
  document.querySelectorAll('.color-pill').forEach(p => {
    p.classList.toggle('active', p.dataset.color.toLowerCase() === current.toLowerCase());
  });
}
window.updateActiveColorPill = updateActiveColorPill;

function aplicarBgImage(caminho, overlay, mediaType = 'image') {
  const parsedOverlay = Number(overlay);
  const overlayNum = Number.isFinite(parsedOverlay) ? Math.max(0, Math.min(1, parsedOverlay)) : 0.35;
  const bgLayer = document.querySelector('.bg-layer');
  const bgImageLayer = document.querySelector('.bg-layer-image');
  const bgVideoLayer = document.querySelector('.bg-layer-video');
  const isVideo = mediaType === 'video';
  document.documentElement.style.setProperty('--bg-overlay-opacity', overlayNum);
  if (bgLayer) bgLayer.style.display = caminho ? 'block' : 'none';
  if (bgImageLayer) {
    bgImageLayer.style.display = caminho && !isVideo ? 'block' : 'none';
    bgImageLayer.style.backgroundImage = caminho && !isVideo ? `url(${JSON.stringify(caminho)})` : 'none';
  }
  if (bgVideoLayer) {
    if (caminho && isVideo) {
      bgVideoLayer.style.display = 'block';
      bgVideoLayer.muted = true;
      bgVideoLayer.loop = true;
      bgVideoLayer.playsInline = true;
      bgVideoLayer.onerror = () => {
        const error = bgVideoLayer.error;
        setCustomMediaStatus('Não foi possível carregar este vídeo como fundo.');
        console.error('Não foi possível carregar o vídeo de fundo.', error);
      };
      if (bgVideoLayer.getAttribute('src') !== caminho) {
        bgVideoLayer.src = caminho;
        bgVideoLayer.load();
      }
      bgVideoLayer.play().catch((error) => {
        setCustomMediaStatus('O navegador não conseguiu reproduzir este vídeo como fundo.');
        console.error('Não foi possível reproduzir o vídeo de fundo.', error);
      });
    } else {
      bgVideoLayer.pause();
      bgVideoLayer.removeAttribute('src');
      bgVideoLayer.load();
      bgVideoLayer.style.display = 'none';
      bgVideoLayer.onerror = null;
    }
  }
}

document.querySelectorAll('.theme-item').forEach((item) => {
  item.addEventListener('click', () => {
    const bg = item.dataset.bg || '';
    const overlay = parseFloat(item.dataset.overlay || '0');
    aplicarBgImage(bg, overlay);
    config.bgImageUrl = bg;
    config.bgMediaType = 'image';
    config.bgOverlayOpacity = overlay;
    localStorage.setItem("studyTimerBgImageUrl", bg);
    localStorage.setItem("studyTimerBgMediaType", 'image');
    localStorage.setItem("studyTimerBgOverlayOpacity", String(overlay));
    if (bgImageUrlInput) bgImageUrlInput.value = bg;
    renderCustomMedia();
    applySettings();
  });
});

// Inicialização
function refreshApp() {
const nomeSalvo = localStorage.getItem("studyTimerName");
if (nomeSalvo && userGreeting && userNameInput) {
  userGreeting.textContent = nomeSalvo;
  userNameInput.value = nomeSalvo;
}

const pomodoroSalvo = localStorage.getItem("studyTimerPomodoro");
if (pomodoroSalvo && inputPomodoro) inputPomodoro.value = config.pomodoro = parseInt(pomodoroSalvo, 10) || 25;
const pausaCurtaSalva = localStorage.getItem("studyTimerShortBreak");
if (pausaCurtaSalva && inputShort) inputShort.value = config.shortBreak = parseInt(pausaCurtaSalva, 10) || 5;
const pausaLongaSalva = localStorage.getItem("studyTimerLongBreak");
if (pausaLongaSalva && inputLong) inputLong.value = config.longBreak = parseInt(pausaLongaSalva, 10) || 15;
const corSalva = localStorage.getItem("studyTimerAccentColor");
if (corSalva && selectAccent) {
  selectAccent.value = config.accentColor = corSalva;
  document.documentElement.style.setProperty('--primary-color', corSalva);
}
const alarmeSalvo = localStorage.getItem("studyTimerAlarmSound");
if (alarmeSalvo && selectAlarmSound) config.alarmSound = selectAlarmSound.value = alarmeSalvo;
const volumeSalvo = localStorage.getItem("studyTimerAlarmVolume");
if (volumeSalvo !== null && rangeAlarmVolume) {
  config.alarmVolume = Math.max(0, Math.min(100, parseInt(volumeSalvo, 10) || 0));
  rangeAlarmVolume.value = config.alarmVolume;
}

const ageSalvo = localStorage.getItem("studyTimerAge");
if (ageSalvo && userAgeInput) {
  userAgeInput.value = ageSalvo;
  config.userAge = parseInt(ageSalvo, 10) || 8;
}

const genderSalvo = localStorage.getItem("studyTimerGender");
if (genderSalvo && userGenderSelect) {
  userGenderSelect.value = genderSalvo;
  config.userGender = genderSalvo;
}

const birthdaySalvo = localStorage.getItem("studyTimerBirthday");
if (birthdaySalvo && userBirthdayInput) {
  userBirthdayInput.value = birthdaySalvo;
  config.userBirthday = birthdaySalvo;
  const calculatedAge = calculateAge(birthdaySalvo);
  if (calculatedAge !== null) {
    userAgeInput.value = calculatedAge;
    config.userAge = calculatedAge;
    localStorage.setItem("studyTimerAge", calculatedAge);
  }
}

renderProfiles();
const activeProfileId = localStorage.getItem("studyTimerActiveProfileId");
if (activeProfileId) {
  const profiles = getProfiles();
  const activeProfile = profiles.find(p => p.id === activeProfileId);
  if (activeProfile) {
    selectProfile(activeProfileId);
  }
}

const bgSalvo = localStorage.getItem("studyTimerBgImageUrl");
const bgTipoSalvo = localStorage.getItem("studyTimerBgMediaType");
config.bgMediaType = bgTipoSalvo === 'video' ? 'video' : 'image';
const overlaySalvo = localStorage.getItem("studyTimerBgOverlayOpacity");
if (overlaySalvo !== null) {
  config.bgOverlayOpacity = parseFloat(overlaySalvo);
}

if (bgSalvo?.startsWith(CUSTOM_MEDIA_BG_PREFIX)) {
  const mediaId = bgSalvo.slice(CUSTOM_MEDIA_BG_PREFIX.length);
  const activeMedia = carregarCustomMedia().find(item => item.id === mediaId);
  if (activeMedia) {
    config.bgImageUrl = activeMedia.url;
    config.bgMediaType = activeMedia.type?.startsWith('video/') ? 'video' : 'image';
  } else {
    config.bgImageUrl = '';
    localStorage.removeItem('studyTimerBgImageUrl');
  }
} else if (bgSalvo !== null) {
  config.bgImageUrl = bgSalvo;
}

const brightnessSalva = localStorage.getItem('studyTimerBgBrightness');
const blurSalvo = localStorage.getItem('studyTimerBgBlur');
if (brightnessSalva !== null && bgBrightnessInput) bgBrightnessInput.value = brightnessSalva;
if (blurSalvo !== null && bgBlurInput) bgBlurInput.value = blurSalvo;

if (config.bgImageUrl) {
  aplicarBgImage(config.bgImageUrl, config.bgOverlayOpacity, config.bgMediaType);
  if (bgImageUrlInput) bgImageUrlInput.value = config.bgImageUrl.startsWith('data:') ? '' : config.bgImageUrl;
} else {
  aplicarBgImage('', config.bgOverlayOpacity, config.bgMediaType);
  }

  const asb = localStorage.getItem("studyTimerAutoStartBreaks");
  if (asb !== null) {
    config.autoStartBreaks = asb === 'true';
    if (cbAutoStartBreaks) cbAutoStartBreaks.checked = config.autoStartBreaks;
  }
  const asp = localStorage.getItem("studyTimerAutoStartPomodoros");
  if (asp !== null) {
    config.autoStartPomodoros = asp === 'true';
    if (cbAutoStartPomodoros) cbAutoStartPomodoros.checked = config.autoStartPomodoros;
  }
  const lbi = localStorage.getItem("studyTimerLongBreakInterval");
  if (lbi !== null) {
    config.longBreakInterval = parseInt(lbi, 10) || 4;
    if (inputLongBreakInterval) inputLongBreakInterval.value = config.longBreakInterval;
  }

  aplicarAjustesFundo();
  renderCustomMedia();

definirModo(modoAtual);
}

window.AppRefresh = refreshApp;
refreshApp();
updateActiveColorPill();
atualizarFireBtn();