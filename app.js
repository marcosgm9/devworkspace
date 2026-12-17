import {
    mergeState,
    createDebouncer,
    getMadridDateKey,
    getMadridClock,
    getClassStatus,
    formatCountdown,
    formatDurationEs,
    calculateSubnet as computeSubnetInfo,
    getNextRepeatDate,
    normalizeExternalUrl,
    parseBaseValue,
    madridWallTimeToEpoch,
    formatMadridDateTime,
    formatMadridTime,
    parseIpv6,
    bitwiseOperation,
    passwordEntropy,
    parseColor,
    describeColor,
    contrastRatio as computeContrastRatio,
    convertDataUnits,
    convertTimeUnits,
    textStats,
    md5Hex
} from './core.js';

/* ==========================================================================
   DEVWORKSPACE v8.6 · INFORMATIC EDITION ENGINE
   Arquitectura modular, limpia y compatible con LocalStorage + Firebase
   ========================================================================== */

const STORAGE_KEY = 'devworkspace_v7_state';
// Claves de versiones anteriores: si la clave actual no existe se rescatan
// los datos compatibles para no perder horario/tareas al actualizar.
const LEGACY_STORAGE_KEYS = [
    'devworkspace_v7_1_studio_state',
    'devworkspace_v7_0_studio_state',
    'devworkspace_v6_0_state',
    'devworkspace_v5_1_state',
    'devworkspace_v5_0_state',
    'devworkspace_v4_0_state'
];
const SNAPSHOTS_KEY = 'devworkspace_v7_snapshots';
const CLOUD_OWNER_KEY = 'devworkspace_cloud_owner_uid';
/* Registro único de temas: selector, galería y validación salen de aquí.
   colors = [fondo, tarjeta, acento primario, acento secundario] para la muestra. */
const THEME_PRESETS = [
    { id: 'cyberpunk', name: 'Cyberpunk', kind: 'Oscuro', colors: ['#060813', '#0d131f', '#38bdf8', '#a855f7'] },
    { id: 'dracula', name: 'Drácula', kind: 'Oscuro', colors: ['#1e1f29', '#282a36', '#8be9fd', '#bd93f9'] },
    { id: 'valorant', name: 'Valorant', kind: 'Oscuro', colors: ['#0b1118', '#151d27', '#00ffcc', '#ff4655'] },
    { id: 'minecraft', name: 'Minecraft', kind: 'Oscuro', colors: ['#141414', '#212121', '#55ffff', '#55ff55'] },
    { id: 'retro', name: 'Retro CRT', kind: 'Oscuro', colors: ['#030704', '#071309', '#22d3ee', '#4ade80'] },
    { id: 'daylight', name: 'Alto Contraste Día', kind: 'Claro', colors: ['#e8eef5', '#ffffff', '#0369a1', '#6d28d9'] },
    { id: 'papel', name: 'Papel', kind: 'Claro', colors: ['#f5efe3', '#fffaf0', '#9a3412', '#6d28d9'] },
    { id: 'arena', name: 'Arena', kind: 'Claro', colors: ['#e9e2d5', '#f7f2e7', '#0f766e', '#7c2d12'] },
    { id: 'oceano', name: 'Océano', kind: 'Oscuro', colors: ['#04141f', '#082635', '#2dd4bf', '#38bdf8'] },
    { id: 'bosque', name: 'Bosque', kind: 'Oscuro', colors: ['#0a1710', '#12261a', '#a3e635', '#fbbf24'] },
    { id: 'atardecer', name: 'Atardecer', kind: 'Oscuro', colors: ['#1d0f1e', '#2b1626', '#fb923c', '#f472b6'] },
    { id: 'rosa', name: 'Rosa Pastel', kind: 'Claro', colors: ['#fdf2f8', '#fff7fb', '#be185d', '#7c3aed'] },
    { id: 'terminal', name: 'Terminal Verde', kind: 'Oscuro', colors: ['#000000', '#061206', '#4ade80', '#a3e635'] },
    { id: 'contraste', name: 'Alto Contraste', kind: 'Oscuro', colors: ['#000000', '#0a0a0a', '#facc15', '#67e8f9'] }
];
const THEME_IDS = [...THEME_PRESETS.map(t => t.id), 'custom'];
const CUSTOM_THEME_VARS = ['--bg-color', '--card-bg', '--card-border', '--text-main', '--accent-cyan', '--accent-violet', '--accent-cyan-rgb', '--accent-violet-rgb', '--text-muted', '--text-dim', '--card-header-bg', '--surface-input', '--surface-subtle'];
const STUDIO_IFRAME_ORIGIN = 'null';
const SYNC_DEBOUNCE_MS = 350;
const FIREBASE_SDK_BASE = 'https://www.gstatic.com/firebasejs/10.12.2';

/* --------------------------------------------------------------------------
   ESTADO GLOBAL INICIAL
   -------------------------------------------------------------------------- */
const defaultState = {
    meta: {
        updatedAt: 0
    },
    activeWorkspace: 'cockpit',
    density: 'airy',
    theme: 'cyberpunk',
    customTheme: {
        name: 'Mi Tema',
        bg: '#060813',
        card: '#0d131f',
        border: '#1e293b',
        text: '#f1f5f9',
        cyan: '#38bdf8',
        violet: '#a855f7'
    },
    appearance: {
        fontSans: 'Inter',
        fontMono: 'JetBrains Mono',
        studioFont: '',
        uiScale: '1',
        favoriteFonts: ['Inter', 'JetBrains Mono', 'Fira Code', 'Space Grotesk', 'Orbitron']
    },
    weather: {
        enabled: false,
        lat: 38.68,
        lon: -6.41,
        label: 'Almendralejo'
    },
    schedule: [],
    deliveries: [],
    tasks: [],
    kanban: [
        { id: 'kb-1', title: 'Configurar entornos y SDK', subject: 'DAM', status: 'done', priority: 'low', pomos: 1 },
        { id: 'kb-2', title: 'Repasar Consultas SQL y Joins', subject: 'Bases de datos', status: 'doing', priority: 'high', pomos: 3 },
        { id: 'kb-3', title: 'Arquitectura REST & JSON', subject: 'Acceso a Datos', status: 'todo', priority: 'medium', pomos: 2 }
    ],
    grades: [
        {
            id: 'gr-1',
            name: 'Acceso a Datos',
            target: 5.0,
            credits: 6,
            items: [
                { id: 'gi-1', title: 'Práctica Ficheros XML/JSON', score: 8.5, weight: 30 },
                { id: 'gi-2', title: 'Examen Parcial 1', score: 7.0, weight: 40 }
            ]
        }
    ],
    flashcards: [
        { id: 'fc-1', subject: 'Redes', question: '¿Qué puerto usa SSH por defecto y qué protocolo de transporte emplea?', answer: 'Puerto 22 sobre TCP.', mastered: false },
        { id: 'fc-2', subject: 'Bases de datos', question: '¿Qué significan las siglas ACID en transacciones?', answer: 'Atomicidad, Consistencia, Aislamiento y Durabilidad.', mastered: false }
    ],
    bugLogs: [],
    doubts: [],
    teamProjects: [],
    notes: {
        general: '# Bienvenido a DevWorkspace v8.6 Informatic Edition\n\n- Usa **Live Code Studio** para probar HTML, CSS y JS en vivo.\n- Personaliza fuentes desde **Fuentes y temas**.',
        comandos: '# Comandos frecuentes\n\n```bash\ndocker ps -a\nsystemctl status nginx\n```',
        clases: '# Apuntes de clase\n\n> Usa el botón **Vista previa** para visualizar tus notas formateadas.'
    },
    noteRevisions: {
        general: [],
        comandos: [],
        clases: []
    },
    stickyNote: '',
    servers: [],
    infraChangelog: [],
    customSnippets: [],
    bookmarks: [
        { id: 'bm-1', name: 'MDN Web Docs', url: 'https://developer.mozilla.org/es/' },
        { id: 'bm-2', name: 'Google Fonts', url: 'https://fonts.google.com/' },
        { id: 'bm-3', name: 'DevDocs', url: 'https://devdocs.io/' }
    ],
    studioCurrent: {
        title: 'Mi Proyecto Web',
        html: '<div class="hero-card">\n  <span class="tag">INFORMATIC EDITION v8.6</span>\n  <h1>Hola, DevWorkspace</h1>\n  <p>Edita el código HTML, CSS o JS a la izquierda y mira el resultado al instante.</p>\n  <button id="demo-btn">Probar Interacción</button>\n</div>',
        css: '* { box-sizing: border-box; margin: 0; padding: 0; }\nbody {\n  min-height: 100vh;\n  display: grid;\n  place-items: center;\n  background: #060813;\n  color: #f1f5f9;\n  font-family: system-ui, sans-serif;\n  padding: 20px;\n}\n.hero-card {\n  background: #0d131f;\n  border: 1px solid #38bdf8;\n  border-radius: 14px;\n  padding: 28px;\n  max-width: 440px;\n  text-align: center;\n  box-shadow: 0 0 28px rgba(56, 189, 248, 0.22);\n}\n.tag {\n  display: inline-block;\n  font-size: 11px;\n  letter-spacing: 1px;\n  color: #38bdf8;\n  border: 1px solid rgba(56, 189, 248, 0.4);\n  padding: 3px 8px;\n  border-radius: 6px;\n  margin-bottom: 12px;\n}\nh1 { margin-bottom: 10px; font-size: 1.6rem; }\np { color: #94a3b8; line-height: 1.5; margin-bottom: 18px; }\nbutton {\n  background: #38bdf8;\n  color: #040711;\n  border: none;\n  padding: 10px 18px;\n  border-radius: 8px;\n  font-weight: 700;\n  cursor: pointer;\n}\nbutton:hover { opacity: 0.9; }',
        js: 'const btn = document.getElementById("demo-btn");\nlet clicks = 0;\nbtn?.addEventListener("click", () => {\n  clicks++;\n  console.log(`Botón pulsado ${clicks} ${clicks === 1 ? "vez" : "veces"}`);\n  btn.textContent = `Pulsado (${clicks})`;\n});'
    },
    studioProjects: [],
    studyStats: {
        totalMinutes: 0,
        dailyLog: {}
    },
    studyPlanner: {
        hoursPerDay: 2,
        sessionMins: 25,
        horizonDays: 7,
        plan: []
    },
    favoriteUtilities: []
};

let appState = cloneState(defaultState);

/* Variables de runtime (no persistentes) */
let currentTaskFilter = 'all';
let currentTaskBlockFilter = 'all';
let currentTaskSort = 'created';
let currentDeliveriesFilter = 'all';
let currentNotesTab = 'general';
let isNotesPreviewMode = false;
let scheduleShowTable = false;
let examCramOnly = false;
let currentFlashcardIndex = 0;
let currentFlashcardFlipped = false;
let linkedPomodoroTaskId = '';

/* Reloj real y Pomodoro */
let clockOffsetMs = 0;
let clockSyncedOnce = false;
let clockSyncInFlight = null;
const CLOCK_MAX_OFFSET_MS = 24 * 60 * 60 * 1000;
// Epoch actual corregido por la hora de red si se pudo sincronizar. Todo lo
// que se muestra o se compara como hora de pared se convierte a
// Europe/Madrid: nunca se usa la zona horaria del dispositivo.
function nowMs() { return Date.now() + clockOffsetMs; }
function nowDate() { return new Date(nowMs()); }
let pomoInterval = null;
let pomoRemainingSec = 25 * 60;
let pomoMode = 'focus';
let pomoInitialMins = 25;
let pomoPaused = false;

/* Web Audio */
let audioCtx = null;
let audioMasterGain = null;
let audioActiveNodes = [];
let isAudioPlaying = false;

/* Live Code Studio */
let studioConsoleLogs = [];
let studioHasRun = false;
let currentStudioEditorTab = 'html';
let lastPreviewedGoogleFont = 'JetBrains Mono';
let draggedKanbanId = null;
let studioAutoRunSuppressed = false;
let studioCleanSnapshot = '';
let currentStudioProjectId = null;

/* Firebase & PWA */
let firebaseModulesPromise = null;
let firebaseApp = null;
let firebaseAuth = null;
let firebaseDb = null;
let currentCloudUser = null;
let isRegisterMode = false;
let deferredInstallPrompt = null;
let waitingServiceWorker = null;
let lastWeatherFetchMs = 0;
let pendingCloudUpload = false;
let lastCloudSyncTimestamp = 0;
let isApplyingRemoteState = false;
let lastOwnerMismatchWarnedUid = null;

/* Undo y Edición */
let lastUndoAction = null;
let activeEditContext = null;

/* --------------------------------------------------------------------------
   UTILIDADES BASE, CODIFICACIÓN Y ALMACENAMIENTO
   -------------------------------------------------------------------------- */
function cloneState(obj) {
    if (typeof structuredClone === 'function') {
        return structuredClone(obj);
    }
    return JSON.parse(JSON.stringify(obj));
}

function fmtEs(n, dec = 1) { return Number(n).toFixed(dec).replace('.', ','); }

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Argumento seguro para handlers inline: escapeHtml no basta dentro de
// onclick="fn('...')" porque el navegador decodifica &#39; antes de
// ejecutar el JS y una comilla en el dato rompe el string (inyección).
// Se codifica en URI y se decodifica en el handler con decodeURIComponent.
function jsArg(str) {
    return encodeURIComponent(String(str ?? '')).replace(/'/g, '%27');
}

function generateId(prefix = 'id') {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function utf8ToBase64(text) {
    const bytes = new TextEncoder().encode(String(text));
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

function base64ToUtf8(b64) {
    const binary = atob(String(b64).trim());
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
}

function copyTextToClipboard(text, okMsg = 'Copiado al portapapeles') {
    if (!navigator.clipboard) {
        showToast('Portapapeles no disponible en este contexto', 'error');
        return;
    }
    navigator.clipboard.writeText(String(text))
        .then(() => showToast(okMsg, 'success'))
        .catch(() => showToast('No se pudo copiar al portapapeles', 'error'));
}

function copyElementValue(elId) {
    const el = document.getElementById(elId);
    if (!el) return;
    const val = 'value' in el ? el.value : el.textContent;
    if (!String(val).trim()) return showToast('No hay nada que copiar', 'error');
    copyTextToClipboard(val);
}

function showToast(message, type = 'info', actionLabel = '', onAction = null, secondLabel = '', onSecond = null) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast._dwAction = typeof onAction === 'function';
    toast.className = `toast ${type === 'success' ? 'toast-success' : type === 'error' ? 'toast-error' : ''}`;

    const textSpan = document.createElement('span');
    textSpan.textContent = message;
    toast.appendChild(textSpan);

    if (actionLabel && typeof onAction === 'function') {
        const actionBtn = document.createElement('button');
        actionBtn.type = 'button';
        actionBtn.className = 'btn-cyan btn-sm';
        actionBtn.textContent = actionLabel;
        actionBtn.onclick = () => {
            onAction();
            toast.remove();
        };
        toast.appendChild(actionBtn);
    }

    if (secondLabel && typeof onSecond === 'function') {
        const secondBtn = document.createElement('button');
        secondBtn.type = 'button';
        secondBtn.className = 'btn-ghost btn-sm';
        secondBtn.textContent = secondLabel;
        secondBtn.onclick = () => {
            onSecond();
            toast.remove();
        };
        toast.appendChild(secondBtn);
    }

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(8px)';
        setTimeout(() => toast.remove(), 250);
    }, secondLabel ? 12000 : actionLabel ? 5500 : 3200);
    return toast;
}

function registerUndo(label, restoreFn) {
    // Cada toast deshace SU acción; el anterior se retira para no
    // ejecutar por error la última acción global registrada.
    if (lastUndoAction?.toast) lastUndoAction.toast.remove();
    let done = false;
    const toast = showToast(label, 'info', '↩️ Deshacer', () => {
        if (done) return;
        done = true;
        if (lastUndoAction?.toast === toast) lastUndoAction = null;
        restoreFn();
        saveState();
        renderAll();
        showToast('Acción deshecha', 'success');
    });
    lastUndoAction = { label, restoreFn, toast };
}

function cancelDeliveryForm() {
    ['deliv-title', 'deliv-subject', 'deliv-datetime'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    const form = document.getElementById('form-add-delivery');
    if (form) form.style.display = 'none';
}

function toggleForm(formId) {
    const el = document.getElementById(formId);
    if (!el) return;
    const isVisible = el.style.display === 'block';
    if (isVisible && formId === 'form-add-delivery') {
        const hasText = ['deliv-title', 'deliv-subject', 'deliv-datetime']
            .some(id => (document.getElementById(id)?.value || '').trim());
        if (hasText && !confirm('Tienes una entrega a medio escribir. ¿Descartarla?')) return;
        if (hasText) cancelDeliveryForm();
        return;
    }
    el.style.display = isVisible ? 'none' : 'block';
    if (!isVisible) {
        const firstInput = el.querySelector('input, select, textarea');
        if (firstInput) firstInput.focus();
    }
}

let pendingSaveTimer = null;
let pendingSaveOptions = {};
// Al teclear en notas/Studio no se serializa todo el estado en cada tecla:
// se agrupa en un guardado cada 400 ms y se vuelca al ocultar/cerrar la pestaña.
function saveStateSoon(options = {}) {
    pendingSaveOptions = options;
    clearTimeout(pendingSaveTimer);
    pendingSaveTimer = setTimeout(() => {
        pendingSaveTimer = null;
        saveState(pendingSaveOptions);
    }, 200);
}

function flushPendingSave() {
    if (pendingSaveTimer === null) return;
    clearTimeout(pendingSaveTimer);
    pendingSaveTimer = null;
    saveState(pendingSaveOptions);
}

function saveState(options = {}) {
    clearTimeout(pendingSaveTimer);
    pendingSaveTimer = null;
    const { skipTimestamp = false, skipCloud = false } = options;
    try {
        if (!skipTimestamp && !isApplyingRemoteState) {
            appState.meta = appState.meta || {};
            appState.meta.updatedAt = nowMs();
        }
        const serialized = JSON.stringify(appState);
        localStorage.setItem(STORAGE_KEY, serialized);
        updateStorageQuotaBadge(serialized.length);
        if (currentCloudUser && !skipCloud && !isApplyingRemoteState) {
            pendingCloudUpload = true;
            updateSyncStatus('saving');
            scheduleCloudSync();
        }
    } catch (_) {
        showToast('Error al guardar estado local (cuota llena)', 'error');
    }
}

// Garantiza los tipos que espera el renderizado aunque el estado venga de
// una versión anterior, de la nube o de un backup importado/corrupto:
// un solo campo con tipo inesperado no debe tumbar toda la app.
function normalizeLoadedState(state) {
    if (!state || typeof state !== 'object' || Array.isArray(state)) {
        return cloneState(defaultState);
    }
    const str = (v, def = '') => (typeof v === 'string' ? v : v == null ? def : String(v));
    const num = (v, def = 0) => (Number.isFinite(Number(v)) ? Number(v) : def);
    const obj = (v, def) => (v && typeof v === 'object' && !Array.isArray(v) ? v : cloneState(def));
    // Los IDs se interpolan en handlers inline: solo se aceptan IDs seguros
    // y únicos; el resto se regenera (p. ej. backups manipulados).
    const ensureIds = (list, prefix) => {
        const seen = new Set();
        list.forEach(item => {
            if (typeof item.id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(item.id) || seen.has(item.id)) {
                item.id = generateId(prefix);
            }
            seen.add(item.id);
        });
    };
    const cleanList = (key, prefix, fix) => {
        if (!Array.isArray(state[key])) state[key] = cloneState(defaultState[key]);
        state[key] = state[key].filter(item => item && typeof item === 'object' && !Array.isArray(item));
        state[key].forEach(fix);
        ensureIds(state[key], prefix);
    };

    state.meta = obj(state.meta, defaultState.meta);
    state.meta.updatedAt = num(state.meta.updatedAt, 0);
    state.customTheme = { ...cloneState(defaultState.customTheme), ...obj(state.customTheme, defaultState.customTheme) };
    Object.keys(defaultState.customTheme).forEach(k => { state.customTheme[k] = str(state.customTheme[k], defaultState.customTheme[k]); });
    // Colores personalizados: solo #rrggbb (inputs type=color y variables CSS);
    // un color importado inválido dejaba textos ilegibles o inputs en negro.
    ['bg', 'card', 'border', 'text', 'cyan', 'violet'].forEach(k => {
        if (!/^#[0-9a-fA-F]{6}$/.test(state.customTheme[k])) state.customTheme[k] = defaultState.customTheme[k];
    });
    state.customTheme.name = state.customTheme.name.trim() || defaultState.customTheme.name;
    state.appearance = { ...cloneState(defaultState.appearance), ...obj(state.appearance, defaultState.appearance) };
    ['fontSans', 'fontMono', 'studioFont', 'uiScale'].forEach(k => { state.appearance[k] = str(state.appearance[k], defaultState.appearance[k]); });
    // Los nombres de fuente se interpolan en variables CSS entre comillas:
    // fuera caracteres que rompan la declaración.
    const cleanFont = f => f.replace(/['"\\;{}<>]/g, '').trim();
    state.appearance.fontSans = cleanFont(state.appearance.fontSans) || defaultState.appearance.fontSans;
    state.appearance.fontMono = cleanFont(state.appearance.fontMono) || defaultState.appearance.fontMono;
    state.appearance.studioFont = cleanFont(state.appearance.studioFont);
    if (!['0.9', '1', '1.08', '1.15'].includes(state.appearance.uiScale)) state.appearance.uiScale = '1';
    state.appearance.favoriteFonts = Array.isArray(state.appearance.favoriteFonts)
        ? [...new Set(state.appearance.favoriteFonts.filter(f => typeof f === 'string').map(cleanFont).filter(Boolean))]
        : [...defaultState.appearance.favoriteFonts];
    state.weather = { ...cloneState(defaultState.weather), ...obj(state.weather, defaultState.weather) };
    state.weather.enabled = Boolean(state.weather.enabled);
    state.weather.lat = Math.min(90, Math.max(-90, num(state.weather.lat, defaultState.weather.lat)));
    state.weather.lon = Math.min(180, Math.max(-180, num(state.weather.lon, defaultState.weather.lon)));
    state.weather.label = str(state.weather.label, defaultState.weather.label);
    state.studioCurrent = { ...cloneState(defaultState.studioCurrent), ...obj(state.studioCurrent, defaultState.studioCurrent) };
    ['title', 'html', 'css', 'js'].forEach(k => { state.studioCurrent[k] = str(state.studioCurrent[k], defaultState.studioCurrent[k]); });
    state.studyStats = obj(state.studyStats, defaultState.studyStats);
    state.studyStats.totalMinutes = Math.max(0, num(state.studyStats.totalMinutes, 0));
    state.studyStats.dailyLog = obj(state.studyStats.dailyLog, {});
    Object.keys(state.studyStats.dailyLog).forEach(k => {
        const v = num(state.studyStats.dailyLog[k], 0);
        if (v > 0) state.studyStats.dailyLog[k] = v; else delete state.studyStats.dailyLog[k];
    });
    state.noteRevisions = obj(state.noteRevisions, defaultState.noteRevisions);
    ['general', 'comandos', 'clases'].forEach(k => {
        state.noteRevisions[k] = Array.isArray(state.noteRevisions[k])
            ? state.noteRevisions[k].filter(r => r && typeof r === 'object')
            : [];
        state.noteRevisions[k].forEach(r => { r.date = str(r.date); r.content = str(r.content); });
        ensureIds(state.noteRevisions[k], 'rev');
    });
    if (!state.notes || typeof state.notes !== 'object') state.notes = cloneState(defaultState.notes);
    ['general', 'comandos', 'clases'].forEach(key => {
        if (typeof state.notes[key] !== 'string') state.notes[key] = defaultState.notes[key];
    });
    state.stickyNote = str(state.stickyNote);
    state.studyPlanner = { ...cloneState(defaultState.studyPlanner), ...obj(state.studyPlanner, defaultState.studyPlanner) };
    state.studyPlanner.hoursPerDay = Math.min(12, Math.max(0.5, num(state.studyPlanner.hoursPerDay, 2) || 2));
    state.studyPlanner.sessionMins = Math.min(90, Math.max(10, Math.round(num(state.studyPlanner.sessionMins, 25)) || 25));
    state.studyPlanner.horizonDays = Math.min(30, Math.max(1, Math.round(num(state.studyPlanner.horizonDays, 7)) || 7));
    state.studyPlanner.plan = Array.isArray(state.studyPlanner.plan)
        ? state.studyPlanner.plan.filter(x => x && typeof x === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(x.date))
        : [];
    state.studyPlanner.plan.forEach(x => {
        x.subject = str(x.subject, 'General'); x.title = str(x.title, 'Sesión de estudio');
        x.mins = Math.min(180, Math.max(5, Math.round(num(x.mins, 25)) || 25));
        x.done = Boolean(x.done); x.reason = str(x.reason);
    });
    ensureIds(state.studyPlanner.plan, 'plan');
    state.favoriteUtilities = Array.isArray(state.favoriteUtilities)
        ? [...new Set(state.favoriteUtilities.filter(x => typeof x === 'string'))].slice(0, 30)
        : [];
    if (!['cockpit', 'studio', 'academy', 'devlab', 'fonts'].includes(state.activeWorkspace)) state.activeWorkspace = 'cockpit';
    if (!['airy', 'compact'].includes(state.density)) state.density = 'airy';
    if (!THEME_IDS.includes(state.theme)) state.theme = 'cyberpunk';

    cleanList('schedule', 'sch', c => {
        c.day = Math.min(6, Math.max(0, Math.trunc(num(c.day, 1))));
        const validTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
        c.start = validTime(c.start) ? c.start : '08:30';
        c.end = validTime(c.end) ? c.end : '09:25';
        c.subject = str(c.subject, 'Asignatura'); c.room = str(c.room);
    });
    cleanList('deliveries', 'deliv', d => {
        d.title = str(d.title, 'Entrega'); d.subject = str(d.subject, 'General');
        d.datetime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(str(d.datetime)) ? str(d.datetime) : '';
        d.alertMins = Math.max(0, num(d.alertMins, 0));
        // Formato antiguo de entregas: completed + type en inglés.
        if (d.done === undefined) d.done = Boolean(d.completed);
        d.done = Boolean(d.done); d.notified = Boolean(d.notified);
        d.completedAt = /^\d{4}-\d{2}-\d{2}$/.test(d.completedAt) ? d.completedAt : '';
        if (d.type === 'exam') d.type = 'Examen';
        if (d.type === 'practice') d.type = 'Práctica';
        d.type = str(d.type, 'Práctica');
    });
    cleanList('tasks', 'task', t => {
        t.text = str(t.text);
        t.block = ['morning', 'afternoon', 'night'].includes(t.block) ? t.block : 'afternoon';
        t.priority = ['high', 'medium', 'low'].includes(t.priority) ? t.priority : 'medium';
        t.date = /^\d{4}-\d{2}-\d{2}$/.test(t.date) ? t.date : '';
        t.repeat = ['daily', 'weekly', 'monthly'].includes(t.repeat) ? t.repeat : '';
        t.done = Boolean(t.done); t.pomosSpent = Math.max(0, num(t.pomosSpent, 0));
        t.completedAt = /^\d{4}-\d{2}-\d{2}$/.test(t.completedAt) ? t.completedAt : '';
        t.createdAt = num(t.createdAt, 0);
        t.subtasks = Array.isArray(t.subtasks) ? t.subtasks.filter(s => s && typeof s === 'object') : [];
        t.subtasks.forEach(s => { s.text = str(s.text); s.done = Boolean(s.done); });
        ensureIds(t.subtasks, 'sub');
    });
    cleanList('kanban', 'kb', k => {
        k.title = str(k.title); k.subject = str(k.subject, 'DAM');
        k.status = ['todo', 'doing', 'done'].includes(k.status) ? k.status : 'todo';
        k.priority = ['high', 'medium', 'low'].includes(k.priority) ? k.priority : 'medium';
        k.pomos = Math.min(20, Math.max(1, Math.round(num(k.pomos, 2)) || 1));
    });
    cleanList('grades', 'gr', g => {
        g.name = str(g.name, 'Asignatura');
        g.target = Math.min(10, Math.max(0, num(g.target, 5)));
        g.credits = Math.min(30, Math.max(1, num(g.credits, 6) || 1));
        g.items = Array.isArray(g.items) ? g.items.filter(i => i && typeof i === 'object') : [];
        g.items.forEach(i => {
            i.title = str(i.title, 'Prueba');
            i.score = Math.min(10, Math.max(0, num(i.score, 0)));
            i.weight = Math.min(100, Math.max(0, num(i.weight, 0)));
        });
        ensureIds(g.items, 'gi');
    });
    cleanList('flashcards', 'fc', f => {
        f.subject = str(f.subject, 'General'); f.question = str(f.question); f.answer = str(f.answer);
        f.mastered = Boolean(f.mastered);
        f.due = /^\d{4}-\d{2}-\d{2}$/.test(f.due) ? f.due : '';
        f.interval = Math.min(90, Math.max(0, Math.round(num(f.interval, 0))));
        f.reps = Math.max(0, Math.round(num(f.reps, 0)));
        f.lapses = Math.max(0, Math.round(num(f.lapses, 0)));
    });
    cleanList('bugLogs', 'bug', b => {
        b.subject = str(b.subject, 'Dev'); b.error = str(b.error); b.cause = str(b.cause, '-');
        b.fix = str(b.fix, '-'); b.date = str(b.date);
    });
    cleanList('doubts', 'dbt', d => { d.subj = str(d.subj, 'Clase'); d.text = str(d.text); d.resolved = Boolean(d.resolved); });
    cleanList('teamProjects', 'prj', p => {
        p.name = str(p.name); p.repo = str(p.repo); p.working = str(p.working, '-'); p.pending = str(p.pending, '-');
    });
    cleanList('servers', 'srv', s => {
        s.name = str(s.name); s.ip = str(s.ip); s.port = str(s.port, '22');
        s.creds = str(s.creds, ''); s.logs = str(s.logs, ''); s.port = str(s.port, '');
    });
    cleanList('infraChangelog', 'chg', i => { i.date = str(i.date); i.text = str(i.text); });
    cleanList('customSnippets', 'snip', s => { s.title = str(s.title); s.cat = str(s.cat, 'Custom'); s.cmd = str(s.cmd); });
    cleanList('bookmarks', 'bm', b => { b.name = str(b.name); b.url = str(b.url); });
    cleanList('studioProjects', 'stp', p => {
        p.title = str(p.title, 'Proyecto'); p.html = str(p.html); p.css = str(p.css);
        p.js = str(p.js); p.updatedAt = str(p.updatedAt);
    });
    // Textos por defecto de versiones anteriores guardados en el estado:
    // se actualizan sin tocar notas/código que el usuario haya escrito.
    const upgradeDefaultText = (value) => typeof value === 'string'
        ? value.replace(/DevWorkspace v8\.[0-5]/g, 'DevWorkspace v8.6')
            .replace(/INFORMATIC EDITION v8\.[0-5]/g, 'INFORMATIC EDITION v8.6')
            .replace(/¡Hola DevWorkspace v8\.[0-5]!/g, '¡Hola, DevWorkspace v8.6!')
            .replace(/\*\*Fonts & Temas\*\*/g, '**Fuentes y temas**')
            .replace(/Botón pulsado \$\{clicks\} veces/g, "Botón pulsado ${clicks} ${clicks === 1 ? 'vez' : 'veces'}")
        : value;
    if (state.notes && typeof state.notes === 'object') {
        Object.keys(state.notes).forEach(k => { state.notes[k] = upgradeDefaultText(state.notes[k]); });
    }
    if (state.studioCurrent && typeof state.studioCurrent === 'object') {
        ['html', 'css', 'js'].forEach(k => { state.studioCurrent[k] = upgradeDefaultText(state.studioCurrent[k]); });
    }
    (state.studioProjects || []).forEach(p => {
        ['html', 'css', 'js'].forEach(k => { p[k] = upgradeDefaultText(p[k]); });
    });
    return state;
}

// Rescata los campos compatibles de un estado de versión anterior.
function migrateLegacyState(legacy) {
    const migrated = {};
    ['schedule', 'tasks', 'deliveries', 'kanban', 'bookmarks', 'servers'].forEach(key => {
        if (Array.isArray(legacy[key])) migrated[key] = legacy[key];
    });
    if (legacy.notes && typeof legacy.notes === 'object') {
        const tabs = legacy.notes.tabs;
        if (tabs && typeof tabs === 'object') {
            migrated.notes = {
                general: typeof tabs.general === 'string' ? tabs.general : defaultState.notes.general,
                comandos: typeof tabs.commands === 'string' ? tabs.commands : defaultState.notes.comandos,
                clases: typeof tabs.classes === 'string' ? tabs.classes : defaultState.notes.clases
            };
        }
        if (typeof legacy.notes.sticky === 'string') migrated.stickyNote = legacy.notes.sticky;
    }
    if (legacy.studio && typeof legacy.studio === 'object') {
        migrated.studioCurrent = {
            title: defaultState.studioCurrent.title,
            html: typeof legacy.studio.html === 'string' ? legacy.studio.html : defaultState.studioCurrent.html,
            css: typeof legacy.studio.css === 'string' ? legacy.studio.css : defaultState.studioCurrent.css,
            js: typeof legacy.studio.js === 'string' ? legacy.studio.js : defaultState.studioCurrent.js
        };
        if (Array.isArray(legacy.studio.savedProjects)) migrated.studioProjects = legacy.studio.savedProjects;
    }
    return migrated;
}

function loadLocalState() {
    try {
        let raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            for (const legacyKey of LEGACY_STORAGE_KEYS) {
                const legacyRaw = localStorage.getItem(legacyKey);
                if (!legacyRaw) continue;
                const legacy = JSON.parse(legacyRaw);
                if (legacy && typeof legacy === 'object') {
                    appState = normalizeLoadedState(
                        mergeState(cloneState(defaultState), migrateLegacyState(legacy))
                    );
                    saveState({ skipTimestamp: true, skipCloud: true });
                    return;
                }
            }
            return;
        }
        const parsed = JSON.parse(raw);
        appState = normalizeLoadedState(mergeState(cloneState(defaultState), parsed));
        updateStorageQuotaBadge(raw.length);
    } catch (_) {
        appState = cloneState(defaultState);
    }
}

function updateStorageQuotaBadge(bytesLen) {
    const badge = document.getElementById('storage-quota-badge');
    if (!badge) return;
    let snapshotsLen = 0;
    try { snapshotsLen = (localStorage.getItem(SNAPSHOTS_KEY) || '').length; } catch (_) { /* sin acceso */ }
    const kb = ((bytesLen + snapshotsLen) / 1024).toFixed(1).replace('.', ',');
    badge.textContent = `Almacenamiento: ${kb} kB`;
}

/* --------------------------------------------------------------------------
   NAVEGACIÓN DE WORKSPACES Y PERFILES
   -------------------------------------------------------------------------- */
function switchWorkspace(wsName, options = {}) {
    appState.activeWorkspace = wsName;
    document.querySelectorAll('.workspace-view').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.ws-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.ws === wsName);
        if (btn.dataset.ws === wsName) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
    });
    const target = document.getElementById(`ws-${wsName}`);
    if (target) target.classList.add('active');
    // Solo se renderiza el workspace visible; el resto queda marcado
    // como pendiente y se pinta al entrar (con muchos datos, renderAll
    // pintaba las 5 vistas aunque 4 estuvieran ocultas).
    if (dirtyWorkspaces.has(wsName)) renderWorkspace(wsName);
    if (options.scrollTop !== false) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });

    if (wsName === 'studio') {
        // Tras importar/restaurar datos no se ejecuta el código importado
        // sin que el usuario pulse Ejecutar.
        if (studioAutoRunSuppressed) studioAutoRunSuppressed = false;
        else if (document.getElementById('studio-autorun')?.checked !== false) runStudioPreview();
        updateStudioEditorMetrics();
    }
    saveState({ skipTimestamp: true, skipCloud: true });
}

function applyWorkspacePreset(preset) {
    const allCardIds = [
        'card-schedule', 'card-deliveries', 'card-tasks', 'card-pomodoro',
        'card-notes', 'card-kanban', 'card-grades', 'card-study-hub',
        'card-projects', 'card-dev-toolbox', 'card-servers', 'card-snippets', 'card-bookmarks'
    ];

    allCardIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.remove('hidden-card');
    });

    examCramOnly = preset === 'exam';
    document.getElementById('btn-exam-cram-mode')?.classList.toggle('active', examCramOnly);
    document.getElementById('btn-exam-cram-mode')?.setAttribute('aria-pressed', String(examCramOnly));
    if (preset === 'today') {
        switchWorkspace('cockpit');
        ['card-notes'].forEach(id => document.getElementById(id)?.classList.add('hidden-card'));
    } else if (preset === 'exam') {
        switchWorkspace('academy');
        ['card-projects'].forEach(id => document.getElementById(id)?.classList.add('hidden-card'));
    } else if (preset === 'dev') {
        switchWorkspace('studio');
    } else if (preset === 'sysadmin') {
        switchWorkspace('devlab');
    }
    renderKanban();
    showToast(`Perfil aplicado: ${{ default: 'Vista completa', today: 'Solo hoy', exam: 'Modo examen', dev: 'Modo código', sysadmin: 'Modo Redes / Lab' }[preset] || preset}`, 'info');
}

let workspaceBeforeZen = null;
function toggleZenMode() {
    document.body.classList.toggle('zen-mode-active');
    const active = document.body.classList.contains('zen-mode-active');
    document.getElementById('btn-zen-mode')?.classList.toggle('active', active);
    document.getElementById('btn-zen-mode')?.setAttribute('aria-pressed', String(active));
    document.getElementById('btn-exit-zen')?.classList.toggle('is-hidden', !active);
    if (active) {
        workspaceBeforeZen = appState.activeWorkspace;
        switchWorkspace('cockpit');
    } else if (workspaceBeforeZen && workspaceBeforeZen !== 'cockpit') {
        switchWorkspace(workspaceBeforeZen);
        workspaceBeforeZen = null;
    }
}

function togglePresentationMode() {
    document.body.classList.toggle('presentation-mode-active');
    const active = document.body.classList.contains('presentation-mode-active');
    document.getElementById('btn-present-mode')?.classList.toggle('active', active);
    showToast(active ? 'Modo Clase activado: datos sensibles difuminados' : 'Modo Clase desactivado');
}

function toggleDensityMode() {
    appState.density = appState.density === 'compact' ? 'airy' : 'compact';
    applyDensityMode();
    saveState();
}

function applyDensityMode() {
    const isCompact = appState.density === 'compact';
    document.body.classList.toggle('density-compact', isCompact);
    const btn = document.getElementById('btn-density-mode');
    if (btn) btn.textContent = isCompact ? '📐 Compacto' : '📐 Aireado';
}

/* --------------------------------------------------------------------------
   TEMAS Y GOOGLE FONTS DINÁMICOS
   -------------------------------------------------------------------------- */
function applyTheme(themeName, options = {}) {
    if (!THEME_IDS.includes(themeName)) themeName = 'cyberpunk';
    appState.theme = themeName;
    document.documentElement.setAttribute('data-theme', themeName);
    const select = document.getElementById('theme-select');
    if (select) select.value = themeName;

    if (themeName === 'custom') {
        applyCustomThemeVariables(appState.customTheme);
    } else {
        CUSTOM_THEME_VARS.forEach(v => document.documentElement.style.removeProperty(v));
    }
    document.querySelectorAll('.theme-swatch').forEach(btn => {
        btn.setAttribute('aria-pressed', String(btn.dataset.theme === themeName));
    });
    syncCustomThemeInputs();
    if (options.save !== false) saveState();
}

function renderThemeGallery() {
    const box = document.getElementById('theme-gallery');
    if (!box) return;
    box.innerHTML = THEME_PRESETS.map(t => `
        <button type="button" class="theme-swatch" data-theme="${t.id}" aria-pressed="${appState.theme === t.id}"
            aria-label="Aplicar tema ${escapeHtml(t.name)}" onclick="applyTheme('${t.id}')">
            <span class="theme-swatch-colors">${t.colors.map(c => `<span style="background:${c}"></span>`).join('')}</span>
            <span class="theme-swatch-name">${escapeHtml(t.name)}</span>
            <span class="theme-swatch-kind">${escapeHtml(t.kind)}</span>
        </button>`).join('');
}

function syncCustomThemeInputs() {
    let c = appState.customTheme || defaultState.customTheme;
    // Con un preset activo, los selectores muestran los colores de ese
    // preset (antes seguían en los oscuros por defecto con Papel/Rosa).
    const preset = THEME_PRESETS.find(t => t.id === appState.theme);
    if (preset) {
        const cs = getComputedStyle(document.documentElement);
        const hex = (name, fallback) => {
            const v = cs.getPropertyValue(name).trim();
            if (/^#[0-9a-fA-F]{6}$/.test(v)) return v;
            const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(v);
            if (m) return '#' + [m[1], m[2], m[3]].map(n => Number(n).toString(16).padStart(2, '0')).join('');
            return fallback;
        };
        c = {
            name: preset.name,
            bg: hex('--bg-color', preset.colors[0]),
            card: hex('--card-bg', preset.colors[1]),
            border: hex('--card-border', preset.colors[2]),
            text: hex('--text-main', '#f1f5f9'),
            cyan: hex('--accent-cyan', preset.colors[2]),
            violet: hex('--accent-violet', preset.colors[3])
        };
    }
    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val;
    };
    setVal('custom-theme-name', c.name || 'Mi Tema');
    setVal('cp-bg', c.bg || '#060813');
    setVal('cp-card', c.card || '#0d131f');
    setVal('cp-border', c.border || '#1e293b');
    setVal('cp-text', c.text || '#f1f5f9');
    setVal('cp-cyan', c.cyan || '#38bdf8');
    setVal('cp-violet', c.violet || '#a855f7');
}

function hexLuminance(hex) {
    const m = /^#([0-9a-fA-F]{6})$/.exec(String(hex || ''));
    if (!m) return 0;
    const channels = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255)
        .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(hexA, hexB) {
    const [hi, lo] = [hexLuminance(hexA), hexLuminance(hexB)].sort((a, b) => b - a);
    return (hi + 0.05) / (lo + 0.05);
}

function applyCustomThemeVariables(c) {
    if (!c) return;
    const root = document.documentElement.style;
    root.setProperty('--bg-color', c.bg);
    root.setProperty('--card-bg', c.card);
    root.setProperty('--card-border', c.border);
    root.setProperty('--text-main', c.text);
    root.setProperty('--accent-cyan', c.cyan);
    root.setProperty('--accent-violet', c.violet);
    const rgbOf = hex => [0, 2, 4].map(i => parseInt(String(hex).slice(1 + i, 3 + i), 16)).join(', ');
    if (/^#[0-9a-fA-F]{6}$/.test(c.cyan)) root.setProperty('--accent-cyan-rgb', rgbOf(c.cyan));
    if (/^#[0-9a-fA-F]{6}$/.test(c.violet)) root.setProperty('--accent-violet-rgb', rgbOf(c.violet));
    // muted/dim y superficies no son personalizables: derivarlos de la
    // luminosidad de la tarjeta para que un fondo claro no deje texto ilegible.
    const lightCard = hexLuminance(c.card) > 0.35;
    root.setProperty('--text-muted', lightCard ? '#334155' : '#94a3b8');
    root.setProperty('--text-dim', lightCard ? '#475569' : '#76869c');
    root.setProperty('--card-header-bg', lightCard ? '#e2e8f0' : 'rgba(9, 14, 24, 0.82)');
    root.setProperty('--surface-input', lightCard ? '#ffffff' : 'rgba(0, 0, 0, 0.38)');
    root.setProperty('--surface-subtle', lightCard ? '#f1f5f9' : 'rgba(0, 0, 0, 0.28)');
}

function warnCustomThemeContrast(c) {
    const ratio = contrastRatio(c.text, c.card);
    if (ratio < 4.5) {
        showToast(`Aviso: tu texto sobre la tarjeta contrasta ${fmtEs(ratio, 1)}:1 (mínimo legible 4,5:1)`, 'error');
    }
}

function previewCustomThemeColors() {
    appState.customTheme = {
        name: document.getElementById('custom-theme-name')?.value || 'Mi Tema',
        bg: document.getElementById('cp-bg')?.value || '#060813',
        card: document.getElementById('cp-card')?.value || '#0d131f',
        border: document.getElementById('cp-border')?.value || '#1e293b',
        text: document.getElementById('cp-text')?.value || '#f1f5f9',
        cyan: document.getElementById('cp-cyan')?.value || '#38bdf8',
        violet: document.getElementById('cp-violet')?.value || '#a855f7'
    };
    // Previsualizar siempre, aunque el tema activo sea otro: las variables
    // inline pisan el preset hasta que se elija un tema en el selector.
    // El borrador se guarda para no perderlo al recargar.
    applyCustomThemeVariables(appState.customTheme);
    saveStateSoon({ skipCloud: true });
}

function activateCustomTheme() {
    previewCustomThemeColors();
    applyTheme('custom');
    showToast(`Tema personalizado "${appState.customTheme.name}" activado`, 'success');
    warnCustomThemeContrast(appState.customTheme);
}

function exportCustomThemeJson() {
    previewCustomThemeColors();
    const blob = new Blob([JSON.stringify(appState.customTheme, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(appState.customTheme.name || 'tema-devworkspace').toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importCustomThemeJson(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
        try {
            const parsed = JSON.parse(String(e.target?.result || '{}'));
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Formato inválido');
            const merged = mergeState(cloneState(defaultState.customTheme), parsed);
            ['bg', 'card', 'border', 'text', 'cyan', 'violet'].forEach(k => {
                if (!/^#[0-9a-fA-F]{6}$/.test(String(merged[k] || ''))) merged[k] = defaultState.customTheme[k];
            });
            merged.name = String(merged.name || 'Mi Tema').trim() || 'Mi Tema';
            appState.customTheme = merged;
            syncCustomThemeInputs();
            applyTheme('custom');
            showToast(`Tema "${appState.customTheme.name}" importado`, 'success');
            warnCustomThemeContrast(appState.customTheme);
        } catch (_) {
            showToast('Archivo de tema JSON inválido', 'error');
        } finally {
            event.target.value = '';
        }
    };
    reader.readAsText(file);
}

/* --------------------------------------------------------------------------
   PANEL HOY Y CAPTURA RÁPIDA
   -------------------------------------------------------------------------- */
function madridDateKeyPlus(days) {
    const base = getMadridDateKey(nowDate());
    const [y, m, d] = base.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().slice(0, 10);
}

function renderTodayPanel() {
    const box = document.getElementById('today-panel-body');
    if (!box) return;
    const todayKey = getMadridDateKey(nowDate());
    const weekKey = madridDateKeyPlus(7);
    const clock = getMadridClock(nowDate());
    const todayClasses = appState.schedule
        .filter(c => Number(c.day) === clock.day)
        .sort((a, b) => parseMinutes(a.start) - parseMinutes(b.start));
    const active = todayClasses.find(c => clock.minutes >= parseMinutes(c.start) && clock.minutes < parseMinutes(c.end));
    const next = todayClasses.find(c => parseMinutes(c.start) > clock.minutes);
    const classLines = !appState.schedule.length
        ? ['<li class="today-empty">Sin horario configurado todavía.</li>']
        : active
            ? [`<li>🟢 Ahora: <strong>${escapeHtml(active.subject)}</strong> hasta ${escapeHtml(active.end)}</li>`,
               `<li>⏱️ Tiempo de clase restante: <strong data-class-remaining>${escapeHtml(formatCountdown(getClassStatus(appState.schedule, clock).remainingSec))}</strong></li>`,
               next ? `<li>⏭️ Después: ${escapeHtml(next.subject)} a las ${escapeHtml(next.start)}</li>` : '<li class="today-empty">Es la última clase de hoy.</li>']
            : next
                ? [`<li>⏳ Próxima: <strong>${escapeHtml(next.subject)}</strong> a las ${escapeHtml(next.start)} · en <strong data-class-until-next>${escapeHtml(formatCountdown(getClassStatus(appState.schedule, clock).untilNextSec))}</strong></li>`]
                : [todayClasses.length ? '<li>✅ Clases de hoy terminadas.</li>' : '<li>🎉 Hoy no tienes clases.</li>'];

    const pendingDeliveries = appState.deliveries.filter(d => !d.done && d.datetime);
    const dueToday = pendingDeliveries.filter(d => d.datetime.slice(0, 10) === todayKey);
    const dueWeek = pendingDeliveries
        .filter(d => d.datetime.slice(0, 10) > todayKey && d.datetime.slice(0, 10) <= weekKey)
        .sort((a, b) => a.datetime.localeCompare(b.datetime));
    const overdueDeliveries = pendingDeliveries.filter(d => d.datetime.slice(0, 10) < todayKey);
    const deliveryLines = [
        ...overdueDeliveries.map(d => `<li>🔴 Vencida: ${escapeHtml(d.title)} (${escapeHtml(d.subject)})</li>`),
        ...dueToday.map(d => `<li>📌 Hoy ${escapeHtml(d.datetime.slice(11, 16))}: <strong>${escapeHtml(d.title)}</strong> (${escapeHtml(d.subject)})</li>`),
        ...dueWeek.slice(0, 4).map(d => `<li>🗓️ ${escapeHtml(formatDateTimeEs(d.datetime))}: ${escapeHtml(d.title)}</li>`)
    ];
    if (!deliveryLines.length) deliveryLines.push('<li class="today-empty">Nada en los próximos 7 días. 🎉</li>');

    const openTasks = appState.tasks.filter(t => !t.done);
    const overdueTasks = openTasks.filter(t => t.date && t.date < todayKey);
    const todayTasks = openTasks.filter(t => t.date === todayKey);
    const taskLines = [
        ...overdueTasks.slice(0, 3).map(t => `<li>🔴 Vencida: ${escapeHtml(t.text)}</li>`),
        ...todayTasks.slice(0, 4).map(t => `<li>✅ Hoy: ${escapeHtml(t.text)}</li>`)
    ];
    if (!taskLines.length) taskLines.push(`<li class="today-empty">Sin tareas para hoy (${openTasks.length} ${openTasks.length === 1 ? 'abierta' : 'abiertas'} en total).</li>`);

    const pendingCards = appState.flashcards.filter(c => !c.mastered).length;
    const dueCards = appState.flashcards.filter(c => flashcardDueToday(c, todayKey)).length;
    const openDoubts = appState.doubts.filter(d => !d.resolved).length;
    const planToday = (appState.studyPlanner?.plan || []).filter(s => s.date === todayKey);
    const studyLines = [
        ...(planToday.length ? [`<li>🗓️ Plan de hoy: <strong>${planToday.filter(s => s.done).length}/${planToday.length}</strong> sesiones (${planToday.reduce((a, s) => a + s.mins, 0)} min)</li>`] : []),
        `<li>🃏 Repaso de hoy: <strong>${dueCards}</strong> tarjetas · por dominar: ${pendingCards} de ${appState.flashcards.length}</li>`,
        `<li>❓ Dudas sin resolver: <strong>${openDoubts}</strong></li>`,
        `<li>Racha de estudio: ${escapeHtml((document.getElementById('stat-streak')?.textContent || '0 días').replace(/^🔥\s*/, ''))}</li>`
    ];


    // Agenda unificada próximos 7 días: entregas, tareas con fecha y
    // primera clase de cada día, ordenada y sin duplicar lo de hoy.
    const agendaItems = [];
    pendingDeliveries.forEach(d => {
        const key = d.datetime.slice(0, 10);
        if (key >= todayKey && key < weekKey) agendaItems.push({ key, time: d.datetime.slice(11, 16), icon: d.type === 'Examen' ? '📝' : '📌', text: `${d.title} (${d.subject})` });
    });
    openTasks.forEach(t => {
        if (t.date && t.date >= todayKey && t.date < weekKey) agendaItems.push({ key: t.date, time: '23:59', icon: '✅', text: t.text });
    });
    for (let offset = 0; offset < 7; offset++) {
        const key = madridDateKeyPlus(offset);
        const weekday = new Date(Date.UTC(...key.split('-').map((v, i) => i === 1 ? v - 1 : +v))).getUTCDay();
        const dayClasses = appState.schedule.filter(c => Number(c.day) === weekday)
            .sort((a, b) => parseMinutes(a.start) - parseMinutes(b.start));
        const shownClasses = offset === 0 ? dayClasses.filter(c => parseMinutes(c.end) > clock.minutes) : dayClasses;
        if (shownClasses.length) agendaItems.push({ key, time: shownClasses[0].start, icon: '📅', text: `${shownClasses.length} ${shownClasses.length === 1 ? 'clase' : 'clases'} · primera ${shownClasses[0].subject}` });
    }
    agendaItems.sort((a, b) => (a.key + a.time).localeCompare(b.key + b.time));
    const agendaLines = agendaItems.slice(0, 8).map(i =>
        `<li>${i.icon} ${escapeHtml(formatDateEs(i.key))} ${escapeHtml(i.time)}: ${escapeHtml(i.text)}</li>`);
    if (!agendaLines.length) agendaLines.push('<li class="today-empty">Semana despejada. 🎉</li>');

    const block = (title, lines) => `<div class="today-block"><h3>${title}</h3><ul>${lines.join('')}</ul></div>`;
    box.innerHTML = `<div class="today-grid">
        ${block('📅 Clases', classLines)}
        ${block('⏳ Entregas y exámenes', deliveryLines)}
        ${block('✅ Tareas', taskLines)}
        ${block('📚 Estudio', studyLines)}
        ${block('🗓️ Agenda · próximos 7 días', agendaLines)}
    </div>
    <div class="today-actions">
        <button type="button" class="btn-green btn-sm" onclick="openQuickCapture('task')">✚ Tarea</button>
        <button type="button" class="btn-cyan btn-sm" onclick="openQuickCapture('delivery')">✚ Entrega</button>
        <button type="button" class="btn-violet btn-sm" onclick="openQuickCapture('doubt')">✚ Duda</button>
        <button type="button" class="btn-ghost btn-sm" onclick="reviewDueFlashcards()">🃏 Repasar hoy (${dueCards})</button>
        <button type="button" class="btn-ghost btn-sm" onclick="startExamSimFromToday()">📝 Simulacro</button>
        <button type="button" class="btn-ghost btn-sm" onclick="switchWorkspace('academy');document.getElementById('card-study-planner')?.scrollIntoView({behavior:'auto'})">🗓️ Plan de estudio</button>
    </div>`;
}

let quickCaptureKind = 'task';

function setQuickCaptureKind(kind) {
    quickCaptureKind = ['task', 'delivery', 'doubt'].includes(kind) ? kind : 'task';
    ['task', 'delivery', 'doubt'].forEach(k => {
        const btn = document.getElementById(`capture-kind-${k}`);
        if (btn) {
            btn.classList.toggle('active', k === quickCaptureKind);
            btn.setAttribute('aria-pressed', String(k === quickCaptureKind));
        }
    });
}

function openQuickCapture(kind = 'task') {
    setQuickCaptureKind(kind);
    const modal = document.getElementById('quick-capture-modal');
    if (modal) modal.style.display = 'flex';
    document.getElementById('capture-text')?.focus();
}

function closeQuickCapture() {
    const modal = document.getElementById('quick-capture-modal');
    if (modal) modal.style.display = 'none';
}

/* Fecha en lenguaje natural simple dentro del texto de captura.
   Devuelve { dateKey, time, cleanText } sin inventar: si no reconoce
   nada, dateKey queda vacío y el texto intacto. */
function parseQuickCaptureDate(rawText) {
    let text = String(rawText || '').trim();
    let dateKey = '';
    let time = '';
    const timeMatch = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(text);
    if (timeMatch) {
        time = `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}`;
        text = text.replace(timeMatch[0], ' ');
    }
    const norm = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const strip = (re) => { text = text.replace(re, ' '); };
    const inDays = /\ben\s+(\d{1,2})\s+dias?\b/.exec(norm);
    if (/\bpasado\s+manana\b/.test(norm)) { dateKey = madridDateKeyPlus(2); strip(/\bpasado\s+mañana\b/i); }
    else if (/\bmanana\b/.test(norm)) { dateKey = madridDateKeyPlus(1); strip(/\bmañana\b/i); }
    else if (/\bhoy\b/.test(norm)) { dateKey = madridDateKeyPlus(0); strip(/\bhoy\b/i); }
    else if (inDays) { dateKey = madridDateKeyPlus(Number(inDays[1])); strip(/\ben\s+\d{1,2}\s+d[ií]as?\b/i); }
    else {
        const days = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 };
        const dayMatch = /\b(domingo|lunes|martes|miercoles|jueves|viernes|sabado)\b/.exec(norm);
        if (dayMatch) {
            const today = getMadridClock(nowDate()).day;
            let delta = (days[dayMatch[1]] - today + 7) % 7;
            if (delta === 0) delta = 7;
            dateKey = madridDateKeyPlus(delta);
            strip(/\b(domingo|lunes|martes|miércoles|jueves|viernes|sábado)\b/i);
        }
    }
    return { dateKey, time, cleanText: text.replace(/\s+/g, ' ').trim() };
}

function submitQuickCapture() {
    const textEl = document.getElementById('capture-text');
    const raw = textEl?.value.trim() || '';
    if (!raw) {
        showToast('Escribe algo primero', 'error');
        textEl?.focus();
        return;
    }
    const subject = document.getElementById('capture-subject')?.value.trim() || '';
    const when = document.getElementById('capture-when')?.value || '';
    const parsed = parseQuickCaptureDate(raw);
    let dateKey = parsed.dateKey;
    if (!dateKey && when === 'today') dateKey = madridDateKeyPlus(0);
    if (!dateKey && when === 'tomorrow') dateKey = madridDateKeyPlus(1);
    if (!dateKey && when === 'week') dateKey = madridDateKeyPlus(7);
    const title = parsed.cleanText || raw;

    if (quickCaptureKind === 'delivery') {
        appState.deliveries.push({
            id: generateId('deliv'), title, subject: subject || 'General', type: 'Práctica',
            datetime: `${dateKey || madridDateKeyPlus(1)}T${parsed.time || '23:59'}`,
            alertMins: 0, notified: false, done: false
        });
        renderDeliveries();
        showToast(`Entrega guardada para el ${formatDateEs(dateKey || madridDateKeyPlus(1))}`, 'success');
    } else if (quickCaptureKind === 'doubt') {
        appState.doubts.unshift({ id: generateId('dbt'), subj: subject || 'Clase', text: title, resolved: false });
        dirtyWorkspaces.add('academy');
        showToast('Duda guardada', 'success');
    } else {
        appState.tasks.unshift({
            id: generateId('task'), text: title, block: 'afternoon', priority: 'medium',
            date: dateKey, repeat: '', done: false, pomosSpent: 0, subtasks: [], createdAt: Date.now()
        });
        renderTasks();
        renderPomodoroTaskSelect();
        showToast(dateKey ? `Tarea guardada para el ${formatDateEs(dateKey)}` : 'Tarea guardada', 'success');
    }
    saveState();
    renderTodayPanel();
    if (textEl) textEl.value = '';
    closeQuickCapture();
}

function buildGoogleFontUrl(fontFamily) {
    const encoded = encodeURIComponent(fontFamily.trim()).replace(/%20/g, '+');
    return `https://fonts.googleapis.com/css2?family=${encoded}:wght@400;500;600;700&display=swap`;
}

function injectGoogleFontStylesheet(fontFamily) {
    if (!fontFamily) return;
    const id = `gf-link-${fontFamily.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = buildGoogleFontUrl(fontFamily);
    document.head.appendChild(link);
}

function loadGoogleFontByName() {
    const input = document.getElementById('gf-input-name');
    const name = input?.value.trim();
    if (!name) return showToast('Escribe el nombre de una fuente de Google Fonts', 'error');
    quickLoadGoogleFont(name);
}

function quickLoadGoogleFont(fontName) {
    injectGoogleFontStylesheet(fontName);
    lastPreviewedGoogleFont = fontName;
    const input = document.getElementById('gf-input-name');
    if (input) input.value = fontName;

    const label = document.getElementById('gf-active-preview-label');
    if (label) label.textContent = `Vista previa: ${fontName}`;

    const sample = document.getElementById('gf-preview-sample');
    if (sample) sample.style.fontFamily = `'${fontName}', monospace`;

    updateFontPlaygroundStyle();
    if (document.fonts?.load) {
        document.fonts.load(`16px "${fontName}"`)
            .then(faces => showToast(faces.length
                ? `Fuente "${fontName}" cargada`
                : `No se encontró la fuente "${fontName}" en Google Fonts`, faces.length ? 'success' : 'error'))
            .catch(() => showToast(`No se pudo cargar la fuente "${fontName}"`, 'error'));
    }
}

function updateFontPlaygroundStyle() {
    const sample = document.getElementById('gf-preview-sample');
    const size = document.getElementById('gf-preview-size')?.value || '18';
    if (sample) sample.style.fontSize = `${size}px`;
}

function saveGoogleFontFavorite() {
    const name = (document.getElementById('gf-input-name')?.value || lastPreviewedGoogleFont || '').trim();
    if (!name) {
        showToast('Escribe o carga una fuente primero', 'error');
        document.getElementById('gf-input-name')?.focus();
        return;
    }
    if (!appState.appearance.favoriteFonts.includes(name)) {
        appState.appearance.favoriteFonts.push(name);
        saveState();
        renderFavoriteFonts();
        showToast(`"${name}" guardada en favoritas`, 'success');
    } else {
        showToast('Esa fuente ya está en favoritas');
    }
}

function removeGoogleFontFavorite(fontName) {
    const previous = [...appState.appearance.favoriteFonts];
    appState.appearance.favoriteFonts = previous.filter(f => f !== fontName);
    saveState();
    renderFavoriteFonts();
    registerUndo(`Fuente "${fontName}" quitada de favoritas`, () => { appState.appearance.favoriteFonts = previous; });
}

function renderFavoriteFonts() {
    const container = document.getElementById('gf-favorites-list');
    if (!container) return;
    container.innerHTML = appState.appearance.favoriteFonts.length
        ? appState.appearance.favoriteFonts.map(font => `
        <span class="pill-btn">
            <span onclick="quickLoadGoogleFont(decodeURIComponent('${jsArg(font)}'))">${escapeHtml(font)}</span>
            <button type="button" class="btn-icon" onclick="removeGoogleFontFavorite(decodeURIComponent('${jsArg(font)}'))" title="Quitar" aria-label="Quitar">×</button>
        </span>
    `).join('')
        : `<span class="mono-muted">Sin fuentes favoritas: carga una y pulsa guardar.</span>`;

    const studioSelect = document.getElementById('studio-font-select');
    if (studioSelect) {
        const current = appState.appearance.studioFont || '';
        studioSelect.innerHTML = `<option value="">🔤 Fuente de vista previa (por defecto)</option>` +
            appState.appearance.favoriteFonts.map(f => `<option value="${escapeHtml(f)}" ${f === current ? 'selected' : ''}>${escapeHtml(f)}</option>`).join('');
    }
}

function applyLoadedFontToUi(targetType) {
    const font = lastPreviewedGoogleFont;
    if (!font) return showToast('Carga una fuente primero', 'error');
    injectGoogleFontStylesheet(font);
    if (targetType === 'sans') {
        appState.appearance.fontSans = font;
        document.documentElement.style.setProperty('--font-sans', `'${font}', system-ui, sans-serif`);
        showToast(`Fuente de interfaz cambiada a "${font}"`, 'success');
    } else {
        appState.appearance.fontMono = font;
        document.documentElement.style.setProperty('--font-mono', `'${font}', monospace`);
        showToast(`Fuente Código/Terminal cambiada a "${font}"`, 'success');
    }
    saveState();
}

function applyLoadedFontToStudio() {
    const font = lastPreviewedGoogleFont;
    if (!font) return showToast('Carga una fuente primero', 'error');
    appState.appearance.studioFont = font;
    renderFavoriteFonts();
    saveState();
    runStudioPreview();
    showToast(`Fuente "${font}" aplicada en Live Code Studio`, 'success');
}

function applyFontToStudioPreview(fontName) {
    appState.appearance.studioFont = fontName;
    saveState();
    runStudioPreview();
}

function updateAppearanceSettings() {
    const scale = document.getElementById('ui-scale-select')?.value || '1';
    appState.appearance.uiScale = scale;
    document.documentElement.style.setProperty('--ui-scale', scale);
    saveState();
}

function applyAllAppearance() {
    const { fontSans, fontMono, uiScale } = appState.appearance;
    [fontSans, fontMono].forEach(font => {
        if (font && font !== 'Inter' && font !== 'JetBrains Mono') {
            injectGoogleFontStylesheet(font);
        }
    });
    document.documentElement.style.setProperty('--font-sans', `'${fontSans}', system-ui, sans-serif`);
    document.documentElement.style.setProperty('--font-mono', `'${fontMono}', monospace`);
    document.documentElement.style.setProperty('--ui-scale', uiScale || '1');
    const scaleSelect = document.getElementById('ui-scale-select');
    if (scaleSelect) scaleSelect.value = uiScale || '1';
    syncCustomThemeInputs();
    renderFavoriteFonts();
}

function resetAppearanceDefaults() {
    appState.appearance.fontSans = 'Inter';
    appState.appearance.fontMono = 'JetBrains Mono';
    appState.appearance.studioFont = '';
    appState.appearance.uiScale = '1';
    applyAllAppearance();
    saveState();
    showToast('Tipografía y escala base restauradas', 'info');
}

/* --------------------------------------------------------------------------
   RELOJ EN TIEMPO REAL (MADRID) Y CLIMA OPCIONAL
   -------------------------------------------------------------------------- */
// Hora real sin depender del reloj del dispositivo. Fuente principal: la
// cabecera Date de una petición HEAD same-origin (la hora GMT del servidor
// que sirve la web, Vercel en producción): sin clave, sin CORS y sin
// terceros. Respaldo: timeapi.io (pública, sin clave, con CORS). La antigua
// gateway.timeapi.world ahora exige clave (401), por eso nunca sincronizaba
// y la web acababa mostrando la hora del equipo.
async function fetchServerEpochMs() {
    const attempts = [
        async signal => {
            const t0 = Date.now();
            const res = await fetch(`./?_dw_time=${t0}`, {
                method: 'HEAD',
                cache: 'no-store',
                signal
            });
            const t1 = Date.now();
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const headerMs = Date.parse(res.headers.get('date') || '');
            if (!Number.isFinite(headerMs)) throw new Error('Sin cabecera Date');
            // La cabecera tiene precisión de 1 s: el instante real del
            // servidor está en [headerMs, headerMs+1000). Se estima en el
            // punto medio y se suma medio tiempo de ida/vuelta.
            return headerMs + 500 + (t1 - t0) / 2;
        },
        async signal => {
            const t0 = Date.now();
            const res = await fetch('https://timeapi.io/api/time/current/zone?timeZone=Europe%2FMadrid', {
                cache: 'no-store',
                signal
            });
            const t1 = Date.now();
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            // dateTime viene como hora de pared de Madrid sin offset.
            const wallMs = madridWallTimeToEpoch(String(data.dateTime || '').slice(0, 19));
            if (!Number.isFinite(wallMs)) throw new Error('Fecha inválida');
            return wallMs + (t1 - t0) / 2;
        }
    ];

    let lastError = null;
    for (const attempt of attempts) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3500);
        try {
            const serverMs = await attempt(controller.signal);
            const offsetMs = serverMs - Date.now();
            // Desviaciones de minutos u horas se aceptan (para eso se
            // sincroniza); una diferencia absurda se descarta.
            if (!Number.isFinite(offsetMs) || Math.abs(offsetMs) > CLOCK_MAX_OFFSET_MS) {
                throw new Error('Hora del servidor absurda');
            }
            return offsetMs;
        } catch (err) {
            lastError = err;
        } finally {
            clearTimeout(timeoutId);
        }
    }
    throw lastError || new Error('Sin hora de red');
}

function syncRealTimeNetwork() {
    if (clockSyncInFlight) return clockSyncInFlight;
    const statusEl = document.getElementById('net-status');
    if (statusEl && !clockSyncedOnce) {
        statusEl.textContent = '🔄 Sincronizando hora de España...';
        statusEl.style.color = '';
    }

    clockSyncInFlight = (async () => {
        try {
            clockOffsetMs = await fetchServerEpochMs();
            clockSyncedOnce = true;
            if (statusEl) {
                statusEl.textContent = '🟢 Hora de España sincronizada';
                statusEl.style.color = 'var(--accent-green)';
            }
        } catch (_) {
            // Sin hora de red se conserva la última sincronización si la
            // hubo; si nunca sincronizó, se usa el epoch del dispositivo
            // convertido a Europe/Madrid. El estado dice la verdad.
            if (statusEl) {
                statusEl.textContent = clockSyncedOnce
                    ? '🟡 Hora de España (última sincronización)'
                    : '🟡 Sin sincronizar · hora del equipo';
                statusEl.style.color = 'var(--accent-yellow)';
            }
        }
        updateClockDisplay();
        renderScheduleWidget();
    })().finally(() => { clockSyncInFlight = null; });
    return clockSyncInFlight;
}

const madridHeaderDateFormatter = new Intl.DateTimeFormat('es-ES', {
    timeZone: 'Europe/Madrid', weekday: 'short', day: '2-digit', month: 'short', year: 'numeric'
});
const dateEsFormatter = new Intl.DateTimeFormat('es-ES', {
    timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short'
});

let clockEls = null;
function updateClockDisplay() {
    const now = nowDate();
    if (!clockEls) clockEls = { time: document.getElementById('time'), date: document.getElementById('date') };
    const t = formatMadridTime(now);
    if (clockEls.time && clockEls.time.textContent !== t) clockEls.time.textContent = t;
    const d = madridHeaderDateFormatter.format(now);
    if (clockEls.date && clockEls.date.textContent !== d) clockEls.date.textContent = d;
}

// Fechas legibles en español para la UI. Las fechas guardadas son hora
// de pared de Madrid (YYYY-MM-DD o YYYY-MM-DDTHH:MM), así que se formatean
// como tales sin convertir de zona horaria.
function formatDateEs(dateKey) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || ''));
    if (!m) return String(dateKey || '');
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return dateEsFormatter.format(d);
}

function formatDateTimeEs(datetime) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(datetime || ''));
    if (!m) return String(datetime || '');
    return `${formatDateEs(`${m[1]}-${m[2]}-${m[3]}`)} · ${m[4]}:${m[5]}`;
}

function toggleWeatherWidget() {
    lastWeatherFetchMs = 0;
    appState.weather.enabled = !appState.weather.enabled;
    if (appState.weather.enabled && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            pos => {
                appState.weather.lat = Number(pos.coords.latitude.toFixed(3));
                appState.weather.lon = Number(pos.coords.longitude.toFixed(3));
                appState.weather.label = 'Ubicación actual';
                saveState();
                fetchLocalWeather();
            },
            () => {
                showToast(`Sin permiso de ubicación: clima de ${appState.weather.label}`, 'info');
                saveState();
                fetchLocalWeather();
            },
            { timeout: 4000 }
        );
    } else {
        saveState();
        fetchLocalWeather();
    }
}

async function fetchLocalWeather() {
    const textEl = document.getElementById('weather-text');
    const btnEl = document.getElementById('weather-badge');
    if (!textEl || !btnEl) return;

    if (!appState.weather.enabled) {
        textEl.textContent = 'Clima: apagado';
        btnEl.classList.remove('active');
        return;
    }

    if (Date.now() - lastWeatherFetchMs < 10 * 60000 && textEl.textContent.includes('°C')) {
        btnEl.classList.add('active');
        return;
    }
    btnEl.classList.add('active');
    textEl.textContent = 'Cargando...';
    try {
        const { lat, lon, label } = appState.weather;
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!data.current_weather || !Number.isFinite(data.current_weather.temperature)) throw new Error('Respuesta sin clima');
        lastWeatherFetchMs = Date.now();
        const temp = Math.round(data.current_weather.temperature);
        const wind = Math.round(data.current_weather.windspeed);
        textEl.textContent = `${label}: ${temp}°C · ${wind} km/h`;
    } catch (_) {
        textEl.textContent = 'Clima: Sin red';
    }
}

/* --------------------------------------------------------------------------
   HORARIO & CLASE ACTUAL
   -------------------------------------------------------------------------- */
const DAYS_MAP = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

function parseMinutes(hhmm) {
    const [h, m] = String(hhmm).split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
}

function toggleScheduleViewMode() {
    scheduleShowTable = !scheduleShowTable;
    renderScheduleWidget();
}

function renderScheduleWidget() {
    const container = document.getElementById('schedule-widget');
    if (!container) return;

    const now = nowDate();
    const madridClock = getMadridClock(now);
    const currentDay = madridClock.day;
    const currentMins = madridClock.minutes;

    if (scheduleShowTable) {
        if (!appState.schedule.length) {
            container.innerHTML = `<div class="mono-muted">No hay clases configuradas. Pulsa "Configurar" para añadir tu horario.</div>`;
            return;
        }
        const sorted = [...appState.schedule].sort((a, b) => a.day - b.day || parseMinutes(a.start) - parseMinutes(b.start));
        container.innerHTML = `
            <table class="sch-table">
                <thead><tr><th>Día</th><th>Hora</th><th>Asignatura</th><th>Aula</th></tr></thead>
                <tbody>
                    ${sorted.map(c => `
                        <tr>
                            <td>${DAYS_MAP[c.day] || ''}</td>
                            <td>${escapeHtml(c.start)} - ${escapeHtml(c.end)}</td>
                            <td><strong>${escapeHtml(c.subject)}</strong></td>
                            <td>${escapeHtml(c.room || '-')}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        return;
    }

    const todayClasses = appState.schedule
        .filter(c => Number(c.day) === currentDay)
        .sort((a, b) => parseMinutes(a.start) - parseMinutes(b.start));

    if (!todayClasses.length) {
        container.innerHTML = !appState.schedule.length ? `
            <div class="sch-status">🗓️ Aún no has configurado tu horario</div>
            <div class="sch-detail">Pulsa "Configurar" para añadir tus clases y ver aquí la actual y la siguiente.</div>
        ` : `
            <div class="sch-status">🎉 Hoy (${DAYS_MAP[currentDay]}) no tienes clases programadas</div>
            <div class="sch-detail">Puedes cambiar a vista "Tabla / Actual" o añadir asignaturas en Configurar.</div>
        `;
        return;
    }

    const status = getClassStatus(appState.schedule, madridClock);
    const activeClass = status.active;
    const nextClass = status.next;
    const daySummary = `<div class="sch-detail">Hoy: ${status.doneToday}/${todayClasses.length} clases hechas · quedan ${escapeHtml(formatDurationEs(status.dayRemainingSec))} de clase</div>`;

    if (activeClass) {
        container.innerHTML = `
            <div class="sch-status">🟢 En clase: <strong>${escapeHtml(activeClass.subject)}</strong> <span class="badge-version">${escapeHtml(activeClass.room || 'Aula')}</span></div>
            <div class="sch-countdown"><span class="sch-countdown-label">Tiempo de clase restante</span><span class="sch-countdown-value" data-class-remaining role="timer" aria-label="Tiempo de clase restante">${escapeHtml(formatCountdown(status.remainingSec))}</span></div>
            <div class="sch-detail">${escapeHtml(activeClass.start)} - ${escapeHtml(activeClass.end)} · <span data-class-pct>${Math.round(status.pct)}%</span> de la clase ${nextClass ? `· Siguiente: ${escapeHtml(nextClass.subject)} (${escapeHtml(nextClass.start)})` : '· Última de hoy'}</div>
            <div class="sch-progress-track"><div class="sch-progress-fill" data-class-progress style="width:100%;transform:scaleX(${(status.pct/100).toFixed(3)})"></div></div>
            ${daySummary}
        `;
    } else if (nextClass) {
        container.innerHTML = `
            <div class="sch-status">⏳ Próxima clase: <strong>${escapeHtml(nextClass.subject)}</strong> a las ${escapeHtml(nextClass.start)}</div>
            <div class="sch-countdown"><span class="sch-countdown-label">Empieza en</span><span class="sch-countdown-value" data-class-until-next role="timer" aria-label="Tiempo hasta la próxima clase">${escapeHtml(formatCountdown(status.untilNextSec))}</span></div>
            <div class="sch-detail">Aula: ${escapeHtml(nextClass.room || '-')} · ${escapeHtml(nextClass.start)} - ${escapeHtml(nextClass.end)}</div>
            ${daySummary}
        `;
    } else {
        container.innerHTML = `
            <div class="sch-status">✅ Jornada lectiva de hoy completada</div>
            <div class="sch-detail">Todas las clases del ${DAYS_MAP[currentDay]} han finalizado.</div>
        `;
    }
}

function openScheduleModal() {
    document.getElementById('schedule-modal').style.display = 'flex';
    renderScheduleEditorList();
}

function closeScheduleModal() {
    document.getElementById('schedule-modal').style.display = 'none';
}

function addScheduleClass() {
    const day = Number(document.getElementById('sch-add-day')?.value || 1);
    const start = document.getElementById('sch-add-start')?.value || '';
    const end = document.getElementById('sch-add-end')?.value || '';
    const subject = document.getElementById('sch-add-subject')?.value.trim() || '';
    const room = document.getElementById('sch-add-room')?.value.trim() || '';

    if (!subject || !start || !end) {
        showToast('Completa asignatura y horas', 'error');
        document.getElementById(!subject ? 'sch-add-subject' : !start ? 'sch-add-start' : 'sch-add-end')?.focus();
        return;
    }
    if (parseMinutes(end) <= parseMinutes(start)) {
        return showToast('La hora de fin debe ser posterior a la de inicio', 'error');
    }

    if (editingScheduleId) {
        const existing = appState.schedule.find(c => c.id === editingScheduleId);
        if (existing) Object.assign(existing, { day, start, end, subject, room });
        editingScheduleId = '';
        const btn = document.getElementById('sch-add-btn');
        if (btn) btn.textContent = '✚ Añadir';
    } else {
        appState.schedule.push({ id: generateId('sch'), day, start, end, subject, room });
    }
    document.getElementById('sch-add-subject').value = '';
    document.getElementById('sch-add-room').value = '';
    saveState();
    renderScheduleEditorList();
    renderScheduleWidget();
    renderTodayPanel();
}

let editingScheduleId = '';
function editScheduleClass(id) {
    const c = appState.schedule.find(x => x.id === id);
    if (!c) return;
    editingScheduleId = id;
    document.getElementById('sch-add-day').value = String(c.day);
    document.getElementById('sch-add-start').value = c.start;
    document.getElementById('sch-add-end').value = c.end;
    document.getElementById('sch-add-subject').value = c.subject;
    document.getElementById('sch-add-room').value = c.room || '';
    const btn = document.getElementById('sch-add-btn');
    if (btn) btn.textContent = '💾 Guardar cambios';
    document.getElementById('sch-add-subject')?.focus();
}

function deleteScheduleClass(id) {
    appState.schedule = appState.schedule.filter(c => c.id !== id);
    if (editingScheduleId === id) editingScheduleId = '';
    saveState();
    renderScheduleEditorList();
    renderScheduleWidget();
    renderTodayPanel();
}

function clearSchedule() {
    const backup = [...appState.schedule];
    appState.schedule = [];
    saveState();
    renderScheduleEditorList();
    renderScheduleWidget();
    registerUndo('Horario vaciado', () => {
        appState.schedule = backup;
    });
}

function exportScheduleJson() {
    const blob = new Blob([JSON.stringify(appState.schedule, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'devworkspace-horario.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importScheduleJson(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
        try {
            const parsed = JSON.parse(String(e.target?.result || '[]'));
            if (!Array.isArray(parsed)) throw new Error('Formato inválido');
            const validTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
            const seenIds = new Set();
            const imported = parsed
                .filter(c => c && typeof c === 'object')
                .map(c => ({
                    id: (typeof c.id === 'string' && /^[A-Za-z0-9_-]+$/.test(c.id) && !seenIds.has(c.id))
                        ? (seenIds.add(c.id), c.id)
                        : generateId('sch'),
                    day: Number(c.day),
                    start: String(c.start || ''),
                    end: String(c.end || ''),
                    subject: String(c.subject || 'Asignatura'),
                    room: String(c.room || '')
                }))
                .filter(c => Number.isInteger(c.day) && c.day >= 0 && c.day <= 6 &&
                    validTime(c.start) && validTime(c.end) && parseMinutes(c.end) > parseMinutes(c.start));
            if (!imported.length) throw new Error('Sin clases válidas');
            const previousSchedule = appState.schedule;
            appState.schedule = imported;
            saveState();
            renderScheduleEditorList();
            renderScheduleWidget();
            registerUndo('Horario importado', () => {
                appState.schedule = previousSchedule;
                renderScheduleEditorList();
                renderScheduleWidget();
            });
        } catch (_) {
            showToast('Archivo de horario inválido', 'error');
        } finally {
            event.target.value = '';
        }
    };
    reader.readAsText(file);
}

function renderScheduleEditorList() {
    const container = document.getElementById('schedule-list-editor');
    if (!container) return;
    if (!appState.schedule.length) {
        container.innerHTML = `<div class="mono-muted">Aún no has añadido clases.</div>`;
        return;
    }
    const sorted = [...appState.schedule].sort((a, b) => a.day - b.day || parseMinutes(a.start) - parseMinutes(b.start));
    container.innerHTML = sorted.map(c => `
        <div class="deadline-card-item">
            <div class="deadline-card-top">
                <span><strong>${DAYS_MAP[c.day]}</strong> · ${escapeHtml(c.start)}-${escapeHtml(c.end)} · <strong>${escapeHtml(c.subject)}</strong> (${escapeHtml(c.room || '-')})</span>
                <span><button type="button" class="btn-icon" onclick="editScheduleClass('${c.id}')" title="Editar clase" aria-label="Editar clase">✏️ Editar</button>
                <button type="button" class="btn-icon" onclick="deleteScheduleClass('${c.id}')" title="Eliminar clase" aria-label="Eliminar clase">🗑️ Eliminar</button></span>
            </div>
        </div>
    `).join('');
}

/* --------------------------------------------------------------------------
   ENTREGAS & EXÁMENES + NOTIFICACIONES FIABLES
   -------------------------------------------------------------------------- */
function setDeliveriesFilter(filter) {
    currentDeliveriesFilter = filter;
    ['all', 'pending', 'soon', 'exam', 'practice'].forEach(f => {
        document.getElementById(`deliv-filter-${f}`)?.classList.toggle('active', f === filter);
    });
    renderDeliveries();
}

function addDelivery() {
    const title = document.getElementById('deliv-title')?.value.trim();
    const subject = document.getElementById('deliv-subject')?.value.trim() || 'General';
    const type = document.getElementById('deliv-type')?.value || 'Práctica';
    const datetime = document.getElementById('deliv-datetime')?.value;
    const alertMins = Number(document.getElementById('deliv-alert-mins')?.value || 0);

    if (!title || !datetime) {
        showToast('Introduce título y fecha límite', 'error');
        document.getElementById(!title ? 'deliv-title' : 'deliv-datetime')?.focus();
        return;
    }

    const item = {
        id: generateId('deliv'),
        title,
        subject,
        type,
        datetime,
        alertMins,
        notified: false,
        done: false
    };
    appState.deliveries.push(item);

    document.getElementById('deliv-title').value = '';
    saveState();
    renderDeliveries();
    renderTodayPanel();
    checkDueDeliveryNotifications();
    showToast('Entrega añadida', 'success');
}

function toggleDeliveryDone(id) {
    const item = appState.deliveries.find(d => d.id === id);
    if (!item) return;
    item.done = !item.done;
    item.completedAt = item.done ? getMadridDateKey(nowDate()) : '';
    saveState();
    renderDeliveries();
    renderTodayPanel();
    renderStatsPanel();
}

function deleteDelivery(id) {
    const index = appState.deliveries.findIndex(d => d.id === id);
    if (index === -1) return;
    const [removed] = appState.deliveries.splice(index, 1);
    saveState();
    renderDeliveries();
    renderTodayPanel();
    renderStatsPanel();
    registerUndo(`Entrega "${removed.title}" eliminada`, () => {
        appState.deliveries.splice(index, 0, removed);
    });
}

function editDeliveryPrompt(id) {
    const d = appState.deliveries.find(item => item.id === id);
    if (!d) return;
    openEditItemModal('Editar Entrega / Examen', [
        { key: 'title', label: 'Título', type: 'text', value: d.title },
        { key: 'subject', label: 'Módulo', type: 'text', value: d.subject },
        {
            key: 'type',
            label: 'Tipo',
            type: 'select',
            value: d.type,
            options: [
                { value: 'Práctica', label: 'Práctica' },
                { value: 'Examen', label: 'Examen' },
                { value: 'Proyecto', label: 'Proyecto' }
            ]
        },
        { key: 'datetime', label: 'Fecha y hora', type: 'datetime-local', value: d.datetime }
    ], updated => {
        if (!updated.title.trim() || !updated.datetime) {
            showToast('Título y fecha son obligatorios', 'error');
            return false;
        }
        d.title = updated.title.trim();
        d.subject = updated.subject.trim() || 'General';
        d.type = updated.type;
        if (d.datetime !== updated.datetime) {
            d.datetime = updated.datetime;
            d.notified = false;
        }
        return true;
    });
}

function updateNotificationButton() {
    const btn = document.getElementById('btn-enable-notifications');
    if (!btn) return;
    if (!('Notification' in window)) {
        btn.textContent = '🔕 Avisos no soportados';
    } else if (Notification.permission === 'granted') {
        btn.textContent = '🔔 Avisos activos (con la pestaña abierta)';
    } else if (Notification.permission === 'denied') {
        btn.textContent = '🔕 Avisos bloqueados en el navegador';
    } else {
        btn.textContent = '🔔 Activar avisos';
    }
}

function enableDeadlineNotifications() {
    if (!('Notification' in window)) return showToast('Tu navegador no soporta notificaciones', 'error');
    Notification.requestPermission().then(perm => {
        updateNotificationButton();
        if (perm === 'granted') {
            showToast('Avisos activados: llegarán con DevWorkspace abierto en una pestaña', 'success');
            checkDueDeliveryNotifications();
        } else {
            showToast('Permiso de notificaciones denegado', 'error');
        }
    });
}

function checkDueDeliveryNotifications() {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const now = nowMs();
    let changed = false;

    appState.deliveries.forEach(d => {
        if (d.done || d.notified || !d.alertMins) return;
        const target = madridWallTimeToEpoch(d.datetime);
        const triggerTime = target - d.alertMins * 60000;
        if (now >= triggerTime && now <= target + 3600000) {
            d.notified = true;
            changed = true;
            new Notification(`⏳ ${d.type}: ${d.title}`, {
                body: `Módulo: ${d.subject} · Fecha límite próxima`
            });
        }
    });

    if (changed) saveState();
}

function renderDeliveries() {
    const container = document.getElementById('deliveries-list');
    if (!container) return;

    const now = nowMs();
    // Epoch una sola vez por entrega: dentro del comparador de sort eran
    // cientos de conversiones por pintado.
    const epochOf = new Map(appState.deliveries.map(d => [d.id, madridWallTimeToEpoch(d.datetime)]));
    let list = [...appState.deliveries].sort((a, b) => (epochOf.get(a.id) || Infinity) - (epochOf.get(b.id) || Infinity));

    if (currentDeliveriesFilter === 'pending') list = list.filter(d => !d.done);
    if (currentDeliveriesFilter === 'soon') list = list.filter(d => !d.done && (epochOf.get(d.id) - now) >= 0 && (epochOf.get(d.id) - now) <= 48 * 3600000);
    if (currentDeliveriesFilter === 'exam') list = list.filter(d => d.type === 'Examen');
    if (currentDeliveriesFilter === 'practice') list = list.filter(d => d.type === 'Práctica');

    if (!list.length) {
        container.innerHTML = `<div class="mono-muted">No hay entregas en esta vista.</div>`;
        return;
    }

    container.innerHTML = list.map(d => {
        const diffMs = epochOf.get(d.id) - now;
        const hours = Math.round(diffMs / 3600000);
        let badgeClass = 'cd-ok';
        let badgeText = diffMs < 3600000
            ? `${Math.max(1, Math.round(diffMs / 60000))} min`
            : hours >= 24 ? `${Math.floor(hours / 24)}d ${hours % 24}h` : `${hours}h`;

        if (!Number.isFinite(diffMs)) {
            badgeClass = 'cd-warn';
            badgeText = 'Sin fecha';
        } else if (d.done) {
            badgeClass = 'cd-done';
            badgeText = 'Entregada';
        } else if (diffMs < 0) {
            badgeClass = 'cd-urgent';
            badgeText = 'Vencida';
        } else if (hours <= 48) {
            badgeClass = 'cd-warn';
        }

        return `
            <div class="deadline-card-item" data-item-id="${d.id}" tabindex="-1">
                <div class="deadline-card-top">
                    <div>
                        <span class="deadline-title">${escapeHtml(d.title)}</span>
                        <div class="deadline-meta">
                            <span>[${escapeHtml(d.type)}]</span>
                            <span>${escapeHtml(d.subject)}</span>
                            <span>· ${escapeHtml(formatDateTimeEs(d.datetime))}</span>
                        </div>
                    </div>
                    <div class="filter-pills-row">
                        <span class="countdown-badge ${badgeClass}">${badgeText}</span>
                        <button type="button" class="btn-icon" onclick="editDeliveryPrompt('${d.id}')" title="Editar" aria-label="Editar">✏️</button>
                        <button type="button" class="btn-icon" onclick="toggleDeliveryDone('${d.id}')" title="Completar" aria-label="Completar">${d.done ? '↩️' : '✅'}</button>
                        <button type="button" class="btn-icon" onclick="deleteDelivery('${d.id}')" title="Eliminar" aria-label="Eliminar">🗑️</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

/* --------------------------------------------------------------------------
   TAREAS, SUBTAREAS Y BLOQUES DE JORNADA
   -------------------------------------------------------------------------- */
function setTaskFilter(filter) {
    currentTaskFilter = filter;
    ['all', 'pending', 'done', 'today', 'overdue'].forEach(f => {
        document.getElementById(`filter-${f}`)?.classList.toggle('active', f === filter);
    });
    renderTasks();
}

function setTaskBlockFilter(block) {
    currentTaskBlockFilter = block || 'all';
    renderTasks();
}

function setTaskSort(sort) {
    currentTaskSort = sort;
    renderTasks();
}

function addTask() {
    const textEl = document.getElementById('task-text');
    const text = textEl?.value.trim();
    if (!text) {
        showToast('Escribe la tarea primero', 'error');
        textEl?.focus();
        return;
    }

    const block = document.getElementById('task-block')?.value || 'afternoon';
    const priority = document.getElementById('task-priority')?.value || 'medium';
    const date = document.getElementById('task-date')?.value || '';
    const repeat = document.getElementById('task-repeat')?.value || '';

    appState.tasks.unshift({
        id: generateId('task'),
        text,
        block,
        priority,
        date,
        repeat,
        done: false,
        pomosSpent: 0,
        subtasks: [],
        createdAt: Date.now()
    });

    textEl.value = '';
    saveState();
    renderTasks();
    renderTodayPanel();
    renderPomodoroTaskSelect();
    updateStudyStats();
    renderStatsPanel();
}

function toggleTaskDone(id) {
    const t = appState.tasks.find(item => item.id === id);
    if (!t) return;
    t.done = !t.done;
    t.completedAt = t.done ? getMadridDateKey(nowDate()) : '';

    if (t.done && t.repeat) {
        const baseDate = t.date || getMadridDateKey(nowDate());
        let nextDate = '';
        try {
            nextDate = getNextRepeatDate(baseDate, t.repeat);
        } catch (error) {
            if (!(error instanceof TypeError)) throw error;
        }
        if (nextDate) {
            appState.tasks.unshift({
                ...t,
                id: generateId('task'),
                done: false,
                pomosSpent: 0,
                date: nextDate,
                subtasks: (t.subtasks || []).map(st => ({ ...st, done: false })),
                createdAt: Date.now()
            });
            showToast(`Siguiente repetición programada para el ${formatDateEs(nextDate)}`, 'info');
        }
    }
    saveState();
    renderTasks();
    renderTodayPanel();
    renderPomodoroTaskSelect();
    updateStudyStats();
    renderStatsPanel();
}

function deleteTask(id) {
    const index = appState.tasks.findIndex(t => t.id === id);
    if (index === -1) return;
    const [removed] = appState.tasks.splice(index, 1);
    if (linkedPomodoroTaskId === id) linkedPomodoroTaskId = '';
    saveState();
    renderTasks();
    renderTodayPanel();
    renderPomodoroTaskSelect();
    updateStudyStats();
    renderStatsPanel();
    registerUndo(`Tarea "${removed.text}" eliminada`, () => {
        appState.tasks.splice(index, 0, removed);
        renderTodayPanel();
    });
}

function editTaskPrompt(id) {
    const t = appState.tasks.find(item => item.id === id);
    if (!t) return;
    openEditItemModal('Editar tarea', [
        { key: 'text', label: 'Descripción', type: 'text', value: t.text },
        {
            key: 'block',
            label: 'Bloque horario',
            type: 'select',
            value: t.block || 'afternoon',
            options: [
                { value: 'morning', label: '🌅 Mañana' },
                { value: 'afternoon', label: '☀️ Tarde' },
                { value: 'night', label: '🌙 Noche' }
            ]
        },
        {
            key: 'priority',
            label: 'Prioridad',
            type: 'select',
            value: t.priority || 'medium',
            options: [
                { value: 'high', label: '🔴 Alta' },
                { value: 'medium', label: '🟠 Media' },
                { value: 'low', label: '🔵 Baja' }
            ]
        },
        { key: 'date', label: 'Fecha límite', type: 'date', value: t.date || '' },
        {
            key: 'repeat',
            label: 'Repetición',
            type: 'select',
            value: t.repeat || '',
            options: [
                { value: '', label: 'Sin repetición' },
                { value: 'daily', label: 'Cada día' },
                { value: 'weekly', label: 'Cada semana' },
                { value: 'monthly', label: 'Cada mes' }
            ]
        }
    ], updated => {
        if (!updated.text.trim()) {
            showToast('La descripción no puede estar vacía', 'error');
            return false;
        }
        t.text = updated.text.trim();
        t.block = updated.block;
        t.priority = updated.priority;
        t.date = updated.date;
        t.repeat = updated.repeat;
        return true;
    });
}

function addTaskSubtask(taskId) {
    const task = appState.tasks.find(item => item.id === taskId);
    const input = document.getElementById(`subtask-input-${taskId}`);
    const text = input?.value.trim();
    if (!task) return;
    if (!text) {
        showToast('Escribe la subtarea primero', 'error');
        input?.focus();
        return;
    }

    task.subtasks = task.subtasks || [];
    task.subtasks.push({ id: generateId('sub'), text, done: false });
    saveState();
    renderTasks();
    document.getElementById(`subtask-input-${taskId}`)?.focus();
}

function toggleTaskSubtask(taskId, subtaskId) {
    const task = appState.tasks.find(item => item.id === taskId);
    const subtask = task?.subtasks?.find(item => item.id === subtaskId);
    if (!subtask) return;

    subtask.done = !subtask.done;
    saveState();
    renderTasks();
}

function deleteTaskSubtask(taskId, subtaskId) {
    const task = appState.tasks.find(item => item.id === taskId);
    if (!task?.subtasks) return;

    const removed = task.subtasks.find(item => item.id === subtaskId);
    task.subtasks = task.subtasks.filter(item => item.id !== subtaskId);
    saveState();
    renderTasks();
    if (removed) registerUndo(`Subtarea "${removed.text}" eliminada`, () => { task.subtasks.push(removed); });
}

function renderTasks() {
    const listEl = document.getElementById('tasks-list');
    if (!listEl) return;

    const todayStr = getMadridDateKey(nowDate());
    let tasks = [...appState.tasks];

    if (currentTaskFilter === 'pending') tasks = tasks.filter(t => !t.done);
    if (currentTaskFilter === 'done') tasks = tasks.filter(t => t.done);
    if (currentTaskFilter === 'today') tasks = tasks.filter(t => t.date === todayStr);
    if (currentTaskFilter === 'overdue') tasks = tasks.filter(t => !t.done && t.date && t.date < todayStr);

    if (currentTaskBlockFilter !== 'all') {
        tasks = tasks.filter(t => (t.block || 'afternoon') === currentTaskBlockFilter);
    }

    const prioWeight = { high: 1, medium: 2, low: 3 };
    const blockWeight = { morning: 1, afternoon: 2, night: 3 };

    tasks.sort((a, b) => {
        if (currentTaskSort === 'priority') return (prioWeight[a.priority] || 9) - (prioWeight[b.priority] || 9);
        if (currentTaskSort === 'block') return (blockWeight[a.block] || 9) - (blockWeight[b.block] || 9);
        if (currentTaskSort === 'date') return (a.date || '9999').localeCompare(b.date || '9999');
        return (b.createdAt || 0) - (a.createdAt || 0);
    });

    if (!tasks.length) {
        listEl.innerHTML = `<li class="mono-muted">No hay tareas en este filtro.</li>`;
        return;
    }

    const blockIcon = { morning: '🌅', afternoon: '☀️', night: '🌙' };
    const prioIcon = { high: '🔴', medium: '🟠', low: '🔵' };
    const repeatLabels = { daily: 'Diaria', weekly: 'Semanal', monthly: 'Mensual' };

    listEl.innerHTML = tasks.map(t => {
        const subtasks = Array.isArray(t.subtasks) ? t.subtasks : [];
        const doneSubCount = subtasks.filter(st => st.done).length;
        const subtaskProgressHtml = subtasks.length
            ? `<span class="subtask-progress-pill">${doneSubCount}/${subtasks.length}</span>`
            : '';
        const subtasksHtml = subtasks.map(st => `
            <div class="task-subtask-row ${st.done ? 'subtask-done' : ''}">
                <label>
                    <input type="checkbox" ${st.done ? 'checked' : ''} onchange="toggleTaskSubtask('${t.id}', '${st.id}')">
                    <span>${escapeHtml(st.text)}</span>
                </label>
                <button type="button" class="btn-icon" onclick="deleteTaskSubtask('${t.id}', '${st.id}')" title="Eliminar subtarea" aria-label="Eliminar subtarea">✕</button>
            </div>
        `).join('');

        return `
            <li class="${t.done ? 'task-done' : ''}" data-item-id="${t.id}" tabindex="-1">
                <div class="task-main-row">
                    <label class="task-label">
                        <input type="checkbox" ${t.done ? 'checked' : ''} onchange="toggleTaskDone('${t.id}')">
                        <span>${blockIcon[t.block] || '☀️'} ${prioIcon[t.priority] || '🟠'} ${escapeHtml(t.text)}</span>
                    </label>
                    <div class="task-actions">
                        ${subtaskProgressHtml}
                        ${t.pomosSpent ? `<span class="mono-muted task-pomo-badge">🍅 ${t.pomosSpent}</span>` : ''}
                        ${t.repeat ? `<span class="mono-muted task-repeat-badge">🔁 ${repeatLabels[t.repeat] || escapeHtml(t.repeat)}</span>` : ''}
                        ${t.date ? `<span class="mono-muted">📅 ${escapeHtml(formatDateEs(t.date))}</span>` : ''}
                        <button type="button" class="btn-icon" onclick="editTaskPrompt('${t.id}')" title="Editar tarea" aria-label="Editar tarea">✏️</button>
                        <button type="button" class="btn-icon" onclick="deleteTask('${t.id}')" title="Eliminar" aria-label="Eliminar">🗑️</button>
                    </div>
                </div>
                <div class="task-subtasks">
                    ${subtasksHtml}
                    <div class="task-subtask-add">
                        <input type="text" id="subtask-input-${t.id}" placeholder="Añadir subtarea..." onkeydown="if(event.key==='Enter') addTaskSubtask('${t.id}')">
                        <button type="button" class="btn-ghost btn-sm" onclick="addTaskSubtask('${t.id}')" title="Añadir subtarea" aria-label="Añadir subtarea">+</button>
                    </div>
                </div>
            </li>
        `;
    }).join('');
}

function exportTasksMarkdown() {
    const md = appState.tasks.map(t => `- [${t.done ? 'x' : ' '}] (${t.block}) ${t.text} ${t.date ? `[${t.date}]` : ''}`).join('\n');
    copyTextToClipboard(md || 'Sin tareas', 'Lista de tareas copiada en Markdown');
}

/* --------------------------------------------------------------------------
   POMODORO, AUDIO AMBIENTE Y MÉTRICAS
   -------------------------------------------------------------------------- */
function renderPomodoroTaskSelect() {
    const select = document.getElementById('pomo-linked-task');
    if (!select) return;
    const pendingTasks = appState.tasks.filter(t => !t.done);
    select.innerHTML = `<option value="">🎯 Sesión libre</option>` +
        pendingTasks.map(t => `<option value="${t.id}" ${t.id === linkedPomodoroTaskId ? 'selected' : ''}>🎯 ${escapeHtml(t.text.slice(0, 32))}</option>`).join('');
}

function setPomodoroLinkedTask(taskId) {
    linkedPomodoroTaskId = taskId;
}

function startCustomPomodoro(mode) {
    clearInterval(pomoInterval);
    pomoMode = mode;
    const clampMins = (v, def, max) => Math.min(max, Math.max(1, Math.round(Number(v)) || def));
    const focusMins = clampMins(document.getElementById('pomo-focus-time')?.value, 25, 180);
    const breakMins = clampMins(document.getElementById('pomo-break-time')?.value, 5, 60);

    pomoInitialMins = mode === 'break' ? breakMins : mode === 'exam' ? 60 : focusMins;
    pomoRemainingSec = pomoInitialMins * 60;
    updatePomodoroDisplay();

    pomoPaused = false;
    updatePomodoroPauseButton();
    pomoInterval = setInterval(() => {
        if (pomoPaused) return;
        pomoRemainingSec--;
        updatePomodoroDisplay();
        if (pomoRemainingSec <= 0) {
            clearInterval(pomoInterval);
            pomoInterval = null;
            if (pomoMode !== 'break') {
                recordStudyMinutes(pomoInitialMins);
                if (linkedPomodoroTaskId) {
                    const linked = appState.tasks.find(t => t.id === linkedPomodoroTaskId);
                    if (linked) {
                        linked.pomosSpent = (linked.pomosSpent || 0) + 1;
                        saveState();
                        renderTasks();
                    }
                }
            }
            playBellChime();
            showToast(`¡Sesión de ${{ focus: 'concentración', break: 'descanso', exam: 'simulacro' }[pomoMode] || pomoMode} completada!`, 'success');
        }
    }, 1000);
}

function stopPomodoro() {
    clearInterval(pomoInterval);
    pomoInterval = null;
    pomoPaused = false;
    updatePomodoroPauseButton();
    // Reset del modo actual, no siempre a Foco.
    const focusMins = Math.min(180, Math.max(1, Math.round(Number(document.getElementById('pomo-focus-time')?.value)) || 25));
    const breakMins = Math.min(60, Math.max(1, Math.round(Number(document.getElementById('pomo-break-time')?.value)) || 5));
    pomoInitialMins = pomoMode === 'break' ? breakMins : pomoMode === 'exam' ? 60 : focusMins;
    pomoRemainingSec = pomoInitialMins * 60;
    updatePomodoroDisplay();
}

function updatePomodoroPauseButton() {
    const btn = document.getElementById('btn-pomo-pause');
    if (btn) {
        btn.textContent = pomoPaused ? '▶ Reanudar' : '⏸ Pausa';
        btn.setAttribute('aria-pressed', String(pomoPaused));
    }
}

function togglePomodoroPause() {
    if (!pomoInterval) return showToast('No hay sesión Pomodoro en marcha', 'info');
    pomoPaused = !pomoPaused;
    updatePomodoroPauseButton();
    showToast(pomoPaused ? 'Pomodoro en pausa' : 'Pomodoro reanudado', 'info');
}

function updatePomodoroDisplay() {
    const disp = document.getElementById('pomodoro-display');
    if (!disp) return;
    const m = String(Math.floor(Math.max(0, pomoRemainingSec) / 60)).padStart(2, '0');
    const s = String(Math.max(0, pomoRemainingSec) % 60).padStart(2, '0');
    disp.textContent = `${m}:${s}`;
}

function recordStudyMinutes(mins) {
    const todayKey = getMadridDateKey(nowDate());
    appState.studyStats.totalMinutes += mins;
    appState.studyStats.dailyLog[todayKey] = (appState.studyStats.dailyLog[todayKey] || 0) + mins;
    saveState();
    updateStudyStats();
}

function updateStudyStats() {
    const todayKey = getMadridDateKey(nowDate());
    const todayMins = appState.studyStats.dailyLog[todayKey] || 0;
    const totalHours = (appState.studyStats.totalMinutes / 60).toFixed(1);

    let streak = 0;
    for (let i = 0; i < 365; i++) {
        const d = new Date(nowMs() - i * 86400000);
        const key = getMadridDateKey(d);
        if ((appState.studyStats.dailyLog[key] || 0) > 0) streak++;
        else if (i > 0) break;
    }

    const totalTasks = appState.tasks.length;
    const doneTasks = appState.tasks.filter(t => t.done).length;
    const ratio = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;

    document.getElementById('stat-focus-today').textContent = `${todayMins}m`;
    document.getElementById('stat-focus-total').textContent = `${totalHours.replace('.', ',')} h`;
    document.getElementById('stat-streak').textContent = `🔥 ${streak} ${streak === 1 ? 'día' : 'días'}`;
    document.getElementById('stat-ratio').textContent = `${ratio}%`;

    const barsContainer = document.getElementById('study-bars-container');
    if (!barsContainer) return;
    const last7 = [];
    let weekSum = 0;
    for (let i = 6; i >= 0; i--) {
        const d = new Date(nowMs() - i * 86400000);
        const key = getMadridDateKey(d);
        const mins = appState.studyStats.dailyLog[key] || 0;
        weekSum += mins;
        last7.push({ day: DAYS_MAP[getMadridClock(d).day].slice(0, 2), mins });
    }
    const maxMins = Math.max(30, ...last7.map(x => x.mins));
    document.getElementById('chart-week-sum').textContent = `${weekSum} min`;

    barsContainer.innerHTML = last7.map(item => {
        const hPct = item.mins > 0 ? Math.max(8, Math.round((item.mins / maxMins) * 100)) : 0;
        return `
            <div class="chart-bar-col" title="${item.mins} min">
                <div class="chart-bar-fill" style="height:${hPct}%"></div>
                <span class="chart-bar-day">${item.day}</span>
            </div>
        `;
    }).join('');
}

/* Generador Web Audio (Ruido Rosa, Marrón, Lluvia y Binaural) */
function toggleNoiseGenerator() {
    if (isAudioPlaying) {
        stopNoiseGenerator();
    } else {
        startNoiseGenerator();
    }
}

function handleAudioTypeChange() {
    if (isAudioPlaying) {
        stopNoiseGenerator();
        startNoiseGenerator();
    }
}

function startNoiseGenerator() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return showToast('Web Audio API no soportada', 'error');

    audioCtx = audioCtx || new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const type = document.getElementById('audio-sound-type')?.value || 'brown';
    const vol = Number(document.getElementById('audio-volume')?.value || 40) / 100;

    audioMasterGain = audioCtx.createGain();
    audioMasterGain.gain.value = vol * 0.35;
    audioMasterGain.connect(audioCtx.destination);

    audioActiveNodes = [];

    if (type.startsWith('binaural')) {
        const beat = type === 'binaural-alpha' ? 10 : 6;
        const oscL = audioCtx.createOscillator();
        const oscR = audioCtx.createOscillator();
        const merger = audioCtx.createChannelMerger(2);
        oscL.frequency.value = 200;
        oscR.frequency.value = 200 + beat;
        oscL.connect(merger, 0, 0);
        oscR.connect(merger, 0, 1);
        merger.connect(audioMasterGain);
        oscL.start();
        oscR.start();
        audioActiveNodes.push(oscL, oscR);
    } else {
        const bufferSize = audioCtx.sampleRate * 3;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const output = buffer.getChannelData(0);
        let lastOut = 0;

        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            if (type === 'brown') {
                output[i] = (lastOut + 0.02 * white) / 1.02;
                lastOut = output[i];
                output[i] *= 3.2;
            } else if (type === 'rain') {
                const drop = Math.random() < 0.0025 ? (Math.random() * 0.9 - 0.45) : 0;
                output[i] = (lastOut * 0.72 + white * 0.28) * 0.55 + drop;
                lastOut = output[i];
            } else {
                output[i] = (lastOut + 0.12 * white) / 1.12;
                lastOut = output[i];
                output[i] *= 1.8;
            }
        }

        const noiseSource = audioCtx.createBufferSource();
        noiseSource.buffer = buffer;
        noiseSource.loop = true;

        if (type === 'rain') {
            const filter = audioCtx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.value = 950;
            filter.Q.value = 0.7;
            noiseSource.connect(filter);
            filter.connect(audioMasterGain);
        } else {
            noiseSource.connect(audioMasterGain);
        }

        noiseSource.start();
        audioActiveNodes.push(noiseSource);
    }

    isAudioPlaying = true;
    document.getElementById('btn-audio-toggle').textContent = '⏸ Pausar';
    document.getElementById('audio-visualizer')?.classList.add('audio-playing');
}

function stopNoiseGenerator() {
    audioActiveNodes.forEach(node => {
        try {
            node.stop();
            node.disconnect();
        } catch (_) {}
    });
    audioActiveNodes = [];
    if (audioMasterGain) {
        try {
            audioMasterGain.disconnect();
        } catch (_) {}
        audioMasterGain = null;
    }
    isAudioPlaying = false;
    const btn = document.getElementById('btn-audio-toggle');
    if (btn) btn.textContent = '▶ Audio';
    document.getElementById('audio-visualizer')?.classList.remove('audio-playing');
}

function updateAudioVolume(val) {
    document.getElementById('audio-vol-text').textContent = `${val}%`;
    if (isAudioPlaying && audioMasterGain && audioCtx) {
        audioMasterGain.gain.setTargetAtTime((Number(val) / 100) * 0.35, audioCtx.currentTime, 0.03);
    }
}

function playBellChime() {
    try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        const ctx = audioCtx || new AudioContextClass();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.9);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.9);
    } catch (_) {}
}

/* --------------------------------------------------------------------------
   SCRATCHPAD MARKDOWN + HISTORIAL + STICKY NOTE
   -------------------------------------------------------------------------- */
function setNotesTab(tab) {
    const sameTab = tab === currentNotesTab;
    currentNotesTab = tab;
    ['general', 'comandos', 'clases'].forEach(t => {
        document.getElementById(`tab-${t}`)?.classList.toggle('active', t === tab);
    });
    const area = document.getElementById('scratchpad');
    // Si ya estás en esta pestaña escribiendo, reescribir el valor mueve
    // el cursor al principio en cada renderAll.
    if (area && !(sameTab && document.activeElement === area)) area.value = appState.notes[tab] || '';
    updateScratchpadMetrics();
    if (isNotesPreviewMode) renderScratchpadPreview();
}

function updateScratchpadMetrics() {
    const text = document.getElementById('scratchpad')?.value || '';
    const lines = text ? text.split('\n').length : 0;
    const el = document.getElementById('scratchpad-metrics');
    if (el) el.textContent = `${lines} líneas • ${text.length} caracteres`;
}

function toggleScratchpadPreview() {
    isNotesPreviewMode = !isNotesPreviewMode;
    const area = document.getElementById('scratchpad');
    const preview = document.getElementById('scratchpad-preview');
    const btn = document.getElementById('btn-notes-preview');

    if (isNotesPreviewMode) {
        renderScratchpadPreview();
        area?.classList.add('is-hidden');
        preview?.classList.remove('is-hidden');
        btn?.classList.add('active');
    } else {
        area?.classList.remove('is-hidden');
        preview?.classList.add('is-hidden');
        btn?.classList.remove('active');
    }
}

function markdownToSafeHtml(raw) {
    const codeBlocks = [];
    const withPlaceholders = String(raw || '').replace(/```([\s\S]*?)```/g, (_, code) => {
        const idx = codeBlocks.length;
        codeBlocks.push(`<pre><code>${escapeHtml(code.replace(/^\n+|\n+$/g, ''))}</code></pre>`);
        return `\u0000CODEBLOCK_${idx}\u0000`;
    });
    const lines = withPlaceholders.split('\n');
    const htmlParts = [];
    let inList = false;
    for (const line of lines) {
        if (line.includes('\u0000CODEBLOCK_')) {
            if (inList) { htmlParts.push('</ul>'); inList = false; }
            htmlParts.push(line);
            continue;
        }
        const listMatch = /^\s*[-*]\s+(.+)$/.exec(line);
        if (listMatch) {
            if (!inList) { htmlParts.push('<ul>'); inList = true; }
            htmlParts.push(`<li>${formatInlineMarkdown(listMatch[1])}</li>`);
            continue;
        }
        if (inList) { htmlParts.push('</ul>'); inList = false; }
        if (/^###\s+/.test(line)) htmlParts.push(`<h3>${formatInlineMarkdown(line.replace(/^###\s+/, ''))}</h3>`);
        else if (/^##\s+/.test(line)) htmlParts.push(`<h2>${formatInlineMarkdown(line.replace(/^##\s+/, ''))}</h2>`);
        else if (/^#\s+/.test(line)) htmlParts.push(`<h1>${formatInlineMarkdown(line.replace(/^#\s+/, ''))}</h1>`);
        else if (/^>\s+/.test(line)) htmlParts.push(`<blockquote>${formatInlineMarkdown(line.replace(/^>\s+/, ''))}</blockquote>`);
        else if (line.trim() === '') htmlParts.push('<br>');
        else htmlParts.push(`<div>${formatInlineMarkdown(line)}</div>`);
    }
    if (inList) htmlParts.push('</ul>');
    let finalHtml = htmlParts.join('');
    codeBlocks.forEach((block, idx) => {
        finalHtml = finalHtml.replace(`\u0000CODEBLOCK_${idx}\u0000`, block);
    });
    return finalHtml;
}

function renderScratchpadPreview() {
    const preview = document.getElementById('scratchpad-preview');
    const raw = document.getElementById('scratchpad')?.value || '';
    if (!preview) return;
    preview.innerHTML = raw.trim()
        ? markdownToSafeHtml(raw)
        : `<div class="mono-muted">Nota vacía. Vuelve a edición para escribir.</div>`;
}

function formatInlineMarkdown(text) {
    let escaped = escapeHtml(text);
    escaped = escaped.replace(/`([^`]+)`/g, '<code>$1</code>');
    escaped = escaped.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    escaped = escaped.replace(/\*(.+?)\*/g, '<em>$1</em>');
    escaped = escaped.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
        const safeUrl = normalizeExternalUrl(url);
        return safeUrl
            ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">${label}</a>`
            : label;
    });
    return escaped;
}

function ensureNotesEditing() {
    if (isNotesPreviewMode) toggleScratchpadPreview();
}

function wrapScratchpadSelection(prefix, suffix) {
    ensureNotesEditing();
    const area = document.getElementById('scratchpad');
    if (!area) return;
    const start = area.selectionStart;
    const end = area.selectionEnd;
    const selected = area.value.slice(start, end) || 'texto';
    const replacement = `${prefix}${selected}${suffix}`;
    area.setRangeText(replacement, start, end, 'select');
    appState.notes[currentNotesTab] = area.value;
    updateScratchpadMetrics();
    saveState();
    area.focus();
}

function toggleScratchpadFind() {
    toggleForm('scratchpad-find-bar');
}

function replaceInScratchpad(replaceAll) {
    const findVal = document.getElementById('sp-find-text')?.value;
    const repVal = document.getElementById('sp-replace-text')?.value ?? '';
    const area = document.getElementById('scratchpad');
    if (!findVal || !area) return;

    ensureNotesEditing();
    const count = area.value.split(findVal).length - 1;
    if (!count) return showToast(`No se ha encontrado "${findVal}"`, 'error');
    area.value = replaceAll
        ? area.value.split(findVal).join(repVal)
        : area.value.replace(findVal, repVal);

    appState.notes[currentNotesTab] = area.value;
    updateScratchpadMetrics();
    saveState();
    showToast(replaceAll ? `${count} reemplazos aplicados` : 'Reemplazo aplicado', 'success');
}

function insertNoteTemplate(tpl) {
    ensureNotesEditing();
    const templates = {
        clase: `\n## Clase - ${getMadridDateKey(nowDate())}\n- **Concepto clave:** \n- **Dudas:** \n`,
        comando: `\n### Comando\n\`\`\`bash\n# Descripción\ncomando --opcion\n\`\`\`\n`,
        practica: `\n## Análisis de Práctica\n- **Objetivo:** \n- **Requisitos:** \n- **Edge cases:** \n`,
        readme: `# Nombre del Proyecto\n\n## Instalación\n\`\`\`bash\ngit clone ...\n\`\`\`\n`
    };
    if (!templates[tpl]) return;
    const area = document.getElementById('scratchpad');
    area.value += templates[tpl];
    appState.notes[currentNotesTab] = area.value;
    updateScratchpadMetrics();
    saveState();
}

function insertNoteTimestamp() {
    ensureNotesEditing();
    const area = document.getElementById('scratchpad');
    area.value += `\n[${getMadridDateKey(nowDate())} ${formatMadridTime(nowDate())}] `;
    appState.notes[currentNotesTab] = area.value;
    saveState();
}

function insertNoteCodeBlock() {
    ensureNotesEditing();
    const area = document.getElementById('scratchpad');
    area.value += `\n\`\`\`js\n\n\`\`\`\n`;
    appState.notes[currentNotesTab] = area.value;
    saveState();
}

function openNoteHistoryModal() {
    document.getElementById('note-history-modal').style.display = 'flex';
    renderNoteHistoryList();
}

function closeNoteHistoryModal() {
    document.getElementById('note-history-modal').style.display = 'none';
}

function saveNoteRevisionManual() {
    appState.noteRevisions = appState.noteRevisions || { general: [], comandos: [], clases: [] };
    const list = appState.noteRevisions[currentNotesTab] || [];
    const content = appState.notes[currentNotesTab] || '';
    list.unshift({
        id: generateId('rev'),
        date: formatMadridDateTime(nowDate()),
        content
    });
    appState.noteRevisions[currentNotesTab] = list.slice(0, 15);
    saveState();
    renderNoteHistoryList();
    showToast(`Versión guardada en pestaña "${currentNotesTab}"`, 'success');
}

function restoreNoteRevision(revId) {
    const list = appState.noteRevisions?.[currentNotesTab] || [];
    const rev = list.find(r => r.id === revId);
    if (!rev) return;
    appState.notes[currentNotesTab] = rev.content;
    const area = document.getElementById('scratchpad');
    if (area) area.value = rev.content;
    updateScratchpadMetrics();
    if (isNotesPreviewMode) renderScratchpadPreview();
    saveState();
    closeNoteHistoryModal();
    showToast('Versión restaurada', 'success');
}

function renderNoteHistoryList() {
    const container = document.getElementById('note-history-list');
    if (!container) return;
    const list = appState.noteRevisions?.[currentNotesTab] || [];
    if (!list.length) {
        container.innerHTML = `<div class="mono-muted">No hay versiones guardadas aún para "${escapeHtml(currentNotesTab)}".</div>`;
        return;
    }
    container.innerHTML = list.map(r => `
        <div class="deadline-card-item">
            <div class="deadline-card-top">
                <span><strong>${escapeHtml(r.date)}</strong> · ${r.content.length} caracteres</span>
                <button type="button" class="btn-cyan btn-sm" onclick="restoreNoteRevision('${r.id}')">Restaurar</button>
            </div>
            <div class="mono-muted">${escapeHtml(r.content.slice(0, 110))}...</div>
        </div>
    `).join('');
}

function toolCopy() {
    copyElementValue('scratchpad');
}

function toolDownload() {
    const text = document.getElementById('scratchpad')?.value || '';
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `devworkspace-${currentNotesTab}-${getMadridDateKey(nowDate())}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function copyStickyNote() {
    copyElementValue('sticky-note-input');
}

function clearStickyNote() {
    const previous = appState.stickyNote || '';
    if (!previous.trim()) {
        showToast('La nota rápida ya está vacía', 'info');
        return;
    }
    appState.stickyNote = '';
    const el = document.getElementById('sticky-note-input');
    if (el) el.value = '';
    saveState();
    registerUndo('Nota rápida limpiada', () => { appState.stickyNote = previous; });
}
/* --------------------------------------------------------------------------
   WORKSPACE 2: LIVE CODE STUDIO (HTML / CSS / JS EN VIVO)
   -------------------------------------------------------------------------- */
function switchStudioEditorTab(tab) {
    currentStudioEditorTab = tab;
    ['html', 'css', 'js', 'saved'].forEach(t => {
        document.getElementById(`ed-tab-${t}`)?.classList.toggle('active', t === tab);
        document.getElementById(`ed-pane-${t}`)?.classList.toggle('active', t === tab);
    });
    if (tab === 'saved') renderStudioSavedProjects();
    updateStudioEditorMetrics();
}

function updateStudioEditorMetrics() {
    const el = document.getElementById('studio-editor-metrics');
    if (!el) return;
    if (currentStudioEditorTab === 'saved') {
        el.textContent = `${appState.studioProjects.length} proyectos`;
        return;
    }
    const text = document.getElementById(`code-${currentStudioEditorTab}`)?.value || '';
    const lines = text ? text.split('\n').length : 0;
    el.textContent = `${lines} líneas · ${text.length} caracteres`;
    updateStudioLineNumbers();
}

function updateStudioLineNumbers() {
    ['html', 'css', 'js'].forEach(tab => {
        const area = document.getElementById(`code-${tab}`);
        const gutter = document.getElementById(`line-numbers-${tab}`);
        if (!area || !gutter) return;
        const count = Math.max(1, area.value.split('\n').length);
        gutter.textContent = Array.from({ length: count }, (_, i) => i + 1).join('\n');
        gutter.scrollTop = area.scrollTop;
    });
}

function formatStudioCode() {
    if (currentStudioEditorTab === 'saved') {
        return showToast('Abre un editor (HTML/CSS/JS) para formatear código', 'info');
    }
    const area = document.getElementById(`code-${currentStudioEditorTab}`);
    if (!area) return;
    const lines = area.value.split('\n');
    let indent = 0;
    const formatted = lines.map(rawLine => {
        const line = rawLine.trim();
        if (!line) return '';
        if (/^(\}|<\/|\]|\))/.test(line)) {
            indent = Math.max(0, indent - 1);
        }
        const out = '  '.repeat(indent) + line;
        if (/(\{|\[|\()\s*$/.test(line) || (/^<[a-zA-Z][^/]*>$/.test(line) && !/^<(meta|link|img|br|hr|input)\b/i.test(line))) {
            indent++;
        }
        return out;
    }).join('\n');

    area.value = formatted;
    syncStudioStateFromInputs();
    updateStudioEditorMetrics();
    if (document.getElementById('studio-autorun')?.checked) runStudioPreview();
    showToast('Código formateado', 'success');
}

function buildStudioSrcdoc(forExport = false) {
    const title = appState.studioCurrent.title || 'Proyecto DevWorkspace';
    const html = appState.studioCurrent.html || '';
    // Un </script> o </style> literal dentro del código cerraría la
    // etiqueta contenedora y rompería la vista previa/exportación.
    const css = (appState.studioCurrent.css || '').replace(/<\/(style)/gi, '<\\/$1');
    const js = (appState.studioCurrent.js || '').replace(/<\/(script)/gi, '<\\/$1');
    const studioFont = appState.appearance.studioFont || '';

    const fontTag = studioFont
        ? `<link rel="stylesheet" href="${buildGoogleFontUrl(studioFont)}">\n<style>body { font-family: '${escapeHtml(studioFont)}', sans-serif; }</style>`
        : '';

    const consoleBridge = forExport ? '' : `
<script>
(function(){
  const send = (level, args) => {
    try {
      parent.postMessage({
        source: 'devworkspace-studio',
        level,
        msg: args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')
      }, '*');
    } catch(e) {}
  };
  ['log','warn','error'].forEach(fn => {
    const orig = console[fn];
    console[fn] = function(...args) {
      send(fn, args);
      orig.apply(console, args);
    };
  });
  window.onerror = function(msg, src, line) {
    send('error', [msg + ' (línea ' + line + ')']);
  };
})();
</script>`;

    return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(title)}</title>
${fontTag}
<style>
${css}
</style>
</head>
<body>
${html}
${consoleBridge}
<script>
${js}
<\/script>
</body>
</html>`;
}

function runStudioPreview() {
    const htmlEl = document.getElementById('code-html');
    const cssEl = document.getElementById('code-css');
    const jsEl = document.getElementById('code-js');
    // Si los editores aún no se han rellenado desde el estado, no pisar
    // el proyecto guardado con vacío: primero se vuelca el estado.
    if (htmlEl && cssEl && jsEl && !htmlEl.value && !cssEl.value && !jsEl.value &&
        (appState.studioCurrent.html || appState.studioCurrent.css || appState.studioCurrent.js)) {
        syncStudioInputsFromState();
    }
    syncStudioStateFromInputs();
    const iframe = document.getElementById('studio-preview-iframe');
    if (!iframe) return;
    studioConsoleLogs = [];
    studioHasRun = true;
    renderStudioConsole();
    const doc = buildStudioSrcdoc(false);
    // Asignar srcdoc directamente y reintentar una vez si el iframe
    // no dispara load (quedaba en blanco al entrar con Auto-Run).
    let loaded = false;
    iframe.onload = () => { loaded = true; };
    iframe.srcdoc = doc;
    setTimeout(() => {
        if (!loaded && document.getElementById('ws-studio')?.classList.contains('active')) {
            iframe.srcdoc = doc + '\n<!-- reintento -->'; 
        }
    }, 900);
}

function syncStudioStateFromInputs() {
    appState.studioCurrent.title = document.getElementById('studio-project-title')?.value || 'Mi Proyecto Web';
    appState.studioCurrent.html = document.getElementById('code-html')?.value || '';
    appState.studioCurrent.css = document.getElementById('code-css')?.value || '';
    appState.studioCurrent.js = document.getElementById('code-js')?.value || '';
}

function setStudioViewport(widthVal) {
    const iframe = document.getElementById('studio-preview-iframe');
    if (iframe) iframe.style.width = widthVal;

    document.getElementById('vp-desktop')?.classList.toggle('active', widthVal === '100%');
    document.getElementById('vp-tablet')?.classList.toggle('active', widthVal === '768px');
    document.getElementById('vp-mobile')?.classList.toggle('active', widthVal === '375px');
}

function toggleStudioFullscreen() {
    document.getElementById('studio-workbench')?.classList.toggle('studio-fullscreen');
}

function clearStudioConsole() {
    studioConsoleLogs = [];
    renderStudioConsole();
}

function renderStudioConsole() {
    const out = document.getElementById('studio-console-output');
    const count = document.getElementById('studio-console-count');
    const filter = document.getElementById('studio-console-filter')?.value || 'all';

    const filtered = filter === 'all'
        ? studioConsoleLogs
        : studioConsoleLogs.filter(item => item.level === filter);

    if (count) count.textContent = `${filtered.length} mensajes`;
    if (!out) return;
    if (!filtered.length) {
        out.innerHTML = `<div class="mono-muted">${studioConsoleLogs.length ? 'Sin mensajes de este nivel.' : studioHasRun ? 'Sin mensajes de consola. Usa console.log() en tu JS para ver salida aquí.' : 'Pulsa Ejecutar para ver la salida de la consola.'}</div>`;
        return;
    }
    out.innerHTML = filtered.map(item => `
        <div class="console-line-${item.level}">[${item.time}] [${item.level.toUpperCase()}] ${escapeHtml(item.msg)}</div>
    `).join('');
    out.scrollTop = out.scrollHeight;
}

function markStudioClean() {
    syncStudioStateFromInputs();
    studioCleanSnapshot = JSON.stringify(appState.studioCurrent);
}

function confirmStudioOverwrite() {
    syncStudioStateFromInputs();
    if (!studioCleanSnapshot || JSON.stringify(appState.studioCurrent) === studioCleanSnapshot) return true;
    return confirm('Tienes cambios sin guardar en el Studio. Si continúas se perderán. ¿Seguir?');
}

function loadStudioTemplate(tpl) {
    const templates = {
        blank: {
            title: 'HTML5 Base',
            html: '<main class="container">\n  <h1>Nuevo Proyecto HTML5</h1>\n  <p>Empieza a construir aquí.</p>\n</main>',
            css: 'body { font-family: system-ui, sans-serif; padding: 2rem; background: #0f172a; color: #f8fafc; }',
            js: 'console.log("Plantilla cargada");'
        },
        cybercard: {
            title: 'Tarjeta Cyberpunk Neon',
            html: '<div class="cyber-card">\n  <h2>SYSTEM ONLINE</h2>\n  <p>Interfaz HUD lista para producción.</p>\n</div>',
            css: 'body { background:#05070e; color:#e2e8f0; display:grid; place-items:center; min-height:100vh; font-family:monospace; }\n.cyber-card { border:1px solid #38bdf8; padding:24px; border-radius:10px; box-shadow:0 0 24px rgba(56,189,248,.3); }',
            js: ''
        },
        flexgrid: {
            title: 'Flexbox & Grid Demo',
            html: '<section class="grid">\n  <div class="box">01</div>\n  <div class="box">02</div>\n  <div class="box">03</div>\n</section>',
            css: 'body { background:#0b1120; color:#fff; font-family:sans-serif; padding:20px; }\n.grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(120px,1fr)); gap:12px; }\n.box { background:#1e293b; border:1px solid #38bdf8; padding:30px; text-align:center; border-radius:8px; font-weight:bold; }',
            js: ''
        },
        java: {
            title: 'Java: clases y objetos',
            html: '<main class="code-card"><h1>☕ Java</h1><p>Copia el código de la pestaña JavaScript a tu IDE: es Java de ejemplo, no se ejecuta aquí.</p><pre id="code-out"></pre></main>',
            css: 'body{font-family:system-ui;background:#0f172a;color:#f8fafc;padding:24px}pre{background:#020617;padding:16px;border-radius:10px;overflow:auto}',
            js: `// public class Alumno {\n//   private String nombre;\n//   private double nota;\n//   public Alumno(String nombre, double nota) { this.nombre = nombre; this.nota = nota; }\n//   public boolean aprobado() { return nota >= 5; }\n// }\nconst java = "Alumno a = new Alumno(\\"Marcos\\", 7.5);\\nSystem.out.println(a.aprobado());";\ndocument.getElementById("code-out").textContent = java;`
        },
        python: {
            title: 'Python: funciones y listas',
            html: '<main class="code-card"><h1>🐍 Python</h1><p>Copia el ejemplo a tu editor Python.</p><pre id="code-out"></pre></main>',
            css: 'body{font-family:system-ui;background:#0f172a;color:#f8fafc;padding:24px}pre{background:#020617;padding:16px;border-radius:10px;overflow:auto}',
            js: `const py = "def media(notas):\\n    return sum(notas) / len(notas)\\n\\nprint(media([7, 8, 9]))  # 8.0";\ndocument.getElementById("code-out").textContent = py;`
        },
        sql: {
            title: 'SQL: consultas y JOIN',
            html: '<main class="code-card"><h1>🗄️ SQL</h1><p>Consultas para practicar en tu gestor de bases de datos.</p><pre id="code-out"></pre></main>',
            css: 'body{font-family:system-ui;background:#0f172a;color:#f8fafc;padding:24px}pre{background:#020617;padding:16px;border-radius:10px;overflow:auto}',
            js: `const sql = "SELECT a.nombre, AVG(n.nota) AS media\\nFROM alumnos a\\nJOIN notas n ON n.alumno_id = a.id\\nGROUP BY a.nombre\\nHAVING AVG(n.nota) >= 5\\nORDER BY media DESC;";\ndocument.getElementById("code-out").textContent = sql;`
        },
        redes: {
            title: 'Redes: subredes y puertos',
            html: '<main class="code-card"><h1>🌐 Redes</h1><ul><li>SSH 22 · DNS 53 · HTTP 80 · HTTPS 443</li><li>/24 = 254 hosts útiles</li><li>Privadas: 10.0.0.0/8 · 172.16.0.0/12 · 192.168.0.0/16</li></ul><p>Calcula subredes en Dev & Lab → Utilidades.</p></main>',
            css: 'body{font-family:system-ui;background:#0f172a;color:#f8fafc;padding:24px;line-height:1.6}',
            js: 'console.log("192.168.1.50/24 -> red 192.168.1.0, broadcast 192.168.1.255");'
        },
        formulario: {
            title: 'Web: formulario validado',
            html: '<form id="f"><label>Nombre <input id="nombre" required></label><label>Email <input id="email" type="email" required></label><button>Enviar</button><p id="msg"></p></form>',
            css: 'body{font-family:system-ui;background:#0f172a;color:#f8fafc;padding:24px}form{display:grid;gap:12px;max-width:360px}input{padding:10px;border-radius:8px}button{padding:10px;border-radius:8px;font-weight:700}',
            js: 'document.getElementById("f").addEventListener("submit", e => { e.preventDefault(); const n = document.getElementById("nombre").value.trim(); document.getElementById("msg").textContent = n ? "Hola, " + n : "Escribe tu nombre"; });'
        },
        domlab: {
            title: 'Laboratorio DOM JS',
            html: '<input id="item-in" placeholder="Escribe algo...">\n<button id="add-btn">Añadir</button>\n<ul id="list"></ul>',
            css: 'body { font-family:sans-serif; background:#090d16; color:#f1f5f9; padding:20px; }\ninput, button { padding:8px; margin-right:6px; }',
            js: 'document.getElementById("add-btn").onclick = () => {\n  const val = document.getElementById("item-in").value;\n  if(!val) return;\n  const li = document.createElement("li");\n  li.textContent = val;\n  document.getElementById("list").appendChild(li);\n  console.log("Añadido:", val);\n};'
        }
    };
    const chosen = templates[tpl];
    if (!chosen || !confirmStudioOverwrite()) return;
    currentStudioProjectId = null;
    document.getElementById('studio-project-title').value = chosen.title;
    document.getElementById('code-html').value = chosen.html;
    document.getElementById('code-css').value = chosen.css;
    document.getElementById('code-js').value = chosen.js;
    syncStudioStateFromInputs();
    saveState();
    markStudioClean();
    runStudioPreview();
    updateStudioEditorMetrics();
}

function injectStudioCdn(cdn) {
    const snippets = {
        tailwind: '<script src="https://cdn.tailwindcss.com"><\/script>\n',
        bootstrap: '<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">\n',
        alpine: '<script defer src="https://cdn.jsdelivr.net/npm/alpinejs@3.x.x/dist/cdn.min.js"><\/script>\n',
        chartjs: '<script src="https://cdn.jsdelivr.net/npm/chart.js"><\/script>\n'
    };
    if (!snippets[cdn]) return;
    const htmlArea = document.getElementById('code-html');
    htmlArea.value = snippets[cdn] + htmlArea.value;
    syncStudioStateFromInputs();
    saveState();
    runStudioPreview();
    showToast(`CDN ${cdn} inyectado en HTML`, 'success');
}

function inspectStudioDomStructure() {
    const html = document.getElementById('code-html')?.value || '';
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const ids = [...doc.querySelectorAll('[id]')].map(el => `#${el.id}`);
    const classes = [...new Set([...doc.querySelectorAll('[class]')].flatMap(el => [...el.classList]).map(c => `.${c}`))];
    showToast(`IDs: ${ids.join(', ') || 'ninguno'} | Clases: ${classes.slice(0, 8).join(', ') || 'ninguna'}`, 'info');
}

function saveStudioProject() {
    syncStudioStateFromInputs();
    const existing = appState.studioProjects.find(p => p.id === currentStudioProjectId);
    if (existing) {
        Object.assign(existing, {
            title: appState.studioCurrent.title,
            html: appState.studioCurrent.html,
            css: appState.studioCurrent.css,
            js: appState.studioCurrent.js,
            updatedAt: formatMadridDateTime(nowDate())
        });
        saveState();
        markStudioClean();
        renderStudioSavedProjects();
        showToast(`Proyecto "${existing.title}" actualizado`, 'success');
        return;
    }
    const proj = {
        id: generateId('stp'),
        title: appState.studioCurrent.title,
        html: appState.studioCurrent.html,
        css: appState.studioCurrent.css,
        js: appState.studioCurrent.js,
        updatedAt: formatMadridDateTime(nowDate())
    };
    appState.studioProjects.unshift(proj);
    currentStudioProjectId = proj.id;
    saveState();
    markStudioClean();
    renderStudioSavedProjects();
    showToast(`Proyecto "${proj.title}" guardado`, 'success');
}

function loadSavedStudioProject(id) {
    const proj = appState.studioProjects.find(p => p.id === id);
    if (!proj || !confirmStudioOverwrite()) return;
    currentStudioProjectId = proj.id;
    document.getElementById('studio-project-title').value = proj.title;
    document.getElementById('code-html').value = proj.html;
    document.getElementById('code-css').value = proj.css;
    document.getElementById('code-js').value = proj.js;
    syncStudioStateFromInputs();
    saveState();
    markStudioClean();
    switchStudioEditorTab('html');
    runStudioPreview();
    showToast(`Proyecto "${proj.title}" cargado`, 'success');
}

function deleteSavedStudioProject(id) {
    const index = appState.studioProjects.findIndex(p => p.id === id);
    if (index === -1) return;
    const [removed] = appState.studioProjects.splice(index, 1);
    const wasCurrent = currentStudioProjectId === id;
    if (wasCurrent) currentStudioProjectId = null;
    saveState();
    renderStudioSavedProjects();
    registerUndo(`Proyecto "${removed.title}" eliminado`, () => {
        appState.studioProjects.splice(index, 0, removed);
        if (wasCurrent) currentStudioProjectId = removed.id;
        renderStudioSavedProjects();
    });
}

function renderStudioSavedProjects() {
    const container = document.getElementById('studio-saved-projects-list');
    updateStudioEditorMetrics();
    if (!container) return;
    if (!appState.studioProjects.length) {
        container.innerHTML = `<div class="mono-muted">No tienes proyectos guardados todavía. Pulsa "Guardar" en la barra superior.</div>`;
        return;
    }
    container.innerHTML = appState.studioProjects.map(p => `
        <div class="deadline-card-item" data-item-id="${p.id}" tabindex="-1">
            <div class="deadline-card-top">
                <div>
                    <strong>${escapeHtml(p.title)}</strong>
                    <div class="mono-muted">Guardado: ${escapeHtml(p.updatedAt)}</div>
                </div>
                <div class="filter-pills-row">
                    <button type="button" class="btn-cyan btn-sm" onclick="loadSavedStudioProject('${p.id}')">Abrir</button>
                    <button type="button" class="btn-icon" onclick="deleteSavedStudioProject('${p.id}')" title="Eliminar proyecto" aria-label="Eliminar proyecto «${escapeHtml(p.title)}»">🗑️</button>
                </div>
            </div>
        </div>
    `).join('');
}

function exportStudioSingleHtml() {
    syncStudioStateFromInputs();
    const fullHtml = buildStudioSrcdoc(true);
    const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = (appState.studioCurrent.title || 'proyecto').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.download = `${slug}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Archivo .html autocontenido descargado', 'success');
}

function importStudioHtmlFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!confirmStudioOverwrite()) { event.target.value = ''; return; }
    currentStudioProjectId = null;
    const reader = new FileReader();
    reader.onload = e => {
        const content = String(e.target?.result || '');
        const parser = new DOMParser();
        const doc = parser.parseFromString(content, 'text/html');
        const styles = [...doc.querySelectorAll('style')].map(s => s.textContent).join('\n');
        const scripts = [...doc.querySelectorAll('script:not([src])')].map(s => s.textContent).join('\n');
        doc.querySelectorAll('style, script:not([src])').forEach(el => el.remove());

        document.getElementById('studio-project-title').value = file.name.replace(/\.html?$/i, '');
        document.getElementById('code-html').value = doc.body.innerHTML.trim();
        document.getElementById('code-css').value = styles.trim();
        document.getElementById('code-js').value = scripts.trim();
        syncStudioStateFromInputs();
        saveState();
        markStudioClean();
        updateStudioEditorMetrics();
        showToast(`Archivo "${file.name}" importado. Pulsa Ejecutar para verlo en acción`, 'success');
        event.target.value = '';
    };
    reader.readAsText(file);
}

/* --------------------------------------------------------------------------
   ACADEMIA: KANBAN (CON DRAG & DROP), NOTAS PONDERADAS Y STUDY HUB
   -------------------------------------------------------------------------- */
function toggleExamCramFilter() {
    examCramOnly = !examCramOnly;
    document.getElementById('btn-exam-cram-mode')?.classList.toggle('active', examCramOnly);
    document.getElementById('btn-exam-cram-mode')?.setAttribute('aria-pressed', String(examCramOnly));
    renderKanban();
}

function addKanbanTask() {
    const title = document.getElementById('kanban-new-title')?.value.trim();
    const subject = document.getElementById('kanban-new-subject')?.value.trim() || 'DAM';
    const pomos = Math.min(20, Math.max(1, Math.round(Number(document.getElementById('kanban-new-pomos')?.value)) || 2));
    const priority = document.getElementById('kanban-new-prio')?.value || 'medium';

    if (!title) {
        showToast('Escribe el nombre del tema', 'error');
        document.getElementById('kanban-new-title')?.focus();
        return;
    }

    appState.kanban.push({ id: generateId('kb'), title, subject, status: 'todo', priority, pomos });
    document.getElementById('kanban-new-title').value = '';
    saveState();
    renderKanban();
}

const KANBAN_STATUS_LABELS = { todo: 'Por estudiar', doing: 'En curso', done: 'Dominado' };

function moveKanbanTask(id, nextStatus) {
    const item = appState.kanban.find(k => k.id === id);
    if (!item || item.status === nextStatus) return;
    const hadFocus = Boolean(document.activeElement?.closest?.('.kanban-card'));
    item.status = nextStatus;
    saveState();
    renderKanban();
    showToast(`«${item.title}» movido a ${KANBAN_STATUS_LABELS[nextStatus] || nextStatus}`, 'success');
    // renderKanban reconstruye las tarjetas: sin esto el foco caía a body
    // y con teclado había que re-tabular desde arriba tras cada movimiento.
    if (hadFocus) {
        document.querySelector(`.kanban-card[data-item-id="${id}"]`)?.focus({ preventScroll: true });
    }
}

function deleteKanbanTask(id) {
    const index = appState.kanban.findIndex(k => k.id === id);
    if (index === -1) return;
    const [removed] = appState.kanban.splice(index, 1);
    saveState();
    renderKanban();
    registerUndo(`Tema "${removed.title}" eliminado`, () => {
        appState.kanban.splice(index, 0, removed);
    });
}

// Foco de modales: se recuerda el último elemento enfocado fuera de un
// modal (el buscador enfoca su input antes de que el observer reaccione,
// así que guardar "el activo al abrir" perdía el disparador), el foco
// inicial va al primer campo y no al botón ✖, y al cerrar vuelve al origen.
let lastFocusOutsideModal = null;
const modalTriggers = new Map();

function modalFocusables(modal) {
    return [...modal.querySelectorAll('input, select, textarea, button, a[href], [tabindex]:not([tabindex="-1"])')]
        .filter(el => !el.disabled && !el.classList.contains('is-hidden') && el.offsetParent !== null);
}

function initModalFocus() {
    document.addEventListener('focusin', e => {
        if (!e.target.closest?.('.modal-overlay')) lastFocusOutsideModal = e.target;
    });
    document.querySelectorAll('.modal-overlay').forEach(modal => {
        let wasOpen = modal.style.display === 'flex';
        new MutationObserver(() => {
            const open = modal.style.display === 'flex';
            if (open === wasOpen) return;
            wasOpen = open;
            if (open) {
                modalTriggers.set(modal, lastFocusOutsideModal);
                if (!modal.contains(document.activeElement)) {
                    const firstField = modal.querySelector('input:not(.is-hidden), select, textarea');
                    (firstField || modalFocusables(modal)[0])?.focus();
                }
            } else {
                const trigger = modalTriggers.get(modal);
                modalTriggers.delete(modal);
                if (trigger?.isConnected && typeof trigger.focus === 'function') trigger.focus();
            }
        }).observe(modal, { attributes: true, attributeFilter: ['style'] });
    });
    document.addEventListener('keydown', e => {
        if (e.key !== 'Tab') return;
        const open = [...document.querySelectorAll('.modal-overlay')].find(m => m.style.display === 'flex');
        if (!open) return;
        const focusables = modalFocusables(open);
        if (!focusables.length) return;
        const first = focusables[0], last = focusables[focusables.length - 1];
        if (!open.contains(document.activeElement)) {
            e.preventDefault();
            (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
}

function initKanbanDragAndDrop() {
    document.querySelectorAll('.kanban-col[data-kanban-col]').forEach(col => {
        col.addEventListener('dragover', e => {
            e.preventDefault();
            col.classList.add('kanban-drop-hover');
        });
        col.addEventListener('dragleave', () => {
            col.classList.remove('kanban-drop-hover');
        });
        col.addEventListener('drop', e => {
            e.preventDefault();
            col.classList.remove('kanban-drop-hover');
            const targetStatus = col.dataset.kanbanCol;
            const id = e.dataTransfer?.getData('text/plain') || draggedKanbanId;
            if (id && targetStatus) {
                moveKanbanTask(id, targetStatus);
            }
            draggedKanbanId = null;
        });
    });
}

// El drag HTML5 no funciona con el dedo (iOS no lo dispara, Android es
// irregular): en táctil se arrastra desde el asa ⠿ con Pointer Events.
// Los botones de mover siguen siendo la vía principal y accesible.
function initKanbanTouchDrag() {
    let drag = null;
    const clearHover = () => document.querySelectorAll('.kanban-col').forEach(c => c.classList.remove('kanban-drop-hover'));
    const cleanup = () => {
        drag?.ghost.remove();
        drag?.card.classList.remove('dragging');
        clearHover();
        drag = null;
    };
    document.addEventListener('pointerdown', e => {
        const handle = e.target.closest?.('[data-kanban-handle]');
        if (!handle || e.pointerType === 'mouse') return;
        const card = handle.closest('.kanban-card');
        if (!card) return;
        e.preventDefault();
        const rect = card.getBoundingClientRect();
        const ghost = card.cloneNode(true);
        ghost.classList.add('kanban-drag-ghost');
        ghost.style.width = `${rect.width}px`;
        ghost.style.left = `${rect.left}px`;
        ghost.style.top = `${rect.top}px`;
        document.body.appendChild(ghost);
        card.classList.add('dragging');
        drag = { id: handle.dataset.kanbanHandle, card, ghost, dx: e.clientX - rect.left, dy: e.clientY - rect.top, pointerId: e.pointerId };
        try { handle.setPointerCapture?.(e.pointerId); } catch (_) { /* sin captura */ }
    });
    document.addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.pointerId) return;
        e.preventDefault();
        drag.ghost.style.left = `${e.clientX - drag.dx}px`;
        drag.ghost.style.top = `${e.clientY - drag.dy}px`;
        drag.ghost.style.display = 'none';
        const under = document.elementFromPoint(e.clientX, e.clientY);
        drag.ghost.style.display = '';
        clearHover();
        under?.closest?.('.kanban-col[data-kanban-col]')?.classList.add('kanban-drop-hover');
        // Autoscroll cerca de los bordes: en móvil las columnas se apilan
        // y el destino suele quedar fuera de pantalla.
        if (e.clientY < 70) window.scrollBy(0, -14);
        else if (e.clientY > window.innerHeight - 70) window.scrollBy(0, 14);
    }, { passive: false });
    const finish = e => {
        if (!drag || e.pointerId !== drag.pointerId) return;
        const { id } = drag;
        drag.ghost.style.display = 'none';
        const under = document.elementFromPoint(e.clientX, e.clientY);
        const targetStatus = under?.closest?.('.kanban-col[data-kanban-col]')?.dataset.kanbanCol;
        cleanup();
        if (targetStatus) moveKanbanTask(id, targetStatus);
    };
    document.addEventListener('pointerup', finish);
    document.addEventListener('pointercancel', () => cleanup());
}

function handleKanbanDragStart(event, id) {
    draggedKanbanId = id;
    event.currentTarget?.classList.add('dragging');
    if (event.dataTransfer) {
        event.dataTransfer.setData('text/plain', id);
        event.dataTransfer.effectAllowed = 'move';
    }
}

function handleKanbanDragEnd(event) {
    event.currentTarget?.classList.remove('dragging');
    document.querySelectorAll('.kanban-col').forEach(c => c.classList.remove('kanban-drop-hover'));
}

function renderKanban() {
    const cols = { todo: [], doing: [], done: [] };
    appState.kanban.forEach(item => {
        if (examCramOnly && item.priority !== 'high') return;
        if (cols[item.status]) cols[item.status].push(item);
    });

    ['todo', 'doing', 'done'].forEach(status => {
        const listEl = document.getElementById(`kanban-list-${status}`);
        const countEl = document.getElementById(`kanban-count-${status}`);
        if (countEl) countEl.textContent = cols[status].length;
        if (!listEl) return;

        if (!cols[status].length) {
            listEl.innerHTML = `<div class="mono-muted">${examCramOnly ? 'Sin temas de prioridad alta aquí.' : 'Sin temas aquí todavía.'}</div>`;
            return;
        }
        listEl.innerHTML = cols[status].map(k => `
            <div class="kanban-card" data-item-id="${k.id}" tabindex="-1" draggable="true" ondragstart="handleKanbanDragStart(event, '${k.id}')" ondragend="handleKanbanDragEnd(event)">
                <div class="kanban-card-header">
                    <span class="kanban-subject-tag">${escapeHtml(k.subject)}</span>
                    <span role="img" aria-label="Prioridad ${k.priority === 'high' ? 'alta' : k.priority === 'medium' ? 'media' : 'baja'}">${k.priority === 'high' ? '🔴' : k.priority === 'medium' ? '🟠' : '🔵'}</span>
                    <span class="kanban-drag-handle" data-kanban-handle="${k.id}" title="Arrastra para mover (táctil)" aria-hidden="true">⠿</span>
                </div>
                <div>${escapeHtml(k.title)}</div>
                <div class="kanban-card-footer">
                    <span>🍅 ${k.pomos}</span>
                    <div>
                        ${status !== 'todo' ? `<button type="button" class="btn-icon" onclick="moveKanbanTask('${k.id}','todo')" title="Mover a Por estudiar" aria-label="Mover «${escapeHtml(k.title)}» a Por estudiar">⬅️</button>` : ''}
                        ${status !== 'doing' ? `<button type="button" class="btn-icon" onclick="moveKanbanTask('${k.id}','doing')" title="Mover a En curso" aria-label="Mover «${escapeHtml(k.title)}» a En curso">▶️</button>` : ''}
                        ${status !== 'done' ? `<button type="button" class="btn-icon" onclick="moveKanbanTask('${k.id}','done')" title="Mover a Dominado" aria-label="Mover «${escapeHtml(k.title)}» a Dominado">✅</button>` : ''}
                        <button type="button" class="btn-icon" onclick="deleteKanbanTask('${k.id}')" title="Eliminar" aria-label="Eliminar «${escapeHtml(k.title)}»">🗑️</button>
                    </div>
                </div>
            </div>
        `).join('');
    });
}

/* Calculadora de Calificaciones */
function addGradeSubject() {
    const name = document.getElementById('new-grade-subj-name')?.value.trim();
    const target = Number(document.getElementById('new-grade-subj-target')?.value || 5);
    const credits = Number(document.getElementById('new-grade-subj-credits')?.value || 6);
    if (!name) {
        showToast('Escribe el nombre de la asignatura', 'error');
        document.getElementById('new-grade-subj-name')?.focus();
        return;
    }
    if (!Number.isFinite(target) || target < 0 || target > 10 || !Number.isFinite(credits) || credits < 1 || credits > 30) {
        return showToast('Objetivo (0-10) y créditos (1-30) válidos requeridos', 'error');
    }

    appState.grades.push({ id: generateId('gr'), name, target, credits, items: [] });
    document.getElementById('new-grade-subj-name').value = '';
    saveState();
    renderGrades();
}

function addGradeItem(subjId) {
    const subj = appState.grades.find(g => g.id === subjId);
    if (!subj) return;
    const title = document.getElementById(`gi-title-${subjId}`)?.value.trim() || 'Prueba';
    const score = Number(document.getElementById(`gi-score-${subjId}`)?.value);
    const weight = Number(document.getElementById(`gi-weight-${subjId}`)?.value);

    if (isNaN(score) || score < 0 || score > 10 || isNaN(weight) || weight <= 0 || weight > 100) {
        return showToast('Nota (0-10) y peso (1-100%) válidos requeridos', 'error');
    }
    const usedWeight = subj.items.reduce((acc, it) => acc + it.weight, 0);
    if (usedWeight + weight > 100) {
        return showToast(`El peso total superaría el 100% (ya hay ${usedWeight}%)`, 'error');
    }
    subj.items.push({ id: generateId('gi'), title, score, weight });
    saveState();
    renderGrades();
}

function deleteGradeItem(subjId, itemId) {
    const subj = appState.grades.find(g => g.id === subjId);
    if (!subj) return;
    subj.items = subj.items.filter(it => it.id !== itemId);
    saveState();
    renderGrades();
}

function deleteGradeSubject(subjId) {
    const index = appState.grades.findIndex(g => g.id === subjId);
    if (index === -1) return;
    const [removed] = appState.grades.splice(index, 1);
    saveState();
    renderGrades();
    registerUndo(`Asignatura "${removed.name}" eliminada`, () => {
        appState.grades.splice(index, 0, removed);
    });
}

function renderGrades() {
    const container = document.getElementById('grades-subjects-container');
    if (!container) return;

    let weightedCourseSum = 0;
    let totalCredits = 0;

    if (!appState.grades.length) {
        container.innerHTML = `<div class="mono-muted">Sin módulos todavía. Pulsa «✚ Módulo» para añadir el primero.</div>`;
        const badge = document.getElementById('global-course-avg-badge');
        if (badge) badge.textContent = 'Media: --';
        return;
    }
    container.innerHTML = appState.grades.map(subj => {
        const totalWeight = subj.items.reduce((acc, it) => acc + it.weight, 0);
        const earnedPoints = subj.items.reduce((acc, it) => acc + (it.score * (it.weight / 100)), 0);
        const currentAvg = totalWeight > 0 ? (earnedPoints / (totalWeight / 100)) : 0;

        if (totalWeight > 0) {
            weightedCourseSum += currentAvg * subj.credits;
            totalCredits += subj.credits;
        }

        const remainingWeight = Math.max(0, 100 - totalWeight);
        let simulatorText = !subj.items.length
            ? 'Sin notas todavía: añade tu primera prueba abajo'
            : totalWeight > 100
                ? `⚠️ Los pesos suman ${totalWeight}% (más del 100%): revisa las pruebas`
                : `100% evaluado · Nota final: ${fmtEs(earnedPoints, 2)}`;
        if (remainingWeight > 0) {
            const needed = ((subj.target - earnedPoints) / (remainingWeight / 100));
            simulatorText = needed <= 0
                ? `🎉 Objetivo (${subj.target}) ya asegurado con el ${totalWeight}% evaluado`
                : needed > 10
                    ? `⚠️ Objetivo (${subj.target}) inalcanzable: necesitarías un ${fmtEs(needed, 2)} en el ${remainingWeight}% restante`
                    : `🎯 Necesitas un ${fmtEs(needed, 2)} en el ${remainingWeight}% restante para llegar a ${subj.target}`;
        }

        return `
            <div class="grade-subject-card" data-item-id="${subj.id}" tabindex="-1">
                <div class="grade-subj-header">
                    <span><strong>${escapeHtml(subj.name)}</strong> (${subj.credits}h · Obj: ${subj.target})</span>
                    <div class="filter-pills-row">
                        <span class="grade-subj-score ${!subj.items.length ? '' : currentAvg >= subj.target ? 'score-pass' : 'score-fail'}">${subj.items.length ? fmtEs(currentAvg, 2) : 'Sin notas'}</span>
                        <button type="button" class="btn-icon" onclick="deleteGradeSubject('${subj.id}')" title="Eliminar asignatura" aria-label="Eliminar asignatura «${escapeHtml(subj.name)}»">🗑️</button>
                    </div>
                </div>
                <div class="grade-progress-bar-bg"><div class="grade-progress-bar-fill" style="width:${Math.min(100, totalWeight)}%"></div></div>
                <div class="grade-needed-banner">${simulatorText}</div>
                ${remainingWeight > 0 && totalWeight <= 100 ? `<div class="grade-sim">
                    <label>Si en lo que queda saco un <strong id="grade-sim-val-${subj.id}">7.0</strong>
                    <input type="range" min="0" max="10" step="0.1" value="7" aria-label="Nota hipotética en lo que queda de ${escapeHtml(subj.name)}"
                        oninput="updateGradeSim('${subj.id}', this.value)"></label>
                    <span id="grade-sim-out-${subj.id}" class="grade-sim-out"></span>
                    <span class="mono-muted">Escenarios: con 5 → ${fmtEs(earnedPoints + 5 * remainingWeight / 100, 2)} · con 7 → ${fmtEs(earnedPoints + 7 * remainingWeight / 100, 2)} · con 9 → ${fmtEs(earnedPoints + 9 * remainingWeight / 100, 2)}</span>
                </div>` : ''}
                <div class="grade-items-list">
                    ${subj.items.map(it => `
                        <div class="grade-item-row">
                            <span>${escapeHtml(it.title)}: <strong>${it.score}</strong> (${it.weight}%)</span>
                            <button type="button" class="btn-icon" onclick="deleteGradeItem('${subj.id}', '${it.id}')" title="Eliminar prueba" aria-label="Eliminar prueba">✕</button>
                        </div>
                    `).join('')}
                </div>
                <div class="form-inline-row">
                    <input type="text" id="gi-title-${subj.id}" placeholder="Examen / Práctica">
                    <input type="number" id="gi-score-${subj.id}" placeholder="Nota" step="0.1" min="0" max="10" class="w-75">
                    <input type="number" id="gi-weight-${subj.id}" placeholder="%" min="1" max="100" class="w-65">
                    <button type="button" class="btn-green btn-sm" onclick="addGradeItem('${subj.id}')">+</button>
                </div>
            </div>
        `;
    }).join('');

    appState.grades.forEach(g => updateGradeSim(g.id, 7));
    const badge = document.getElementById('global-course-avg-badge');
    if (badge) {
        badge.textContent = totalCredits > 0 ? `Media: ${fmtEs(weightedCourseSum / totalCredits, 2)}` : 'Media: --';
    }
}

/* Study Hub: Flashcards, Bug Log y Dudas */
function setStudyHubTab(tab) {
    ['flashcards', 'bugs', 'doubts'].forEach(t => {
        document.getElementById(`hub-tab-${t}`)?.classList.toggle('active', t === tab);
        document.getElementById(`hub-view-${t}`)?.classList.toggle('is-hidden', t !== tab);
    });
}

function addFlashcard() {
    const subject = document.getElementById('fc-new-subj')?.value.trim() || 'General';
    const question = document.getElementById('fc-new-q')?.value.trim();
    const answer = document.getElementById('fc-new-a')?.value.trim();
    if (!question || !answer) {
        showToast('Completa pregunta y respuesta', 'error');
        document.getElementById(!question ? 'fc-new-q' : 'fc-new-a')?.focus();
        return;
    }

    appState.flashcards.push({ id: generateId('fc'), subject, question, answer, mastered: false, due: getMadridDateKey(nowDate()), interval: 0, reps: 0, lapses: 0 });
    document.getElementById('fc-new-q').value = '';
    document.getElementById('fc-new-a').value = '';
    saveState();
    renderFlashcards();
    renderStatsPanel();
    renderTodayPanel();
}

function getFilteredFlashcards() {
    const subjFilter = document.getElementById('fc-filter-subject')?.value || 'all';
    const unmasteredOnly = Boolean(document.getElementById('fc-unmastered-only')?.checked);
    const dueOnly = Boolean(document.getElementById('fc-due-only')?.checked);
    return appState.flashcards.filter(c => {
        if (subjFilter !== 'all' && c.subject !== subjFilter) return false;
        if (unmasteredOnly && c.mastered) return false;
        if (dueOnly && !flashcardDueToday(c)) return false;
        return true;
    }).sort((a, b) => (a.due || '') .localeCompare(b.due || ''));
}

function renderFlashcards() {
    const select = document.getElementById('fc-filter-subject');
    if (select) {
        const current = select.value;
        const subjects = [...new Set(appState.flashcards.map(f => f.subject))];
        select.innerHTML = `<option value="all">Todas las asignaturas</option>` +
            subjects.map(s => `<option value="${escapeHtml(s)}" ${s === current ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('');
    }

    const deck = getFilteredFlashcards();
    const statsEl = document.getElementById('fc-deck-stats');
    const stage = document.getElementById('flashcard-stage');
    // Dominio por asignatura se refresca siempre, también con 0 tarjetas
    // (antes el retorno temprano dejaba los datos de la tarjeta borrada).
    const subjStatsEl = document.getElementById('fc-subject-stats');
    if (subjStatsEl) {
        const bySubj = {};
        appState.flashcards.forEach(c => {
            bySubj[c.subject] = bySubj[c.subject] || { total: 0, mastered: 0, due: 0 };
            bySubj[c.subject].total++;
            if (c.mastered) bySubj[c.subject].mastered++;
            if (flashcardDueToday(c)) bySubj[c.subject].due++;
        });
        subjStatsEl.textContent = Object.entries(bySubj)
            .map(([s, v]) => `${s}: ${v.mastered}/${v.total} dominadas · ${v.due} hoy`).join('  ·  ');
    }
    ['fc-btn-again', 'fc-btn-good', 'fc-btn-next', 'fc-btn-easy', 'fc-btn-delete']
        .forEach(id => { const b = document.getElementById(id); if (b) b.disabled = !deck.length; });
    const simBtn = document.getElementById('fc-btn-sim');
    if (simBtn) simBtn.disabled = !appState.flashcards.length;
    if (!stage) return;

    if (!deck.length) {
        if (statsEl) statsEl.textContent = '0/0';
        stage.innerHTML = appState.flashcards.length
            ? `<div class="mono-muted">No hay tarjetas en este filtro. Cambia el filtro o pulsa «✚ Tarjeta» para crear otra.</div>`
            : `<div class="mono-muted">Aún no hay tarjetas. Pulsa «✚ Tarjeta» para crear la primera.</div>`;
        return;
    }

    currentFlashcardIndex = currentFlashcardIndex % deck.length;
    const card = deck[currentFlashcardIndex];
    const masteredCount = deck.filter(c => c.mastered).length;
    if (statsEl) statsEl.textContent = `${currentFlashcardIndex + 1}/${deck.length} (✅ ${masteredCount})`;

    const dueLabel = flashcardDueToday(card) ? '📅 toca hoy' : `📅 próximo repaso ${formatDateEs(card.due)}`;
    stage.innerHTML = currentFlashcardFlipped
        ? `<div class="fc-hint">[${escapeHtml(card.subject)}] Respuesta:</div><div class="fc-answer-text">${escapeHtml(card.answer)}</div>`
        : `<div class="fc-hint">[${escapeHtml(card.subject)}] ${card.mastered ? '✅ Dominada' : '🔄 Pendiente'} · ${dueLabel} · Clic para voltear</div><div class="fc-question-text">${escapeHtml(card.question)}</div>`;
}

function flipCurrentFlashcard() {
    if (!getFilteredFlashcards().length) return;
    currentFlashcardFlipped = !currentFlashcardFlipped;
    renderFlashcards();
}

function nextFlashcard() {
    if (!getFilteredFlashcards().length) {
        showToast('No hay tarjetas en este filtro', 'error');
        return;
    }
    currentFlashcardIndex++;
    currentFlashcardFlipped = false;
    renderFlashcards();
}

function markFlashcardStatus(mastered) {
    const deck = getFilteredFlashcards();
    if (!deck.length) {
        showToast('No hay tarjetas en este filtro', 'error');
        return;
    }
    const card = deck[currentFlashcardIndex % deck.length];
    scheduleFlashcard(card, mastered === 'good' ? 'good' : mastered ? 'easy' : 'again');
    saveState();
    showToast(mastered ? `Próximo repaso en ${card.interval} día${card.interval === 1 ? '' : 's'}` : 'Marcada para repasar hoy', 'info');
    renderTodayPanel();
    nextFlashcard();
}

function deleteCurrentFlashcard() {
    const deck = getFilteredFlashcards();
    if (!deck.length) {
        showToast('No hay tarjetas en este filtro', 'error');
        return;
    }
    const card = deck[currentFlashcardIndex % deck.length];
    const index = appState.flashcards.findIndex(f => f.id === card.id);
    if (index === -1) return;
    const [removed] = appState.flashcards.splice(index, 1);
    currentFlashcardFlipped = false;
    saveState();
    renderFlashcards();
    renderStatsPanel();
    renderTodayPanel();
    registerUndo('Flashcard eliminada', () => {
        appState.flashcards.splice(index, 0, removed);
    });
}


/* Repetición espaciada simple: otra vez hoy, bien 1→3→7→14→30 días */
const SR_INTERVALS = [1, 3, 7, 14, 30];
function flashcardDueToday(card, todayKey = getMadridDateKey(nowDate())) {
    return !card.due || card.due <= todayKey;
}
function scheduleFlashcard(card, grade) {
    // grade: 'again' | 'good' | 'easy'
    if (grade === 'again') {
        card.reps = 0; card.interval = 0; card.lapses = (card.lapses || 0) + 1;
        card.mastered = false; card.due = madridDateKeyPlus(0);
    } else {
        card.reps = (card.reps || 0) + 1;
        const idx = Math.min(SR_INTERVALS.length - 1, card.reps - 1 + (grade === 'easy' ? 1 : 0));
        card.interval = SR_INTERVALS[idx];
        card.due = madridDateKeyPlus(card.interval);
        card.mastered = card.interval >= 7;
    }
    return card;
}
function reviewDueFlashcards() {
    switchWorkspace('academy');
    setStudyHubTab('flashcards');
    const due = document.getElementById('fc-due-only');
    if (due) due.checked = true;
    currentFlashcardIndex = 0; currentFlashcardFlipped = false;
    renderFlashcards();
    document.getElementById('card-study-hub')?.scrollIntoView({ behavior: 'auto', block: 'center' });
}
function startExamSimFromToday() {
    switchWorkspace('academy');
    setStudyHubTab('flashcards');
    startExamSim();
}

/* Simulacro: preguntas de flashcards, temporizador y resumen de fallos */
let examSim = null;
function startExamSim() {
    const pool = getFilteredFlashcards().length ? getFilteredFlashcards() : [...appState.flashcards];
    if (!pool.length) { showToast('Crea primero alguna flashcard para el simulacro', 'error'); return; }
    const mins = Math.min(60, Math.max(1, Number(document.getElementById('exam-sim-mins')?.value) || 10));
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 10);
    examSim = { queue: shuffled, index: 0, correct: [], wrong: [], revealed: false,
        endsAt: nowMs() + mins * 60000, timer: null, mins };
    clearInterval(examSim.timer);
    examSim.timer = setInterval(tickExamSim, 1000);
    renderExamSim();
}
function tickExamSim() {
    if (!examSim) return;
    if (nowMs() >= examSim.endsAt) { finishExamSim(true); return; }
    const el = document.getElementById('exam-sim-clock');
    if (el) el.textContent = examSimClockText();
}
function examSimClockText() {
    const sec = Math.max(0, Math.round((examSim.endsAt - nowMs()) / 1000));
    return `⏱️ ${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}
function renderExamSim() {
    const box = document.getElementById('exam-sim-box');
    if (!box || !examSim) return;
    const card = examSim.queue[examSim.index];
    if (!card) { finishExamSim(false); return; }
    box.classList.remove('is-hidden');
    box.innerHTML = `<div class="exam-sim-head"><strong>📝 Simulacro</strong>
        <span>Pregunta ${examSim.index + 1}/${examSim.queue.length}</span>
        <span id="exam-sim-clock">${examSimClockText()}</span>
        <button type="button" class="btn-ghost btn-sm" onclick="cancelExamSim()">Cancelar</button></div>
        <div class="fc-hint">[${escapeHtml(card.subject)}]</div>
        <div class="fc-question-text">${escapeHtml(card.question)}</div>
        ${examSim.revealed
            ? `<div class="fc-answer-text">${escapeHtml(card.answer)}</div>
               <div class="filter-pills-row">
                 <button type="button" class="btn-danger btn-sm" onclick="answerExamSim(false)">❌ No la sabía</button>
                 <button type="button" class="btn-green btn-sm" onclick="answerExamSim(true)">✅ La sabía</button>
               </div>`
            : `<button type="button" class="btn-cyan btn-sm" onclick="revealExamSim()">Ver respuesta</button>`}`;
}
function revealExamSim() { if (examSim) { examSim.revealed = true; renderExamSim(); } }
function answerExamSim(knew) {
    if (!examSim) return;
    const card = examSim.queue[examSim.index];
    (knew ? examSim.correct : examSim.wrong).push(card);
    scheduleFlashcard(card, knew ? 'good' : 'again');
    examSim.index++; examSim.revealed = false;
    saveState();
    if (examSim.index >= examSim.queue.length) finishExamSim(false);
    else renderExamSim();
}
function cancelExamSim() {
    if (examSim) clearInterval(examSim.timer);
    examSim = null;
    document.getElementById('exam-sim-box')?.classList.add('is-hidden');
    renderFlashcards();
}
function finishExamSim(timeUp) {
    if (!examSim) return;
    clearInterval(examSim.timer);
    const { correct, wrong, queue } = examSim;
    const answered = correct.length + wrong.length;
    const score = queue.length ? (correct.length / queue.length * 10) : 0;
    if (wrong.length) {
        const todayKey = getMadridDateKey(nowDate());
        const lines = wrong.map(c => `- [${c.subject}] ${c.question} → ${c.answer}`).join('\n');
        appState.notes.clases = `${appState.notes.clases || ''}\n\n## Fallos del simulacro ${todayKey}\n${lines}\n`;
        saveState();
    }
    const box = document.getElementById('exam-sim-box');
    if (box) {
        box.classList.remove('is-hidden');
        box.innerHTML = `<div class="exam-sim-head"><strong>${timeUp ? '⏰ Tiempo agotado' : '🏁 Simulacro terminado'}</strong></div>
            <p>Aciertos: <strong>${correct.length}/${queue.length}</strong> · Nota orientativa: <strong>${fmtEs(score, 1)}/10</strong>${answered < queue.length ? ` · sin responder: ${queue.length - answered}` : ''}</p>
            ${wrong.length ? `<p>Fallos guardados en Notas · Clases y marcados para repasar hoy:</p><ul>${wrong.map(c => `<li>[${escapeHtml(c.subject)}] ${escapeHtml(c.question)}</li>`).join('')}</ul>` : '<p>🎉 Sin fallos. Las tarjetas pasan a repaso espaciado.</p>'}
            <button type="button" class="btn-ghost btn-sm" onclick="cancelExamSim()">Cerrar</button>`;
    }
    examSim = null;
    renderFlashcards();
    renderTodayPanel();
}

/* Simulador de notas: qué pasa si saco X en lo que queda (sin guardar) */
function gradeSimFinal(subj, hypothetical) {
    const totalWeight = subj.items.reduce((a, it) => a + it.weight, 0);
    const earned = subj.items.reduce((a, it) => a + it.score * it.weight / 100, 0);
    const remaining = Math.max(0, 100 - totalWeight);
    return earned + hypothetical * remaining / 100;
}
function updateGradeSim(subjId, value) {
    const subj = appState.grades.find(g => g.id === subjId);
    const out = document.getElementById(`grade-sim-out-${subjId}`);
    const val = document.getElementById(`grade-sim-val-${subjId}`);
    if (!subj || !out) return;
    const hyp = Math.min(10, Math.max(0, Number(value) || 0));
    if (val) val.textContent = fmtEs(hyp, 1);
    const final = gradeSimFinal(subj, hyp);
    out.textContent = `→ nota final ${fmtEs(final, 2)} ${final >= subj.target ? '✅ llegas al objetivo' : '⚠️ no llegas al objetivo'}`;
}

function addBugLog() {
    const subject = document.getElementById('bug-new-subj')?.value.trim() || 'Dev';
    const error = document.getElementById('bug-new-error')?.value.trim();
    const cause = document.getElementById('bug-new-cause')?.value.trim() || '-';
    const fix = document.getElementById('bug-new-fix')?.value.trim() || '-';
    if (!error) {
        showToast('Describe el error encontrado', 'error');
        document.getElementById('bug-new-error')?.focus();
        return;
    }

    appState.bugLogs.unshift({ id: generateId('bug'), subject, error, cause, fix, date: getMadridDateKey(nowDate()) });
    document.getElementById('bug-new-error').value = '';
    document.getElementById('bug-new-cause').value = '';
    document.getElementById('bug-new-fix').value = '';
    saveState();
    renderBugLogs();
}

function deleteBugLog(id) {
    const removed = appState.bugLogs.find(b => b.id === id);
    appState.bugLogs = appState.bugLogs.filter(b => b.id !== id);
    saveState();
    renderBugLogs();
    if (removed) registerUndo('Registro de error eliminado', () => { appState.bugLogs.push(removed); });
}

function renderBugLogs() {
    const container = document.getElementById('bug-log-list');
    if (!container) return;
    const query = (document.getElementById('bug-search-input')?.value || '').toLowerCase();
    const filtered = appState.bugLogs.filter(b =>
        b.error.toLowerCase().includes(query) || b.fix.toLowerCase().includes(query) || b.subject.toLowerCase().includes(query)
    );
    if (!filtered.length) {
        container.innerHTML = `<div class="mono-muted">Sin registros de errores.</div>`;
        return;
    }
    container.innerHTML = filtered.map(b => `
        <div class="hub-item-card" data-item-id="${b.id}" tabindex="-1">
            <div class="deadline-card-top">
                <span><strong>[${escapeHtml(b.subject)}]</strong> ${escapeHtml(b.error)}</span>
                <button type="button" class="btn-icon" onclick="deleteBugLog('${b.id}')" title="Eliminar" aria-label="Eliminar">🗑️</button>
            </div>
            <div class="mono-muted">Causa: ${escapeHtml(b.cause)} · Solución: <span style="color:var(--accent-green)">${escapeHtml(b.fix)}</span></div>
        </div>
    `).join('');
}

function addClassDoubt() {
    const subj = document.getElementById('doubt-new-subj')?.value.trim() || 'Clase';
    const text = document.getElementById('doubt-new-text')?.value.trim();
    if (!text) {
        showToast('Escribe la duda primero', 'error');
        document.getElementById('doubt-new-text')?.focus();
        return;
    }

    appState.doubts.unshift({ id: generateId('dbt'), subj, text, resolved: false });
    document.getElementById('doubt-new-text').value = '';
    saveState();
    renderDoubts();
}

function toggleDoubtResolved(id) {
    const d = appState.doubts.find(x => x.id === id);
    if (!d) return;
    d.resolved = !d.resolved;
    saveState();
    renderDoubts();
}

function deleteClassDoubt(id) {
    const removed = appState.doubts.find(x => x.id === id);
    appState.doubts = appState.doubts.filter(x => x.id !== id);
    saveState();
    renderDoubts();
    if (removed) registerUndo('Duda eliminada', () => { appState.doubts.unshift(removed); });
}

function renderDoubts() {
    const container = document.getElementById('doubts-list');
    if (!container) return;
    if (!appState.doubts.length) {
        container.innerHTML = `<div class="mono-muted">No hay dudas pendientes.</div>`;
        return;
    }
    container.innerHTML = appState.doubts.map(d => `
        <div class="hub-item-card" data-item-id="${d.id}" tabindex="-1">
            <div class="deadline-card-top">
                <span style="${d.resolved ? 'text-decoration:line-through;opacity:0.6' : ''}"><strong>[${escapeHtml(d.subj)}]</strong> ${escapeHtml(d.text)}</span>
                <div class="filter-pills-row">
                    <button type="button" class="btn-icon" onclick="toggleDoubtResolved('${d.id}')" title="Marcar resuelta" aria-label="Marcar resuelta">${d.resolved ? '↩️' : '✅'}</button>
                    <button type="button" class="btn-icon" onclick="deleteClassDoubt('${d.id}')" title="Eliminar" aria-label="Eliminar">🗑️</button>
                </div>
            </div>
        </div>
    `).join('');
}

function exportStudyHubMarkdown() {
    const md = [
        '# Study Hub Export',
        '## Flashcards',
        ...appState.flashcards.map(f => `- **${f.subject}**: ${f.question} -> *${f.answer}*`),
        '\n## Bug Log',
        ...appState.bugLogs.map(b => `- [${b.subject}] **${b.error}** -> ${b.fix}`)
    ].join('\n');
    copyTextToClipboard(md, 'Study Hub copiado en Markdown');
}

/* Planificador hasta Examen y Proyectos */
function calculateStudyPlan() {
    const examDateStr = document.getElementById('planner-exam-date')?.value;
    const topics = Math.round(Number(document.getElementById('planner-topics-count')?.value));
    const minsPerTopic = Math.round(Number(document.getElementById('planner-mins-topic')?.value));
    const out = document.getElementById('study-planner-result');
    if (!examDateStr || !out) return showToast('Selecciona la fecha del examen', 'error');
    if (!Number.isFinite(topics) || topics < 1 || !Number.isFinite(minsPerTopic) || minsPerTopic < 1) {
        return showToast('Temas y minutos por tema deben ser mayores que 0', 'error');
    }
    const examMs = madridWallTimeToEpoch(`${examDateStr}T23:59:59`);
    if (!Number.isFinite(examMs) || examMs < nowMs()) {
        out.textContent = '⚠️ Esa fecha de examen ya ha pasado. Elige una fecha futura.';
        return;
    }
    const diffDays = Math.max(1, Math.ceil((examMs - (nowMs())) / 86400000));
    const totalMins = topics * minsPerTopic;
    const minsPerDay = Math.ceil(totalMins / diffDays);
    const pomosPerDay = Math.ceil(minsPerDay / 25);

    out.textContent = `📅 Queda${diffDays === 1 ? '' : 'n'} ${diffDays} día${diffDays === 1 ? '' : 's'} · Total: ${fmtEs(totalMins / 60, 1)} h · Ritmo recomendado: ${minsPerDay} min/día (~${pomosPerDay} pomodoros/día).`;
}

function addTeamProject() {
    const name = document.getElementById('proj-new-name')?.value.trim();
    const rawRepo = document.getElementById('proj-new-repo')?.value.trim() || '';
    const repo = rawRepo ? normalizeExternalUrl(rawRepo) : '';
    const working = document.getElementById('proj-new-working')?.value.trim() || '-';
    const pending = document.getElementById('proj-new-pending')?.value.trim() || '-';

    if (!name) {
        showToast('Escribe el nombre del proyecto', 'error');
        document.getElementById('proj-new-name')?.focus();
        return;
    }
    if (rawRepo && !repo) return showToast('URL de repositorio inválida', 'error');

    appState.teamProjects.unshift({ id: generateId('prj'), name, repo, working, pending });
    document.getElementById('proj-new-name').value = '';
    document.getElementById('proj-new-repo').value = '';
    document.getElementById('proj-new-working').value = '';
    document.getElementById('proj-new-pending').value = '';
    saveState();
    renderTeamProjects();
}

function deleteTeamProject(id) {
    const index = appState.teamProjects.findIndex(p => p.id === id);
    if (index === -1) return;
    const [removed] = appState.teamProjects.splice(index, 1);
    saveState();
    renderTeamProjects();
    registerUndo(`Proyecto "${removed.name}" eliminado`, () => {
        appState.teamProjects.splice(index, 0, removed);
    });
}

function renderTeamProjects() {
    const container = document.getElementById('team-projects-list');
    if (!container) return;
    if (!appState.teamProjects.length) {
        container.innerHTML = `<div class="mono-muted">Sin proyectos registrados.</div>`;
        return;
    }
    container.innerHTML = appState.teamProjects.map(p => {
        const safeRepo = normalizeExternalUrl(p.repo);
        return `
            <div class="hub-item-card" data-item-id="${p.id}" tabindex="-1">
                <div class="deadline-card-top">
                    <strong>${escapeHtml(p.name)}</strong>
                    <div class="filter-pills-row">
                        ${safeRepo ? `<a href="${escapeHtml(safeRepo)}" target="_blank" rel="noopener noreferrer" class="footer-link-cyan">Repo ↗</a>` : ''}
                        <button type="button" class="btn-icon" onclick="deleteTeamProject('${p.id}')" title="Eliminar proyecto" aria-label="Eliminar proyecto «${escapeHtml(p.name)}»">🗑️</button>
                    </div>
                </div>
                <div class="mono-muted">✅ Funciona: ${escapeHtml(p.working)}</div>
                <div class="mono-muted">🚧 Pendiente: ${escapeHtml(p.pending)}</div>
            </div>
        `;
    }).join('');
}

/* --------------------------------------------------------------------------
   WORKSPACE 4: DEV & SYSADMIN TOOLBOX + SERVIDORES + SNIPPETS
   -------------------------------------------------------------------------- */
function setToolboxTab(tab) {
    renderUtilityCatalog();
    ['format', 'encode', 'regex', 'net', 'sys', 'gen', 'conv', 'extra', 'more'].forEach(t => {
        document.getElementById(`tb-tab-${t}`)?.classList.toggle('active', t === tab);
        document.getElementById(`tb-view-${t}`)?.classList.toggle('is-hidden', t !== tab);
    });
    if (tab === 'extra') { renderAsciiTable(); convertCssUnits(); generatePalette(); generateGitignore(); }
    if (tab === 'more') { renderPortsTable(document.getElementById('ports-search')?.value || ''); renderCheatsheet(); }
}

function tbFormatJson(minify) {
    const input = document.getElementById('tb-json-input');
    const status = document.getElementById('tb-json-status');
    try {
        const parsed = JSON.parse(input.value);
        input.value = JSON.stringify(parsed, null, minify ? 0 : 2);
        status.textContent = minify ? '✅ JSON minificado correctamente' : '✅ JSON válido formateado';
    } catch (err) {
        status.textContent = `❌ JSON no válido: ${describeJsonError(input.value, err)}`;
    }
}

function csvEscapeCell(value) {
    const text = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function parseCsvRows(text) {
    const rows = [];
    let row = [], cell = '', inQuotes = false;
    const s = String(text).replace(/\r\n/g, '\n');
    for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (inQuotes) {
            if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; }
            else if (ch === '"') inQuotes = false;
            else cell += ch;
        } else if (ch === '"') inQuotes = true;
        else if (ch === ',') { row.push(cell); cell = ''; }
        else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
        else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.length > 1 || (r[0] ?? '').trim() !== '');
}

function tbJsonToCsv() {
    const input = document.getElementById('tb-json-input');
    const status = document.getElementById('tb-json-status');
    try {
        const arr = JSON.parse(input.value);
        if (!Array.isArray(arr) || !arr.length || arr.some(o => !o || typeof o !== 'object' || Array.isArray(o))) {
            throw new Error('Se requiere un array de objetos JSON');
        }
        const headers = [...new Set(arr.flatMap(obj => Object.keys(obj)))];
        const rows = arr.map(obj => headers.map(h => csvEscapeCell(obj[h])).join(','));
        input.value = [headers.map(csvEscapeCell).join(','), ...rows].join('\n');
        status.textContent = '✅ Convertido a CSV';
    } catch (err) {
        status.textContent = `❌ ${err.message}`;
    }
}

function tbCsvToJson() {
    const input = document.getElementById('tb-json-input');
    const status = document.getElementById('tb-json-status');
    try {
        const rows = parseCsvRows(input.value.trim());
        if (rows.length < 2) throw new Error('CSV insuficiente');
        const headers = rows[0].map(h => h.trim());
        const result = rows.slice(1).map(cols =>
            Object.fromEntries(headers.map((h, i) => [h, cols[i] ?? ''])));
        input.value = JSON.stringify(result, null, 2);
        status.textContent = '✅ Convertido a JSON';
    } catch (err) {
        status.textContent = `❌ ${err.message}`;
    }
}

function tbFormatSql() {
    const input = document.getElementById('tb-json-input');
    const keywords = ['SELECT', 'FROM', 'WHERE', 'INNER JOIN', 'LEFT JOIN', 'GROUP BY', 'ORDER BY', 'LIMIT', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM'];
    if (!input.value.trim()) {
        document.getElementById('tb-json-status').textContent = '❌ Escribe una consulta SQL primero';
        return;
    }
    let sql = input.value.replace(/\s+/g, ' ').trim();
    keywords.forEach(kw => {
        const rx = new RegExp(`\\b${kw}\\b`, 'gi');
        sql = sql.replace(rx, `\n${kw}`);
    });
    input.value = sql.trim();
    document.getElementById('tb-json-status').textContent = '✅ SQL formateado';
}

function tbEncodeAction(action) {
    const val = document.getElementById('tb-encode-input')?.value || '';
    const out = document.getElementById('tb-encode-output');
    try {
        if (action === 'b64e') out.textContent = utf8ToBase64(val);
        if (action === 'b64d') out.textContent = base64ToUtf8(val);
        if (action === 'urle') out.textContent = encodeURIComponent(val);
        if (action === 'urld') out.textContent = decodeURIComponent(val);
        if (action === 'htmle') out.textContent = val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        if (action === 'htmld') {
            const ta = document.createElement('textarea');
            ta.innerHTML = val;
            out.textContent = ta.value;
        }
    } catch (err) {
        out.textContent = `❌ No se pudo convertir: ${err.message}`;
    }
}

function tbDecodeJwt() {
    const token = (document.getElementById('tb-encode-input')?.value || '').trim();
    const out = document.getElementById('tb-encode-output');
    try {
        const parts = token.split('.');
        if (parts.length !== 3) throw new Error('un JWT tiene 3 partes separadas por puntos');
        const decodePart = p => JSON.parse(base64ToUtf8(p.replace(/-/g, '+').replace(/_/g, '/')));
        const header = decodePart(parts[0]);
        const payload = decodePart(parts[1]);
        const lines = ['⚠️ Solo lectura: la firma NO se ha verificado. No te fíes de este contenido sin verificarla en el servidor.', ''];
        const fmtClaim = (label, value) => {
            if (typeof value !== 'number') return;
            const date = new Date(value * 1000);
            lines.push(`${label}: ${formatMadridDateTime(date)} (Europe/Madrid)${label === 'Expira (exp)' ? (date.getTime() < nowMs() ? ' · ❌ caducado' : ' · ✅ vigente') : ''}`);
        };
        fmtClaim('Emitido (iat)', payload.iat);
        fmtClaim('Expira (exp)', payload.exp);
        fmtClaim('Válido desde (nbf)', payload.nbf);
        if (lines.length > 2) lines.push('');
        lines.push(JSON.stringify({ header, payload }, null, 2));
        out.textContent = lines.join('\n');
    } catch (err) {
        out.textContent = `❌ JWT no válido: ${err.message}`;
    }
}

async function tbComputeHashes() {
    const text = document.getElementById('tb-encode-input')?.value || '';
    const out = document.getElementById('tb-encode-output');
    const lines = [`MD5 (solo prácticas, inseguro):\n${md5Hex(text)}`];
    if (crypto?.subtle) {
        for (const algo of ['SHA-256', 'SHA-512']) {
            const buf = await crypto.subtle.digest(algo, new TextEncoder().encode(text));
            const hex = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
            lines.push(`${algo}:\n${hex}`);
        }
    } else {
        lines.push('SHA no disponible: Web Crypto necesita un contexto seguro (https o localhost).');
    }
    out.textContent = lines.join('\n\n');
}

function explainRegexSimple(pattern) {
    const hints = [];
    if (pattern.includes('\\d')) hints.push('\\d = un dígito');
    if (pattern.includes('\\w')) hints.push('\\w = letra, número o _');
    if (pattern.includes('\\s')) hints.push('\\s = un espacio');
    if (pattern.includes('\\b')) hints.push('\\b = límite de palabra');
    if (pattern.includes('^')) hints.push('^ = inicio');
    if (pattern.includes('$')) hints.push('$ = final');
    if (/\+/.test(pattern)) hints.push('+ = una o más veces');
    if (/\*/.test(pattern)) hints.push('* = cero o más veces');
    if (/\{\d/.test(pattern)) hints.push('{n,m} = repeticiones entre n y m');
    if (pattern.includes('[')) hints.push('[...] = uno de esos caracteres');
    if (pattern.includes('(')) hints.push('(...) = grupo de captura');
    if (pattern.includes('|')) hints.push('| = alternativa (o)');
    if (pattern.includes('.')) hints.push('. = cualquier carácter');
    return hints.length ? `Lectura rápida: ${hints.join(' · ')}` : '';
}

function runRegexTester() {
    const pattern = document.getElementById('tb-regex-pattern')?.value || '';
    const flags = document.getElementById('tb-regex-flags')?.value || 'g';
    const text = document.getElementById('tb-regex-text')?.value || '';
    const resEl = document.getElementById('tb-regex-result');
    const hiEl = document.getElementById('tb-regex-highlight');
    updateTextStats();
    try {
        if (!pattern) throw new Error('escribe un patrón');
        const rx = new RegExp(pattern, flags.includes('g') ? flags : flags + 'g');
        const matches = [...text.matchAll(rx)];
        if (!matches.length) {
            resEl.textContent = '⚠️ 0 coincidencias';
            if (hiEl) hiEl.textContent = text || 'Sin texto de prueba.';
            return;
        }
        const groups = matches.flatMap((m, i) => m.slice(1).map((g, j) => g === undefined ? null : `#${i + 1} grupo ${j + 1}: «${g}»`).filter(Boolean));
        resEl.textContent = `✅ ${matches.length} coincidencia${matches.length === 1 ? '' : 's'}: ${matches.map(m => `«${m[0]}»`).join(' | ')}`
            + (groups.length ? ` · Grupos: ${groups.join(' · ')}` : '')
            + (explainRegexSimple(pattern) ? ` · ${explainRegexSimple(pattern)}` : '');
        if (hiEl) {
            let html = '', last = 0;
            for (const m of matches) {
                if (m[0] === '') continue;
                html += escapeHtml(text.slice(last, m.index)) + `<mark>${escapeHtml(m[0])}</mark>`;
                last = m.index + m[0].length;
            }
            html += escapeHtml(text.slice(last));
            hiEl.innerHTML = html || escapeHtml(text);
        }
    } catch (err) {
        resEl.textContent = `❌ Regex no válida: ${err.message}`;
        if (hiEl) hiEl.textContent = 'Corrige el patrón para ver las coincidencias resaltadas.';
    }
}

function runSimpleDiff() {
    const a = (document.getElementById('tb-regex-text')?.value || '').split('\n');
    const b = (document.getElementById('tb-diff-b')?.value || '').split('\n');
    const out = document.getElementById('tb-diff-output');
    const max = Math.max(a.length, b.length);
    const diffs = [];
    for (let i = 0; i < max; i++) {
        if (a[i] !== b[i]) {
            diffs.push(`@@ Línea ${i + 1} @@\n- ${a[i] ?? '(vacío)'}\n+ ${b[i] ?? '(vacío)'}`);
        }
    }
    out.textContent = diffs.length ? diffs.join('\n\n') : '✅ Ambos bloques son idénticos';
}

function calculateSubnet() {
    const raw = (document.getElementById('tb-ip-input')?.value || '').trim();
    const out = document.getElementById('tb-subnet-output');
    if (!out) return;
    try {
        const info = computeSubnetInfo(raw);
        out.textContent = [
            `IP:           ${info.ip}/${info.cidr} · Clase ${info.ipClass} · ${info.scope}`,
            `Red:          ${info.network}/${info.cidr}`,
            `Máscara:      ${info.mask}`,
            `Wildcard:     ${info.wildcard}`,
            `Broadcast:    ${info.broadcast}`,
            `Rango útil:   ${info.firstHost} - ${info.lastHost}`,
            `Hosts útiles: ${info.hosts} de ${info.totalAddresses} direcciones`,
            `IP binario:   ${info.binaryIp}`,
            `Máscara bin.: ${info.binaryMask}`,
            `Red binario:  ${info.binaryNetwork}`
        ].join('\n');
    } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        out.textContent = `❌ ${error.message}`;
    }
}

function convertNumberBase(fromBase, rawVal) {
    const parsed = parseBaseValue(fromBase, rawVal);
    const ids = ['dec', 'bin', 'hex', 'oct'];
    const info = document.getElementById('base-info');
    if (!parsed.valid || parsed.value === null) {
        ids.filter(b => b !== fromBase).forEach(b => {
            const el = document.getElementById(`base-${b}`);
            if (el) el.value = '';
        });
        if (info) info.textContent = rawVal.trim() ? '❌ Número no válido para esa base.' : 'Escribe un número en cualquier base: verás bits, bytes y complemento a dos.';
        return;
    }
    const num = parsed.value;
    document.getElementById('base-dec').value = num.toString(10);
    document.getElementById('base-bin').value = num.toString(2);
    document.getElementById('base-hex').value = num.toString(16).toUpperCase();
    document.getElementById('base-oct').value = num.toString(8);
    if (info) {
        const bits = num === 0 ? 1 : Math.floor(Math.log2(Math.abs(num))) + 1;
        const twos = width => num < 0 && num >= -(2 ** (width - 1))
            ? (2 ** width + num).toString(2).padStart(width, '0') : 'no cabe';
        info.textContent = `${bits} bits · ${Math.ceil(bits / 8)} byte(s) mínimo · complemento a dos 8 bits: ${twos(8)} · 16 bits: ${twos(16)}`;
    }
}

function updateChmodCalc() {
    const calc = p => (document.getElementById(`ch-${p}r`)?.checked ? 4 : 0) +
        (document.getElementById(`ch-${p}w`)?.checked ? 2 : 0) +
        (document.getElementById(`ch-${p}x`)?.checked ? 1 : 0);
    const sym = p => (document.getElementById(`ch-${p}r`)?.checked ? 'r' : '-') +
        (document.getElementById(`ch-${p}w`)?.checked ? 'w' : '-') +
        (document.getElementById(`ch-${p}x`)?.checked ? 'x' : '-');

    const oct = `${calc('u')}${calc('g')}${calc('o')}`;
    document.getElementById('chmod-octal').textContent = oct;
    document.getElementById('chmod-symbolic').textContent = `${sym('u')}${sym('g')}${sym('o')}`;
}

function copyChmodCmd() {
    const oct = document.getElementById('chmod-octal')?.textContent || '755';
    copyTextToClipboard(`chmod ${oct} archivo`, `Copiado: chmod ${oct} archivo`);
}

function explainCronExpr() {
    const raw = (document.getElementById('cron-expr-input')?.value || '').trim();
    const out = document.getElementById('cron-explanation');
    const presets = {
        '@yearly': 'Una vez al año (1 de enero a las 00:00)',
        '@monthly': 'El día 1 de cada mes a las 00:00',
        '@weekly': 'Cada domingo a las 00:00',
        '@daily': 'Todos los días a las 00:00',
        '@hourly': 'Al minuto 0 de cada hora'
    };
    if (presets[raw]) {
        out.textContent = `⏱️ ${presets[raw]}`;
        return;
    }
    const parts = raw.split(/\s+/);
    if (parts.length !== 5) {
        out.textContent = '⚠️ Formato cron estándar: minuto hora día_mes mes día_semana';
        return;
    }
    const ranges = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]];
    const validField = (val, [min, max]) => val.split(',').every(part => {
        const [base, step] = part.split('/');
        if (step !== undefined && (!/^\d+$/.test(step) || Number(step) < 1)) return false;
        if (base === '*') return true;
        const m = /^(\d+)(?:-(\d+))?$/.exec(base);
        if (!m) return false;
        const lo = Number(m[1]), hi = m[2] === undefined ? lo : Number(m[2]);
        return lo >= min && hi <= max && lo <= hi;
    });
    if (!parts.every((part, i) => validField(part, ranges[i]))) {
        out.textContent = '⚠️ Expresión cron inválida: algún campo está fuera de rango (minuto 0-59, hora 0-23, día 1-31, mes 1-12, día semana 0-7)';
        return;
    }
    const describeField = (val, unit) => {
        if (val === '*') return `cada ${unit}`;
        if (val.startsWith('*/')) return `cada ${val.slice(2)} ${unit}s`;
        return `${unit} ${val}`;
    };
    out.textContent = `⏱️ Ejecutar en ${describeField(parts[0], 'minuto')}, ${describeField(parts[1], 'hora')}, día del mes (${parts[2]}), mes (${parts[3]}), día semana (${parts[4]}).`;
}

function generateMockUsers(count) {
    const names = ['Marcos', 'Elena', 'Carlos', 'Lucía', 'Javier', 'Sofía', 'Diego'];
    const users = Array.from({ length: count }, (_, i) => ({
        id: i + 1,
        username: `${names[i % names.length].toLowerCase()}_${100 + i}`,
        email: `user${i + 1}@devworkspace.local`,
        role: i === 0 ? 'admin' : 'developer',
        active: true
    }));
    document.getElementById('tb-gen-output').value = JSON.stringify(users, null, 2);
}

function generateUuidsAndDni() {
    const uuid = crypto.randomUUID ? crypto.randomUUID() : generateId('uuid');
    const num = Math.floor(10000000 + Math.random() * 89999999);
    const letters = 'TRWAGMYFPDXBNJZSQVHLCKE';
    const dni = `${num}${letters[num % 23]}`;
    document.getElementById('tb-gen-output').value = `UUID v4: ${uuid}\nDNI Prueba: ${dni}`;
}

function generateSecurePassword() {
    const length = Math.min(64, Math.max(8, Number(document.getElementById('pwd-length')?.value || 20)));
    const avoidAmbiguous = document.getElementById('pwd-ambiguous')?.checked;
    const sets = [];
    if (document.getElementById('pwd-upper')?.checked !== false) sets.push(avoidAmbiguous ? 'ABCDEFGHJKLMNPQRSTUVWXYZ' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    if (document.getElementById('pwd-lower')?.checked !== false) sets.push(avoidAmbiguous ? 'abcdefghijkmnpqrstuvwxyz' : 'abcdefghijklmnopqrstuvwxyz');
    if (document.getElementById('pwd-digits')?.checked !== false) sets.push(avoidAmbiguous ? '23456789' : '0123456789');
    if (document.getElementById('pwd-symbols')?.checked) sets.push('!@#$%&*_-');
    if (!sets.length) {
        showToast('Elige al menos un tipo de carácter', 'error');
        return;
    }
    const pick = chars => {
        const limit = Math.floor(4294967296 / chars.length) * chars.length;
        const buf = new Uint32Array(1);
        do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
        return chars[buf[0] % chars.length];
    };
    const all = sets.join('');
    const chars = sets.map(set => pick(set));
    while (chars.length < length) chars.push(pick(all));
    // Mezcla Fisher-Yates con aleatoriedad criptográfica
    for (let i = chars.length - 1; i > 0; i--) {
        const buf = new Uint32Array(1);
        crypto.getRandomValues(buf);
        const j = buf[0] % (i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    const pwd = chars.join('');
    document.getElementById('tb-gen-output').value = pwd;
    const check = document.getElementById('pwd-check-input');
    if (check) { check.value = pwd; checkPasswordStrength(); }
}

function loadBoilerplate(type) {
    const files = {
        dockerfile: `FROM node:20-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --only=production\nCOPY . .\nEXPOSE 3000\nCMD ["node", "server.js"]`,
        compose: `services:\n  app:\n    build: .\n    ports:\n      - "3000:3000"\n    restart: unless-stopped`
    };
    document.getElementById('tb-gen-output').value = files[type] || '';
}

/* Catálogo buscable de utilidades Informatic Edition */
const UTILITY_CATALOG = [
    { name: 'JSON formatear y validar', tab: 'format', focus: 'tb-json-input', keys: 'json validar formatear minificar datos' },
    { name: 'CSV ↔ JSON', tab: 'format', focus: 'tb-json-input', keys: 'csv json tabla datos' },
    { name: 'Formateador SQL', tab: 'format', focus: 'tb-json-input', keys: 'sql bases datos consulta select' },
    { name: 'Base64 codificar/decodificar', tab: 'encode', focus: 'tb-encode-input', keys: 'base64 b64 codificar decodificar' },
    { name: 'URL y HTML entities', tab: 'encode', focus: 'tb-encode-input', keys: 'url html entities escape web' },
    { name: 'Decodificador JWT', tab: 'encode', focus: 'tb-encode-input', keys: 'jwt token seguridad auth' },
    { name: 'Hash SHA-256, SHA-512 y MD5', tab: 'encode', focus: 'tb-encode-input', keys: 'hash sha256 sha512 md5 seguridad' },
    { name: 'Probador de expresiones regulares', tab: 'regex', focus: 'tb-regex-pattern', keys: 'regex expresiones regulares patron' },
    { name: 'Comparador de textos (diff)', tab: 'regex', focus: 'tb-diff-b', keys: 'diff comparar textos diferencias' },
    { name: 'Contador de palabras y caracteres', tab: 'regex', focus: 'tb-regex-text', keys: 'contador palabras caracteres lineas texto' },
    { name: 'Calculadora de subredes IPv4', tab: 'net', focus: 'tb-ip-input', keys: 'subred ipv4 cidr mascara broadcast redes' },
    { name: 'Analizador IPv6', tab: 'net', focus: 'tb-ipv6-input', keys: 'ipv6 redes direccion' },
    { name: 'Conversor de bases y bits', tab: 'net', focus: 'base-dec', keys: 'binario hexadecimal octal decimal bases bits and or xor' },
    { name: 'Chmod y permisos Linux', tab: 'sys', focus: 'cron-expr-input', keys: 'chmod permisos linux sistemas' },
    { name: 'Explicador cron', tab: 'sys', focus: 'cron-expr-input', keys: 'cron tareas programadas linux' },
    { name: 'Generador y comprobador de contraseñas', tab: 'gen', focus: 'pwd-check-input', keys: 'contrasena password entropia seguridad generador' },
    { name: 'UUID, DNI y datos de prueba', tab: 'gen', focus: 'tb-gen-output', keys: 'uuid dni generador datos prueba' },
    { name: 'Conversor de datos y tiempo', tab: 'conv', focus: 'conv-data-value', keys: 'unidades gb gib mb bytes tiempo conversor' },
    { name: 'Timestamp Unix y fecha Madrid', tab: 'conv', focus: 'conv-timestamp', keys: 'timestamp unix fecha hora epoch' },
    { name: 'Color HEX/RGB/HSL y contraste WCAG', tab: 'conv', focus: 'color-fg', keys: 'color hex rgb hsl contraste wcag accesibilidad' },
    { name: 'Tabla ASCII y códigos de carácter', tab: 'extra', focus: 'ascii-input', keys: 'ascii tabla codigo caracter unicode utf8' },
    { name: 'Conversor CSS px rem em %', tab: 'extra', focus: 'css-value', keys: 'css px rem em porcentaje unidades web' },
    { name: 'Generador de paletas de color', tab: 'extra', focus: 'palette-color', keys: 'paleta color armonia complementario diseno' },
    { name: 'Generador .gitignore y README', tab: 'extra', focus: 'gitignore-kind', keys: 'gitignore readme licencia git proyecto' },
    { name: 'Puertos comunes buscables', tab: 'more', focus: 'ports-search', keys: 'puertos ssh https dns mysql redes servicios' },
    { name: 'Cheatsheets Git SQL Linux Regex Docker', tab: 'more', focus: 'cheatsheet-kind', keys: 'cheatsheet chuleta git sql linux regex docker comandos' },
    { name: 'Ancho de banda y descarga', tab: 'more', focus: 'bw-size', keys: 'ancho banda descarga mbps velocidad tiempo redes' },
    { name: 'Cron próximas ejecuciones', tab: 'sys', focus: 'cron-expr-input', keys: 'cron proximas ejecuciones tareas programadas' },
    { name: 'Markdown a HTML seguro', tab: 'format', focus: 'tb-json-input', keys: 'markdown html convertir notas web' },
    { name: 'Datos de prueba SQL y JSON', tab: 'gen', focus: 'tb-gen-output', keys: 'datos prueba sql json insert alumnos ficticios' },
    { name: 'Licencia MIT', tab: 'extra', focus: 'readme-name', keys: 'licencia mit open source proyecto' }
];


/* Utilidades extra: ASCII, CSS, paletas y .gitignore/README */
function renderAsciiTable() {
    const box = document.getElementById('ascii-table');
    if (!box || box.dataset.ready) return;
    box.dataset.ready = '1';
    const names = { 9: 'TAB', 10: 'LF', 13: 'CR', 32: 'ESPACIO', 127: 'DEL' };
    let html = '';
    for (let i = 32; i < 127; i++) {
        const ch = names[i] || String.fromCharCode(i);
        html += `<button type="button" class="ascii-cell" title="${i} · 0x${i.toString(16).toUpperCase()}" onclick="showAsciiChar(${i})"><strong>${escapeHtml(ch)}</strong><span>${i}</span></button>`;
    }
    box.innerHTML = html;
}
function showAsciiChar(code) {
    const input = document.getElementById('ascii-input');
    if (input) input.value = String.fromCharCode(code);
    analyzeAscii();
}
function analyzeAscii() {
    renderAsciiTable();
    const text = document.getElementById('ascii-input')?.value || '';
    const out = document.getElementById('ascii-output');
    if (!out) return;
    if (!text) { out.textContent = 'Escribe un texto o pulsa un carácter de la tabla.'; return; }
    const enc = new TextEncoder();
    out.textContent = [...text].map(ch => {
        const cp = ch.codePointAt(0);
        const bytes = [...enc.encode(ch)].map(b => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
        return `${JSON.stringify(ch)}  dec ${cp}  hex 0x${cp.toString(16).toUpperCase()}  bin ${cp.toString(2)}  UTF-8 ${bytes}`;
    }).join('\n');
}
function convertCssUnits() {
    const value = Number(document.getElementById('css-value')?.value);
    const unit = document.getElementById('css-unit')?.value || 'px';
    const base = Math.max(1, Number(document.getElementById('css-base')?.value) || 16);
    const out = document.getElementById('css-output');
    if (!out) return;
    if (!Number.isFinite(value)) { out.textContent = 'Escribe un número válido.'; return; }
    const px = unit === 'px' ? value : unit === '%' ? value / 100 * base : value * base;
    const fmt = n => Number(n.toFixed(4)).toString();
    out.textContent = `${fmt(px)}px = ${fmt(px / base)}rem = ${fmt(px / base)}em (con base ${base}px) = ${fmt(px / base * 100)}%`;
}
function hslToHex(h, s, l) {
    s /= 100; l /= 100;
    const k = n => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return '#' + [f(0), f(8), f(4)].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
}
function generatePalette() {
    const hex = document.getElementById('palette-color')?.value || '#38bdf8';
    const out = document.getElementById('palette-output');
    if (!out) return;
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) { out.textContent = 'Escribe un color HEX válido, ej. #38bdf8.'; return; }
    const n = parseInt(m[1], 16);
    const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0; const l = (max + min) / 2;
    const d = max - min;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    if (d) {
        if (max === r) h = 60 * (((g - b) / d) % 6);
        else if (max === g) h = 60 * ((b - r) / d + 2);
        else h = 60 * ((r - g) / d + 4);
    }
    if (h < 0) h += 360;
    const S = Math.round(s * 100), L = Math.round(l * 100);
    const groups = {
        'Complementario': [0, 180], 'Análogos': [-30, 0, 30],
        'Triada': [0, 120, 240], 'Tonos': null
    };
    out.innerHTML = Object.entries(groups).map(([name, offsets]) => {
        const colors = offsets
            ? offsets.map(o => hslToHex((h + o + 360) % 360, S, L))
            : [85, 65, L, 35, 18].map(ll => hslToHex(h, S, ll));
        return `<div class="palette-row"><span>${name}</span>${colors.map(c =>
            `<button type="button" class="palette-swatch" style="background:${c}" title="Copiar ${c}" aria-label="Copiar ${c}" onclick="copyTextToClipboard('${c}')"><span>${c}</span></button>`).join('')}</div>`;
    }).join('');
}
const GITIGNORE_TEMPLATES = {
    node: '# Node\nnode_modules/\ndist/\n.env\n*.log\ncoverage/\n',
    python: '# Python\n__pycache__/\n*.pyc\n.venv/\nvenv/\n.env\n.pytest_cache/\n',
    java: '# Java\n*.class\ntarget/\nbuild/\n.gradle/\n.idea/\n*.iml\n',
    web: '# Web\nnode_modules/\ndist/\n.env\n.DS_Store\n*.log\n',
    vscode: '# VS Code y sistema\n.vscode/\n.idea/\n.DS_Store\nThumbs.db\n*.swp\n'
};
function generateGitignore() {
    const kind = document.getElementById('gitignore-kind')?.value || 'node';
    const name = document.getElementById('readme-name')?.value.trim() || 'Mi proyecto';
    const out = document.getElementById('gitignore-output');
    if (!out) return;
    out.value = GITIGNORE_TEMPLATES[kind] + `\n# README.md sugerido\n# ${name}\n\n## Descripción\nQué hace el proyecto y para quién.\n\n## Instalación\n\`\`\`bash\n# comandos de instalación\n\`\`\`\n\n## Uso\nCómo se ejecuta y ejemplos.\n\n## Tecnologías\n- …\n\n## Licencia\nMIT\n`;
}

function renderUtilityCatalog(force = false) {
    const box = document.getElementById('tb-utility-catalog');
    if (!box || (box.dataset.ready && !force)) return;
    box.dataset.ready = '1';
    const favs = new Set(appState.favoriteUtilities || []);
    box.innerHTML = UTILITY_CATALOG.map((u, i) =>
        `<span class="utility-chip-wrap" data-utility-index="${i}">
            <button type="button" class="utility-chip" data-utility-index="${i}" onclick="openUtility(${i})">${escapeHtml(u.name)}</button>
            <button type="button" class="utility-fav ${favs.has(u.name) ? 'active' : ''}" onclick="toggleFavoriteUtility(${i})"
                aria-pressed="${favs.has(u.name)}" aria-label="${favs.has(u.name) ? 'Quitar de favoritos' : 'Fijar en favoritos'}: ${escapeHtml(u.name)}">⭐</button>
        </span>`
    ).join('');
}

function filterUtilityCatalog(query) {
    renderUtilityCatalog();
    const q = normalizeSearchText(query);
    let visible = 0;
    document.querySelectorAll('#tb-utility-catalog .utility-chip-wrap').forEach(chip => {
        const u = UTILITY_CATALOG[Number(chip.dataset.utilityIndex)];
        const hay = normalizeSearchText(`${u.name} ${u.keys}`);
        const show = !q || q.split(/\s+/).every(t => hay.includes(t));
        chip.classList.toggle('is-hidden', !show);
        if (show) visible++;
    });
    const empty = document.getElementById('tb-utility-no-results');
    if (empty) {
        empty.classList.toggle('is-hidden', visible > 0);
        if (!visible) empty.textContent = `Sin utilidades para «${String(query || '').trim()}». Prueba con «subred», «json» o «color».`;
    }
}

function openUtility(index) {
    const u = UTILITY_CATALOG[index];
    if (!u) return;
    switchWorkspace('devlab', { scrollTop: false });
    setToolboxTab(u.tab);
    const target = document.getElementById(u.focus) || document.getElementById('card-dev-toolbox');
    requestAnimationFrame(() => {
        target?.scrollIntoView({ behavior: 'auto', block: 'center' });
        target?.focus?.({ preventScroll: true });
    });
}

function tbLoadExample(kind) {
    if (kind === 'json') {
        document.getElementById('tb-json-input').value = '{"asignatura":"Redes","tema":"Subredes","nota":8.5,"aprobado":true}';
        tbFormatJson(false);
    } else if (kind === 'jwt') {
        // JWT de ejemplo público (jwt.io), sin datos reales
        document.getElementById('tb-encode-input').value = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
        tbDecodeJwt();
    }
}

function tbValidateJson() {
    const input = document.getElementById('tb-json-input');
    const status = document.getElementById('tb-json-status');
    try {
        const parsed = JSON.parse(input.value);
        const kind = Array.isArray(parsed) ? `array con ${parsed.length} elementos`
            : parsed && typeof parsed === 'object' ? `objeto con ${Object.keys(parsed).length} claves`
            : typeof parsed;
        status.textContent = `✅ JSON válido: ${kind}.`;
    } catch (err) {
        status.textContent = `❌ JSON no válido: ${describeJsonError(input.value, err)}`;
    }
}

function describeJsonError(text, err) {
    const posMatch = /position (\d+)/i.exec(err.message || '');
    if (!posMatch) return 'revisa comas, comillas y llaves; el texto no es JSON válido.';
    const pos = Number(posMatch[1]);
    const before = String(text).slice(0, pos);
    const line = before.split('\n').length;
    const col = pos - before.lastIndexOf('\n');
    return `línea ${line}, columna ${col}. Revisa comas, comillas y llaves cerca de ahí.`;
}

function calculateIpv6() {
    const raw = document.getElementById('tb-ipv6-input')?.value || '';
    const out = document.getElementById('tb-ipv6-output');
    if (!out) return;
    try {
        const info = parseIpv6(raw);
        out.textContent = [
            `Comprimida: ${info.compressed}`,
            `Expandida:  ${info.expanded}`,
            `Tipo:       ${info.type}`,
            info.prefix !== null ? `Red:        ${info.network}` : 'Sin prefijo: añade /64 para ver la red.'
        ].join('\n');
    } catch (err) {
        out.textContent = `❌ ${err.message}`;
    }
}

function runBitwise(op) {
    const out = document.getElementById('bit-output');
    try {
        const a = Number(document.getElementById('bit-a')?.value);
        const b = Number(document.getElementById('bit-b')?.value);
        const width = Number(document.getElementById('bit-width')?.value || 32);
        const r = bitwiseOperation(a, b, op, width);
        const expr = op === 'NOT' ? `NOT ${r.a}` : `${r.a} ${op} ${r.b}`;
        out.textContent = `${expr} = ${r.result} (con signo: ${r.signed})\nBinario (${width} bits): ${r.binary}\nHex: ${r.hex}`;
    } catch (err) {
        out.textContent = `❌ ${err.message}`;
    }
}

function updateTextStats() {
    const el = document.getElementById('tb-text-stats');
    if (!el) return;
    const st = textStats(document.getElementById('tb-regex-text')?.value || '');
    el.textContent = `Contador: ${st.words} palabras · ${st.chars} caracteres (${st.charsNoSpaces} sin espacios) · ${st.lines} líneas · ${st.bytes} bytes UTF-8 · lectura ≈ ${st.readingMinutes} min`;
}

function checkPasswordStrength() {
    const pwd = document.getElementById('pwd-check-input')?.value || '';
    const el = document.getElementById('pwd-strength');
    if (!el) return;
    if (!pwd) { el.textContent = 'Entropía y fortaleza aparecerán aquí. No se guarda ni se envía.'; return; }
    const info = passwordEntropy(pwd);
    el.textContent = `🔐 ${info.label}: ≈${info.bits} bits de entropía · ${info.length} caracteres · ${info.classes.join(', ')} · fuerza bruta orientativa: ${info.crack}. Calculado en tu dispositivo.`;
}

function togglePasswordCheckVisibility() {
    const input = document.getElementById('pwd-check-input');
    if (input) input.type = input.type === 'password' ? 'text' : 'password';
}

function formatUnitValue(n) {
    if (!Number.isFinite(n)) return '—';
    if (n !== 0 && (Math.abs(n) < 0.001 || Math.abs(n) >= 1e15)) return n.toExponential(4);
    return String(Math.round(n * 10000) / 10000);
}

function convertDataTool() {
    const out = document.getElementById('conv-output');
    try {
        const value = document.getElementById('conv-data-value')?.value;
        const unit = document.getElementById('conv-data-unit')?.value;
        const all = convertDataUnits(value, unit);
        out.textContent = Object.entries(all).map(([u, v]) => `${u.padEnd(4)} ${formatUnitValue(v)}`).join('\n')
            + '\n\nKB/MB/GB = base 1000 · KiB/MiB/GiB = base 1024.';
    } catch (err) { out.textContent = `❌ ${err.message}`; }
}

function convertTimeTool() {
    const out = document.getElementById('conv-output');
    try {
        const value = document.getElementById('conv-time-value')?.value;
        const unit = document.getElementById('conv-time-unit')?.value;
        const labels = { ms: 'milisegundos', s: 'segundos', min: 'minutos', h: 'horas', dia: 'días', semana: 'semanas' };
        const all = convertTimeUnits(value, unit);
        out.textContent = Object.entries(all).map(([u, v]) => `${labels[u]}: ${formatUnitValue(v)}`).join('\n');
    } catch (err) { out.textContent = `❌ ${err.message}`; }
}

function convertTimestampTool() {
    const out = document.getElementById('conv-output');
    const raw = (document.getElementById('conv-timestamp')?.value || '').trim();
    const num = Number(raw);
    if (!raw || !Number.isFinite(num)) { out.textContent = '❌ Escribe un timestamp Unix en segundos o milisegundos.'; return; }
    const ms = Math.abs(num) >= 1e12 ? num : num * 1000;
    const date = new Date(ms);
    if (!Number.isFinite(date.getTime())) { out.textContent = '❌ Timestamp fuera de rango.'; return; }
    out.textContent = [
        `Europe/Madrid: ${formatMadridDateTime(date)}`,
        `UTC:           ${date.toISOString()}`,
        `Segundos:      ${Math.floor(ms / 1000)}`,
        `Milisegundos:  ${ms}`
    ].join('\n');
}

function fillNowTimestamp() {
    const input = document.getElementById('conv-timestamp');
    if (input) input.value = String(Math.floor(nowMs() / 1000));
    convertTimestampTool();
}

function convertDatetimeTool() {
    const out = document.getElementById('conv-output');
    const raw = document.getElementById('conv-datetime')?.value || '';
    const epoch = madridWallTimeToEpoch(raw.length === 16 ? raw : raw.slice(0, 16));
    if (!Number.isFinite(epoch)) { out.textContent = '❌ Elige una fecha y hora válidas (hora de Madrid).'; return; }
    out.textContent = `Timestamp (segundos):     ${Math.floor(epoch / 1000)}\nTimestamp (milisegundos): ${epoch}\nEurope/Madrid:            ${formatMadridDateTime(new Date(epoch))}`;
}

function syncColorInputs(which, value) {
    const text = document.getElementById(`color-${which}`);
    if (text) text.value = value;
}

function analyzeColors() {
    const out = document.getElementById('conv-output');
    try {
        const fg = describeColor(parseColor(document.getElementById('color-fg')?.value));
        const bg = describeColor(parseColor(document.getElementById('color-bg')?.value));
        const c = computeContrastRatio(fg.hex, bg.hex);
        const preview = document.getElementById('color-preview');
        if (preview) { preview.style.color = fg.hex; preview.style.background = bg.hex; }
        out.textContent = [
            `Texto: ${fg.hex} · ${fg.rgb} · ${fg.hsl}`,
            `Fondo: ${bg.hex} · ${bg.rgb} · ${bg.hsl}`,
            `Contraste: ${c.ratio}:1`,
            `WCAG AA texto normal (≥4,5): ${c.aaNormal ? '✅ pasa' : '❌ no pasa'}`,
            `WCAG AA texto grande (≥3):  ${c.aaLarge ? '✅ pasa' : '❌ no pasa'}`,
            `WCAG AAA texto normal (≥7):  ${c.aaaNormal ? '✅ pasa' : '❌ no pasa'}`
        ].join('\n');
    } catch (err) { out.textContent = `❌ ${err.message}`; }
}

/* Servidores & Homelab */
function validSshParts(creds, ip, port) {
    const portNum = Number(port);
    return /^[A-Za-z0-9._-]+$/.test(creds) &&
        /^[A-Za-z0-9._-]+$/.test(ip) &&
        Number.isInteger(portNum) && portNum >= 1 && portNum <= 65535;
}

function copyServerSsh(id) {
    const s = appState.servers.find(x => x.id === id);
    if (!s) return;
    if (!validSshParts(s.creds, s.ip, s.port)) {
        return showToast('Usuario, host o puerto no válidos: no se copia el comando SSH', 'error');
    }
    copyTextToClipboard(`ssh ${s.creds}@${s.ip} -p ${Number(s.port)}`, 'SSH copiado');
}

function copyServerLogs(id) {
    const s = appState.servers.find(x => x.id === id);
    if (!s?.logs) return showToast('Este host no tiene ruta de registros indicada', 'error');
    copyTextToClipboard(s.logs, 'Ruta de registros copiada');
}

function addServer() {
    const name = document.getElementById('srv-name')?.value.trim();
    const ip = document.getElementById('srv-ip')?.value.trim();
    const port = document.getElementById('srv-port')?.value.trim() || '';
    const creds = document.getElementById('srv-creds')?.value.trim() || '';
    const logs = document.getElementById('srv-logs')?.value.trim() || '';

    if (!name || !ip) return showToast('Nombre e IP son obligatorios', 'error');
    if (!creds || !port) {
        showToast('Escribe usuario y puerto SSH: no se inventan valores por defecto', 'error');
        document.getElementById(!creds ? 'srv-creds' : 'srv-port')?.focus();
        return;
    }
    if (!validSshParts(creds, ip, port)) {
        return showToast('Usuario/host sin espacios ni símbolos y puerto 1-65535', 'error');
    }

    appState.servers.push({ id: generateId('srv'), name, ip, port, creds, logs });
    ['srv-name', 'srv-ip', 'srv-port', 'srv-creds', 'srv-logs'].forEach(id => {
        const el = document.getElementById(id); if (el) el.value = '';
    });
    saveState();
    renderServers();
}

function deleteServer(id) {
    const index = appState.servers.findIndex(s => s.id === id);
    if (index === -1) return;
    const [removed] = appState.servers.splice(index, 1);
    saveState();
    renderServers();
    registerUndo(`Servidor "${removed.name}" eliminado`, () => {
        appState.servers.splice(index, 0, removed);
    });
}

function exportServersJson() {
    copyTextToClipboard(JSON.stringify(appState.servers, null, 2), 'Inventario de servidores copiado en JSON');
}

function renderServers() {
    const list = document.getElementById('servers-list');
    if (!list) return;
    const q = (document.getElementById('srv-search-filter')?.value || '').toLowerCase();
    const filtered = appState.servers.filter(s =>
        [s.name, s.ip, s.logs, s.creds, s.port].some(v => String(v).toLowerCase().includes(q))
    );
    if (!filtered.length) {
        list.innerHTML = `<li class="mono-muted">${q ? 'Ningún servidor coincide con la búsqueda.' : 'Sin servidores registrados.'}</li>`;
        return;
    }
    list.innerHTML = filtered.map(s => {
        return `
            <li data-item-id="${s.id}" tabindex="-1">
                <div>
                    <strong>${escapeHtml(s.name)}</strong> · <span class="snippet-cmd-text">${escapeHtml(s.creds)}@${escapeHtml(s.ip)}:${escapeHtml(s.port)}</span>
                    <div class="mono-muted">Registros: ${escapeHtml(s.logs || 'sin ruta indicada')}</div>
                </div>
                <div class="filter-pills-row">
                    <button type="button" class="btn-cyan btn-sm" onclick="copyServerSsh('${s.id}')" title="Copiar comando SSH" aria-label="Copiar comando SSH">SSH</button>
                    <button type="button" class="btn-ghost btn-sm" onclick="copyServerLogs('${s.id}')" title="Copiar ruta de registros" aria-label="Copiar ruta de registros">📂</button>
                    <button type="button" class="btn-icon" onclick="deleteServer('${s.id}')" title="Eliminar" aria-label="Eliminar">🗑️</button>
                </div>
            </li>
        `;
    }).join('');
}

function addInfraChangelog() {
    const input = document.getElementById('infra-changelog-input');
    const text = input?.value.trim();
    if (!text) {
        showToast('Escribe el cambio de infraestructura', 'error');
        input?.focus();
        return;
    }
    appState.infraChangelog.unshift({ id: generateId('chg'), date: getMadridDateKey(nowDate()), text });
    input.value = '';
    saveState();
    renderInfraChangelog();
}

function renderInfraChangelog() {
    const list = document.getElementById('infra-changelog-list');
    if (!list) return;
    if (!appState.infraChangelog.length) {
        list.innerHTML = `<div class="mono-muted">Sin cambios registrados todavía.</div>`;
        return;
    }
    list.innerHTML = appState.infraChangelog.map(item => `
        <div class="mono-muted">[${escapeHtml(formatDateEs(item.date))}] ${escapeHtml(item.text)}</div>
    `).join('');
}

/* Snippets & Bookmarks */
const BUILTIN_SNIPPETS = [
    // ids estables para copiar por id sin interpolar el comando en el handler
    { id: 'builtin-1', title: 'Conectar por SSH', cat: 'Linux', cmd: 'ssh {{USER}}@{{IP}} -p {{PORT}}' },
    { id: 'builtin-2', title: 'Copiar archivo vía SCP', cat: 'Linux', cmd: 'scp -P {{PORT}} archivo.tar.gz {{USER}}@{{IP}}:/tmp/' },
    { id: 'builtin-3', title: 'Ver contenedores activos', cat: 'Docker', cmd: 'docker ps --format "table {{.Names}}\\t{{.Status}}\\t{{.Ports}}"' },
    { id: 'builtin-4', title: 'Registros en vivo del contenedor', cat: 'Docker', cmd: 'docker logs -f --tail 100 nombre_contenedor' },
    { id: 'builtin-5', title: 'Actualizar y levantar Compose', cat: 'Docker', cmd: 'docker compose pull && docker compose up -d' },
    { id: 'builtin-6', title: 'Comprobar puertos abiertos', cat: 'Redes', cmd: 'ss -tulpn' }
];

function addCustomSnippet() {
    const title = document.getElementById('snip-new-title')?.value.trim();
    const cat = document.getElementById('snip-new-cat')?.value.trim() || 'Custom';
    const cmd = document.getElementById('snip-new-cmd')?.value.trim();
    if (!title || !cmd) {
        showToast('Completa descripción y comando', 'error');
        document.getElementById(!title ? 'snip-new-title' : 'snip-new-cmd')?.focus();
        return;
    }

    appState.customSnippets.unshift({ id: generateId('snip'), title, cat, cmd });
    document.getElementById('snip-new-title').value = '';
    document.getElementById('snip-new-cmd').value = '';
    saveState();
    renderSnippets();
}

function deleteCustomSnippet(id) {
    const index = appState.customSnippets.findIndex(s => s.id === id);
    if (index === -1) return;
    const [removed] = appState.customSnippets.splice(index, 1);
    saveState();
    renderSnippets();
    registerUndo(`Snippet "${removed.title}" eliminado`, () => {
        appState.customSnippets.splice(index, 0, removed);
    });
}

function copySnippetCmd(id) {
    const s = [...appState.customSnippets, ...BUILTIN_SNIPPETS].find(x => x.id === id);
    if (!s) return;
    const user = document.getElementById('cli-var-user')?.value || 'root';
    const ip = document.getElementById('cli-var-ip')?.value || '192.168.1.10';
    const port = document.getElementById('cli-var-port')?.value || '22';
    const resolved = s.cmd.replace(/\{\{USER\}\}/g, user).replace(/\{\{IP\}\}/g, ip).replace(/\{\{PORT\}\}/g, port);
    copyTextToClipboard(resolved, 'Comando copiado');
}

function renderSnippets() {
    const container = document.getElementById('snippet-list-container');
    if (!container) return;
    const user = document.getElementById('cli-var-user')?.value || 'root';
    const ip = document.getElementById('cli-var-ip')?.value || '192.168.1.10';
    const port = document.getElementById('cli-var-port')?.value || '22';
    const query = (document.getElementById('snippet-search')?.value || '').toLowerCase();

    const all = [...appState.customSnippets, ...BUILTIN_SNIPPETS].filter(s =>
        s.title.toLowerCase().includes(query) || s.cat.toLowerCase().includes(query) || s.cmd.toLowerCase().includes(query)
    );

    if (!all.length) {
        container.innerHTML = `<div class="mono-muted">Ningún snippet coincide con la búsqueda.</div>`;
        return;
    }
    container.innerHTML = all.map(s => {
        const resolved = s.cmd
            .replace(/\{\{USER\}\}/g, user)
            .replace(/\{\{IP\}\}/g, ip)
            .replace(/\{\{PORT\}\}/g, port);
        return `
            <div class="snippet-box" data-item-id="${s.id}" tabindex="-1">
                <div>
                    <div class="mono-muted">[${escapeHtml(s.cat)}] ${escapeHtml(s.title)}</div>
                    <div class="snippet-cmd-text">${escapeHtml(resolved)}</div>
                </div>
                <div class="filter-pills-row">
                    <button type="button" class="btn-cyan btn-sm" onclick="copySnippetCmd('${s.id}')">Copiar</button>
                    ${s.id && !s.id.startsWith('builtin-') ? `<button type="button" class="btn-icon" onclick="deleteCustomSnippet('${s.id}')" title="Eliminar snippet" aria-label="Eliminar snippet">🗑️</button>` : ''}
                </div>
            </div>
        `;
    }).join('');
}

function addBookmark() {
    const name = document.getElementById('bm-name')?.value.trim();
    const rawUrl = document.getElementById('bm-url')?.value.trim();
    const url = normalizeExternalUrl(rawUrl);
    if (!name || !url) {
        showToast('Introduce nombre y URL válida (http/https)', 'error');
        document.getElementById(!name ? 'bm-name' : 'bm-url')?.focus();
        return;
    }

    appState.bookmarks.push({ id: generateId('bm'), name, url });
    document.getElementById('bm-name').value = '';
    document.getElementById('bm-url').value = '';
    saveState();
    renderBookmarks();
}

function deleteBookmark(id) {
    const removed = appState.bookmarks.find(b => b.id === id);
    appState.bookmarks = appState.bookmarks.filter(b => b.id !== id);
    saveState();
    renderBookmarks();
    if (removed) registerUndo(`Enlace "${removed.name}" eliminado`, () => { appState.bookmarks.push(removed); });
}

function renderBookmarks() {
    const list = document.getElementById('bookmarks-list');
    if (!list) return;
    if (!appState.bookmarks.some(b => normalizeExternalUrl(b.url))) {
        list.innerHTML = `<li class="mono-muted">Sin enlaces guardados todavía.</li>`;
        return;
    }
    list.innerHTML = appState.bookmarks.map(b => {
        const safeUrl = normalizeExternalUrl(b.url);
        if (!safeUrl) return '';
        return `
            <li data-item-id="${b.id}" tabindex="-1">
                <a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="footer-link-cyan">🔗 ${escapeHtml(b.name)}</a>
                <button type="button" class="btn-icon" onclick="deleteBookmark('${b.id}')" title="Eliminar enlace" aria-label="Eliminar enlace «${escapeHtml(b.name)}»">🗑️</button>
            </li>
        `;
    }).join('');
}

/* --------------------------------------------------------------------------
   MODALES: BUSCADOR GLOBAL, EDICIÓN RÁPIDA, SNAPSHOTS, RESUMEN Y ATAJOS
   -------------------------------------------------------------------------- */
function openGlobalSearch() {
    cachedSearchItems = null;
    const modal = document.getElementById('global-search-modal');
    modal.style.display = 'flex';
    const input = document.getElementById('global-search-input');
    input.value = '';
    input.focus();
    filterGlobalSearch();
}

function closeGlobalSearch() {
    document.getElementById('global-search-modal').style.display = 'none';
}

let globalSearchSelected = 0;
let lastSearchMatches = [];
let cachedSearchItems = null;

// Sin acentos ni mayúsculas: «programacion» encuentra «Programación».
function normalizeSearchText(value) {
    return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

const scheduleGlobalSearch = createDebouncer(() => filterGlobalSearch(), 90);

function buildSearchItems() {
    const items = [];
    const push = item => items.push({ ...item, haystack: normalizeSearchText(`${item.type} ${item.title} ${item.context || ''} ${item.search || ''}`) });
    appState.tasks.forEach(t => push({
        type: 'Tarea', title: t.text, ws: 'cockpit', card: 'card-tasks', id: t.id,
        context: [t.date ? formatDateEs(t.date) : '', t.done ? 'Hecha' : 'Pendiente',
            { high: 'Prioridad alta', medium: 'Prioridad media', low: 'Prioridad baja' }[t.priority] || ''].filter(Boolean).join(' · '),
        search: (t.subtasks || []).map(st => st.text).join(' '), done: t.done
    }));
    appState.deliveries.forEach(d => push({
        type: d.type || 'Entrega', title: d.title, ws: 'cockpit', card: 'card-deliveries', id: d.id,
        context: [d.subject, formatDateTimeEs(d.datetime), d.done ? 'Entregada' : 'Pendiente'].filter(Boolean).join(' · '),
        done: d.done
    }));
    [['Horario', 'Clases y tiempo de clase restante', 'cockpit', 'card-schedule', 'horario clases clase restante agenda'],
     ['Agenda', 'Próximos 7 días', 'cockpit', 'card-today', 'agenda calendario semana'],
     ['Tareas', 'Lista de tareas', 'cockpit', 'card-tasks', 'tareas pendientes'],
     ['Entregas y exámenes', 'Fechas de entrega', 'cockpit', 'card-deliveries', 'entregas examenes fechas'],
     ['Estadísticas', 'Racha y minutos de foco', 'cockpit', 'card-stats', 'estadisticas racha foco'],
     ['Notas', 'Notas y nota rápida', 'cockpit', 'card-notes', 'notas apuntes'],
     ['Live Code Studio', 'Editor HTML CSS JS', 'studio', null, 'studio codigo editor preview'],
     ['Academia', 'Kanban, notas, flashcards y planificador', 'academy', null, 'academia estudio planificador flashcards'],
     ['Dev & Lab', 'Utilidades, servidores y fragmentos', 'devlab', 'card-dev-toolbox', 'dev lab utilidades servidores snippets'],
     ['Fuentes y temas', 'Tipografías y temas visuales', 'fonts', null, 'fuentes temas apariencia papel']
    ].forEach(([title, context, ws, card, search]) => push({ type: 'Sección', title, ws, card, context, search }));
    const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    appState.schedule.forEach(c => push({
        type: 'Clase', title: c.subject, ws: 'cockpit', card: 'card-schedule',
        context: [dayNames[c.day] || '', `${c.start}-${c.end}`, c.room || ''].filter(Boolean).join(' · ')
    }));
    [['general', 'General'], ['comandos', 'Comandos'], ['clases', 'Clases']].forEach(([key, label]) => {
        const content = appState.notes[key] || '';
        if (!content.trim()) return;
        push({
            type: 'Nota', title: `Notas · ${label}`, ws: 'cockpit', card: 'card-notes', noteTab: key,
            context: (content.split('\n').find(l => l.trim()) || '').replace(/^#+\s*/, '').slice(0, 80),
            search: content
        });
    });
    if ((appState.stickyNote || '').trim()) push({
        type: 'Nota rápida', title: appState.stickyNote.split('\n')[0], ws: 'cockpit', card: 'card-notes',
        search: appState.stickyNote
    });
    appState.kanban.forEach(k => push({
        type: 'Tablero', title: k.title, ws: 'academy', card: 'card-kanban', id: k.id,
        context: [k.subject, KANBAN_STATUS_LABELS[k.status] || k.status].filter(Boolean).join(' · '),
        done: k.status === 'done'
    }));
    appState.flashcards.forEach(f => push({
        type: 'Tarjeta', title: f.question, ws: 'academy', card: 'card-study-hub', id: f.id, hubTab: 'flashcards',
        context: [f.subject, f.mastered ? 'Dominada' : 'Pendiente'].filter(Boolean).join(' · '),
        search: f.answer, done: f.mastered
    }));
    appState.grades.forEach(g => push({
        type: 'Asignatura', title: g.name, ws: 'academy', card: 'card-grades', id: g.id,
        context: g.items.length ? `${g.items.length} pruebas` : 'Sin notas todavía',
        search: g.items.map(it => it.title).join(' ')
    }));
    appState.doubts.forEach(d => push({
        type: 'Duda', title: d.text, ws: 'academy', card: 'card-study-hub', id: d.id, hubTab: 'doubts',
        context: [d.subj, d.resolved ? 'Resuelta' : 'Pendiente'].filter(Boolean).join(' · '), done: d.resolved
    }));
    appState.bugLogs.forEach(b => push({
        type: 'Error', title: b.error, ws: 'academy', card: 'card-study-hub', id: b.id, hubTab: 'bugs',
        context: b.subject, search: `${b.cause} ${b.fix}`
    }));
    appState.teamProjects.forEach(pr => push({
        type: 'Proyecto', title: pr.name, ws: 'academy', card: 'card-projects', id: pr.id,
        context: pr.pending ? `Pendiente: ${pr.pending}` : '', search: `${pr.working} ${pr.pending} ${pr.repo}`
    }));
    appState.studioProjects.forEach(pr => push({
        type: 'Estudio', title: pr.title, ws: 'studio', id: pr.id, context: pr.updatedAt || ''
    }));
    appState.servers.forEach(sv => push({
        type: 'Servidor', title: sv.name, ws: 'devlab', card: 'card-servers', id: sv.id,
        context: `${sv.ip}:${sv.port}`, search: sv.logs
    }));
    appState.customSnippets.forEach(sn => push({
        type: 'Fragmento', title: sn.title, ws: 'devlab', card: 'card-snippets', id: sn.id,
        context: sn.cat, search: sn.cmd
    }));
    appState.bookmarks.forEach(b => push({
        type: 'Enlace', title: b.name, ws: 'devlab', card: 'card-bookmarks', id: b.id, context: b.url
    }));
    appState.infraChangelog.forEach(entry => push({
        type: 'Registro', title: entry.text, ws: 'devlab', card: 'card-servers', context: entry.date || ''
    }));
    UTILITY_CATALOG.forEach((u, i) => push({
        type: 'Utilidad', title: u.name, ws: 'devlab', card: 'card-dev-toolbox',
        context: 'Utilidades · Informatic Edition', search: u.keys, utilityIndex: i
    }));
    return items;
}


/* Comandos ejecutables desde Ctrl+K */
function buildSearchCommands(query) {
    const q = normalizeSearchText(query);
    if (!q) return [];
    const cmds = [];
    const push = (title, context, command, arg) => cmds.push({
        type: 'Comando', title, context, ws: 'cockpit', command, arg,
        haystack: normalizeSearchText(`comando ${title} ${context}`)
    });
    if (/^(nueva|nuevo|crear|anadir|añadir)?\s*(tarea|entrega|duda)/.test(q) || q === 'captura' || q.startsWith('captura ')) {
        const kind = q.includes('entrega') ? 'delivery' : q.includes('duda') ? 'doubt' : 'task';
        push(`➕ Nueva ${kind === 'delivery' ? 'entrega' : kind === 'doubt' ? 'duda' : 'tarea'}`, 'Captura rápida', 'capture', kind);
    }
    const pomo = q.match(/^pomodoro\s*(\d{1,3})?/);
    if (pomo) push(`🍅 Pomodoro ${pomo[1] || 25} min`, 'Empezar concentración ahora', 'pomodoro', Number(pomo[1]) || 25);
    if (q.startsWith('tema')) {
        const wanted = q.replace(/^tema\s*/, '');
        THEME_PRESETS.filter(t => !wanted || normalizeSearchText(t.name).includes(wanted))
            .slice(0, 4)
            .forEach(t => push(`🎨 Tema ${t.name}`, t.kind, 'theme', t.id));
    }
    if (q.includes('repasar') || q.includes('flashcard')) push('🃏 Repasar tarjetas de hoy', 'Repetición espaciada', 'review-due');
    if (q.includes('simulacro') || q.includes('examen')) push('📝 Simulacro de examen', 'Preguntas de tus flashcards con temporizador', 'exam-sim');
    if (q.includes('utilidad') || q.includes('utilidades')) push('🧰 Abrir utilidades', 'Dev & Lab', 'utilities');
    if (q.includes('plan') && (q.includes('estudio') || q.includes('planificador'))) push('🗓️ Planificador de estudio', 'Academia', 'study-planner');
    if (q.includes('estadistica') || q.includes('racha')) push('📈 Estadísticas de estudio', 'Cockpit', 'stats');
    if (q.includes('puerto')) push('🔌 Puertos comunes', 'Utilidades', 'ports');
    if (q.includes('cheatsheet') || q.includes('chuleta')) push('📋 Cheatsheets', 'Git, SQL, Linux, Regex, Docker', 'cheatsheets');
    if (q.includes('concentracion') || q === 'zen') push('🧘 Concentración total', 'Solo tarea, Pomodoro y nota rápida', 'zen');
    return cmds;
}
function runSearchCommand(m) {
    closeGlobalSearch();
    if (m.command === 'capture') openQuickCapture(m.arg);
    else if (m.command === 'pomodoro') {
        switchWorkspace('cockpit');
        const input = document.getElementById('pomo-focus-time');
        if (input) input.value = Math.min(180, Math.max(1, m.arg || 25));
        startCustomPomodoro('focus');
        showToast(`🍅 Pomodoro de ${m.arg || 25} min en marcha`, 'success');
    } else if (m.command === 'theme') { applyTheme(m.arg); showToast('Tema aplicado', 'success'); }
    else if (m.command === 'review-due') reviewDueFlashcards();
    else if (m.command === 'exam-sim') startExamSimFromToday();
    else if (m.command === 'utilities') { switchWorkspace('devlab'); setToolboxTab('format'); }
    else if (m.command === 'study-planner') { switchWorkspace('academy'); document.getElementById('card-study-planner')?.scrollIntoView({ behavior: 'auto' }); }
    else if (m.command === 'stats') { switchWorkspace('cockpit'); document.getElementById('card-stats')?.scrollIntoView({ behavior: 'auto' }); }
    else if (m.command === 'ports') { switchWorkspace('devlab'); setToolboxTab('more'); }
    else if (m.command === 'cheatsheets') { switchWorkspace('devlab'); setToolboxTab('more'); }
    else if (m.command === 'zen') { if (!document.body.classList.contains('zen-mode-active')) toggleZenMode(); }
}

function filterGlobalSearch() {
    const rawQuery = document.getElementById('global-search-input')?.value || '';
    const q = normalizeSearchText(rawQuery);
    const resultsEl = document.getElementById('global-search-results');
    if (!resultsEl) return;

    const tokens = q.split(/\s+/).filter(Boolean);
    const scored = [];
    // El índice (con notas completas normalizadas) se construye una vez
    // por apertura del buscador, no en cada tecla.
    if (!cachedSearchItems) cachedSearchItems = buildSearchItems();
    for (const item of cachedSearchItems) {
        if (tokens.length && !tokens.every(tok => item.haystack.includes(tok))) continue;
        const titleNorm = normalizeSearchText(item.title);
        let score = 0;
        if (q && titleNorm.startsWith(q)) score += 4;
        else if (q && titleNorm.includes(q)) score += 2;
        if (item.done) score -= 1;
        scored.push({ item, score });
    }
    scored.sort((a, b) => b.score - a.score);
    const commands = buildSearchCommands(rawQuery);
    // Sin duplicados: si un comando y una sección llevan al mismo sitio
    // (p. ej. Estadísticas), se queda solo el comando.
    const commandCards = new Set(commands.map(c => ({ stats: 'card-stats', utilities: 'card-dev-toolbox', 'study-planner': 'card-study-planner' }[c.command])).filter(Boolean));
    const commandTitles = new Set(commands.map(c => normalizeSearchText(c.title.replace(/^[^\p{L}\p{N}]+/u, ''))));
    const deduped = scored.filter(({ item }) => {
        if (item.card && commandCards.has(item.card) && item.type === 'Sección') return false;
        const t = normalizeSearchText(item.title);
        return ![...commandTitles].some(ct => ct && (ct.includes(t) || t.includes(ct)));
    });
    const total = deduped.length + commands.length;
    lastSearchMatches = [...commands, ...deduped.slice(0, 20).map(entry => entry.item)].slice(0, 20);
    globalSearchSelected = 0;
    if (!lastSearchMatches.length) {
        resultsEl.innerHTML = `<li class="mono-muted">Sin resultados para "${escapeHtml(rawQuery)}". Prueba con otra palabra, por ejemplo «horario» o «tarea».</li>`;
        return;
    }
    const wsLabels = { cockpit: 'Cockpit', studio: 'Live Code Studio', academy: 'Academia', devlab: 'Dev & Lab', fonts: 'Fuentes y temas' };
    resultsEl.innerHTML = lastSearchMatches.map((m, idx) => `
        <li class="search-result-item ${idx === 0 ? 'selected' : ''}" role="option" aria-selected="${idx === 0}"
            onclick="goToSearchResult(${idx})" onmouseenter="selectSearchResult(${idx})">
            <span class="search-result-main"><strong>[${escapeHtml(m.type)}]</strong> ${escapeHtml(m.title)}
            ${m.context ? `<span class="search-result-context">${escapeHtml(m.context)}</span>` : ''}</span>
            <span class="badge-version">${wsLabels[m.ws] || m.ws}</span>
        </li>
    `).join('') + (total > lastSearchMatches.length
        ? `<li class="mono-muted search-result-more">Mostrando ${lastSearchMatches.length} de ${total}. Escribe más para afinar.</li>`
        : '');
}

function selectSearchResult(idx) {
    globalSearchSelected = idx;
    document.querySelectorAll('#global-search-results .search-result-item').forEach((el, i) => {
        el.classList.toggle('selected', i === idx);
        el.setAttribute('aria-selected', String(i === idx));
    });
}

// Aterriza en el elemento exacto: cambia de workspace, quita el filtro o
// pestaña que lo oculte, desplaza hasta él y lo resalta un momento.
function goToSearchResult(idx) {
    const m = lastSearchMatches[idx];
    if (!m) return;
    if (m.command) { runSearchCommand(m); return; }
    closeGlobalSearch();
    if (m.card) document.getElementById(m.card)?.classList.remove('hidden-card');
    if (m.type === 'Tarea') { setTaskFilter('all'); setTaskBlockFilter('all'); }
    if (m.card === 'card-deliveries') setDeliveriesFilter('all');
    if (m.card === 'card-kanban' && examCramOnly) {
        examCramOnly = false;
        document.getElementById('btn-exam-cram-mode')?.classList.remove('active');
        document.getElementById('btn-exam-cram-mode')?.setAttribute('aria-pressed', 'false');
        renderKanban();
    }
    if (m.utilityIndex !== undefined) { openUtility(m.utilityIndex); return; }
    if (m.noteTab) setNotesTab(m.noteTab);
    if (m.hubTab) setStudyHubTab(m.hubTab);
    if (m.type === 'Tarjeta') {
        const subjectFilter = document.getElementById('fc-filter-subject');
        if (subjectFilter) subjectFilter.value = 'all';
        const unmastered = document.getElementById('fc-unmastered-only');
        if (unmastered) unmastered.checked = false;
        const deck = getFilteredFlashcards();
        const pos = deck.findIndex(f => f.id === m.id);
        if (pos >= 0) { currentFlashcardIndex = pos; currentFlashcardFlipped = false; renderFlashcards(); }
    }
    switchWorkspace(m.ws);
    const target = (m.id && document.querySelector(`#ws-${m.ws} [data-item-id="${m.id}"]`))
        || (m.card && document.getElementById(m.card));
    if (!target) return;
    target.scrollIntoView({ behavior: 'auto', block: 'center' });
    target.classList.add('search-highlight');
    setTimeout(() => target.classList.remove('search-highlight'), 2200);
    if (target.hasAttribute('tabindex')) target.focus({ preventScroll: true });
}

function handleGlobalSearchKeydown(event) {
    const items = [...document.querySelectorAll('#global-search-results .search-result-item')];
    if (event.key === 'Escape') closeGlobalSearch();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!items.length) return;
        selectSearchResult((globalSearchSelected + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
        items[globalSearchSelected].scrollIntoView?.({ block: 'nearest' });
    }
    if (event.key === 'Enter') {
        goToSearchResult(globalSearchSelected);
    }
}

/* Modal genérico de edición */
function openEditItemModal(title, fields, onSave) {
    activeEditContext = { fields, onSave };
    document.getElementById('edit-item-title').textContent = `✏️ ${title}`;
    const container = document.getElementById('edit-item-fields');
    container.innerHTML = fields.map(f => {
        if (f.type === 'select') {
            return `
                <label class="mono-muted" style="text-align:left">${escapeHtml(f.label)}
                    <select id="edit-field-${f.key}" class="w-full mt-4">
                        ${f.options.map(opt => `<option value="${escapeHtml(opt.value)}" ${opt.value === f.value ? 'selected' : ''}>${escapeHtml(opt.label)}</option>`).join('')}
                    </select>
                </label>
            `;
        }
        return `
            <label class="mono-muted" style="text-align:left">${escapeHtml(f.label)}
                <input type="${escapeHtml(f.type || 'text')}" id="edit-field-${f.key}" value="${escapeHtml(f.value || '')}" class="w-full mt-4">
            </label>
        `;
    }).join('');
    container.onkeydown = e => {
        if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') {
            e.preventDefault();
            saveEditItemModal();
        }
    };
    document.getElementById('edit-item-modal').style.display = 'flex';
}

function closeEditItemModal() {
    document.getElementById('edit-item-modal').style.display = 'none';
    activeEditContext = null;
}

function saveEditItemModal() {
    if (!activeEditContext) return;
    const values = {};
    activeEditContext.fields.forEach(f => {
        values[f.key] = document.getElementById(`edit-field-${f.key}`)?.value ?? '';
    });
    const ok = activeEditContext.onSave(values);
    if (ok === false) return;
    saveState();
    renderAll();
    closeEditItemModal();
    showToast('Cambios guardados', 'success');
}

function openSnapshotsModal() {
    document.getElementById('snapshots-modal').style.display = 'flex';
    renderSnapshotsList();
}

function closeSnapshotsModal() {
    document.getElementById('snapshots-modal').style.display = 'none';
}

function readSnapshots() {
    try {
        const snaps = JSON.parse(localStorage.getItem(SNAPSHOTS_KEY) || '[]');
        if (!Array.isArray(snaps)) return [];
        const clean = snaps.filter(s => s && typeof s === 'object' && typeof s.data === 'string');
        // Los ids se interpolan en handlers inline: sanear y persistir el
        // saneado para que Restaurar/Borrar encuentren el snapshot.
        let changed = clean.length !== snaps.length;
        const seen = new Set();
        clean.forEach(snap => {
            if (typeof snap.id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(snap.id) || seen.has(snap.id)) {
                snap.id = generateId('snap');
                changed = true;
            }
            seen.add(snap.id);
            if (typeof snap.date !== 'string') { snap.date = 'Copia'; changed = true; }
        });
        if (changed) {
            try { localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(clean.slice(0, 12))); } catch (_) { /* solo lectura */ }
        }
        return clean;
    } catch (_) {
        return [];
    }
}

function createManualSnapshot(labelPrefix = 'Copia', options = {}) {
    try {
        const snaps = readSnapshots();
        snaps.unshift({
            id: generateId('snap'),
            date: `${labelPrefix} · ${formatMadridDateTime(nowDate())}`,
            data: JSON.stringify(appState)
        });
        localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(snaps.slice(0, 12)));
    } catch (_) {
        if (!options.silent) showToast('No se pudo crear la copia (cuota llena)', 'error');
        return false;
    }
    renderSnapshotsList();
    if (!options.silent) showToast('Copia local creada', 'success');
    return true;
}

function deleteSnapshot(id) {
    const snaps = readSnapshots();
    const index = snaps.findIndex(s => s.id === id);
    if (index === -1) return;
    const [removed] = snaps.splice(index, 1);
    try {
        localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(snaps));
    } catch (_) {
        showToast('No se pudo borrar la copia', 'error');
        return;
    }
    renderSnapshotsList();
    registerUndo('Copia eliminada', () => {
        const current = readSnapshots();
        current.splice(index, 0, removed);
        try { localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(current.slice(0, 12))); } catch (_) { /* cuota */ }
        renderSnapshotsList();
    });
}

function restoreSnapshot(id) {
    const found = readSnapshots().find(s => s.id === id);
    if (!found) return;
    if (!confirm(`Restaurar «${found.date}» sustituirá tu espacio de trabajo actual. Se guardará una copia automática antes. ¿Continuar?`)) return;
    if (!createManualSnapshot('Auto antes de restaurar', { silent: true })) {
        showToast('Sin espacio para el copia de seguridad: no se ha restaurado nada', 'error');
        return;
    }
    const previous = appState;
    try {
        appState = normalizeLoadedState(mergeState(cloneState(defaultState), JSON.parse(found.data)));
        studioAutoRunSuppressed = true;
        renderAll();
    } catch (_) {
        appState = previous;
        renderAll();
        showToast('Copia inválida, no se ha restaurado', 'error');
        return;
    }
    saveState();
    closeSnapshotsModal();
    showToast('Copia restaurada', 'success');
}

function renderSnapshotsList() {
    const container = document.getElementById('snapshots-list-container');
    if (!container) return;
    const snaps = readSnapshots();
    if (!snaps.length) {
        container.innerHTML = `<div class="mono-muted">No hay snapshots guardados aún.</div>`;
        return;
    }
    container.innerHTML = snaps.map(s => `
        <div class="deadline-card-item">
            <div class="deadline-card-top">
                <span>📸 ${escapeHtml(s.date)}</span>
                <span class="filter-pills-row">
                    <button type="button" class="btn-cyan btn-sm" onclick="restoreSnapshot('${s.id}')">Restaurar</button>
                    <button type="button" class="btn-icon" onclick="deleteSnapshot('${s.id}')" title="Eliminar snapshot" aria-label="Eliminar snapshot">🗑️</button>
                </span>
            </div>
        </div>
    `).join('');
}

function generateDailySummaryModal() {
    const todayKey = getMadridDateKey(nowDate());
    const focusMins = appState.studyStats.dailyLog[todayKey] || 0;
    const doneTasks = appState.tasks.filter(t => t.done).map(t => `- [x] ${t.text}`);
    const pendingTasks = appState.tasks.filter(t => !t.done).map(t => `- [ ] ${t.text}`);

    const summary = [
        `# Resumen de jornada — ${todayKey}`,
        `- **Tiempo de foco hoy:** ${focusMins} min`,
        `- **Tareas completadas (total histórico):** ${doneTasks.length}`,
        `- **Tareas pendientes:** ${pendingTasks.length}`,
        `\n## Completadas`,
        ...(doneTasks.length ? doneTasks : ['- Ninguna todavía']),
        `\n## Pendientes`,
        ...(pendingTasks.length ? pendingTasks : ['- ¡Todo al día!'])
    ].join('\n');

    document.getElementById('daily-summary-output').value = summary;
    document.getElementById('daily-summary-modal').style.display = 'flex';
}

function closeDailySummaryModal() {
    document.getElementById('daily-summary-modal').style.display = 'none';
}

function openShortcutsModal() {
    document.getElementById('shortcuts-modal').style.display = 'flex';
}

function closeShortcutsModal() {
    document.getElementById('shortcuts-modal').style.display = 'none';
}

function closeAllOpenModals() {
    [
        'global-search-modal',
        'schedule-modal',
        'auth-modal',
        'snapshots-modal',
        'note-history-modal',
        'edit-item-modal',
        'daily-summary-modal',
        'shortcuts-modal',
        'quick-capture-modal'
    ].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });
    activeEditContext = null;
}

/* Exportar / Importar / Vaciar */
const LAST_EXPORT_KEY = 'devworkspace_last_export_at';
const BACKUP_REMIND_DISMISSED_KEY = 'devworkspace_backup_remind_dismissed_at';

function exportData() {
    // La copia incluye también las copias locales (snapshots), que viven
    // fuera del estado: sin esto, exportar/importar las perdía.
    const payload = { ...appState, _snapshots: readSnapshots() };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `devworkspace-backup-${getMadridDateKey(nowDate())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    try { localStorage.setItem(LAST_EXPORT_KEY, String(nowMs())); } catch (_) { /* sin persistencia */ }
    showToast('Copia exportada. Guárdala donde no la pierdas.', 'success');
}

// Recordatorio suave de copia: solo si hay datos de verdad y hace más de
// dos semanas que no exporta (o nunca). Descartable una semana.
function maybeRemindBackup() {
    const itemCount = appState.tasks.length + appState.deliveries.length + appState.kanban.length
        + appState.flashcards.length + appState.studioProjects.length + appState.schedule.length;
    const notesChars = Object.values(appState.notes).join('').length + (appState.stickyNote || '').length;
    if (itemCount < 10 && notesChars < 2000) return;
    let lastExport = 0, dismissed = 0;
    try {
        lastExport = Number(localStorage.getItem(LAST_EXPORT_KEY)) || 0;
        dismissed = Number(localStorage.getItem(BACKUP_REMIND_DISMISSED_KEY)) || 0;
    } catch (_) { return; }
    const now = nowMs();
    if (now - dismissed < 7 * 86400000) return;
    if (lastExport && now - lastExport < 14 * 86400000) return;
    const message = lastExport
        ? `Hace ${Math.floor((now - lastExport) / 86400000)} días que no exportas una copia de tu espacio.`
        : 'Tus datos viven solo en este dispositivo. Exporta una copia por si se borra el navegador.';
    showToast(message, 'info', 'Exportar copia', exportData, 'Ahora no', () => {
        try { localStorage.setItem(BACKUP_REMIND_DISMISSED_KEY, String(nowMs())); } catch (_) { /* nada */ }
    });
}

function importData(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
        showToast('Ese archivo es demasiado grande para ser una copia de DevWorkspace', 'error');
        event.target.value = '';
        return;
    }
    const reader = new FileReader();
    reader.onload = e => {
        try {
            const parsed = JSON.parse(String(e.target?.result || '{}'));
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Formato inválido');
            const knownKeys = ['schedule', 'deliveries', 'tasks', 'kanban', 'grades', 'flashcards',
                'notes', 'bookmarks', 'servers', 'customSnippets', 'studioCurrent', 'studioProjects', 'meta'];
            if (knownKeys.filter(k => k in parsed).length < 2) {
                throw new Error('No parece un backup de DevWorkspace');
            }
            if (!confirm('Importar sustituirá tu espacio de trabajo actual. Se guardará una copia automática antes. ¿Continuar?')) return;
            if (!createManualSnapshot('Auto antes de importar', { silent: true })) {
                showToast('Sin espacio para el copia de seguridad: no se ha importado nada', 'error');
                return;
            }
            const importedSnapshots = Array.isArray(parsed._snapshots) ? parsed._snapshots : null;
            delete parsed._snapshots;
            const previous = appState;
            appState = normalizeLoadedState(mergeState(cloneState(defaultState), parsed));
            studioAutoRunSuppressed = true;
            try {
                renderAll();
            } catch (renderErr) {
                appState = previous;
                renderAll();
                throw renderErr;
            }
            saveState();
            if (importedSnapshots) {
                try {
                    const merged = [...importedSnapshots, ...readSnapshots()]
                        .filter(snap => snap && typeof snap.data === 'string')
                        .slice(0, 12);
                    localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(merged));
                } catch (_) { /* las copias importadas no caben: el estado sí entró */ }
            }
            registerUndo('Copia importada', () => { appState = previous; });
            showToast('Copia importada correctamente', 'success');
        } catch (_) {
            showToast('Archivo JSON inválido', 'error');
        } finally {
            event.target.value = '';
        }
    };
    reader.readAsText(file);
}

function resetWorkspacePrompt() {
    if (!confirm('¿Seguro que quieres vaciar todo tu espacio de trabajo local?')) return;
    if (!createManualSnapshot('Auto antes de vaciar', { silent: true })) {
        showToast('Sin espacio para el copia de seguridad: no se ha vaciado nada', 'error');
        return;
    }
    appState = cloneState(defaultState);
    saveState();
    renderAll();
    showToast('Espacio de trabajo restaurado a valores iniciales', 'info');
}

/* --------------------------------------------------------------------------
   FIREBASE CLOUD SYNC OPCIONAL (INICIALIZACIÓN ÚNICA Y TIMESTAMPS)
   -------------------------------------------------------------------------- */
async function getFirebaseModules() {
    if (!firebaseModulesPromise) {
        firebaseModulesPromise = Promise.all([
            import(`${FIREBASE_SDK_BASE}/firebase-app.js`),
            import(`${FIREBASE_SDK_BASE}/firebase-auth.js`),
            import(`${FIREBASE_SDK_BASE}/firebase-firestore.js`)
        ]).then(([appMod, authMod, fsMod]) => ({
            ...appMod,
            ...authMod,
            ...fsMod
        }));
    }
    return firebaseModulesPromise;
}

async function initFirebaseIfConfigured() {
    const cfg = window.DEVWORKSPACE_FIREBASE_CONFIG;
    if (!cfg || !cfg.apiKey || cfg.apiKey.includes('TU_API_KEY')) return;
    try {
        const fb = await getFirebaseModules();
        firebaseApp = fb.initializeApp(cfg);
        firebaseAuth = fb.getAuth(firebaseApp);
        firebaseDb = fb.getFirestore(firebaseApp);

        fb.onAuthStateChanged(firebaseAuth, async user => {
            currentCloudUser = user;
            const loginBtn = document.getElementById('btn-cloud-login');
            const widget = document.getElementById('user-profile-widget');

            if (user) {
                loginBtn?.classList.add('is-hidden');
                widget?.classList.remove('is-hidden');
                document.getElementById('user-name').textContent = user.email.split('@')[0];
                await pullCloudState(user.uid);
            } else {
                loginBtn?.classList.remove('is-hidden');
                widget?.classList.add('is-hidden');
                pendingCloudUpload = false;
            }
        });
    } catch (_) {
        updateSyncStatus('error');
    }
}

const scheduleCloudSync = createDebouncer(() => {
    if (currentCloudUser) pushCloudState(currentCloudUser.uid);
}, SYNC_DEBOUNCE_MS);

function forceCloudSyncNow() {
    if (!currentCloudUser) {
        openAuthModal();
        return;
    }
    scheduleCloudSync.cancel();
    const owner = localStorage.getItem(CLOUD_OWNER_KEY);
    if (owner && owner !== currentCloudUser.uid) {
        // Resolver el conflicto con la confirmación de pull, no en silencio.
        pullCloudState(currentCloudUser.uid);
        return;
    }
    pushCloudState(currentCloudUser.uid);
}

async function pushCloudState(uid) {
    if (!firebaseDb) return;
    const owner = localStorage.getItem(CLOUD_OWNER_KEY);
    if (owner && owner !== uid) {
        // Estado local de otra cuenta: nunca subirlo a esta sin confirmación.
        updateSyncStatus('error');
        if (lastOwnerMismatchWarnedUid !== uid) {
            lastOwnerMismatchWarnedUid = uid;
            showToast('Datos locales de otra cuenta: pulsa sincronizar para decidir qué hacer', 'error');
        }
        return;
    }
    updateSyncStatus('saving');
    try {
        const { doc, setDoc } = await getFirebaseModules();
        appState.meta = appState.meta || {};
        if (!appState.meta.updatedAt) appState.meta.updatedAt = nowMs();
        await setDoc(doc(firebaseDb, 'workspaces', uid), {
            state: appState,
            updatedAt: appState.meta.updatedAt
        });
        localStorage.setItem(CLOUD_OWNER_KEY, uid);
        pendingCloudUpload = false;
        lastCloudSyncTimestamp = nowMs();
        updateSyncStatus('ok');
    } catch (_) {
        updateSyncStatus('error');
    }
}

async function pullCloudState(uid) {
    if (!firebaseDb) return;
    updateSyncStatus('saving');
    try {
        const { doc, getDoc } = await getFirebaseModules();
        const snap = await getDoc(doc(firebaseDb, 'workspaces', uid));
        const owner = localStorage.getItem(CLOUD_OWNER_KEY);
        if (owner && owner !== uid) {
            const adopt = confirm('Hay datos locales guardados con otra cuenta.\n\nAceptar: subir los datos locales a esta cuenta.\nCancelar: descargar los datos de esta cuenta (o no subir nada si aún no tiene). Tus datos locales no se borran sin más.');
            if (adopt) {
                localStorage.setItem(CLOUD_OWNER_KEY, uid);
                await pushCloudState(uid);
                return;
            }
            if (!(snap.exists() && snap.data().state)) {
                showToast('Datos locales de otra cuenta: no se subirán a esta cuenta', 'error');
                updateSyncStatus('error');
                return;
            }
            // Cancelar con datos remotos: se aplica el estado de esta cuenta
            // abajo, pero antes se guarda el local en un snapshot.
            createManualSnapshot('Auto antes de cambiar de cuenta', { silent: true });
        }
        if (snap.exists() && snap.data().state) {
            const remoteData = snap.data();
            const remoteUpdatedAt = Number(remoteData.updatedAt || remoteData.state?.meta?.updatedAt || 0);
            const localUpdatedAt = Number(appState.meta?.updatedAt || 0);

            if ((owner && owner !== uid) || remoteUpdatedAt >= localUpdatedAt) {
                isApplyingRemoteState = true;
                try {
                    appState = normalizeLoadedState(mergeState(cloneState(defaultState), remoteData.state));
                    studioAutoRunSuppressed = true;
                    saveState({ skipTimestamp: true, skipCloud: true });
                    renderAll();
                    localStorage.setItem(CLOUD_OWNER_KEY, uid);
                } finally {
                    isApplyingRemoteState = false;
                }
            } else {
                await pushCloudState(uid);
                return;
            }
        } else {
            await pushCloudState(uid);
            return;
        }
        pendingCloudUpload = false;
        lastCloudSyncTimestamp = nowMs();
        updateSyncStatus('ok');
    } catch (_) {
        updateSyncStatus('error');
    }
}

function updateSyncStatus(status) {
    const badge = document.getElementById('cloud-sync-indicator');
    const lastEl = document.getElementById('cloud-last-sync');
    if (badge) {
        badge.className = 'sync-badge';
        if (status === 'saving') {
            badge.classList.add('sync-saving');
            badge.textContent = 'Sincronizando...';
        } else if (status === 'error') {
            badge.classList.add('sync-error');
            badge.textContent = 'Error de sincronización';
        } else {
            badge.textContent = 'Nube OK';
        }
    }
    if (lastEl) {
        if (!navigator.onLine) {
            lastEl.textContent = 'Sin conexión (cola local)';
        } else if (status === 'saving' || pendingCloudUpload) {
            lastEl.textContent = 'Pendiente de subir...';
        } else if (lastCloudSyncTimestamp > 0) {
            const timeStr = formatMadridTime(new Date(lastCloudSyncTimestamp));
            lastEl.textContent = `Sincronizado ${timeStr}`;
        }
    }
}

function openAuthModal() {
    document.getElementById('auth-modal').style.display = 'flex';
}

function closeAuthModal() {
    document.getElementById('auth-modal').style.display = 'none';
}

function continueAsGuest() {
    closeAuthModal();
    showToast('Trabajando en modo local', 'info');
}

function toggleAuthMode() {
    isRegisterMode = !isRegisterMode;
    document.getElementById('auth-main-btn').textContent = isRegisterMode ? '📝 Crear Cuenta' : '🔑 Iniciar Sesión';
    document.getElementById('auth-subtitle').textContent = isRegisterMode
        ? 'Crea tu cuenta para sincronizar tus proyectos, notas y tareas en Firebase.'
        : 'Inicia sesión para sincronizar tus proyectos, notas y tareas en Firebase.';
    document.getElementById('auth-toggle-btn').textContent = isRegisterMode
        ? '¿Ya tienes cuenta? Inicia sesión'
        : '¿No tienes cuenta? Regístrate aquí';
    document.getElementById('auth-password').autocomplete = isRegisterMode ? 'new-password' : 'current-password';
}

function authErrorEs(err) {
    const map = {
        'auth/invalid-credential': 'Correo o contraseña incorrectos',
        'auth/wrong-password': 'Contraseña incorrecta',
        'auth/user-not-found': 'No existe una cuenta con ese correo',
        'auth/email-already-in-use': 'Ya existe una cuenta con ese correo',
        'auth/weak-password': 'Contraseña demasiado débil (mínimo 6 caracteres)',
        'auth/invalid-email': 'Correo electrónico no válido',
        'auth/too-many-requests': 'Demasiados intentos: espera un poco y reinténtalo',
        'auth/network-request-failed': 'Sin conexión: revisa tu red'
    };
    return map[err?.code] || 'No se pudo completar la operación. Inténtalo de nuevo';
}

async function handleEmailAuth() {
    if (!firebaseAuth) return showToast('Configura tu firebaseConfig primero', 'error');
    const email = document.getElementById('auth-email')?.value.trim();
    const pass = document.getElementById('auth-password')?.value;
    if (!email || !pass) return showToast('Introduce correo y contraseña', 'error');
    const btn = document.getElementById('auth-main-btn');
    if (btn?.disabled) return;
    if (btn) btn.disabled = true;
    try {
        const { createUserWithEmailAndPassword, signInWithEmailAndPassword } = await getFirebaseModules();
        if (isRegisterMode) {
            await createUserWithEmailAndPassword(firebaseAuth, email, pass);
            showToast('Cuenta creada y conectada', 'success');
        } else {
            await signInWithEmailAndPassword(firebaseAuth, email, pass);
            showToast('Sesión iniciada', 'success');
        }
        closeAuthModal();
    } catch (err) {
        showToast(`Error: ${authErrorEs(err)}`, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

async function sendPasswordReset() {
    if (!firebaseAuth) return showToast('Firebase no configurado', 'error');
    const email = document.getElementById('auth-email')?.value.trim();
    if (!email) return showToast('Escribe tu correo electrónico arriba primero', 'error');
    try {
        const { sendPasswordResetEmail } = await getFirebaseModules();
        await sendPasswordResetEmail(firebaseAuth, email);
        showToast('Enlace de restablecimiento enviado a tu correo', 'success');
    } catch (err) {
        showToast(`Error: ${authErrorEs(err)}`, 'error');
    }
}

async function logoutUser() {
    if (!firebaseAuth) return;
    const { signOut } = await getFirebaseModules();
    await signOut(firebaseAuth);
    showToast('Sesión cerrada', 'info');
}

/* PWA Install Prompt & Service Worker Update */
const isStandaloneApp = () => window.matchMedia?.('(display-mode: standalone)').matches
    || window.navigator.standalone === true;

window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    // Ya instalada (abierta como app): el botón no pinta nada.
    if (isStandaloneApp()) return;
    deferredInstallPrompt = e;
    document.getElementById('app-install-button')?.classList.remove('is-hidden');
});

window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    document.getElementById('app-install-button')?.classList.add('is-hidden');
    showToast('DevWorkspace Informatic Edition instalada. Ya la tienes como app.', 'success');
});

async function installApp() {
    if (!deferredInstallPrompt) {
        showToast('Este navegador no ofrece instalarla ahora. En el móvil: menú ⋮ → «Añadir a pantalla de inicio».', 'info');
        return;
    }
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    document.getElementById('app-install-button')?.classList.add('is-hidden');
}

function applyServiceWorkerUpdate() {
    if (waitingServiceWorker) {
        waitingServiceWorker.postMessage({ type: 'SKIP_WAITING' });
    }
}

/* --------------------------------------------------------------------------
   PLANIFICADOR, ESTADÍSTICAS, ACCESOS RÁPIDOS Y UTILIDADES NUEVAS
   -------------------------------------------------------------------------- */
function dateKeyPlusFrom(baseKey, days) {
    const [y, m, d] = baseKey.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
function daysBetweenKeys(a, b) {
    const pa = a.split('-').map(Number), pb = b.split('-').map(Number);
    return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000);
}

/* Planificador: puntúa asignaturas por urgencia y reparte sesiones. */
function buildStudyPlan(options = {}) {
    const todayKey = getMadridDateKey(nowDate());
    const hoursPerDay = Math.min(12, Math.max(0.5, Number(options.hoursPerDay) || 2));
    const sessionMins = Math.min(90, Math.max(10, Math.round(Number(options.sessionMins) || 25)));
    const horizonDays = Math.min(30, Math.max(1, Math.round(Number(options.horizonDays) || 7)));
    const totalMinsPerDay = Math.round(hoursPerDay * 60);
    const sessionsPerDay = Math.max(1, Math.ceil(totalMinsPerDay / sessionMins));
    const scores = new Map();
    const add = (subject, points, reason) => {
        const key = (subject || 'General').trim() || 'General';
        const cur = scores.get(key) || { subject: key, points: 0, reasons: [] };
        cur.points += points;
        if (reason && !cur.reasons.includes(reason)) cur.reasons.push(reason);
        scores.set(key, cur);
    };
    appState.deliveries.filter(d => !d.done && d.datetime).forEach(d => {
        const days = daysBetweenKeys(todayKey, d.datetime.slice(0, 10));
        if (days < -7 || days > horizonDays + 7) return;
        const base = d.type === 'Examen' ? 100 : 70;
        const urgency = days <= 0 ? base : Math.max(10, base - days * 8);
        add(d.subject, urgency, `${d.type}: ${d.title} (${days <= 0 ? 'hoy o vencida' : `en ${days} día${days === 1 ? '' : 's'}`})`);
    });
    const dueBySubject = {};
    appState.flashcards.filter(c => flashcardDueToday(c, todayKey)).forEach(c => {
        dueBySubject[c.subject] = (dueBySubject[c.subject] || 0) + 1;
    });
    Object.entries(dueBySubject).forEach(([subject, n]) =>
        add(subject, Math.min(45, 12 + n * 6), `${n} tarjeta${n === 1 ? '' : 's'} por repasar hoy`));
    appState.kanban.filter(k => k.status !== 'done').forEach(k =>
        add(k.subject, (k.priority === 'high' ? 34 : k.priority === 'medium' ? 22 : 12) + (k.status === 'doing' ? 8 : 0),
            `Tema ${k.status === 'doing' ? 'en curso' : 'por estudiar'}: ${k.title}`));
    appState.doubts.filter(d => !d.resolved).forEach(d => add(d.subj, 10, `Duda abierta: ${d.text}`));
    appState.tasks.filter(t => !t.done && t.date && t.date <= dateKeyPlusFrom(todayKey, horizonDays))
        .forEach(t => add('Tareas', t.priority === 'high' ? 26 : 16, `Tarea: ${t.text}`));
    if (!scores.size) {
        appState.grades.forEach(g => add(g.name, 20, 'Repaso general de la asignatura'));
    }
    if (!scores.size) add('General', 20, 'Repaso general');

    const ranked = [...scores.values()].sort((a, b) => b.points - a.points);
    const totalPoints = ranked.reduce((sum, x) => sum + x.points, 0) || 1;
    // Estimación del Kanban: cada tema pendiente pide sus pomodoros.
    // El plan no inventa sesiones por encima de lo estimado para esa
    // asignatura (1 tema de 2 pomodoros = 2 sesiones, no 35).
    const neededBySubject = {};
    appState.kanban.filter(k => k.status !== 'done').forEach(k => {
        const key = (k.subject || 'General').trim() || 'General';
        neededBySubject[key] = (neededBySubject[key] || 0) + Math.max(1, Number(k.pomos) || 1);
    });
    const capacitySessions = sessionsPerDay * horizonDays;
    const totalNeeded = Object.values(neededBySubject).reduce((a, b) => a + b, 0);
    const totalSessions = totalNeeded > 0
        ? Math.min(capacitySessions, totalNeeded + ranked.filter(x => !(x.subject in neededBySubject)).length)
        : capacitySessions;
    // Reparto proporcional con resto mayor, mínimo 1 sesión por asignatura si cabe.
    const quotas = ranked.map(x => ({
        ...x,
        cap: x.subject in neededBySubject ? neededBySubject[x.subject] : totalSessions,
        exact: totalSessions * x.points / totalPoints
    }));
    quotas.forEach(q => { q.sessions = Math.min(q.cap, Math.floor(q.exact)); });
    let left = totalSessions - quotas.reduce((s, q) => s + q.sessions, 0);
    // Repartir el resto sin pasar el tope estimado de cada asignatura.
    while (left > 0) {
        const candidates = quotas.filter(q => q.sessions < q.cap)
            .sort((a, b) => (b.exact % 1) - (a.exact % 1) || b.points - a.points);
        if (!candidates.length) break;
        candidates[0].sessions++;
        left--;
    }
    if (quotas.length <= totalSessions) {
        quotas.filter(q => q.sessions === 0).forEach(q => {
            const donor = [...quotas].sort((a, b) => b.sessions - a.sessions)[0];
            if (donor && donor.sessions > 1) { donor.sessions--; q.sessions = 1; }
        });
    }
    // Cola ponderada: intercala asignaturas para no hacer todo seguido.
    const queue = [];
    const remaining = quotas.map(q => ({ ...q, left: q.sessions }));
    const allocatedSessions = quotas.reduce((s, q) => s + q.sessions, 0);
    while (queue.length < allocatedSessions) {
        const next = remaining.filter(q => q.left > 0)
            .sort((a, b) => (b.left / Math.max(1, b.sessions)) - (a.left / Math.max(1, a.sessions)) || b.points - a.points)[0];
        if (!next) break;
        next.left--;
        queue.push(next);
    }
    const plan = queue.map((q, i) => ({
        id: generateId('plan'),
        date: dateKeyPlusFrom(todayKey, Math.floor(i / sessionsPerDay)),
        subject: q.subject,
        title: `Estudiar ${q.subject}`,
        mins: (i % sessionsPerDay === sessionsPerDay - 1)
            ? Math.max(5, totalMinsPerDay - sessionMins * (sessionsPerDay - 1))
            : sessionMins,
        done: false,
        reason: q.reasons[0] || 'Repaso planificado'
    }));
    return { plan, ranked: quotas, sessionsPerDay, totalSessions: plan.length };
}

function generateStudyPlanner() {
    const hoursPerDay = Number(document.getElementById('planner-hours-day')?.value || 2);
    const sessionMins = Number(document.getElementById('planner-session-mins')?.value || 25);
    const horizonDays = Number(document.getElementById('planner-horizon-days')?.value || 7);
    const { plan } = buildStudyPlan({ hoursPerDay, sessionMins, horizonDays });
    appState.studyPlanner = { hoursPerDay, sessionMins, horizonDays, plan };
    saveState();
    renderStudyPlanner();
    renderTodayPanel();
    showToast(`Plan generado: ${plan.length} sesiones en ${horizonDays} días`, 'success');
}

function renderStudyPlanner() {
    const box = document.getElementById('study-planner-body');
    if (!box) return;
    const setVal = (id, v) => { const el = document.getElementById(id); if (el && document.activeElement !== el) el.value = v; };
    setVal('planner-hours-day', appState.studyPlanner.hoursPerDay);
    setVal('planner-session-mins', appState.studyPlanner.sessionMins);
    setVal('planner-horizon-days', appState.studyPlanner.horizonDays);
    const plan = appState.studyPlanner.plan || [];
    if (!plan.length) {
        box.innerHTML = '<p class="mono-muted">Sin plan todavía. Ajusta tus horas y pulsa «Generar plan»: se tendrá en cuenta lo que tienes pendiente.</p>';
        return;
    }
    const byDate = {};
    plan.forEach(s => { (byDate[s.date] = byDate[s.date] || []).push(s); });
    const doneCount = plan.filter(s => s.done).length;
    box.innerHTML = `<p class="mono-muted">${doneCount}/${plan.length} sesiones hechas · ${plan.reduce((a, s) => a + s.mins, 0)} min en total</p>` +
        Object.keys(byDate).sort().map(date => `
        <div class="planner-day">
            <h3>${escapeHtml(formatDateEs(date))} · ${byDate[date].reduce((a, s) => a + s.mins, 0)} min</h3>
            ${byDate[date].map(s => `
            <div class="planner-session ${s.done ? 'planner-done' : ''}">
                <label><input type="checkbox" ${s.done ? 'checked' : ''} onchange="togglePlannerSession('${s.id}')">
                <strong>${escapeHtml(s.subject)}</strong> · ${s.mins} min</label>
                <span class="mono-muted">${escapeHtml(s.reason)}</span>
                <button type="button" class="btn-cyan btn-sm" onclick="startPlannerSession('${s.id}')">🍅 Empezar</button>
            </div>`).join('')}
        </div>`).join('');
}

function togglePlannerSession(id) {
    const s = appState.studyPlanner.plan.find(x => x.id === id);
    if (!s) return;
    s.done = !s.done;
    saveState();
    renderStudyPlanner();
    renderTodayPanel();
}

function startPlannerSession(id) {
    const s = appState.studyPlanner.plan.find(x => x.id === id);
    if (!s) return;
    switchWorkspace('cockpit');
    const input = document.getElementById('pomo-focus-time');
    if (input) input.value = s.mins;
    const focus = document.getElementById('focus-current-task');
    if (focus) focus.innerHTML = `🎯 Ahora: <strong>${escapeHtml(s.subject)}</strong> · ${escapeHtml(s.reason)}`;
    startCustomPomodoro('focus');
    showToast(`🍅 Sesión de ${s.subject} (${s.mins} min) en marcha`, 'success');
}

function plannerPlanToTasks() {
    const todayKey = getMadridDateKey(nowDate());
    const todays = (appState.studyPlanner.plan || []).filter(s => s.date === todayKey && !s.done);
    if (!todays.length) return showToast('No hay sesiones de hoy en el plan. Genera el plan primero.', 'info');
    let added = 0;
    todays.forEach(s => {
        const text = `Estudiar ${s.subject} (${s.mins} min)`;
        if (appState.tasks.some(t => !t.done && t.date === todayKey && t.text === text)) return;
        appState.tasks.unshift({
            id: generateId('task'), text, block: 'afternoon', priority: 'high',
            date: todayKey, repeat: '', done: false, completedAt: '', pomosSpent: 0,
            subtasks: [{ id: generateId('sub'), text: s.reason, done: false }], createdAt: Date.now()
        });
        added++;
    });
    saveState();
    renderTasks();
    renderPomodoroTaskSelect();
    renderTodayPanel();
    showToast(added ? `${added} sesión(es) de hoy pasadas a tareas` : 'Esas sesiones ya estaban en tareas', added ? 'success' : 'info');
}

function clearStudyPlanner() {
    if (!appState.studyPlanner.plan.length) return showToast('El plan ya está vacío', 'info');
    const backup = appState.studyPlanner.plan;
    appState.studyPlanner.plan = [];
    saveState();
    renderStudyPlanner();
    renderTodayPanel();
    registerUndo('Plan de estudio limpiado', () => { appState.studyPlanner.plan = backup; renderStudyPlanner(); });
}

/* Estadísticas */
function computeStats() {
    const todayKey = getMadridDateKey(nowDate());
    const log = appState.studyStats.dailyLog || {};
    const sumDays = n => Array.from({ length: n }, (_, i) => log[dateKeyPlusFrom(todayKey, -i)] || 0)
        .reduce((a, b) => a + b, 0);
    let streak = 0;
    for (let i = 0; i < 365; i++) {
        if ((log[dateKeyPlusFrom(todayKey, -i)] || 0) > 0) streak++;
        else if (i > 0) break;
    }
    const doneTasks = appState.tasks.filter(t => t.done);
    const doneWeek = doneTasks.filter(t => t.completedAt && t.completedAt >= dateKeyPlusFrom(todayKey, -6)).length;
    const doneDeliveries = appState.deliveries.filter(d => d.done);
    const onTime = doneDeliveries.filter(d => d.completedAt && d.datetime && d.completedAt <= d.datetime.slice(0, 10)).length;
    const mastered = appState.flashcards.filter(c => c.mastered).length;
    const bySubject = {};
    appState.flashcards.forEach(c => {
        bySubject[c.subject] = bySubject[c.subject] || { total: 0, mastered: 0 };
        bySubject[c.subject].total++;
        if (c.mastered) bySubject[c.subject].mastered++;
    });
    const last14 = Array.from({ length: 14 }, (_, i) => {
        const key = dateKeyPlusFrom(todayKey, i - 13);
        return { key, mins: log[key] || 0 };
    });
    return {
        todayMins: log[todayKey] || 0, weekMins: sumDays(7), monthMins: sumDays(28),
        totalMins: appState.studyStats.totalMinutes || 0, streak,
        tasksDone: doneTasks.length, tasksTotal: appState.tasks.length, doneWeek,
        deliveriesDone: doneDeliveries.length, onTime,
        onTimePct: doneDeliveries.length ? Math.round(onTime / doneDeliveries.length * 100) : null,
        mastered, cardsTotal: appState.flashcards.length,
        masteryPct: appState.flashcards.length ? Math.round(mastered / appState.flashcards.length * 100) : 0,
        bySubject, last14,
        planDone: (appState.studyPlanner.plan || []).filter(s => s.done).length,
        planTotal: (appState.studyPlanner.plan || []).length
    };
}

function renderStatsPanel() {
    const box = document.getElementById('stats-panel-body');
    if (!box) return;
    const st = computeStats();
    const max = Math.max(30, ...st.last14.map(d => d.mins));
    const bars = st.last14.map(d => {
        const h = d.mins > 0 ? Math.max(6, Math.round(d.mins / max * 100)) : 0;
        const lbl = `${Number(d.key.slice(8))} ${['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'][Number(d.key.slice(5,7))-1]}`;
        return `<div class="stats-bar-col" title="${escapeHtml(formatDateEs(d.key))}: ${d.mins} min"><div class="stats-bar-fill" style="height:${h}%"></div><span>${lbl}</span></div>`;
    }).join('');
    const subjects = Object.entries(st.bySubject).sort((a, b) => b[1].total - a[1].total).slice(0, 6)
        .map(([name, v]) => {
            const pct = v.total ? Math.round(v.mastered / v.total * 100) : 0;
            return `<div class="stats-subject"><span>${escapeHtml(name)}</span><div class="stats-progress"><div style="width:${pct}%"></div></div><strong>${v.mastered}/${v.total}</strong></div>`;
        }).join('') || '<p class="mono-muted">Sin flashcards todavía.</p>';
    box.innerHTML = `
        <div class="stats-grid-4">
            <div class="stat-box"><div class="stat-val">🔥 ${st.streak} ${st.streak === 1 ? 'día' : 'días'}</div><div class="stat-lbl">Racha</div></div>
            <div class="stat-box"><div class="stat-val">${st.weekMins}m</div><div class="stat-lbl">Foco 7 días</div></div>
            <div class="stat-box"><div class="stat-val">${st.monthMins}m</div><div class="stat-lbl">Foco 28 días</div></div>
            <div class="stat-box"><div class="stat-val">${(st.totalMins / 60).toFixed(1).replace('.', ',')} h</div><div class="stat-lbl">Foco total</div></div>
            <div class="stat-box"><div class="stat-val">${st.tasksDone}/${st.tasksTotal}</div><div class="stat-lbl">Tareas hechas</div></div>
            <div class="stat-box"><div class="stat-val">${st.doneWeek}</div><div class="stat-lbl">Tareas esta semana</div></div>
            <div class="stat-box"><div class="stat-val">${st.onTimePct === null ? '—' : st.onTimePct + '%'}</div><div class="stat-lbl">Entregas a tiempo</div></div>
            <div class="stat-box"><div class="stat-val">${st.masteryPct}%</div><div class="stat-lbl">Tarjetas dominadas</div></div>
        </div>
        <h3 class="tb-subtitle">Minutos de foco, últimos 14 días</h3>
        <div class="stats-bars">${bars}</div>
        <h3 class="tb-subtitle">Dominio de flashcards por asignatura</h3>
        ${subjects}
        ${st.planTotal ? `<p class="mono-muted">Plan de estudio: ${st.planDone}/${st.planTotal} sesiones hechas.</p>` : ''}`;
    renderFocusCurrentTask();
}

function renderFocusCurrentTask() {
    const box = document.getElementById('focus-current-task');
    if (!box) return;
    const todayKey = getMadridDateKey(nowDate());
    const session = (appState.studyPlanner.plan || []).find(s => s.date === todayKey && !s.done);
    const task = appState.tasks.find(t => !t.done && t.date && t.date <= todayKey)
        || appState.tasks.find(t => !t.done && t.priority === 'high');
    if (session) {
        box.innerHTML = `🎯 Siguiente sesión del plan: <strong>${escapeHtml(session.subject)}</strong> (${session.mins} min)
            <button type="button" class="btn-cyan btn-sm" onclick="startPlannerSession('${session.id}')">🍅 Empezar</button>`;
    } else if (task) {
        box.innerHTML = `🎯 Tarea en foco: <strong>${escapeHtml(task.text)}</strong>`;
    } else {
        box.innerHTML = '🎯 Sin tarea en foco. Genera un plan en Academia o captura una tarea.';
    }
}

/* Accesos rápidos y favoritos de utilidades */
function toggleFavoriteUtility(index) {
    const u = UTILITY_CATALOG[index];
    if (!u) return;
    const favs = appState.favoriteUtilities || (appState.favoriteUtilities = []);
    const pos = favs.indexOf(u.name);
    if (pos >= 0) favs.splice(pos, 1); else favs.unshift(u.name);
    saveState();
    renderUtilityCatalog(true);
    renderQuickAccess();
    showToast(pos >= 0 ? `«${u.name}» quitada de favoritos` : `⭐ «${u.name}» fijada en accesos rápidos`, 'success');
}

function renderQuickAccess() {
    const box = document.getElementById('quick-access-body');
    if (!box) return;
    const favs = (appState.favoriteUtilities || [])
        .map(name => UTILITY_CATALOG.findIndex(u => u.name === name)).filter(i => i >= 0);
    const todayKey = getMadridDateKey(nowDate());
    const dueCards = appState.flashcards.filter(c => flashcardDueToday(c, todayKey)).length;
    const planToday = (appState.studyPlanner.plan || []).filter(s => s.date === todayKey && !s.done).length;
    box.innerHTML = `<div class="quick-access-row">
        <button type="button" class="quick-access-btn" onclick="switchWorkspace('devlab');setToolboxTab('more')">🔌 Puertos y cheatsheets (acceso fijo)</button>
        ${favs.map(i => `<button type="button" class="quick-access-btn quick-access-fav" onclick="openUtility(${i})">⭐ ${escapeHtml(UTILITY_CATALOG[i].name)}</button>`).join('')}
    </div>${favs.length ? '' : '<p class="mono-muted">Sin favoritas todavía: en Dev &amp; Lab pulsa ⭐ junto a una utilidad para fijarla aquí, además del acceso fijo.</p>'}`;
}

/* Importar horario desde texto/CSV */
let pendingScheduleImport = [];
function parseScheduleText(text) {
    const dayNames = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 };
    const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const validTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
    const pad = t => { const [h, m] = t.split(':'); return `${h.padStart(2, '0')}:${m}`; };
    const out = [];
    const errors = [];
    String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach((line, idx) => {
        if (/^(dia|día)\b/i.test(line) && /hora|inicio/i.test(line)) return; // cabecera CSV
        let day, start, end, subject, room = '';
        if (/[;,\t]/.test(line)) {
            const parts = line.split(/[;,\t]/).map(x => x.trim());
            if (parts.length < 4) { errors.push(idx + 1); return; }
            [day, start, end, subject, room = ''] = parts;
            day = /^\d$/.test(day) ? Number(day) : dayNames[norm(day)];
        } else {
            const m = /^(\S+)\s+(\d{1,2}:\d{2})\s*[-–a]\s*(\d{1,2}:\d{2})\s+(.+)$/i.exec(line);
            if (!m) { errors.push(idx + 1); return; }
            day = dayNames[norm(m[1])]; start = m[2]; end = m[3];
            const rest = m[4].trim();
            const roomMatch = /\s+(aula|lab(?:oratorio)?|sala)\s+(.+)$/i.exec(rest);
            if (roomMatch) {
                subject = rest.slice(0, roomMatch.index).trim();
                room = `${roomMatch[1]} ${roomMatch[2]}`.trim();
            } else subject = rest;
        }
        start = pad(String(start || '')); end = pad(String(end || ''));
        if (!Number.isInteger(day) || day < 0 || day > 6 || !validTime(start) || !validTime(end) ||
            parseMinutes(end) <= parseMinutes(start) || !subject) {
            errors.push(idx + 1);
            return;
        }
        out.push({ id: generateId('sch'), day, start, end, subject: String(subject).trim(), room: String(room || '').trim() });
    });
    return { classes: out, errors };
}

function previewScheduleImport() {
    const text = document.getElementById('schedule-import-text')?.value || '';
    const box = document.getElementById('schedule-import-preview');
    const { classes, errors } = parseScheduleText(text);
    pendingScheduleImport = classes;
    if (!box) return;
    if (!classes.length) {
        box.textContent = '⚠️ No se ha reconocido ninguna clase. Formato: «Lunes 08:10-10:00 Programación» o CSV con ;';
        return;
    }
    const sorted = [...classes].sort((a, b) => a.day - b.day || parseMinutes(a.start) - parseMinutes(b.start));
    box.innerHTML = `<strong>${classes.length} clase(s) reconocidas</strong>${errors.length ? ` · líneas con error: ${errors.join(', ')}` : ''}<br>` +
        sorted.map(c => `${DAYS_MAP[c.day]} ${c.start}-${c.end} · ${escapeHtml(c.subject)}${c.room ? ` (${escapeHtml(c.room)})` : ''}`).join('<br>');
}

function applyScheduleImport(mode) {
    if (!pendingScheduleImport.length) previewScheduleImport();
    if (!pendingScheduleImport.length) return showToast('Primero pega un horario válido y pulsa Vista previa', 'error');
    const previous = appState.schedule;
    appState.schedule = mode === 'append'
        ? [...previous, ...pendingScheduleImport.map(c => ({ ...c, id: generateId('sch') }))]
        : pendingScheduleImport;
    const count = pendingScheduleImport.length;
    pendingScheduleImport = [];
    saveState();
    renderScheduleEditorList();
    renderScheduleWidget();
    renderTodayPanel();
    showToast(`Horario ${mode === 'append' ? 'ampliado' : 'importado'}: ${count} clase(s)`, 'success');
    registerUndo('Importación de horario deshecha', () => {
        appState.schedule = previous;
        renderScheduleEditorList();
        renderScheduleWidget();
        renderTodayPanel();
    });
}

/* Exportar e imprimir notas */
function downloadTextFile(filename, text, type = 'text/markdown;charset=utf-8') {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportAllNotesMarkdown() {
    const labels = { general: 'General', comandos: 'Comandos', clases: 'Clases' };
    const md = ['# DevWorkspace · Notas', '', `Exportado el ${formatMadridDateTime(nowDate())}`, '']
        .concat(Object.entries(labels).flatMap(([key, label]) => [`## ${label}`, '', appState.notes[key] || '', '']))
        .concat(appState.stickyNote ? ['## Nota rápida', '', appState.stickyNote, ''] : [])
        .join('\n');
    downloadTextFile(`devworkspace-notas-${getMadridDateKey(nowDate())}.md`, md);
    showToast('Todas tus notas descargadas en Markdown', 'success');
}
function printNotes() {
    const labels = { general: 'General', comandos: 'Comandos', clases: 'Clases' };
    const body = Object.entries(labels)
        .map(([key, label]) => `<h2>${label}</h2>${markdownToSafeHtml(appState.notes[key] || '')}`).join('<hr>');
    const win = window.open('', '_blank');
    if (!win) return showToast('El navegador ha bloqueado la ventana de impresión', 'error');
    win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Notas DevWorkspace</title>
        <style>body{font-family:system-ui,sans-serif;max-width:800px;margin:40px auto;padding:0 20px;color:#111;line-height:1.55}
        pre{background:#f1f5f9;padding:12px;border-radius:8px;overflow:auto}code{font-family:ui-monospace,monospace}
        blockquote{border-left:4px solid #94a3b8;margin-left:0;padding-left:14px;color:#334155}</style></head>
        <body><h1>DevWorkspace · Notas</h1><p>${escapeHtml(formatMadridDateTime(nowDate()))}</p>${body}</body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
}

/* Utilidades nuevas */
function tbMarkdownToHtml() {
    const input = document.getElementById('tb-json-input');
    const status = document.getElementById('tb-json-status');
    if (!input?.value.trim()) { status.textContent = '⚠️ Pega Markdown primero.'; return; }
    input.value = markdownToSafeHtml(input.value);
    status.textContent = '✅ Markdown convertido a HTML seguro (sin scripts ni HTML crudo).';
}

function cronFieldValues(field, min, max) {
    const values = new Set();
    for (const part of String(field).split(',')) {
        const [range, stepRaw] = part.split('/');
        const step = stepRaw === undefined ? 1 : Number(stepRaw);
        if (!Number.isInteger(step) || step < 1) return null;
        let lo, hi;
        if (range === '*') { lo = min; hi = max; }
        else if (/^\d+$/.test(range)) { lo = hi = Number(range); }
        else {
            const m = /^(\d+)-(\d+)$/.exec(range);
            if (!m) return null;
            lo = Number(m[1]); hi = Number(m[2]);
        }
        if (lo < min || hi > max || lo > hi) return null;
        for (let v = lo; v <= hi; v += step) values.add(v);
    }
    return values;
}
function nextCronRuns(expr, count = 5, fromMs = nowMs()) {
    const parts = String(expr || '').trim().split(/\s+/);
    if (parts.length !== 5) return null;
    const mins = cronFieldValues(parts[0], 0, 59);
    const hours = cronFieldValues(parts[1], 0, 23);
    const dom = cronFieldValues(parts[2], 1, 31);
    const months = cronFieldValues(parts[3], 1, 12);
    const dowRaw = cronFieldValues(parts[4], 0, 7);
    if (!mins || !hours || !dom || !months || !dowRaw) return null;
    const dow = new Set([...dowRaw].map(v => v === 7 ? 0 : v));
    const domRestricted = parts[2] !== '*';
    const dowRestricted = parts[4] !== '*';
    const runs = [];
    // Recorre minutos en hora de pared de Madrid usando el reloj Madrid.
    let cursor = Math.floor(fromMs / 60000) * 60000 + 60000;
    for (let i = 0; i < 527040 && runs.length < count; i++, cursor += 60000) {
        const d = new Date(cursor);
        const clock = getMadridClock(d);
        const key = getMadridDateKey(d);
        const [, month, day] = key.split('-').map(Number);
        const minute = clock.minutes % 60;
        const hour = Math.floor(clock.minutes / 60);
        if (!mins.has(minute) || !hours.has(hour) || !months.has(month)) continue;
        const domOk = dom.has(day);
        const dowOk = dow.has(clock.day);
        const dayOk = domRestricted && dowRestricted ? (domOk || dowOk) : (domOk && dowOk);
        if (dayOk) runs.push(cursor);
    }
    return runs;
}
function cronNextRuns() {
    const expr = document.getElementById('cron-expr-input')?.value || '';
    const out = document.getElementById('cron-next-output');
    const runs = nextCronRuns(expr, 5);
    if (!runs || !runs.length) {
        out.textContent = '⚠️ Expresión cron inválida o sin ejecuciones en el próximo año. Formato: minuto hora día mes día-semana.';
        return;
    }
    out.textContent = runs.map(ms => `• ${formatMadridDateTime(new Date(ms))}`).join('\n');
}

const COMMON_PORTS = [
    [20, 'FTP datos', 'TCP'], [21, 'FTP control', 'TCP'], [22, 'SSH / SFTP', 'TCP'],
    [23, 'Telnet (inseguro)', 'TCP'], [25, 'SMTP correo saliente', 'TCP'], [53, 'DNS', 'TCP/UDP'],
    [67, 'DHCP servidor', 'UDP'], [68, 'DHCP cliente', 'UDP'], [69, 'TFTP', 'UDP'],
    [80, 'HTTP web', 'TCP'], [110, 'POP3 correo', 'TCP'], [123, 'NTP hora', 'UDP'],
    [143, 'IMAP correo', 'TCP'], [161, 'SNMP', 'UDP'], [389, 'LDAP', 'TCP/UDP'],
    [443, 'HTTPS web segura', 'TCP'], [445, 'SMB archivos Windows', 'TCP'],
    [465, 'SMTPS', 'TCP'], [514, 'Syslog', 'UDP'], [587, 'SMTP envío', 'TCP'],
    [636, 'LDAPS', 'TCP'], [993, 'IMAPS', 'TCP'], [995, 'POP3S', 'TCP'],
    [1194, 'OpenVPN', 'UDP/TCP'], [1433, 'SQL Server', 'TCP'], [1521, 'Oracle DB', 'TCP'],
    [1883, 'MQTT', 'TCP'], [2049, 'NFS', 'TCP/UDP'], [2181, 'Zookeeper', 'TCP'],
    [3000, 'Dev web (React/Node)', 'TCP'], [3306, 'MySQL / MariaDB', 'TCP'],
    [3389, 'RDP escritorio remoto', 'TCP'], [4200, 'Angular dev', 'TCP'],
    [5000, 'Flask / dev', 'TCP'], [5173, 'Vite dev', 'TCP'], [5432, 'PostgreSQL', 'TCP'],
    [5900, 'VNC', 'TCP'], [6379, 'Redis', 'TCP'], [8000, 'Django / dev', 'TCP'],
    [8080, 'HTTP alternativo / Tomcat', 'TCP'], [8443, 'HTTPS alternativo', 'TCP'],
    [9000, 'SonarQube / PHP-FPM', 'TCP'], [9090, 'Prometheus / Cockpit', 'TCP'],
    [9200, 'Elasticsearch', 'TCP'], [11211, 'Memcached', 'TCP'], [15672, 'RabbitMQ panel', 'TCP'],
    [25565, 'Minecraft Java', 'TCP'], [27017, 'MongoDB', 'TCP'], [51820, 'WireGuard', 'UDP']
];
function renderPortsTable(query = '') {
    const box = document.getElementById('ports-table');
    if (!box) return;
    const q = normalizeSearchText(query);
    const rows = COMMON_PORTS.filter(([port, name, proto]) =>
        !q || normalizeSearchText(`${port} ${name} ${proto}`).includes(q));
    box.innerHTML = rows.length
        ? `<table class="sch-table"><thead><tr><th>Puerto</th><th>Servicio</th><th>Protocolo</th><th></th></tr></thead><tbody>${
            rows.map(([port, name, proto]) => `<tr><td><strong>${port}</strong></td><td>${escapeHtml(name)}</td><td>${proto}</td>
            <td><button type="button" class="btn-icon" onclick="copyTextToClipboard('${port}')" aria-label="Copiar puerto ${port}">📋</button></td></tr>`).join('')
        }</tbody></table>`
        : '<p class="mono-muted">Ningún puerto coincide con esa búsqueda.</p>';
}

const CHEATSHEETS = {
    git: `# Git rápido
git status · git add . · git commit -m "mensaje"
git pull · git push · git log --oneline -10
git switch -c rama · git switch main · git merge rama
git stash · git stash pop · git diff · git diff --staged
git restore archivo · git restore --staged archivo
git remote -v · git clone URL
# Deshacer el último commit conservando cambios:
git reset --soft HEAD~1`,
    sql: `-- SQL rápido
SELECT columnas FROM tabla WHERE condición ORDER BY col LIMIT 10;
SELECT a.nombre, COUNT(*) FROM alumnos a
  JOIN matriculas m ON m.alumno_id = a.id
  GROUP BY a.nombre HAVING COUNT(*) > 1;
INSERT INTO tabla (col1, col2) VALUES ('x', 2);
UPDATE tabla SET col = 1 WHERE id = 3;
DELETE FROM tabla WHERE id = 3;
CREATE TABLE t (id INT PRIMARY KEY, nombre VARCHAR(80) NOT NULL);
-- % cualquier texto · _ un carácter · IS NULL · IN (1,2) · BETWEEN`,
    linux: `# Linux rápido
pwd · ls -la · cd carpeta · mkdir -p a/b · cp -r · mv · rm -i
cat · less · head -20 · tail -f log · grep -rn "texto" .
find . -name "*.log" · du -sh * · df -h · free -h
ps aux · top · kill PID · systemctl status servicio
chmod 755 script.sh · chown usuario:grupo archivo
tar -czf copia.tgz carpeta · tar -xzf copia.tgz
ssh usuario@host · scp archivo usuario@host:/ruta
ip a · ss -tulpn · ping · curl -I https://…`,
    regex: `# Regex rápido
. cualquier carácter · \\d dígito · \\w [A-Za-z0-9_] · \\s espacio
^ inicio · $ fin · \\b borde de palabra
* 0+ · + 1+ · ? 0/1 · {n,m} entre n y m
[abc] uno de · [^abc] ninguno · (grupo) captura · a|b alternativa
Email simple: ^[\\w.+-]+@[\\w-]+\\.[\\w.]+$
IP: \\b\\d{1,3}(\\.\\d{1,3}){3}\\b
Fecha: \\d{4}-\\d{2}-\\d{2} · Hora: [01]\\d:[0-5]\\d`,
    docker: `# Docker rápido
docker ps · docker ps -a · docker images
docker build -t miapp . · docker run -d -p 8080:80 miapp
docker logs -f contenedor · docker exec -it contenedor sh
docker stop/rm contenedor · docker rmi imagen
docker compose up -d · docker compose down · docker compose logs -f
docker volume ls · docker network ls · docker system df`
};
function renderCheatsheet() {
    const kind = document.getElementById('cheatsheet-kind')?.value || 'git';
    const out = document.getElementById('cheatsheet-output');
    if (out) out.textContent = CHEATSHEETS[kind] || '';
}

function calculateBandwidth() {
    const size = Number(document.getElementById('bw-size')?.value);
    const unit = document.getElementById('bw-size-unit')?.value || 'MB';
    const mbps = Number(document.getElementById('bw-speed')?.value);
    const out = document.getElementById('bw-output');
    const factors = { KB: 1e3, MB: 1e6, GB: 1e9, MiB: 1048576, GiB: 1073741824 };
    if (!Number.isFinite(size) || size < 0 || !Number.isFinite(mbps) || mbps <= 0) {
        out.textContent = '⚠️ Escribe un tamaño válido y una velocidad mayor que 0 Mbps.';
        return;
    }
    const bytes = size * (factors[unit] || 1e6);
    const seconds = bytes * 8 / (mbps * 1e6);
    const fmtTime = s => s < 60 ? `${fmtEs(s, 1)} segundos`
        : s < 3600 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`
        : `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`;
    out.textContent = `${size} ${unit} a ${mbps} Mbps (${fmtEs(mbps / 8, 2)} MB/s teóricos)\n` +
        `Tiempo ideal: ${fmtTime(seconds)} (${fmtEs(seconds, 1)} s)\n` +
        `Con un 85% de eficiencia real: ${fmtTime(seconds / 0.85)}`;
}

function generateTestData(kind) {
    const names = ['Marcos', 'Elena', 'Carlos', 'Lucía', 'Javier', 'Sofía', 'Diego', 'Carmen', 'Pablo', 'Nora'];
    const subjects = ['Programación', 'Bases de Datos', 'Redes', 'Sistemas', 'Lenguaje de Marcas'];
    const rows = names.map((name, i) => ({
        id: i + 1, nombre: name, email: `${normalizeSearchText(name)}${i + 1}@ejemplo.local`,
        asignatura: subjects[i % subjects.length], nota: Number((4 + ((i * 37) % 61) / 10).toFixed(1))
    }));
    const out = document.getElementById('tb-gen-output');
    if (kind === 'sql') {
        const esc = v => typeof v === 'number' ? v : `'${String(v).replace(/'/g, "''")}'`;
        out.value = `CREATE TABLE alumnos (\n  id INT PRIMARY KEY,\n  nombre VARCHAR(60),\n  email VARCHAR(120),\n  asignatura VARCHAR(80),\n  nota DECIMAL(3,1)\n);\n\n` +
            rows.map(r => `INSERT INTO alumnos (id, nombre, email, asignatura, nota) VALUES (${r.id}, ${esc(r.nombre)}, ${esc(r.email)}, ${esc(r.asignatura)}, ${r.nota});`).join('\n');
    } else {
        out.value = JSON.stringify(rows, null, 2);
    }
    showToast(`Datos de prueba ${kind.toUpperCase()} generados (ficticios)`, 'success');
}

function generateTechLorem() {
    const phrases = [
        'El servidor responde con una latencia mínima y el cliente renderiza la interfaz sin bloquear el hilo principal.',
        'La base de datos indexa las consultas frecuentes y el pool de conexiones reutiliza sesiones abiertas.',
        'El despliegue automatizado ejecuta los tests, construye la imagen y publica la nueva versión.',
        'La red segmenta el tráfico por VLAN y el cortafuegos filtra los puertos que no se usan.',
        'El algoritmo ordena los datos en memoria y la caché evita repetir el cálculo más caro.'
    ];
    const out = document.getElementById('tb-gen-output');
    out.value = [0, 1, 2].map(i => phrases.slice(i).concat(phrases.slice(0, i)).join(' ')).join('\n\n');
}

function generateLicense() {
    const name = document.getElementById('readme-name')?.value.trim() || 'Marcos Girol Morillo';
    const year = getMadridDateKey(nowDate()).slice(0, 4);
    document.getElementById('gitignore-output').value =
`MIT License

Copyright (c) ${year} ${name}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;
    showToast('Licencia MIT generada', 'success');
}

/* Studio: guardar el editor activo como fragmento */
function saveStudioSnippet() {
    const tab = currentStudioEditorTab;
    if (!['html', 'css', 'js'].includes(tab)) return showToast('Abre HTML, CSS o JavaScript para guardar un fragmento', 'info');
    const code = document.getElementById(`code-${tab}`)?.value || '';
    if (!code.trim()) return showToast('El editor está vacío', 'error');
    const title = `${document.getElementById('studio-project-title')?.value.trim() || 'Studio'} · ${tab.toUpperCase()}`;
    appState.customSnippets.unshift({ id: generateId('snip'), title, cat: 'Studio', cmd: code });
    saveState();
    dirtyWorkspaces.add('devlab');
    showToast(`Fragmento «${title}» guardado en Dev & Lab`, 'success');
}


/* --------------------------------------------------------------------------
   RENDERIZADO GLOBAL E INICIALIZACIÓN
   -------------------------------------------------------------------------- */
const ALL_WORKSPACES = ['cockpit', 'studio', 'academy', 'devlab', 'fonts'];
let dirtyWorkspaces = new Set(ALL_WORKSPACES);

// Pinta solo las tarjetas de un workspace. renderAll marca todos como
// pendientes y pinta el visible; al cambiar de pestaña se pinta el suyo.
function renderWorkspace(wsName) {
    dirtyWorkspaces.delete(wsName);
    if (wsName === 'cockpit') {
        renderTodayPanel();
        renderScheduleWidget();
        renderDeliveries();
        renderTasks();
        renderPomodoroTaskSelect();
        updateStudyStats();
        renderStatsPanel();
        renderQuickAccess();
        setNotesTab(currentNotesTab);
        const stickyEl = document.getElementById('sticky-note-input');
        if (stickyEl && document.activeElement !== stickyEl) {
            stickyEl.value = appState.stickyNote || '';
        }
    } else if (wsName === 'studio') {
        syncStudioInputsFromState();
        renderStudioSavedProjects();
        renderStudioConsole();
    } else if (wsName === 'academy') {
        renderKanban();
        renderGrades();
        renderFlashcards();
        renderBugLogs();
        renderDoubts();
        renderTeamProjects();
        renderStudyPlanner();
    } else if (wsName === 'devlab') {
        renderUtilityCatalog();
        renderServers();
        renderInfraChangelog();
        renderSnippets();
        renderBookmarks();
        updateChmodCalc();
        explainCronExpr();
        renderPortsTable(document.getElementById('ports-search')?.value || '');
        renderCheatsheet();
    } else if (wsName === 'fonts') {
        renderThemeGallery();
    }
    // Tema y apariencia generales van en renderAll.
}

function syncStudioInputsFromState() {
    const titleEl = document.getElementById('studio-project-title');
    const htmlEl = document.getElementById('code-html');
    const cssEl = document.getElementById('code-css');
    const jsEl = document.getElementById('code-js');
    if (titleEl && document.activeElement !== titleEl) titleEl.value = appState.studioCurrent.title || 'Mi Proyecto Web';
    if (htmlEl && document.activeElement !== htmlEl) htmlEl.value = appState.studioCurrent.html || '';
    if (cssEl && document.activeElement !== cssEl) cssEl.value = appState.studioCurrent.css || '';
    if (jsEl && document.activeElement !== jsEl) jsEl.value = appState.studioCurrent.js || '';
}

function renderAll() {
    applyTheme(appState.theme, { save: false });
    applyDensityMode();
    applyAllAppearance();
    // Aunque Studio esté oculto: markStudioClean() lee estos inputs al
    // arrancar y no debe encontrárselos vacíos.
    syncStudioInputsFromState();
    dirtyWorkspaces = new Set(ALL_WORKSPACES);
    renderWorkspace(appState.activeWorkspace || 'cockpit');
    fetchLocalWeather();
    switchWorkspace(appState.activeWorkspace || 'cockpit');
}

let lastOnlineState = null;

function updateConnectionStatus() {
    const badge = document.getElementById('connection-status');
    if (!badge) return;
    const online = navigator.onLine;
    badge.textContent = online ? '🟢 En línea' : '🟡 Sin conexión';
    badge.classList.toggle('connection-online', online);
    badge.classList.toggle('connection-offline', !online);
    // Aviso claro al perder/recuperar conexión (no en la carga si hay red):
    // sin conexión la app sigue con los datos guardados en el dispositivo.
    if (lastOnlineState !== online) {
        if (!online) showToast('Sin conexión. Sigues trabajando con tus datos guardados en este dispositivo.', 'info');
        else if (lastOnlineState === false) showToast('Conexión recuperada.', 'success');
        lastOnlineState = online;
    }
    if (online && currentCloudUser && pendingCloudUpload) {
        pushCloudState(currentCloudUser.uid);
    } else if (!online && currentCloudUser) {
        updateSyncStatus('ok');
    }
}

/* --------------------------------------------------------------------------
   EVENT LISTENERS GLOBALES
   -------------------------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {
    loadLocalState();
    renderAll();
    markStudioClean();
    updateNotificationButton();
    initModalFocus();
    initKanbanDragAndDrop();
    initKanbanTouchDrag();
    setTimeout(maybeRemindBackup, 1500);
    window.addEventListener('beforeunload', flushPendingSave);
    window.addEventListener('pagehide', flushPendingSave);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flushPendingSave();
    });

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' })
            .then(reg => {
                if (reg.waiting) {
                    waitingServiceWorker = reg.waiting;
                    document.getElementById('sw-update-banner')?.classList.remove('is-hidden');
                }
                reg.addEventListener('updatefound', () => {
                    const newWorker = reg.installing;
                    if (!newWorker) return;
                    newWorker.addEventListener('statechange', () => {
                        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                            waitingServiceWorker = newWorker;
                            document.getElementById('sw-update-banner')?.classList.remove('is-hidden');
                        }
                    });
                });
            })
            .catch(() => {});

        // Solo recargar si ya había un SW controlando la página: en la
        // primera instalación controllerchange no debe recargar.
        const hadController = Boolean(navigator.serviceWorker.controller);
        let refreshing = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (!hadController || refreshing) return;
            refreshing = true;
            window.location.reload();
        });
    }

    syncRealTimeNetwork();
    setInterval(syncRealTimeNetwork, 10 * 60 * 1000);
    // Durante el scroll se pausan animaciones y hover (ver CSS .is-scrolling)
    let scrollIdleTimer = null;
    window.addEventListener('scroll', () => {
        if (!document.body.classList.contains('is-scrolling')) document.body.classList.add('is-scrolling');
        clearTimeout(scrollIdleTimer);
        scrollIdleTimer = setTimeout(() => document.body.classList.remove('is-scrolling'), 140);
    }, { passive: true });
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') syncRealTimeNetwork();
    });
    window.addEventListener('online', syncRealTimeNetwork);
    let lastScheduleMinute = -1;
    let lastClassKey = '';
    let tickNodes = null;
    const setText = (els, txt) => els.forEach(el => { if (el.textContent !== txt) el.textContent = txt; });
    setInterval(() => {
        if (document.hidden) return; // sin trabajo en pestaña oculta
        updateClockDisplay();
        // Cuenta atrás: nodos cacheados, solo texto si cambia.
        if (!tickNodes || !tickNodes.remaining[0]?.isConnected) {
            tickNodes = {
                remaining: [...document.querySelectorAll('[data-class-remaining]')],
                until: [...document.querySelectorAll('[data-class-until-next]')],
                progress: [...document.querySelectorAll('[data-class-progress]')],
                pct: [...document.querySelectorAll('[data-class-pct]')]
            };
        }
        const clock = getMadridClock(nowDate());
        const status = getClassStatus(appState.schedule, clock);
        const classKey = `${status.active?.id || ''}|${status.next?.id || ''}|${clock.day}`;
        setText(tickNodes.remaining, formatCountdown(status.remainingSec));
        setText(tickNodes.until, formatCountdown(status.untilNextSec));
        tickNodes.progress.forEach(el => {
            el.style.width = '100%';
            el.style.transform = `scaleX(${Math.max(0, Math.min(1, status.pct / 100))})`;
        });
        setText(tickNodes.pct, `${Math.round(status.pct)}%`);
        const minute = Math.floor((nowMs()) / 60000);
        if (minute !== lastScheduleMinute || classKey !== lastClassKey) {
            lastScheduleMinute = minute;
            lastClassKey = classKey;
            renderScheduleWidget();
            if (classKey) renderTodayPanel();
            tickNodes = null;
            checkDueDeliveryNotifications();
        }
    }, 1000);

    /* Listeners en vivo de Scratchpad & Sticky */
    document.getElementById('scratchpad')?.addEventListener('input', e => {
        appState.notes[currentNotesTab] = e.target.value;
        updateScratchpadMetrics();
        saveStateSoon();
    });

    document.getElementById('sticky-note-input')?.addEventListener('input', e => {
        appState.stickyNote = e.target.value;
        saveStateSoon();
    });

    /* Listeners en vivo de Live Code Studio */
    const scheduleStudioAutoRun = createDebouncer(() => {
        if (document.getElementById('studio-autorun')?.checked) {
            runStudioPreview();
        }
    }, 350);

    ['code-html', 'code-css', 'code-js', 'studio-project-title'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', () => {
            syncStudioStateFromInputs();
            updateStudioEditorMetrics();
            saveStateSoon();
            scheduleStudioAutoRun();
        });
    });

    /* Soporte de tecla Tab en editores de código */
    ['code-html', 'code-css', 'code-js'].forEach(id => {
        document.getElementById(id)?.addEventListener('keydown', e => {
            if (e.key === 'Tab') {
                e.preventDefault();
                const el = e.target;
                const start = el.selectionStart;
                const end = el.selectionEnd;
                el.value = el.value.substring(0, start) + '  ' + el.value.substring(end);
                el.selectionStart = el.selectionEnd = start + 2;
                syncStudioStateFromInputs();
                saveStateSoon();
            }
        });
    });

    /* Mensajes de consola desde el iframe del Studio */
    window.addEventListener('message', event => {
        const iframe = document.getElementById('studio-preview-iframe');
        if (!iframe || event.source !== iframe.contentWindow) return;
        if (event.origin !== STUDIO_IFRAME_ORIGIN && event.origin !== window.location.origin) return;
        if (event.data && event.data.source === 'devworkspace-studio') {
            const level = ['log', 'warn', 'error'].includes(event.data.level) ? event.data.level : 'log';
            const time = formatMadridTime(nowDate());
            const msg = String(event.data.msg ?? '').slice(0, 2000);
            studioConsoleLogs.push({ level, msg, time });
            if (studioConsoleLogs.length > 200) studioConsoleLogs.splice(0, studioConsoleLogs.length - 200);
            renderStudioConsole();
        }
    });

    /* Selector de tema */
    document.getElementById('theme-select')?.addEventListener('change', e => applyTheme(e.target.value));

    /* Atajos de teclado globales */
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            if (document.body.classList.contains('zen-mode-active')) {
                toggleZenMode();
                return;
            }
            if (document.getElementById('studio-workbench')?.classList.contains('studio-fullscreen')) {
                toggleStudioFullscreen();
                return;
            }
            closeAllOpenModals();
            return;
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            openGlobalSearch();
            return;
        }
        const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) ||
            document.activeElement?.isContentEditable;
        if (typing) return;
        const altKey = e.altKey && !e.ctrlKey && !e.metaKey;
        if (altKey && (e.code === 'KeyN' || e.key.toLowerCase() === 'n')) {
            e.preventDefault();
            switchWorkspace('cockpit');
            document.getElementById('task-text')?.focus();
        } else if (altKey && (e.code === 'KeyC' || e.key.toLowerCase() === 'c')) {
            e.preventDefault();
            openQuickCapture();
        } else if (altKey && (e.code === 'KeyP' || e.key.toLowerCase() === 'p')) {
            e.preventDefault();
            if (pomoInterval) togglePomodoroPause();
            else startCustomPomodoro('focus');
        } else if (altKey && (e.code === 'KeyU' || e.key.toLowerCase() === 'u')) {
            e.preventDefault();
            switchWorkspace('devlab');
            document.getElementById('tb-utility-search')?.focus();
        } else if (altKey && (e.code === 'KeyZ' || e.key.toLowerCase() === 'z')) {
            e.preventDefault();
            toggleZenMode();
        } else if (altKey && ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].includes(e.code)) {
            e.preventDefault();
            const map = { Digit1: 'cockpit', Digit2: 'studio', Digit3: 'academy', Digit4: 'devlab', Digit5: 'fonts' };
            switchWorkspace(map[e.code]);
        } else if (e.key === '?' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
            openShortcutsModal();
        }
    });

    window.addEventListener('online', updateConnectionStatus);
    window.addEventListener('offline', updateConnectionStatus);
    updateConnectionStatus();

    initFirebaseIfConfigured();
});

/* Exponer API pública para manejadores inline del HTML */
Object.assign(window, {
    switchWorkspace,
    applyWorkspacePreset,
    toggleZenMode,
    togglePresentationMode,
    toggleDensityMode,
    toggleWeatherWidget,
    generateDailySummaryModal,
    closeDailySummaryModal,
    openGlobalSearch,
    openQuickCapture,
    closeQuickCapture,
    setQuickCaptureKind,
    submitQuickCapture,
    renderTodayPanel,
    renderThemeGallery,
    applyTheme,
    closeGlobalSearch,
    filterGlobalSearch,
    scheduleGlobalSearch,
    goToSearchResult,
    selectSearchResult,
    handleGlobalSearchKeydown,
    openShortcutsModal,
    closeShortcutsModal,
    openSnapshotsModal,
    closeSnapshotsModal,
    createManualSnapshot,
    restoreSnapshot,
    deleteSnapshot,
    syncRealTimeNetwork,
    toggleScheduleViewMode,
    openScheduleModal,
    closeScheduleModal,
    addScheduleClass,
    deleteScheduleClass,
    editScheduleClass,
    clearSchedule,
    exportScheduleJson,
    importScheduleJson,
    toggleForm,
    cancelDeliveryForm,
    enableDeadlineNotifications,
    setDeliveriesFilter,
    addDelivery,
    toggleDeliveryDone,
    deleteDelivery,
    editDeliveryPrompt,
    exportTasksMarkdown,
    setTaskFilter,
    setTaskBlockFilter,
    setTaskSort,
    addTask,
    toggleTaskDone,
    deleteTask,
    editTaskPrompt,
    addTaskSubtask,
    toggleTaskSubtask,
    deleteTaskSubtask,
    setPomodoroLinkedTask,
    startCustomPomodoro,
    stopPomodoro,
    togglePomodoroPause,
    toggleNoiseGenerator,
    handleAudioTypeChange,
    updateAudioVolume,
    toggleScratchpadPreview,
    toggleScratchpadFind,
    openNoteHistoryModal,
    closeNoteHistoryModal,
    saveNoteRevisionManual,
    restoreNoteRevision,
    setNotesTab,
    wrapScratchpadSelection,
    insertNoteTemplate,
    insertNoteTimestamp,
    insertNoteCodeBlock,
    toolCopy,
    toolDownload,
    replaceInScratchpad,
    copyStickyNote,
    clearStickyNote,
    loadStudioTemplate,
    injectStudioCdn,
    applyFontToStudioPreview,
    runStudioPreview,
    formatStudioCode,
    saveStudioProject,
    exportStudioSingleHtml,
    importStudioHtmlFile,
    toggleStudioFullscreen,
    switchStudioEditorTab,
    inspectStudioDomStructure,
    setStudioViewport,
    clearStudioConsole,
    renderStudioConsole,
    loadSavedStudioProject,
    deleteSavedStudioProject,
    toggleExamCramFilter,
    addKanbanTask,
    moveKanbanTask,
    deleteKanbanTask,
    handleKanbanDragStart,
    handleKanbanDragEnd,
    addGradeSubject,
    addGradeItem,
    deleteGradeItem,
    deleteGradeSubject,
    exportStudyHubMarkdown,
    setStudyHubTab,
    renderFlashcards,
    addFlashcard,
    flipCurrentFlashcard,
    nextFlashcard,
    markFlashcardStatus,
    reviewDueFlashcards,
    startExamSim,
    revealExamSim,
    answerExamSim,
    cancelExamSim,
    updateGradeSim,
    analyzeAscii,
    showAsciiChar,
    convertCssUnits,
    generatePalette,
    generateGitignore,
    deleteCurrentFlashcard,
    renderBugLogs,
    addBugLog,
    deleteBugLog,
    addClassDoubt,
    toggleDoubtResolved,
    deleteClassDoubt,
    calculateStudyPlan,
    addTeamProject,
    deleteTeamProject,
    setToolboxTab,
    tbFormatJson,
    tbJsonToCsv,
    tbCsvToJson,
    tbFormatSql,
    copyElementValue,
    tbEncodeAction,
    tbDecodeJwt,
    tbComputeHashes,
    runRegexTester,
    runSimpleDiff,
    calculateSubnet,
    convertNumberBase,
    updateChmodCalc,
    copyChmodCmd,
    explainCronExpr,
    generateMockUsers,
    generateUuidsAndDni,
    generateSecurePassword,
    loadBoilerplate,
    renderUtilityCatalog,
    filterUtilityCatalog,
    openUtility,
    tbLoadExample,
    tbValidateJson,
    calculateIpv6,
    runBitwise,
    updateTextStats,
    checkPasswordStrength,
    togglePasswordCheckVisibility,
    convertDataTool,
    convertTimeTool,
    convertTimestampTool,
    fillNowTimestamp,
    convertDatetimeTool,
    syncColorInputs,
    analyzeColors,
    renderServers,
    copyServerSsh,
    copyServerLogs,
    addServer,
    deleteServer,
    exportServersJson,
    copyTextToClipboard,
    addInfraChangelog,
    renderSnippets,
    copySnippetCmd,
    addCustomSnippet,
    deleteCustomSnippet,
    addBookmark,
    deleteBookmark,
    loadGoogleFontByName,
    saveGoogleFontFavorite,
    quickLoadGoogleFont,
    removeGoogleFontFavorite,
    updateFontPlaygroundStyle,
    applyLoadedFontToUi,
    applyLoadedFontToStudio,
    updateAppearanceSettings,
    previewCustomThemeColors,
    activateCustomTheme,
    exportCustomThemeJson,
    importCustomThemeJson,
    resetAppearanceDefaults,
    openAuthModal,
    closeAuthModal,
    handleEmailAuth,
    toggleAuthMode,
    sendPasswordReset,
    continueAsGuest,
    logoutUser,
    forceCloudSyncNow,
    closeEditItemModal,
    saveEditItemModal,
    resetWorkspacePrompt,
    exportData,
    importData,
    installApp,
    applyServiceWorkerUpdate,
    generateStudyPlanner,
    renderStudyPlanner,
    togglePlannerSession,
    startPlannerSession,
    plannerPlanToTasks,
    clearStudyPlanner,
    renderStatsPanel,
    renderQuickAccess,
    toggleFavoriteUtility,
    previewScheduleImport,
    applyScheduleImport,
    exportAllNotesMarkdown,
    printNotes,
    tbMarkdownToHtml,
    cronNextRuns,
    renderPortsTable,
    renderCheatsheet,
    calculateBandwidth,
    generateTestData,
    generateTechLorem,
    generateLicense,
    saveStudioSnippet
});