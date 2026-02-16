const socket = io();

// Elementos del DOM
const configForm = document.getElementById('configForm');
const startBtn = document.getElementById('startBtn');
const logContent = document.getElementById('logContent');
const clearLogsBtn = document.getElementById('clearLogs');

const inputs = {
    runs: document.getElementById('runs'),
    low: document.getElementById('low'),
    high: document.getElementById('high'),
};

const displays = {
    low: document.getElementById('lowVal'),
    high: document.getElementById('highVal'),
};

const stats = {
    total: document.getElementById('statsTotal'),
    low: document.getElementById('statsLow'),
    high: document.getElementById('statsHigh'),
    any: document.getElementById('statsAny'),
    pctLow: document.getElementById('pctLow'),
    pctHigh: document.getElementById('pctHigh'),
    pctAny: document.getElementById('pctAny'),
    target: document.getElementById('targetTotal'),
    progressFill: document.getElementById('progressFill'),
};

// Estado local
let state = {
    totalSent: 0,
    lowCount: 0,
    highCount: 0,
    anyCount: 0,
    target: 0
};

// Actualizar displays de sliders
function updateSliders() {
    displays.low.textContent = `${inputs.low.value}%`;
    displays.high.textContent = `${inputs.high.value}%`;
}
inputs.low.addEventListener('input', updateSliders);
inputs.high.addEventListener('input', updateSliders);

// Helper Logs
function addLog(msg, type = 'info') {
    const div = document.createElement('div');
    div.className = `log-entry ${type}`;

    // Si msg es objeto, intenta sacar texto
    const text = typeof msg === 'string' ? msg : JSON.stringify(msg);
    const time = new Date().toLocaleTimeString();

    div.innerHTML = `<span class="timestamp">[${time}]</span> ${text}`;
    logContent.appendChild(div);
    logContent.scrollTop = logContent.scrollHeight;
}

// Socket Events
socket.on('connect', () => {
    addLog('Conectado al servidor.', 'system');
    startBtn.disabled = false;
});

socket.on('disconnect', () => {
    addLog('Desconectado del servidor.', 'error');
    startBtn.disabled = true;
});

socket.on('log', (data) => {
    // Data puede ser string o objeto {type, message}
    if (typeof data === 'string') {
        addLog(data, 'info');
    } else {
        addLog(data.message, data.type || 'info');
    }
});

socket.on('progress-update', (data) => {
    state.totalSent = data.sent;

    if (data.details) {
        state.lowCount += data.details.low;
        state.highCount += data.details.high;
        state.anyCount += data.details.any;
    }

    updateStatsUI();
});

socket.on('survey-completed', () => {
    addLog('¡Proceso completado con éxito!', 'success');
    setLoading(false);
});

socket.on('survey-error', (err) => {
    addLog(`Error crítico: ${err}`, 'error');
    setLoading(false);
});

// UI Helpers
function updateStatsUI() {
    stats.total.innerText = state.totalSent;
    stats.low.innerText = state.lowCount;
    stats.high.innerText = state.highCount;
    stats.any.innerText = state.anyCount;

    const totalAnswers = state.lowCount + state.highCount + state.anyCount;

    if (totalAnswers > 0) {
        if (stats.pctLow) stats.pctLow.innerText = `(${((state.lowCount / totalAnswers) * 100).toFixed(1)}%)`;
        if (stats.pctHigh) stats.pctHigh.innerText = `(${((state.highCount / totalAnswers) * 100).toFixed(1)}%)`;
        if (stats.pctAny) stats.pctAny.innerText = `(${((state.anyCount / totalAnswers) * 100).toFixed(1)}%)`;
    }

    const pct = state.target > 0 ? (state.totalSent / state.target) * 100 : 0;
    stats.progressFill.style.width = `${pct}%`;
}

function resetStats() {
    state = { totalSent: 0, lowCount: 0, highCount: 0, anyCount: 0, target: 0 };
    if (stats.pctLow) stats.pctLow.innerText = '0%';
    if (stats.pctHigh) stats.pctHigh.innerText = '0%';
    if (stats.pctAny) stats.pctAny.innerText = '0%';
    updateStatsUI();
    logContent.innerHTML = '';
}

function setLoading(isLoading) {
    const loader = startBtn.querySelector('.loader');
    const span = startBtn.querySelector('span');

    if (isLoading) {
        startBtn.disabled = true;
        loader.classList.remove('hidden');
        span.textContent = 'Ejecutando...';
        inputs.runs.disabled = true;
        inputs.low.disabled = true;
        inputs.high.disabled = true;
    } else {
        startBtn.disabled = false;
        loader.classList.add('hidden');
        span.textContent = 'Iniciar Bot';
        inputs.runs.disabled = false;
        inputs.low.disabled = false;
        inputs.high.disabled = false;
    }
}

// Form Submit
configForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const runs = parseInt(inputs.runs.value);
    const low = parseInt(inputs.low.value);
    const high = parseInt(inputs.high.value);

    if (low + high > 100) {
        alert('La suma de porcentajes no puede superar el 100%');
        return;
    }

    resetStats();
    state.target = runs;
    stats.target.innerText = runs;
    addLog(`Iniciando bot: ${runs} encuestas.`, 'system');

    setLoading(true);

    socket.emit('start-survey', {
        runs,
        pctLow: low,
        pctHigh: high
    });
});

clearLogsBtn.addEventListener('click', () => {
    logContent.innerHTML = '';
});
