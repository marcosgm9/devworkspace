import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
    getAuth,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    sendPasswordResetEmail,
    signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
    getFirestore,
    doc,
    getDoc,
    setDoc,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
    mergeState,
    createDebouncer,
    getMadridDateKey,
    getMadridClock,
    calculateSubnet as calcSubnetCore,
    getNextRepeatDate,
    normalizeExternalUrl,
    parseBaseValue
} from "./core.js";

/* ============================================================================
   1. ESTADO POR DEFECTO Y CONFIGURACIÓN
   ============================================================================ */
const STORAGE_KEY = 'devworkspace_v7_1_state';
const SNAPSHOTS_KEY = 'devworkspace_v7_1_snapshots';
const LEGACY_KEYS = ['devworkspace_v7_state', 'devworkspace_v6_state', 'devworkspace_v5_state', 'devworkspace_v4_state'];
const DEFAULT_SCHEDULE = [
    { id: 'sch-1', day: 1, start: '08:30', end: '09:25', subject: 'Acceso a Datos', room: 'Aula 12' },
    { id: 'sch-2', day: 1, start: '09:25', end: '10:20', subject: 'Desarrollo de Interfaces', room: 'Aula 12' },
    { id: 'sch-3', day: 1, start: '10:20', end: '11:15', subject: 'Programación de Servicios', room: 'Lab 2' },
    { id: 'sch-4', day: 1, start: '11:45', end: '12:40', subject: 'Sistemas de Gestión Empresarial', room: 'Aula 12' },
    { id: 'sch-5', day: 1, start: '12:40', end: '13:35', subject: 'Inglés Técnico', room: 'Aula 12' },
    { id: 'sch-6', day: 1, start: '13:35', end: '14:30', subject: 'Proyecto Intermodular', room: 'Aula 12' },
    { id: 'sch-7', day: 2, start: '08:30', end: '10:20', subject: 'Acceso a Datos', room: 'Aula 12' },
    { id: 'sch-8', day: 2, start: '10:20', end: '11:15', subject: 'Programación de Servicios', room: 'Lab 2' },
    { id: 'sch-9', day: 2, start: '11:45', end: '14:30', subject: 'Desarrollo de Interfaces', room: 'Aula 12' },
    { id: 'sch-10', day: 3, start: '08:30', end: '10:20', subject: 'Sistemas de Gestión Empresarial', room: 'Aula 12' },
    { id: 'sch-11', day: 3, start: '10:20', end: '11:15', subject: 'Acceso a Datos', room: 'Aula 12' },
    { id: 'sch-12', day: 3, start: '11:45', end: '14:30', subject: 'Proyecto Intermodular', room: 'Lab 1' },
    { id: 'sch-13', day: 4, start: '08:30', end: '11:15', subject: 'Programación de Servicios', room: 'Lab 2' },
    { id: 'sch-14', day: 4, start: '11:45', end: '13:35', subject: 'Acceso a Datos', room: 'Aula 12' },
    { id: 'sch-15', day: 4, start: '13:35', end: '14:30', subject: 'Inglés Técnico', room: 'Aula 12' },
    { id: 'sch-16', day: 5, start: '08:30', end: '11:15', subject: 'Desarrollo de Interfaces', room: 'Aula 12' },
    { id: 'sch-17', day: 5, start: '11:45', end: '14:30', subject: 'Sistemas de Gestión Empresarial', room: 'Aula 12' }
];
const DAY_NAMES = { 1: 'Lunes', 2: 'Martes', 3: 'Miércoles', 4: 'Jueves', 5: 'Viernes' };

const DEFAULT_SNIPPETS = [
    { id: 'snp-1', cat: 'Docker', title: 'Estado de contenedores y uso CPU/RAM', cmd: 'docker ps -a && docker stats --no-stream' },
    { id: 'snp-2', cat: 'Docker', title: 'Levantar stack en segundo plano y ver logs', cmd: 'docker compose up -d && docker compose logs -f --tail=50' },
    { id: 'snp-3', cat: 'Linux', title: 'Conexión SSH con puerto y usuario variable', cmd: 'ssh -p {{PORT}} {{USER}}@{{IP}}' },
    { id: 'snp-4', cat: 'Linux', title: 'Puertos escuchando y procesos asociados', cmd: 'ss -tulpn' },
    { id: 'snp-5', cat: 'Linux', title: 'Espacio en disco por partición y carpeta', cmd: 'df -h && du -sh /* 2>/dev/null | sort -h' },
    { id: 'snp-6', cat: 'Git', title: 'Historial compacto de ramas y commits', cmd: 'git log --oneline --graph --decorate -n 15' },
    { id: 'snp-7', cat: 'Git', title: 'Deshacer último commit manteniendo cambios', cmd: 'git reset --soft HEAD~1' },
    { id: 'snp-8', cat: 'Red', title: 'Test de latencia y resolución DNS', cmd: 'ping -c 4 {{IP}} && nslookup {{IP}}' },
    { id: 'snp-9', cat: 'SQL', title: 'Listar tablas y tamaño en PostgreSQL / MySQL', cmd: 'SELECT table_name FROM information_schema.tables WHERE table_schema = \'public\';' }
];

const DEFAULT_STUDIO_PROJECTS = [
    {
        id: 'proj-demo-1',
        title: 'Tarjeta Cyberpunk Interactiva',
        updatedAt: 'Base v7.1',
        html: `<div class="card-demo">
  <span class="tag">DAM · STUDIO</span>
  <h2>DevWorkspace Live</h2>
  <p>Edita HTML, CSS y JS y observa el resultado al instante.</p>
  <button id="btn-pulse" type="button">Probar Evento JS</button>
  <p id="counter-out" class="out">Clics: 0</p>
</div>`,
        css: `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #070b14;
  color: #f1f5f9;
  font-family: system-ui, sans-serif;
}
.card-demo {
  background: #0f172a;
  border: 1px solid #38bdf8;
  border-radius: 12px;
  padding: 24px;
  max-width: 340px;
  text-align: center;
  box-shadow: 0 0 25px rgba(56, 189, 248, 0.2);
}
.tag {
  font-size: 11px;
  background: rgba(168, 85, 247, 0.2);
  color: #d8b4fe;
  padding: 3px 8px;
  border-radius: 999px;
}
button {
  margin-top: 12px;
  background: #38bdf8;
  color: #040711;
  border: none;
  padding: 8px 14px;
  border-radius: 6px;
  font-weight: 700;
  cursor: pointer;
}
.out { color: #4ade80; font-family: monospace; margin-top: 12px; }`,
        js: `let count = 0;
const btn = document.getElementById('btn-pulse');
const out = document.getElementById('counter-out');
btn?.addEventListener('click', () => {
  count += 1;
  out.textContent = 'Clics: ' + count;
  console.log('Botón pulsado -> total:', count);
});
console.log('Live Code Studio listo.');`
    }
];

function createDefaultState() {
    return {
        activeWorkspace: 'cockpit',
        theme: 'cyberpunk',
        density: 'airy',
        preset: 'default',
        zenMode: false,
        presentationMode: false,
        uiScale: 1,
        fontSans: "'Inter', system-ui, sans-serif",
        fontMono: "'JetBrains Mono', monospace",
        loadedGoogleFonts: ['JetBrains Mono', 'Inter', 'Fira Code', 'Space Grotesk', 'Outfit', 'Orbitron', 'IBM Plex Mono'],
        activePreviewFont: 'JetBrains Mono',
        studioPreviewFont: '',
        customTheme: {
            name: 'Mi Tema',
            bg: '#060813',
            card: '#0d131f',
            border: '#1e293b',
            text: '#f1f5f9',
            cyan: '#38bdf8',
            violet: '#a855f7'
        },
        weatherEnabled: false,
        weatherCache: null,
        scheduleViewMode: 'current',
        schedule: structuredClone(DEFAULT_SCHEDULE),
        tasks: [
            { id: 't-1', text: 'Repasar sockets y programación concurrente', done: false, priority: 'high', block: 'afternoon', date: '', repeat: '', subtasks: [], completedPomos: 0 },
            { id: 't-2', text: 'Revisar apuntes de interfaces y componentes', done: false, priority: 'medium', block: 'morning', date: '', repeat: '', subtasks: [], completedPomos: 0 }
        ],
        taskFilter: 'all',
        taskBlockFilter: 'all',
        taskSort: 'created',
        deliveries: [],
        deliveriesFilter: 'all',
        notifiedDeadlines: [],
        pomodoro: {
            focusMins: 25,
            breakMins: 5,
            remainingSeconds: 25 * 60,
            running: false,
            mode: 'focus',
            linkedTaskId: ''
        },
        audio: {
            playing: false,
            type: 'brown',
            volume: 40
        },
        stats: {
            focusMinutesToday: 0,
            totalFocusMinutes: 0,
            streakDays: 1,
            lastStudyDate: '',
            dailyHistory: {}
        },
        notes: {
            activeTab: 'general',
            tabs: {
                general: '# Notas Rápidas\n\n- Anota ideas, comandos o recordatorios aquí.',
                comandos: '# Comandos Frecuentes\n\n```bash\ndocker ps -a\n```',
                clases: '# Apuntes de Clase\n\n- Resumen del día.'
            },
            history: [],
            sticky: ''
        },
        studio: {
            activeTab: 'html',
            activeProjectId: 'proj-demo-1',
            projectTitle: DEFAULT_STUDIO_PROJECTS[0].title,
            html: DEFAULT_STUDIO_PROJECTS[0].html,
            css: DEFAULT_STUDIO_PROJECTS[0].css,
            js: DEFAULT_STUDIO_PROJECTS[0].js,
            projects: structuredClone(DEFAULT_STUDIO_PROJECTS)
        },
        kanban: [
            { id: 'kb-1', title: 'Patrones de diseño y arquitectura', subject: 'DI', pomos: 3, priority: 'high', status: 'todo' },
            { id: 'kb-2', title: 'Mapeo objeto-relacional y consultas', subject: 'AD', pomos: 2, priority: 'medium', status: 'doing' }
        ],
        examCramMode: false,
        gradesSubjects: [
            {
                id: 'subj-1',
                name: 'Acceso a Datos',
                target: 7.0,
                credits: 6,
                items: [
                    { id: 'gr-1', name: 'Práctica Ficheros y XML', grade: 8.5, weight: 40 },
                    { id: 'gr-2', name: 'Examen ORM', grade: 6.5, weight: 60 }
                ]
            }
        ],
        studyHub: {
            activeTab: 'flashcards',
            currentCardIndex: 0,
            flashcards: [
                { id: 'fc-1', subject: 'PSP', q: '¿Qué diferencia principal hay entre un proceso y un hilo?', a: 'Un proceso tiene espacio de memoria propio; los hilos comparten memoria del mismo proceso.', mastered: false },
                { id: 'fc-2', subject: 'AD', q: '¿Qué es el lazy loading en un ORM?', a: 'Cargar entidades relacionadas solo cuando se acceden explícitamente desde el código.', mastered: false }
            ],
            bugs: [
                { id: 'bg-1', subject: 'JavaScript', error: 'TypeError: Cannot read properties of null', cause: 'Elemento DOM consultado antes de existir o ID incorrecto', fix: 'Verificar existencia del nodo o ejecutar tras DOMContentLoaded' }
            ],
            doubts: [
                { id: 'db-1', subject: 'SGE', text: 'Confirmar criterios de evaluación del módulo práctico', resolved: false }
            ]
        },
        projects: [
            {
                id: 'prj-1',
                name: 'DevWorkspace Studio',
                repo: 'https://github.com',
                working: 'Cockpit, Live Code Studio, Academia, DevLab y Fuentes dinámicas',
                pending: 'Pulir detalles de UX y pruebas en distintos navegadores'
            }
        ],
        servers: [
            { id: 'srv-1', name: 'Homelab Principal', ip: '192.168.1.50', port: '22', creds: 'admin', logs: '/var/log/syslog' }
        ],
        infraChangelog: [
            { id: 'chg-1', date: 'Base', text: 'Entorno inicial configurado y verificado' }
        ],
        cliVars: { user: 'root', ip: '192.168.1.10', port: '22' },
        customSnippets: [],
        bookmarks: [
            { id: 'bm-1', name: 'MDN Web Docs', url: 'https://developer.mozilla.org' },
            { id: 'bm-2', name: 'Google Fonts', url: 'https://fonts.google.com' }
        ],
        toolboxTab: 'format',
        updatedAt: 0
    };
}

let state = createDefaultState();
let isAuthRegisterMode = false;
let currentUser = null;
let db = null;
let auth = null;
let unsubscribeFirestore = null;
let suppressNextCloudSnapshot = false;
let cloudSyncStatus = 'local'; // 'local' | 'syncing' | 'synced' | 'error'
let lastCloudSyncAt = null;
let deferredInstallPrompt = null;
let swRegistration = null;
let undoStack = [];
let editingContext = null;
let globalSearchMatches = [];
let selectedSearchIndex = -1;
let studioLogs = [];
let isFlashcardFlipped = false;
let draggedKanbanId = null;

function setCloudSyncStatus(status, errorDetail = '') {
    cloudSyncStatus = status;
    if (status === 'synced') lastCloudSyncAt = new Date();
    renderUserProfile();
    if (status === 'error' && errorDetail) {
        console.warn('Cloud sync warning:', errorDetail);
    }
}

function formatSyncTimestamp(dateObj) {
    if (!dateObj) return 'Sin sincronizar aún';
    return `Sync ${dateObj.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
}

const persistLocalDebounced = createDebouncer(() => {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        updateStorageBadge();
    } catch (e) {
        showToast('Error guardando en localStorage (posible cuota llena)', 'error');
    }
}, 250);

const syncCloudDebounced = createDebouncer(() => {
    if (!currentUser || !db) return;
    pushStateToCloud(false);
}, 1400);

function saveState(skipCloud = false) {
    state.updatedAt = Date.now();
    persistLocalDebounced();
    if (!skipCloud && currentUser && db) {
        setCloudSyncStatus('syncing');
        syncCloudDebounced();
    }
}

async function forceCloudSyncNow() {
    if (!currentUser || !db) {
        openAuthModal();
        return;
    }
    persistLocalDebounced.flush();
    syncCloudDebounced.cancel();
    await pushStateToCloud(true);
}

function loadLocalState() {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
        for (const legacyKey of LEGACY_KEYS) {
            const oldData = localStorage.getItem(legacyKey);
            if (oldData) {
                raw = oldData;
                break;
            }
        }
    }
    const base = createDefaultState();
    if (!raw) {
        state = base;
        return;
    }
    try {
        const parsed = JSON.parse(raw);
        state = mergeState(base, parsed);
        if (!Array.isArray(state.schedule) || state.schedule.length === 0) {
            state.schedule = structuredClone(DEFAULT_SCHEDULE);
        }
        if (!Array.isArray(state.studio.projects) || state.studio.projects.length === 0) {
            state.studio.projects = structuredClone(DEFAULT_STUDIO_PROJECTS);
        }
    } catch (e) {
        console.warn('Error parseando estado local, usando limpio:', e);
        state = base;
    }
}

/* ============================================================================
   2. UTILIDADES, TOASTS, UNDO Y EDICIÓN GENÉRICA
   ============================================================================ */
function escapeHtml(str) {
    if (typeof str !== 'string') return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function sanitizeUrl(url) {
    return normalizeExternalUrl(url);
}

function showToast(msg, type = 'info', undoFn = null) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    const span = document.createElement('span');
    span.textContent = msg;
    toast.appendChild(span);

    if (typeof undoFn === 'function') {
        const undoBtn = document.createElement('button');
        undoBtn.type = 'button';
        undoBtn.className = 'btn-cyan btn-sm';
        undoBtn.textContent = 'Deshacer';
        undoBtn.onclick = () => {
            undoFn();
            toast.remove();
        };
        toast.appendChild(undoBtn);
    }

    container.appendChild(toast);
    setTimeout(() => {
        if (toast.parentElement) toast.remove();
    }, undoFn ? 6500 : 3400);
}

function registerUndo(label, restoreFn) {
    undoStack.push({ label, restoreFn });
    if (undoStack.length > 15) undoStack.shift();
    return () => {
        const entry = undoStack.pop();
        if (entry && typeof entry.restoreFn === 'function') {
            entry.restoreFn();
            showToast(`Deshecho: ${entry.label}`, 'info');
        }
    };
}

function toggleForm(id) {
    const el = document.getElementById(id);
    if (!el) return;
    const isOpen = window.getComputedStyle(el).display !== 'none';
    el.style.display = isOpen ? 'none' : 'block';
    if (!isOpen) {
        const firstInput = el.querySelector('input, select, textarea');
        if (firstInput) firstInput.focus();
    }
}

function copyToClipboard(text, msg = 'Copiado al portapapeles') {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast(msg, 'success')).catch(() => fallbackCopy(text, msg));
    } else {
        fallbackCopy(text, msg);
    }
}

function fallbackCopy(text, msg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
        document.execCommand('copy');
        showToast(msg, 'success');
    } catch (_) {
        showToast('No se pudo copiar', 'error');
    }
    ta.remove();
}

function copyElementValue(id) {
    const el = document.getElementById(id);
    if (!el) return;
    const val = 'value' in el ? el.value : el.textContent;
    copyToClipboard(val);
}

function updateStorageBadge() {
    const badge = document.getElementById('storage-quota-badge');
    if (!badge) return;
    try {
        const bytes = new Blob([localStorage.getItem(STORAGE_KEY) || '']).size;
        const kb = (bytes / 1024).toFixed(1);
        badge.textContent = `Storage: ${kb} KB`;
    } catch (_) {
        badge.textContent = 'Storage: --';
    }
}

function updateConnectionStatus() {
    const badge = document.getElementById('connection-status');
    if (!badge) return;
    const online = navigator.onLine !== false;
    badge.textContent = online ? '🟢 Online' : '🟡 Offline (caché local)';
    badge.className = `badge-version ${online ? 'connection-online' : 'connection-offline'}`;
}

function openSnapshotsModal() {
    renderSnapshotsList();
    const modal = document.getElementById('snapshots-modal');
    if (modal) modal.style.display = 'flex';
}

function closeSnapshotsModal() {
    const modal = document.getElementById('snapshots-modal');
    if (modal) modal.style.display = 'none';
}

function getSnapshots() {
    try {
        const raw = localStorage.getItem(SNAPSHOTS_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
        return [];
    }
}

function saveSnapshots(list) {
    try {
        localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(list.slice(0, 12)));
    } catch (_) {}
}

function createManualSnapshot() {
    const snaps = getSnapshots();
    snaps.unshift({
        id: 'snap-' + Date.now(),
        date: new Date().toLocaleString('es-ES'),
        summary: `${state.tasks.length} tareas · ${state.studio.projects.length} proyectos web`,
        data: structuredClone(state)
    });
    saveSnapshots(snaps);
    renderSnapshotsList();
    showToast('Snapshot local creado', 'success');
}

function restoreSnapshot(id) {
    const snaps = getSnapshots();
    const found = snaps.find(s => s.id === id);
    if (!found || !found.data) return;
    const prevState = structuredClone(state);
    state = mergeState(createDefaultState(), found.data);
    saveState();
    renderAll();
    closeSnapshotsModal();
    showToast(`Snapshot restaurado (${found.date})`, 'success', registerUndo('restaurar snapshot', () => {
        state = prevState;
        saveState();
        renderAll();
    }));
}

function deleteSnapshot(id) {
    const snaps = getSnapshots().filter(s => s.id !== id);
    saveSnapshots(snaps);
    renderSnapshotsList();
}

function renderSnapshotsList() {
    const box = document.getElementById('snapshots-list-container');
    if (!box) return;
    const snaps = getSnapshots();
    if (snaps.length === 0) {
        box.innerHTML = '<div class="mono-muted">No hay snapshots guardados todavía.</div>';
        return;
    }
    box.innerHTML = snaps.map(s => `
        <div class="hub-item-card">
            <div class="form-inline-between">
                <strong>📸 ${escapeHtml(s.date)}</strong>
                <div class="filter-pills-row">
                    <button type="button" class="btn-cyan btn-sm" onclick="restoreSnapshot('${escapeHtml(s.id)}')">Restaurar</button>
                    <button type="button" class="btn-icon" onclick="deleteSnapshot('${escapeHtml(s.id)}')" aria-label="Borrar snapshot">🗑️</button>
                </div>
            </div>
            <div class="mono-muted">${escapeHtml(s.summary)}</div>
        </div>
    `).join('');
}

/* Modal genérico de edición */
function openEditItemModal(config) {
    editingContext = config;
    const modal = document.getElementById('edit-item-modal');
    const titleEl = document.getElementById('edit-item-title');
    const fieldsEl = document.getElementById('edit-item-fields');
    if (!modal || !titleEl || !fieldsEl) return;

    titleEl.textContent = config.title || '✏️ Editar Elemento';
    fieldsEl.innerHTML = config.fields.map(f => {
        if (f.type === 'select') {
            const opts = f.options.map(o => `<option value="${escapeHtml(o.value)}" ${String(o.value) === String(f.value) ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('');
            return `<label class="mono-muted">${escapeHtml(f.label)}<select id="edit-field-${escapeHtml(f.key)}" class="w-full mt-4">${opts}</select></label>`;
        }
        return `<label class="mono-muted">${escapeHtml(f.label)}<input type="${escapeHtml(f.type || 'text')}" id="edit-field-${escapeHtml(f.key)}" value="${escapeHtml(String(f.value ?? ''))}" class="w-full mt-4"></label>`;
    }).join('');

    modal.style.display = 'flex';
    const first = fieldsEl.querySelector('input, select');
    if (first) first.focus();
}

function closeEditItemModal() {
    const modal = document.getElementById('edit-item-modal');
    if (modal) modal.style.display = 'none';
    editingContext = null;
}

function saveEditItemModal() {
    if (!editingContext || typeof editingContext.onSave !== 'function') return;
    const values = {};
    for (const f of editingContext.fields) {
        const el = document.getElementById(`edit-field-${f.key}`);
        values[f.key] = el ? el.value : '';
    }
    const ok = editingContext.onSave(values);
    if (ok !== false) {
        closeEditItemModal();
    }
}

/* ============================================================================
   3. WORKSPACES, PERFILES, TEMAS Y GOOGLE FONTS DINÁMICOS
   ============================================================================ */
function switchWorkspace(wsName) {
    const valid = ['cockpit', 'studio', 'academy', 'devlab', 'fonts'];
    if (!valid.includes(wsName)) wsName = 'cockpit';
    state.activeWorkspace = wsName;
    saveState();

    document.querySelectorAll('.ws-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.ws === wsName);
    });
    document.querySelectorAll('.workspace-view').forEach(view => {
        view.classList.toggle('active', view.id === `ws-${wsName}`);
    });

    if (wsName === 'studio') {
        renderStudioSavedProjects();
        populateStudioFontSelect();
    } else if (wsName === 'fonts') {
        renderGoogleFontsFavorites();
    }
}

function applyWorkspacePreset(presetName) {
    state.preset = presetName || 'default';
    saveState();

    const allCards = document.querySelectorAll('#ws-cockpit .card');
    allCards.forEach(c => c.classList.remove('hidden-card'));

    if (presetName === 'today') {
        setTaskFilter('today');
        document.getElementById('card-deliveries')?.classList.add('hidden-card');
    } else if (presetName === 'exam') {
        document.getElementById('card-schedule')?.classList.add('hidden-card');
        document.getElementById('card-notes')?.classList.add('hidden-card');
        switchWorkspace('academy');
    } else if (presetName === 'dev') {
        switchWorkspace('studio');
    } else if (presetName === 'sysadmin') {
        switchWorkspace('devlab');
    }
    showToast(`Perfil aplicado: ${presetName}`, 'info');
}

function applyTheme(themeName) {
    state.theme = themeName || 'cyberpunk';
    document.documentElement.setAttribute('data-theme', state.theme);
    const sel = document.getElementById('theme-select');
    if (sel) sel.value = state.theme;

    const rootStyle = document.documentElement.style;
    const customProps = ['--bg-color', '--card-bg', '--card-border', '--text-main', '--accent-cyan', '--accent-violet'];
    if (state.theme === 'custom') {
        previewCustomThemeColors();
    } else {
        customProps.forEach(prop => rootStyle.removeProperty(prop));
    }
    saveState();
}

function previewCustomThemeColors() {
    const ct = state.customTheme;
    const bg = document.getElementById('cp-bg')?.value || ct.bg;
    const card = document.getElementById('cp-card')?.value || ct.card;
    const border = document.getElementById('cp-border')?.value || ct.border;
    const text = document.getElementById('cp-text')?.value || ct.text;
    const cyan = document.getElementById('cp-cyan')?.value || ct.cyan;
    const violet = document.getElementById('cp-violet')?.value || ct.violet;

    state.customTheme = { ...ct, bg, card, border, text, cyan, violet };
    if (state.theme === 'custom') {
        const s = document.documentElement.style;
        s.setProperty('--bg-color', bg);
        s.setProperty('--card-bg', card);
        s.setProperty('--card-border', border);
        s.setProperty('--text-main', text);
        s.setProperty('--accent-cyan', cyan);
        s.setProperty('--accent-violet', violet);
    }
}

function activateCustomTheme() {
    state.customTheme.name = document.getElementById('custom-theme-name')?.value.trim() || 'Mi Tema';
    previewCustomThemeColors();
    applyTheme('custom');
    showToast(`Tema "${state.customTheme.name}" activado`, 'success');
}

function exportCustomThemeJson() {
    previewCustomThemeColors();
    const payload = {
        name: document.getElementById('custom-theme-name')?.value.trim() || state.customTheme.name || 'Mi Tema',
        theme: state.customTheme,
        fontSans: state.fontSans,
        fontMono: state.fontMono,
        uiScale: state.uiScale
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `devworkspace-theme-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Tema exportado en JSON', 'success');
}

function importCustomThemeJson(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
        try {
            const parsed = JSON.parse(e.target.result);
            const src = parsed.theme || parsed;
            if (!src || typeof src !== 'object') throw new Error('Formato inválido');
            state.customTheme = {
                ...state.customTheme,
                name: parsed.name || src.name || 'Tema Importado',
                bg: src.bg || state.customTheme.bg,
                card: src.card || state.customTheme.card,
                border: src.border || state.customTheme.border,
                text: src.text || state.customTheme.text,
                cyan: src.cyan || state.customTheme.cyan,
                violet: src.violet || state.customTheme.violet
            };
            if (parsed.fontSans) state.fontSans = parsed.fontSans;
            if (parsed.fontMono) state.fontMono = parsed.fontMono;
            if (parsed.uiScale) state.uiScale = Number(parsed.uiScale) || 1;
            syncAppearanceInputs();
            applyAppearanceSettings();
            applyTheme('custom');
            saveState();
            showToast(`Tema "${state.customTheme.name}" importado`, 'success');
        } catch (_) {
            showToast('Archivo de tema JSON inválido', 'error');
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

function toggleDensityMode() {
    state.density = state.density === 'compact' ? 'airy' : 'compact';
    applyDensityMode();
    saveState();
}

function applyDensityMode() {
    const isCompact = state.density === 'compact';
    document.body.classList.toggle('density-compact', isCompact);
    const btn = document.getElementById('btn-density-mode');
    if (btn) btn.textContent = isCompact ? '📐 Compacto' : '📐 Aireado';
}

function toggleZenMode() {
    state.zenMode = !state.zenMode;
    applyZenMode();
    saveState();
}

function applyZenMode() {
    document.body.classList.toggle('zen-mode-active', Boolean(state.zenMode));
    document.getElementById('btn-zen-mode')?.classList.toggle('active', Boolean(state.zenMode));
}

function togglePresentationMode() {
    state.presentationMode = !state.presentationMode;
    applyPresentationMode();
    saveState();
    showToast(state.presentationMode ? 'Modo Clase activado (datos sensibles difuminados)' : 'Modo Clase desactivado', 'info');
}

function applyPresentationMode() {
    document.body.classList.toggle('presentation-mode-active', Boolean(state.presentationMode));
    document.getElementById('btn-present-mode')?.classList.toggle('active', Boolean(state.presentationMode));
}

function updateAppearanceSettings() {
    const scaleVal = parseFloat(document.getElementById('ui-scale-select')?.value || '1');
    state.uiScale = Number.isFinite(scaleVal) ? scaleVal : 1;
    applyAppearanceSettings();
    saveState();
}

function applyAppearanceSettings() {
    document.documentElement.style.setProperty('--ui-scale', String(state.uiScale || 1));
    document.documentElement.style.setProperty('--font-sans', state.fontSans || "'Inter', sans-serif");
    document.documentElement.style.setProperty('--font-mono', state.fontMono || "'JetBrains Mono', monospace");
}

function resetAppearanceDefaults() {
    state.uiScale = 1;
    state.fontSans = "'Inter', system-ui, sans-serif";
    state.fontMono = "'JetBrains Mono', monospace";
    state.studioPreviewFont = '';
    syncAppearanceInputs();
    applyAppearanceSettings();
    if (state.theme === 'custom') applyTheme('cyberpunk');
    saveState();
    showToast('Tipografía y escala restauradas', 'info');
}

function syncAppearanceInputs() {
    const scaleEl = document.getElementById('ui-scale-select');
    if (scaleEl) scaleEl.value = String(state.uiScale || 1);
    const nameEl = document.getElementById('custom-theme-name');
    if (nameEl) nameEl.value = state.customTheme.name || 'Mi Tema';

    const map = {
        'cp-bg': state.customTheme.bg,
        'cp-card': state.customTheme.card,
        'cp-border': state.customTheme.border,
        'cp-text': state.customTheme.text,
        'cp-cyan': state.customTheme.cyan,
        'cp-violet': state.customTheme.violet
    };
    Object.entries(map).forEach(([id, val]) => {
        const el = document.getElementById(id);
        if (el && val) el.value = val;
    });
}

/* Google Fonts Dinámicos */
function rebuildGoogleFontsStylesheet() {
    const linkEl = document.getElementById('dynamic-google-fonts');
    if (!linkEl) return;
    const fonts = Array.from(new Set(state.loadedGoogleFonts || [])).filter(Boolean);
    if (fonts.length === 0) {
        linkEl.href = '';
        return;
    }
    const families = fonts.map(f => `family=${encodeURIComponent(f.trim())}:wght@400;500;600;700`).join('&');
    linkEl.href = `https://fonts.googleapis.com/css2?${families}&display=swap`;
}

function loadGoogleFontByName(explicitName = null) {
    const input = document.getElementById('gf-input-name');
    const fontName = (explicitName ?? input?.value ?? '').trim();
    if (!fontName) {
        showToast('Escribe el nombre de una fuente de Google Fonts', 'error');
        return;
    }
    if (!state.loadedGoogleFonts.includes(fontName)) {
        state.loadedGoogleFonts.push(fontName);
    }
    state.activePreviewFont = fontName;
    if (input && explicitName === null) input.value = fontName;
    rebuildGoogleFontsStylesheet();
    updateFontPlaygroundStyle();
    renderGoogleFontsFavorites();
    populateStudioFontSelect();
    saveState();
    showToast(`Fuente "${fontName}" cargada`, 'success');
}

function quickLoadGoogleFont(name) {
    loadGoogleFontByName(name);
}

function saveGoogleFontFavorite() {
    const name = (document.getElementById('gf-input-name')?.value || state.activePreviewFont || '').trim();
    if (!name) return;
    if (!state.loadedGoogleFonts.includes(name)) state.loadedGoogleFonts.push(name);
    state.activePreviewFont = name;
    rebuildGoogleFontsStylesheet();
    updateFontPlaygroundStyle();
    renderGoogleFontsFavorites();
    populateStudioFontSelect();
    saveState();
    showToast(`"${name}" guardada en favoritos`, 'success');
}

function removeGoogleFontFavorite(name) {
    if (['JetBrains Mono', 'Inter'].includes(name)) {
        showToast('Las fuentes base se mantienen disponibles', 'info');
        return;
    }
    state.loadedGoogleFonts = state.loadedGoogleFonts.filter(f => f !== name);
    if (state.activePreviewFont === name) state.activePreviewFont = 'JetBrains Mono';
    rebuildGoogleFontsStylesheet();
    updateFontPlaygroundStyle();
    renderGoogleFontsFavorites();
    populateStudioFontSelect();
    saveState();
}

function updateFontPlaygroundStyle() {
    const sample = document.getElementById('gf-preview-sample');
    const label = document.getElementById('gf-active-preview-label');
    const sizeVal = document.getElementById('gf-preview-size')?.value || '18';
    const font = state.activePreviewFont || 'JetBrains Mono';
    if (sample) {
        sample.style.fontFamily = `'${font}', monospace`;
        sample.style.fontSize = `${sizeVal}px`;
    }
    if (label) label.textContent = `Vista previa: ${font} (${sizeVal}px)`;
}

function applyLoadedFontToUi(target) {
    const font = state.activePreviewFont || 'JetBrains Mono';
    if (target === 'mono') {
        state.fontMono = `'${font}', monospace`;
    } else {
        state.fontSans = `'${font}', sans-serif`;
    }
    applyAppearanceSettings();
    saveState();
    showToast(`Fuente "${font}" aplicada a ${target === 'mono' ? 'Código' : 'Interfaz'}`, 'success');
}

function applyLoadedFontToStudio() {
    const font = state.activePreviewFont || 'JetBrains Mono';
    state.studioPreviewFont = font;
    populateStudioFontSelect();
    if (state.studio.activeTab === 'html' || state.studio.activeTab === 'css' || state.studio.activeTab === 'js') {
        runStudioPreview();
    }
    saveState();
    showToast(`Fuente "${font}" asignada al Live Code Studio`, 'success');
}

function renderGoogleFontsFavorites() {
    const box = document.getElementById('gf-favorites-list');
    if (!box) return;
    box.innerHTML = (state.loadedGoogleFonts || []).map(font => `
        <span class="pill-btn ${font === state.activePreviewFont ? 'active' : ''}" onclick="quickLoadGoogleFont('${escapeHtml(font)}')">
            ${escapeHtml(font)}
            ${!['JetBrains Mono', 'Inter'].includes(font) ? `<button type="button" class="btn-icon" onclick="event.stopPropagation(); removeGoogleFontFavorite('${escapeHtml(font)}')" aria-label="Quitar fuente">✕</button>` : ''}
        </span>
    `).join('');
}

/* ============================================================================
   4. RELOJ MADRID, CLIMA Y HORARIO
   ============================================================================ */
let clockOffsetMs = 0;

function getNow() {
    return new Date(Date.now() + clockOffsetMs);
}

function updateClockDisplay() {
    const now = getNow();
    const timeEl = document.getElementById('time');
    const dateEl = document.getElementById('date');
    if (timeEl) {
        timeEl.textContent = now.toLocaleTimeString('es-ES', {
            timeZone: 'Europe/Madrid',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    }
    if (dateEl) {
        dateEl.textContent = now.toLocaleDateString('es-ES', {
            timeZone: 'Europe/Madrid',
            weekday: 'short',
            day: '2-digit',
            month: 'short'
        });
    }
}

async function syncRealTimeNetwork() {
    const statusEl = document.getElementById('net-status');
    if (statusEl) statusEl.textContent = '🔄 Sincronizando...';
    try {
        const res = await fetch('https://worldtimeapi.org/api/timezone/Europe/Madrid', { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        if (data.unixtime) {
            clockOffsetMs = (data.unixtime * 1000) - Date.now();
            if (statusEl) statusEl.textContent = '🌐 Hora Madrid OK';
            updateClockDisplay();
            renderScheduleWidget();
            return;
        }
        throw new Error('Sin unixtime');
    } catch (_) {
        clockOffsetMs = 0;
        if (statusEl) statusEl.textContent = '💻 Reloj Local';
        updateClockDisplay();
    }
}

function toggleWeatherWidget() {
    state.weatherEnabled = !state.weatherEnabled;
    saveState();
    if (state.weatherEnabled) {
        fetchWeather();
    } else {
        const txt = document.getElementById('weather-text');
        if (txt) txt.textContent = 'Clima: OFF';
    }
}

async function fetchWeather() {
    const txt = document.getElementById('weather-text');
    if (!state.weatherEnabled) {
        if (txt) txt.textContent = 'Clima: OFF';
        return;
    }
    if (state.weatherCache && (Date.now() - state.weatherCache.ts < 30 * 60 * 1000)) {
        if (txt) txt.textContent = state.weatherCache.label;
        return;
    }
    if (txt) txt.textContent = 'Cargando...';

    const loadByCoords = async (lat, lon, cityLabel) => {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`;
        const res = await fetch(url);
        const data = await res.json();
        const temp = data?.current_weather?.temperature;
        const code = data?.current_weather?.weathercode ?? 0;
        const icon = code === 0 ? '☀️' : code <= 3 ? '⛅' : code >= 51 ? '🌧️' : '🌡️';
        const label = `${icon} ${cityLabel}: ${temp}°C`;
        state.weatherCache = { ts: Date.now(), label };
        saveState();
        if (txt) txt.textContent = label;
    };

    try {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                pos => loadByCoords(pos.coords.latitude.toFixed(2), pos.coords.longitude.toFixed(2), 'Local').catch(() => loadByCoords(38.68, -6.41, 'Almendralejo')),
                () => loadByCoords(38.68, -6.41, 'Almendralejo')
            );
        } else {
            await loadByCoords(38.68, -6.41, 'Almendralejo');
        }
    } catch (_) {
        if (txt) txt.textContent = 'Clima N/D';
    }
}

function timeToMinutes(hhmm) {
    if (!hhmm || !hhmm.includes(':')) return 0;
    const [h, m] = hhmm.split(':').map(Number);
    return (h * 60) + (m || 0);
}

function toggleScheduleViewMode() {
    state.scheduleViewMode = state.scheduleViewMode === 'table' ? 'current' : 'table';
    saveState();
    renderScheduleWidget();
}

function renderScheduleWidget() {
    const container = document.getElementById('schedule-widget');
    if (!container) return;

    const now = getNow();
    const { day: currentDay, minutes: currentMins } = getMadridClock(now);
    const todayClasses = (state.schedule || [])
        .filter(c => Number(c.day) === currentDay)
        .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));

    if (state.scheduleViewMode === 'table') {
        const days = [1, 2, 3, 4, 5];
        const slots = Array.from(new Set((state.schedule || []).map(c => `${c.start}-${c.end}`))).sort();
        if (slots.length === 0) {
            container.innerHTML = '<div class="mono-muted">Horario vacío. Haz clic en Configurar.</div>';
            return;
        }
        let html = '<table class="sch-table"><thead><tr><th>Hora</th>';
        days.forEach(d => { html += `<th>${DAY_NAMES[d]}</th>`; });
        html += '</tr></thead><tbody>';
        slots.forEach(slot => {
            const [s, e] = slot.split('-');
            html += `<tr><td>${escapeHtml(s)} - ${escapeHtml(e)}</td>`;
            days.forEach(d => {
                const found = (state.schedule || []).find(c => Number(c.day) === d && c.start === s && c.end === e);
                html += found
                    ? `<td><strong>${escapeHtml(found.subject)}</strong><br><span class="mono-muted">${escapeHtml(found.room || '')}</span></td>`
                    : '<td class="mono-muted">—</td>';
            });
            html += '</tr>';
        });
        html += '</tbody></table>';
        container.innerHTML = html;
        return;
    }

    if (currentDay === 0 || currentDay === 6 || todayClasses.length === 0) {
        container.innerHTML = `<div class="sch-status">🌴 Sin clases programadas hoy (${now.toLocaleDateString('es-ES', { weekday: 'long' })})</div>
            <div class="sch-detail">Modo libre o repaso personal. Pulsa "Tabla / Actual" para ver toda la semana.</div>`;
        return;
    }

    const activeClass = todayClasses.find(c => {
        const startM = timeToMinutes(c.start);
        const endM = timeToMinutes(c.end);
        return currentMins >= startM && currentMins < endM;
    });

    if (activeClass) {
        const startM = timeToMinutes(activeClass.start);
        const endM = timeToMinutes(activeClass.end);
        const total = Math.max(1, endM - startM);
        const elapsed = currentMins - startM;
        const pct = Math.min(100, Math.max(0, Math.round((elapsed / total) * 100)));
        const leftMins = Math.max(0, endM - currentMins);

        container.innerHTML = `
            <div class="sch-status">🟢 <strong>${escapeHtml(activeClass.subject)}</strong> <span class="badge-version">${escapeHtml(activeClass.room || 'Aula')}</span></div>
            <div class="sch-detail">${escapeHtml(activeClass.start)} – ${escapeHtml(activeClass.end)} · Restan <strong>${leftMins} min</strong> (${pct}%)</div>
            <div class="sch-progress-track"><div class="sch-progress-fill" style="width:${pct}%"></div></div>
        `;
        return;
    }

    const nextClass = todayClasses.find(c => timeToMinutes(c.start) > currentMins);
    if (nextClass) {
        const diff = timeToMinutes(nextClass.start) - currentMins;
        container.innerHTML = `
            <div class="sch-status">⏳ Próxima: <strong>${escapeHtml(nextClass.subject)}</strong></div>
            <div class="sch-detail">Empieza a las ${escapeHtml(nextClass.start)} (en ${diff} min) · ${escapeHtml(nextClass.room || '')}</div>
        `;
    } else {
        container.innerHTML = `
            <div class="sch-status">✅ Jornada lectiva de hoy completada</div>
            <div class="sch-detail">Última clase finalizada a las ${escapeHtml(todayClasses[todayClasses.length - 1].end)}.</div>
        `;
    }
}

function openScheduleModal() {
    renderScheduleEditorList();
    const modal = document.getElementById('schedule-modal');
    if (modal) modal.style.display = 'flex';
}

function closeScheduleModal() {
    const modal = document.getElementById('schedule-modal');
    if (modal) modal.style.display = 'none';
}

function addScheduleClass() {
    const day = Number(document.getElementById('sch-add-day')?.value || 1);
    const start = document.getElementById('sch-add-start')?.value || '08:30';
    const end = document.getElementById('sch-add-end')?.value || '09:25';
    const subject = document.getElementById('sch-add-subject')?.value.trim() || '';
    const room = document.getElementById('sch-add-room')?.value.trim() || '';

    if (!subject) {
        showToast('Indica el nombre de la asignatura', 'error');
        return;
    }
    if (timeToMinutes(end) <= timeToMinutes(start)) {
        showToast('La hora de fin debe ser posterior a la de inicio', 'error');
        return;
    }

    state.schedule.push({
        id: 'sch-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        day,
        start,
        end,
        subject,
        room
    });
    document.getElementById('sch-add-subject').value = '';
    saveState();
    renderScheduleEditorList();
    renderScheduleWidget();
    showToast('Clase añadida al horario', 'success');
}

function editScheduleClass(id) {
    const item = state.schedule.find(c => c.id === id);
    if (!item) return;

    openEditItemModal({
        title: '✏️ Editar Asignatura del Horario',
        fields: [
            {
                key: 'day',
                label: 'Día de la semana',
                type: 'select',
                value: String(item.day),
                options: [1, 2, 3, 4, 5].map(d => ({ value: String(d), label: DAY_NAMES[d] }))
            },
            { key: 'start', label: 'Hora de inicio', type: 'time', value: item.start },
            { key: 'end', label: 'Hora de fin', type: 'time', value: item.end },
            { key: 'subject', label: 'Asignatura', type: 'text', value: item.subject },
            { key: 'room', label: 'Aula', type: 'text', value: item.room || '' }
        ],
        onSave: values => {
            const day = Number(values.day);
            const start = (values.start || '').trim();
            const end = (values.end || '').trim();
            const subject = (values.subject || '').trim();
            const room = (values.room || '').trim();

            if (!subject) {
                showToast('La asignatura no puede estar vacía', 'error');
                return false;
            }
            if (!start || !end || timeToMinutes(end) <= timeToMinutes(start)) {
                showToast('La hora de fin debe ser posterior a la de inicio', 'error');
                return false;
            }

            const prevItem = { ...item };
            item.day = [1, 2, 3, 4, 5].includes(day) ? day : item.day;
            item.start = start;
            item.end = end;
            item.subject = subject;
            item.room = room;

            saveState();
            renderScheduleEditorList();
            renderScheduleWidget();
            showToast('Asignatura actualizada', 'success', registerUndo('editar asignatura', () => {
                Object.assign(item, prevItem);
                saveState();
                renderScheduleEditorList();
                renderScheduleWidget();
            }));
            return true;
        }
    });
}

function deleteScheduleClass(id) {
    const idx = state.schedule.findIndex(c => c.id === id);
    if (idx === -1) return;
    const [removed] = state.schedule.splice(idx, 1);
    saveState();
    renderScheduleEditorList();
    renderScheduleWidget();
    showToast('Clase eliminada', 'info', registerUndo('eliminar asignatura', () => {
        state.schedule.splice(idx, 0, removed);
        saveState();
        renderScheduleEditorList();
        renderScheduleWidget();
    }));
}

function clearSchedule() {
    const prevSchedule = structuredClone(state.schedule);
    state.schedule = [];
    saveState();
    renderScheduleEditorList();
    renderScheduleWidget();
    showToast('Horario vaciado', 'info', registerUndo('vaciar horario', () => {
        state.schedule = prevSchedule;
        saveState();
        renderScheduleEditorList();
        renderScheduleWidget();
    }));
}

function exportScheduleJson() {
    const blob = new Blob([JSON.stringify(state.schedule, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'horario-devworkspace.json';
    a.click();
    URL.revokeObjectURL(url);
}

function importScheduleJson(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
        try {
            const parsed = JSON.parse(e.target.result);
            if (!Array.isArray(parsed)) throw new Error('No es array');
            state.schedule = parsed.filter(c => c && c.subject && c.start && c.end);
            saveState();
            renderScheduleEditorList();
            renderScheduleWidget();
            showToast('Horario importado', 'success');
        } catch (_) {
            showToast('JSON de horario inválido', 'error');
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

function renderScheduleEditorList() {
    const box = document.getElementById('schedule-list-editor');
    if (!box) return;
    const sorted = [...(state.schedule || [])].sort((a, b) => (Number(a.day) - Number(b.day)) || (timeToMinutes(a.start) - timeToMinutes(b.start)));
    if (sorted.length === 0) {
        box.innerHTML = '<div class="mono-muted">No hay clases registradas.</div>';
        return;
    }
    box.innerHTML = sorted.map(c => `
        <div class="grade-item-row">
            <span><strong>${escapeHtml(DAY_NAMES[c.day] || '')}</strong> ${escapeHtml(c.start)}-${escapeHtml(c.end)} · <strong>${escapeHtml(c.subject)}</strong> <span class="mono-muted">(${escapeHtml(c.room || '-')})</span></span>
            <div class="filter-pills-row">
                <button type="button" class="btn-icon" onclick="editScheduleClass('${escapeHtml(c.id)}')" title="Editar asignatura" aria-label="Editar asignatura">✏️</button>
                <button type="button" class="btn-icon" onclick="deleteScheduleClass('${escapeHtml(c.id)}')" title="Eliminar asignatura" aria-label="Eliminar asignatura">🗑️</button>
            </div>
        </div>
    `).join('');
}

/* ============================================================================
   5. ENTREGAS, EXÁMENES Y TAREAS
   ============================================================================ */
function setDeliveriesFilter(filter) {
    state.deliveriesFilter = filter;
    saveState();
    ['all', 'pending', 'soon', 'exam', 'practice'].forEach(f => {
        document.getElementById(`deliv-filter-${f}`)?.classList.toggle('active', f === filter);
    });
    renderDeliveries();
}

function addDelivery() {
    const title = document.getElementById('deliv-title')?.value.trim() || '';
    const subject = document.getElementById('deliv-subject')?.value.trim() || 'General';
    const type = document.getElementById('deliv-type')?.value || 'Práctica';
    const dt = document.getElementById('deliv-datetime')?.value || '';
    const alertMins = Number(document.getElementById('deliv-alert-mins')?.value || 0);

    if (!title || !dt) {
        showToast('Completa título y fecha/hora de entrega', 'error');
        return;
    }

    state.deliveries.push({
        id: 'dlv-' + Date.now(),
        title,
        subject,
        type,
        datetime: dt,
        alertMins,
        done: false
    });
    document.getElementById('deliv-title').value = '';
    document.getElementById('deliv-datetime').value = '';
    document.getElementById('form-add-delivery').style.display = 'none';
    saveState();
    renderDeliveries();
    showToast('Entrega registrada', 'success');
}

function toggleDeliveryDone(id) {
    const item = state.deliveries.find(d => d.id === id);
    if (!item) return;
    item.done = !item.done;
    saveState();
    renderDeliveries();
}

function editDelivery(id) {
    const item = state.deliveries.find(d => d.id === id);
    if (!item) return;
    openEditItemModal({
        title: '✏️ Editar Entrega / Examen',
        fields: [
            { key: 'title', label: 'Título', type: 'text', value: item.title },
            { key: 'subject', label: 'Módulo', type: 'text', value: item.subject },
            {
                key: 'type',
                label: 'Tipo',
                type: 'select',
                value: item.type,
                options: [
                    { value: 'Práctica', label: 'Práctica' },
                    { value: 'Examen', label: 'Examen' },
                    { value: 'Proyecto', label: 'Proyecto' }
                ]
            },
            { key: 'datetime', label: 'Fecha y hora', type: 'datetime-local', value: item.datetime }
        ],
        onSave: vals => {
            if (!vals.title.trim() || !vals.datetime) {
                showToast('Título y fecha son obligatorios', 'error');
                return false;
            }
            item.title = vals.title.trim();
            item.subject = vals.subject.trim() || 'General';
            item.type = vals.type;
            item.datetime = vals.datetime;
            saveState();
            renderDeliveries();
            showToast('Entrega actualizada', 'success');
            return true;
        }
    });
}

function deleteDelivery(id) {
    const idx = state.deliveries.findIndex(d => d.id === id);
    if (idx === -1) return;
    const [removed] = state.deliveries.splice(idx, 1);
    saveState();
    renderDeliveries();
    showToast('Entrega eliminada', 'info', registerUndo('eliminar entrega', () => {
        state.deliveries.splice(idx, 0, removed);
        saveState();
        renderDeliveries();
    }));
}

function formatCountdown(targetMs) {
    const diff = targetMs - Date.now();
    if (diff <= 0) return { label: 'Vencida', cls: 'cd-urgent' };
    const totalMins = Math.floor(diff / 60000);
    const hours = Math.floor(totalMins / 60);
    const days = Math.floor(hours / 24);
    if (days >= 1) {
        return { label: `En ${days}d ${hours % 24}h`, cls: days <= 2 ? 'cd-warn' : 'cd-ok' };
    }
    return { label: `En ${hours}h ${totalMins % 60}m`, cls: hours < 12 ? 'cd-urgent' : 'cd-warn' };
}

function renderDeliveries() {
    const list = document.getElementById('deliveries-list');
    if (!list) return;

    const filter = state.deliveriesFilter || 'all';
    const nowMs = Date.now();

    const filtered = (state.deliveries || [])
        .filter(d => {
            const tMs = new Date(d.datetime).getTime();
            if (filter === 'pending') return !d.done;
            if (filter === 'soon') return !d.done && Number.isFinite(tMs) && (tMs - nowMs) <= 48 * 3600 * 1000;
            if (filter === 'exam') return d.type === 'Examen';
            if (filter === 'practice') return d.type !== 'Examen';
            return true;
        })
        .sort((a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime());

    if (filtered.length === 0) {
        list.innerHTML = '<div class="mono-muted">No hay entregas o exámenes en este filtro.</div>';
        return;
    }

    list.innerHTML = filtered.map(d => {
        const tMs = new Date(d.datetime).getTime();
        const cd = d.done
            ? { label: 'Completada', cls: 'cd-done' }
            : (Number.isFinite(tMs) ? formatCountdown(tMs) : { label: 'Fecha N/D', cls: 'cd-ok' });
        const prettyDate = Number.isFinite(tMs) ? new Date(tMs).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : d.datetime;
        return `
            <div class="deadline-card-item">
                <div class="deadline-card-top">
                    <label class="checkbox-inline">
                        <input type="checkbox" ${d.done ? 'checked' : ''} onchange="toggleDeliveryDone('${escapeHtml(d.id)}')">
                        <span class="deadline-title" style="${d.done ? 'text-decoration:line-through;opacity:0.65;' : ''}">${escapeHtml(d.title)}</span>
                    </label>
                    <span class="countdown-badge ${cd.cls}">${escapeHtml(cd.label)}</span>
                </div>
                <div class="form-inline-between">
                    <div class="deadline-meta">
                        <span>📚 ${escapeHtml(d.subject)}</span>
                        <span>🏷️ ${escapeHtml(d.type)}</span>
                        <span>🗓️ ${escapeHtml(prettyDate)}</span>
                    </div>
                    <div class="filter-pills-row">
                        <button type="button" class="btn-icon" onclick="editDelivery('${escapeHtml(d.id)}')" aria-label="Editar entrega">✏️</button>
                        <button type="button" class="btn-icon" onclick="deleteDelivery('${escapeHtml(d.id)}')" aria-label="Eliminar entrega">🗑️</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

async function enableDeadlineNotifications() {
    if (!('Notification' in window)) {
        showToast('Este navegador no soporta notificaciones nativas', 'error');
        return;
    }
    const perm = await Notification.requestPermission();
    showToast(perm === 'granted' ? 'Avisos nativos activados' : 'Permiso de notificación no concedido', perm === 'granted' ? 'success' : 'info');
}

function checkDeadlineAlerts() {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const now = Date.now();
    (state.deliveries || []).forEach(d => {
        if (d.done || !d.alertMins) return;
        const targetMs = new Date(d.datetime).getTime();
        if (!Number.isFinite(targetMs)) return;
        const alertAt = targetMs - (Number(d.alertMins) * 60000);
        const key = `${d.id}_${d.alertMins}`;
        if (now >= alertAt && now <= targetMs + 60000 && !state.notifiedDeadlines.includes(key)) {
            state.notifiedDeadlines.push(key);
            saveState();
            try {
                new Notification(`⏳ Próxima entrega: ${d.title}`, {
                    body: `${d.subject} (${d.type}) — vence ${new Date(targetMs).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`
                });
            } catch (_) {}
        }
    });
}

/* Tareas */
function getTodayKey() {
    return getMadridDateKey(getNow());
}

function addTask() {
    const input = document.getElementById('task-text');
    const text = input?.value.trim() || '';
    if (!text) return;
    const priority = document.getElementById('task-priority')?.value || 'medium';
    const block = document.getElementById('task-block')?.value || 'afternoon';
    const date = document.getElementById('task-date')?.value || '';
    const repeat = document.getElementById('task-repeat')?.value || '';

    state.tasks.unshift({
        id: 't-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        text,
        done: false,
        priority,
        block,
        date,
        repeat,
        subtasks: [],
        completedPomos: 0
    });
    input.value = '';
    saveState();
    renderTasks();
    renderStatsAndChart();
    populatePomodoroTaskSelect();
}

function toggleTaskDone(id) {
    const t = state.tasks.find(x => x.id === id);
    if (!t) return;
    const wasDone = t.done;
    t.done = !t.done;
    if (!wasDone && t.done && t.repeat) {
        const baseDate = t.date || getTodayKey();
        const nextDate = getNextRepeatDate(baseDate, t.repeat);
        state.tasks.unshift({
            id: 't-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
            text: t.text,
            done: false,
            priority: t.priority,
            block: t.block,
            date: nextDate,
            repeat: t.repeat,
            subtasks: (t.subtasks || []).map(s => ({ id: 'sub-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5), text: s.text, done: false })),
            completedPomos: 0
        });
        showToast(`Tarea repetida programada para ${nextDate}`, 'info');
    }
    saveState();
    renderTasks();
    renderStatsAndChart();
    populatePomodoroTaskSelect();
}

function addTaskSubtask(taskId, inputEl) {
    const text = (inputEl?.value || '').trim();
    if (!text) return;
    const task = state.tasks.find(x => x.id === taskId);
    if (!task) return;
    if (!Array.isArray(task.subtasks)) task.subtasks = [];
    task.subtasks.push({
        id: 'sub-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        text,
        done: false
    });
    inputEl.value = '';
    saveState();
    renderTasks();
}

function toggleTaskSubtask(taskId, subtaskId) {
    const task = state.tasks.find(x => x.id === taskId);
    if (!task || !Array.isArray(task.subtasks)) return;
    const sub = task.subtasks.find(s => s.id === subtaskId);
    if (!sub) return;
    sub.done = !sub.done;
    saveState();
    renderTasks();
}

function deleteTaskSubtask(taskId, subtaskId) {
    const task = state.tasks.find(x => x.id === taskId);
    if (!task || !Array.isArray(task.subtasks)) return;
    const idx = task.subtasks.findIndex(s => s.id === subtaskId);
    if (idx === -1) return;
    const [removed] = task.subtasks.splice(idx, 1);
    saveState();
    renderTasks();
    showToast('Subtarea eliminada', 'info', registerUndo('eliminar subtarea', () => {
        if (!Array.isArray(task.subtasks)) task.subtasks = [];
        task.subtasks.splice(idx, 0, removed);
        saveState();
        renderTasks();
    }));
}

function editTask(id) {
    const t = state.tasks.find(x => x.id === id);
    if (!t) return;
    openEditItemModal({
        title: '✏️ Editar Tarea',
        fields: [
            { key: 'text', label: 'Descripción', type: 'text', value: t.text },
            {
                key: 'priority',
                label: 'Prioridad',
                type: 'select',
                value: t.priority,
                options: [
                    { value: 'high', label: '🔴 Alta' },
                    { value: 'medium', label: '🟠 Media' },
                    { value: 'low', label: '🔵 Baja' }
                ]
            },
            {
                key: 'block',
                label: 'Bloque del día',
                type: 'select',
                value: t.block || 'afternoon',
                options: [
                    { value: 'morning', label: '🌅 Mañana' },
                    { value: 'afternoon', label: '☀️ Tarde' },
                    { value: 'night', label: '🌙 Noche' }
                ]
            },
            { key: 'date', label: 'Fecha objetivo', type: 'date', value: t.date || '' },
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
        ],
        onSave: vals => {
            if (!vals.text.trim()) {
                showToast('La tarea no puede estar vacía', 'error');
                return false;
            }
            t.text = vals.text.trim();
            t.priority = vals.priority;
            t.block = vals.block;
            t.date = vals.date || '';
            t.repeat = vals.repeat || '';
            saveState();
            renderTasks();
            renderStatsAndChart();
            populatePomodoroTaskSelect();
            showToast('Tarea actualizada', 'success');
            return true;
        }
    });
}

function deleteTask(id) {
    const idx = state.tasks.findIndex(x => x.id === id);
    if (idx === -1) return;
    const [removed] = state.tasks.splice(idx, 1);
    saveState();
    renderTasks();
    renderStatsAndChart();
    populatePomodoroTaskSelect();
    showToast('Tarea eliminada', 'info', registerUndo('eliminar tarea', () => {
        state.tasks.splice(idx, 0, removed);
        saveState();
        renderTasks();
        renderStatsAndChart();
        populatePomodoroTaskSelect();
    }));
}

function setTaskFilter(f) {
    state.taskFilter = f;
    saveState();
    ['all', 'pending', 'done', 'today', 'overdue'].forEach(key => {
        document.getElementById(`filter-${key}`)?.classList.toggle('active', key === f);
    });
    renderTasks();
}

function setTaskBlockFilter(block) {
    state.taskBlockFilter = block || 'all';
    saveState();
    renderTasks();
}

function setTaskSort(sortBy) {
    state.taskSort = sortBy;
    saveState();
    renderTasks();
}

function renderTasks() {
    const ul = document.getElementById('tasks-list');
    if (!ul) return;

    const today = getTodayKey();
    const prioRank = { high: 0, medium: 1, low: 2 };
    const blockRank = { morning: 0, afternoon: 1, night: 2 };
    const blockIcon = { morning: '🌅', afternoon: '☀️', night: '🌙' };
    const prioIcon = { high: '🔴', medium: '🟠', low: '🔵' };
    const repeatLabel = { daily: 'Diaria', weekly: 'Semanal', monthly: 'Mensual' };

    const items = (state.tasks || [])
        .filter(t => {
            if (state.taskFilter === 'pending') return !t.done;
            if (state.taskFilter === 'done') return t.done;
            if (state.taskFilter === 'today') return t.date === today;
            if (state.taskFilter === 'overdue') return !t.done && t.date && t.date < today;
            return true;
        })
        .filter(t => {
            if (!state.taskBlockFilter || state.taskBlockFilter === 'all') return true;
            return (t.block || 'afternoon') === state.taskBlockFilter;
        })
        .sort((a, b) => {
            if (state.taskSort === 'priority') return (prioRank[a.priority] ?? 1) - (prioRank[b.priority] ?? 1);
            if (state.taskSort === 'block') return (blockRank[a.block] ?? 1) - (blockRank[b.block] ?? 1);
            if (state.taskSort === 'date') return (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99');
            return 0;
        });

    if (items.length === 0) {
        ul.innerHTML = '<li class="mono-muted">No hay tareas en este filtro.</li>';
        return;
    }

    ul.innerHTML = items.map(t => {
        const subtasks = Array.isArray(t.subtasks) ? t.subtasks : [];
        const doneSubtasks = subtasks.filter(s => s.done).length;
        const subtaskSummary = subtasks.length > 0
            ? `<span class="subtask-progress-pill">☑️ ${doneSubtasks}/${subtasks.length}</span>`
            : '';
        const repeatBadge = t.repeat
            ? `<span class="mono-muted task-repeat-badge">🔁 ${escapeHtml(repeatLabel[t.repeat] || t.repeat)}</span>`
            : '';
        const pomoBadge = t.completedPomos
            ? `<span class="mono-muted task-pomo-badge">🍅 ${escapeHtml(String(t.completedPomos))}</span>`
            : '';

        const subtaskRows = subtasks.map(sub => `
            <div class="task-subtask-row ${sub.done ? 'subtask-done' : ''}">
                <label>
                    <input type="checkbox" ${sub.done ? 'checked' : ''} onchange="toggleTaskSubtask('${escapeHtml(t.id)}', '${escapeHtml(sub.id)}')">
                    <span>${escapeHtml(sub.text)}</span>
                </label>
                <button type="button" class="btn-icon" onclick="deleteTaskSubtask('${escapeHtml(t.id)}', '${escapeHtml(sub.id)}')" aria-label="Eliminar subtarea">🗑️</button>
            </div>
        `).join('');

        return `
            <li class="${t.done ? 'task-done' : ''}">
                <div class="task-main-row">
                    <label class="task-label">
                        <input type="checkbox" ${t.done ? 'checked' : ''} onchange="toggleTaskDone('${escapeHtml(t.id)}')">
                        <span>${prioIcon[t.priority] || '🟠'} ${blockIcon[t.block] || '☀️'} ${escapeHtml(t.text)}</span>
                    </label>
                    <div class="task-actions">
                        ${subtaskSummary}
                        ${pomoBadge}
                        ${repeatBadge}
                        ${t.date ? `<span class="mono-muted">${escapeHtml(t.date)}</span>` : ''}
                        <button type="button" class="btn-icon" onclick="editTask('${escapeHtml(t.id)}')" aria-label="Editar tarea">✏️</button>
                        <button type="button" class="btn-icon" onclick="deleteTask('${escapeHtml(t.id)}')" aria-label="Eliminar tarea">🗑️</button>
                    </div>
                </div>
                <div class="task-subtasks">
                    ${subtaskRows}
                    <div class="task-subtask-add">
                        <input type="text" placeholder="Añadir subtarea..." onkeydown="if(event.key==='Enter'){event.preventDefault();addTaskSubtask('${escapeHtml(t.id)}',this);}" aria-label="Nueva subtarea">
                        <button type="button" class="btn-ghost btn-sm" onclick="addTaskSubtask('${escapeHtml(t.id)}',this.previousElementSibling)">+ Subtarea</button>
                    </div>
                </div>
            </li>
        `;
    }).join('');
}

function exportTasksMarkdown() {
    const lines = (state.tasks || []).map(t => `- [${t.done ? 'x' : ' '}] ${t.text}${t.date ? ` (*${t.date}*)` : ''}`);
    copyToClipboard(lines.join('\n') || '- Sin tareas', 'Tareas copiadas en Markdown');
}

function populatePomodoroTaskSelect() {
    const sel = document.getElementById('pomo-linked-task');
    if (!sel) return;
    const pending = (state.tasks || []).filter(t => !t.done);
    sel.innerHTML = '<option value="">🎯 Sesión libre</option>' + pending.map(t => `<option value="${escapeHtml(t.id)}" ${state.pomodoro.linkedTaskId === t.id ? 'selected' : ''}>🎯 ${escapeHtml(t.text.slice(0, 36))}</option>`).join('');
}

function setPomodoroLinkedTask(taskId) {
    state.pomodoro.linkedTaskId = taskId || '';
    saveState();
}

/* ============================================================================
   6. POMODORO, AUDIO AMBIENTE Y ESTADÍSTICAS
   ============================================================================ */
let pomoInterval = null;
let audioCtx = null;
let audioGain = null;
let audioSourceNode = null;
let binauralOscA = null;
let binauralOscB = null;

function formatSeconds(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function renderPomodoroDisplay() {
    const el = document.getElementById('pomodoro-display');
    if (el) el.textContent = formatSeconds(state.pomodoro.remainingSeconds);
}

function startCustomPomodoro(mode) {
    const focusInput = Number(document.getElementById('pomo-focus-time')?.value || state.pomodoro.focusMins || 25);
    const breakInput = Number(document.getElementById('pomo-break-time')?.value || state.pomodoro.breakMins || 5);
    state.pomodoro.focusMins = Math.max(1, focusInput);
    state.pomodoro.breakMins = Math.max(1, breakInput);
    state.pomodoro.mode = mode;

    if (!state.pomodoro.running || state.pomodoro.remainingSeconds <= 0) {
        if (mode === 'break') {
            state.pomodoro.remainingSeconds = state.pomodoro.breakMins * 60;
        } else if (mode === 'exam') {
            state.pomodoro.remainingSeconds = 60 * 60;
        } else {
            state.pomodoro.remainingSeconds = state.pomodoro.focusMins * 60;
        }
    }

    state.pomodoro.running = true;
    saveState();
    renderPomodoroDisplay();

    if (pomoInterval) clearInterval(pomoInterval);
    pomoInterval = setInterval(() => {
        if (!state.pomodoro.running) return;
        state.pomodoro.remainingSeconds -= 1;
        if (state.pomodoro.remainingSeconds <= 0) {
            state.pomodoro.remainingSeconds = 0;
            state.pomodoro.running = false;
            clearInterval(pomoInterval);
            pomoInterval = null;

            if (state.pomodoro.mode === 'focus' || state.pomodoro.mode === 'exam') {
                const earnedMins = state.pomodoro.mode === 'exam' ? 60 : state.pomodoro.focusMins;
                recordFocusMinutes(earnedMins);
                if (state.pomodoro.linkedTaskId) {
                    const linked = state.tasks.find(t => t.id === state.pomodoro.linkedTaskId);
                    if (linked) linked.completedPomos = (linked.completedPomos || 0) + 1;
                }
                showToast(`¡Sesión completada! +${earnedMins} min registrados`, 'success');
            } else {
                showToast('Descanso finalizado. ¡Listo para otro bloque!', 'info');
            }
            saveState();
            renderStatsAndChart();
        }
        renderPomodoroDisplay();
    }, 1000);
}

function stopPomodoro() {
    state.pomodoro.running = false;
    if (pomoInterval) {
        clearInterval(pomoInterval);
        pomoInterval = null;
    }
    const focusMins = Math.max(1, Number(document.getElementById('pomo-focus-time')?.value || state.pomodoro.focusMins || 25));
    state.pomodoro.focusMins = focusMins;
    state.pomodoro.remainingSeconds = focusMins * 60;
    saveState();
    renderPomodoroDisplay();
}

function recordFocusMinutes(mins) {
    const add = Math.max(0, Number(mins) || 0);
    if (add <= 0) return;
    const today = getTodayKey();
    state.stats.focusMinutesToday = (state.stats.focusMinutesToday || 0) + add;
    state.stats.totalFocusMinutes = (state.stats.totalFocusMinutes || 0) + add;
    state.stats.dailyHistory[today] = (state.stats.dailyHistory[today] || 0) + add;

    if (state.stats.lastStudyDate !== today) {
        const yesterdayDate = new Date(getNow().getTime() - 86400000);
        const yesterdayKey = getMadridDateKey(yesterdayDate);
        state.stats.streakDays = (state.stats.lastStudyDate === yesterdayKey) ? ((state.stats.streakDays || 0) + 1) : 1;
        state.stats.lastStudyDate = today;
    }
}

function renderStatsAndChart() {
    const today = getTodayKey();
    const todayMins = state.stats.dailyHistory?.[today] ?? state.stats.focusMinutesToday ?? 0;
    const totalHours = ((state.stats.totalFocusMinutes || 0) / 60).toFixed(1);
    const streak = state.stats.streakDays || 0;
    const totalTasks = state.tasks.length;
    const doneTasks = state.tasks.filter(t => t.done).length;
    const ratio = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

    const elToday = document.getElementById('stat-focus-today');
    const elTotal = document.getElementById('stat-focus-total');
    const elStreak = document.getElementById('stat-streak');
    const elRatio = document.getElementById('stat-ratio');
    if (elToday) elToday.textContent = `${todayMins}m`;
    if (elTotal) elTotal.textContent = `${totalHours}h`;
    if (elStreak) elStreak.textContent = `🔥 ${streak}d`;
    if (elRatio) elRatio.textContent = `${ratio}%`;

    const barsBox = document.getElementById('study-bars-container');
    const sumEl = document.getElementById('chart-week-sum');
    if (!barsBox) return;

    const days = [];
    let weekSum = 0;
    for (let i = 6; i >= 0; i--) {
        const d = new Date(getNow().getTime() - (i * 86400000));
        const key = getMadridDateKey(d);
        const mins = Number(state.stats.dailyHistory?.[key] || 0);
        weekSum += mins;
        const label = d.toLocaleDateString('es-ES', { timeZone: 'Europe/Madrid', weekday: 'short' }).slice(0, 2);
        days.push({ label, mins });
    }
    if (sumEl) sumEl.textContent = `${weekSum} min`;

    const maxMins = Math.max(30, ...days.map(x => x.mins));
    barsBox.innerHTML = days.map(d => {
        const pct = Math.max(4, Math.round((d.mins / maxMins) * 100));
        return `
            <div class="chart-bar-col" title="${d.mins} min">
                <div class="chart-bar-fill" style="height:${pct}%"></div>
                <span class="chart-bar-day">${escapeHtml(d.label)}</span>
            </div>
        `;
    }).join('');
}

/* Generador de Audio Ambiente (Ruido Marrón / Rosa / Lluvia / Binaural) */
function stopAudioNodes() {
    try { if (audioSourceNode) audioSourceNode.stop(); } catch (_) {}
    try { if (binauralOscA) binauralOscA.stop(); } catch (_) {}
    try { if (binauralOscB) binauralOscB.stop(); } catch (_) {}
    audioSourceNode = null;
    binauralOscA = null;
    binauralOscB = null;
}

function startAudioNodes() {
    stopAudioNodes();
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) {
        audioCtx = new AudioContextClass();
        audioGain = audioCtx.createGain();
        audioGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const vol = Math.min(1, Math.max(0.01, (Number(state.audio.volume) || 40) / 100)) * 0.25;
    audioGain.gain.setValueAtTime(vol, audioCtx.currentTime);

    const type = state.audio.type || 'brown';
    if (type === 'binaural-alpha' || type === 'binaural-theta') {
        const baseFreq = 200;
        const beat = type === 'binaural-alpha' ? 10 : 6;
        const merger = audioCtx.createChannelMerger(2);
        binauralOscA = audioCtx.createOscillator();
        binauralOscB = audioCtx.createOscillator();
        binauralOscA.frequency.value = baseFreq;
        binauralOscB.frequency.value = baseFreq + beat;
        binauralOscA.connect(merger, 0, 0);
        binauralOscB.connect(merger, 0, 1);
        merger.connect(audioGain);
        binauralOscA.start();
        binauralOscB.start();
        return;
    }

    const bufferSize = audioCtx.sampleRate * 3;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    let b0 = 0, b1 = 0, b2 = 0;

    for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        if (type === 'brown') {
            data[i] = (lastOut + (0.02 * white)) / 1.02;
            lastOut = data[i];
            data[i] *= 2.8;
        } else if (type === 'pink') {
            b0 = 0.99765 * b0 + white * 0.0990460;
            b1 = 0.96300 * b1 + white * 0.2965164;
            b2 = 0.57000 * b2 + white * 1.0526913;
            data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.12;
        } else {
            data[i] = white * 0.22;
        }
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    if (type === 'rain') {
        const filter = audioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1100;
        filter.Q.value = 0.7;
        noise.connect(filter);
        filter.connect(audioGain);
    } else {
        noise.connect(audioGain);
    }
    noise.start();
    audioSourceNode = noise;
}

function toggleNoiseGenerator() {
    state.audio.playing = !state.audio.playing;
    if (state.audio.playing) {
        startAudioNodes();
    } else {
        stopAudioNodes();
    }
    updateAudioUi();
    saveState();
}

function handleAudioTypeChange() {
    state.audio.type = document.getElementById('audio-sound-type')?.value || 'brown';
    if (state.audio.playing) startAudioNodes();
    saveState();
}

function updateAudioVolume(val) {
    state.audio.volume = Number(val) || 40;
    const lbl = document.getElementById('audio-vol-text');
    if (lbl) lbl.textContent = `${state.audio.volume}%`;
    if (audioGain && audioCtx) {
        audioGain.gain.setValueAtTime((state.audio.volume / 100) * 0.25, audioCtx.currentTime);
    }
    saveState();
}

function updateAudioUi() {
    const btn = document.getElementById('btn-audio-toggle');
    const vis = document.getElementById('audio-visualizer');
    const sel = document.getElementById('audio-sound-type');
    const slider = document.getElementById('audio-volume');
    const lbl = document.getElementById('audio-vol-text');

    if (btn) btn.textContent = state.audio.playing ? '⏸ Pausar' : '▶ Audio';
    if (vis) vis.classList.toggle('audio-playing', Boolean(state.audio.playing));
    if (sel && state.audio.type) sel.value = state.audio.type;
    if (slider) slider.value = state.audio.volume ?? 40;
    if (lbl) lbl.textContent = `${state.audio.volume ?? 40}%`;
}

/* ============================================================================
   7. SCRATCHPAD MARKDOWN, HISTORIAL Y STICKY
   ============================================================================ */
let isScratchpadPreview = false;

function setNotesTab(tabName) {
    const currentText = document.getElementById('scratchpad')?.value;
    if (typeof currentText === 'string' && state.notes.activeTab) {
        state.notes.tabs[state.notes.activeTab] = currentText;
    }
    state.notes.activeTab = tabName;
    ['general', 'comandos', 'clases'].forEach(t => {
        document.getElementById(`tab-${t}`)?.classList.toggle('active', t === tabName);
    });
    const ta = document.getElementById('scratchpad');
    if (ta) {
        ta.value = state.notes.tabs[tabName] || '';
        updateScratchpadMetrics();
    }
    if (isScratchpadPreview) renderScratchpadPreview();
    saveState();
}

function updateScratchpadMetrics() {
    const ta = document.getElementById('scratchpad');
    const m = document.getElementById('scratchpad-metrics');
    if (!ta || !m) return;
    const text = ta.value || '';
    const lines = text ? text.split('\n').length : 0;
    m.textContent = `${lines} líneas • ${text.length} caracteres`;
}

function toggleScratchpadPreview() {
    isScratchpadPreview = !isScratchpadPreview;
    const ta = document.getElementById('scratchpad');
    const prev = document.getElementById('scratchpad-preview');
    const btn = document.getElementById('btn-notes-preview');
    if (btn) btn.classList.toggle('active', isScratchpadPreview);
    if (isScratchpadPreview) {
        if (ta) ta.classList.add('is-hidden');
        if (prev) {
            prev.classList.remove('is-hidden');
            renderScratchpadPreview();
        }
    } else {
        if (prev) prev.classList.add('is-hidden');
        if (ta) ta.classList.remove('is-hidden');
    }
}

function renderSimpleMarkdown(mdText) {
    const lines = String(mdText || '').split('\n');
    let html = '';
    let inCode = false;
    let inList = false;

    const inlineFormat = str => escapeHtml(str)
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>');

    for (const rawLine of lines) {
        if (rawLine.trim().startsWith('```')) {
            if (inList) { html += '</ul>'; inList = false; }
            if (!inCode) {
                html += '<pre><code>';
                inCode = true;
            } else {
                html += '</code></pre>';
                inCode = false;
            }
            continue;
        }
        if (inCode) {
            html += escapeHtml(rawLine) + '\n';
            continue;
        }
        if (/^###\s+/.test(rawLine)) {
            if (inList) { html += '</ul>'; inList = false; }
            html += `<h3>${inlineFormat(rawLine.replace(/^###\s+/, ''))}</h3>`;
        } else if (/^##\s+/.test(rawLine)) {
            if (inList) { html += '</ul>'; inList = false; }
            html += `<h2>${inlineFormat(rawLine.replace(/^##\s+/, ''))}</h2>`;
        } else if (/^#\s+/.test(rawLine)) {
            if (inList) { html += '</ul>'; inList = false; }
            html += `<h1>${inlineFormat(rawLine.replace(/^#\s+/, ''))}</h1>`;
        } else if (/^>\s+/.test(rawLine)) {
            if (inList) { html += '</ul>'; inList = false; }
            html += `<blockquote>${inlineFormat(rawLine.replace(/^>\s+/, ''))}</blockquote>`;
        } else if (/^[-*]\s+/.test(rawLine.trim())) {
            if (!inList) { html += '<ul>'; inList = true; }
            html += `<li>${inlineFormat(rawLine.trim().replace(/^[-*]\s+/, ''))}</li>`;
        } else if (rawLine.trim() === '') {
            if (inList) { html += '</ul>'; inList = false; }
            html += '<br>';
        } else {
            if (inList) { html += '</ul>'; inList = false; }
            html += `<p>${inlineFormat(rawLine)}</p>`;
        }
    }
    if (inCode) html += '</code></pre>';
    if (inList) html += '</ul>';
    return html;
}

function renderScratchpadPreview() {
    const prev = document.getElementById('scratchpad-preview');
    const ta = document.getElementById('scratchpad');
    if (prev && ta) prev.innerHTML = renderSimpleMarkdown(ta.value);
}

function wrapScratchpadSelection(prefix, suffix) {
    const ta = document.getElementById('scratchpad');
    if (!ta) return;
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? ta.value.length;
    const selected = ta.value.slice(start, end) || 'texto';
    ta.value = ta.value.slice(0, start) + prefix + selected + suffix + ta.value.slice(end);
    state.notes.tabs[state.notes.activeTab] = ta.value;
    updateScratchpadMetrics();
    saveState();
    ta.focus();
}

function insertNoteTemplate(tpl) {
    const templates = {
        clase: '\n## Apuntes de Clase\n- Tema:\n- Conceptos clave:\n- Tareas / Dudas:\n',
        comando: '\n## Comando\n```bash\n# Descripción\ncomando --flag\n```\n',
        practica: '\n## Análisis de Práctica\n- Objetivo:\n- Requisitos:\n- Casos de prueba:\n',
        readme: '\n## Proyecto\n- Descripción:\n- Ejecución:\n- Pendiente:\n'
    };
    if (!templates[tpl]) return;
    const ta = document.getElementById('scratchpad');
    if (!ta) return;
    ta.value += templates[tpl];
    state.notes.tabs[state.notes.activeTab] = ta.value;
    updateScratchpadMetrics();
    saveState();
}

function insertNoteTimestamp() {
    const ta = document.getElementById('scratchpad');
    if (!ta) return;
    const stamp = `[${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}] `;
    ta.value += (ta.value.endsWith('\n') || ta.value === '' ? '' : '\n') + stamp;
    state.notes.tabs[state.notes.activeTab] = ta.value;
    updateScratchpadMetrics();
    saveState();
}

function insertNoteCodeBlock() {
    const ta = document.getElementById('scratchpad');
    if (!ta) return;
    ta.value += '\n```text\n\n```\n';
    state.notes.tabs[state.notes.activeTab] = ta.value;
    updateScratchpadMetrics();
    saveState();
}

function toggleScratchpadFind() {
    toggleForm('scratchpad-find-bar');
}

function replaceInScratchpad(replaceAll) {
    const findStr = document.getElementById('sp-find-text')?.value || '';
    const replStr = document.getElementById('sp-replace-text')?.value || '';
    const ta = document.getElementById('scratchpad');
    if (!ta || !findStr) return;
    if (!ta.value.includes(findStr)) {
        showToast('Texto no encontrado', 'info');
        return;
    }
    ta.value = replaceAll ? ta.value.split(findStr).join(replStr) : ta.value.replace(findStr, replStr);
    state.notes.tabs[state.notes.activeTab] = ta.value;
    updateScratchpadMetrics();
    saveState();
    showToast('Reemplazo aplicado', 'success');
}

function toolCopy() {
    const ta = document.getElementById('scratchpad');
    if (ta) copyToClipboard(ta.value, 'Nota copiada');
}

function toolDownload() {
    const ta = document.getElementById('scratchpad');
    const content = ta ? ta.value : '';
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nota-${state.notes.activeTab || 'general'}.md`;
    a.click();
    URL.revokeObjectURL(url);
}

function openNoteHistoryModal() {
    renderNoteHistoryList();
    const m = document.getElementById('note-history-modal');
    if (m) m.style.display = 'flex';
}

function closeNoteHistoryModal() {
    const m = document.getElementById('note-history-modal');
    if (m) m.style.display = 'none';
}

function saveNoteRevisionManual() {
    const ta = document.getElementById('scratchpad');
    const content = ta ? ta.value : (state.notes.tabs[state.notes.activeTab] || '');
    if (!Array.isArray(state.notes.history)) state.notes.history = [];
    state.notes.history.unshift({
        id: 'rev-' + Date.now(),
        tab: state.notes.activeTab,
        date: new Date().toLocaleString('es-ES'),
        content
    });
    state.notes.history = state.notes.history.slice(0, 20);
    saveState();
    renderNoteHistoryList();
    showToast('Versión guardada en historial', 'success');
}

function restoreNoteRevision(id) {
    const rev = (state.notes.history || []).find(r => r.id === id);
    if (!rev) return;
    setNotesTab(rev.tab || 'general');
    state.notes.tabs[state.notes.activeTab] = rev.content;
    const ta = document.getElementById('scratchpad');
    if (ta) ta.value = rev.content;
    updateScratchpadMetrics();
    saveState();
    closeNoteHistoryModal();
    showToast('Versión de nota restaurada', 'success');
}

function renderNoteHistoryList() {
    const box = document.getElementById('note-history-list');
    if (!box) return;
    const list = state.notes.history || [];
    if (list.length === 0) {
        box.innerHTML = '<div class="mono-muted">Sin versiones guardadas todavía.</div>';
        return;
    }
    box.innerHTML = list.map(r => `
        <div class="hub-item-card">
            <div class="form-inline-between">
                <strong>🕒 ${escapeHtml(r.date)} · <span class="badge-version">${escapeHtml(r.tab)}</span></strong>
                <button type="button" class="btn-cyan btn-sm" onclick="restoreNoteRevision('${escapeHtml(r.id)}')">Restaurar</button>
            </div>
            <div class="mono-muted">${escapeHtml((r.content || '').slice(0, 110))}...</div>
        </div>
    `).join('');
}

function copyStickyNote() {
    const el = document.getElementById('sticky-note-input');
    if (el) copyToClipboard(el.value, 'Sticky copiado');
}

function clearStickyNote() {
    const el = document.getElementById('sticky-note-input');
    if (!el) return;
    const prev = el.value;
    el.value = '';
    state.notes.sticky = '';
    saveState();
    showToast('Sticky limpiado', 'info', registerUndo('limpiar sticky', () => {
        el.value = prev;
        state.notes.sticky = prev;
        saveState();
    }));
}
/* ============================================================================
   8. LIVE CODE STUDIO (HTML / CSS / JS SANDBOX)
   ============================================================================ */
let studioAutoRunTimer = null;

function switchStudioEditorTab(tab) {
    state.studio.activeTab = tab;
    ['html', 'css', 'js', 'saved'].forEach(t => {
        document.getElementById(`ed-tab-${t}`)?.classList.toggle('active', t === tab);
        document.getElementById(`ed-pane-${t}`)?.classList.toggle('active', t === tab);
    });
    if (tab === 'saved') {
        renderStudioSavedProjects();
    } else {
        updateStudioEditorMetrics();
    }
    saveState();
}

function updateStudioEditorMetrics() {
    const tab = state.studio.activeTab;
    const map = { html: 'code-html', css: 'code-css', js: 'code-js' };
    const el = document.getElementById(map[tab]);
    const label = document.getElementById('studio-editor-metrics');
    if (!el || !label) return;
    const lines = el.value ? el.value.split('\n').length : 0;
    label.textContent = `${lines} líneas · ${el.value.length} chars`;
}

function scheduleStudioAutoRun() {
    state.studio.html = document.getElementById('code-html')?.value || '';
    state.studio.css = document.getElementById('code-css')?.value || '';
    state.studio.js = document.getElementById('code-js')?.value || '';
    updateStudioEditorMetrics();
    saveState();

    const auto = document.getElementById('studio-autorun')?.checked;
    if (!auto) return;
    if (studioAutoRunTimer) clearTimeout(studioAutoRunTimer);
    studioAutoRunTimer = setTimeout(() => runStudioPreview(), 450);
}

function populateStudioFontSelect() {
    const sel = document.getElementById('studio-font-select');
    if (!sel) return;
    const fonts = state.loadedGoogleFonts || [];
    sel.innerHTML = '<option value="">🔤 Fuente Preview (Por defecto)</option>' +
        fonts.map(f => `<option value="${escapeHtml(f)}" ${state.studioPreviewFont === f ? 'selected' : ''}>${escapeHtml(f)}</option>`).join('');
}

function applyFontToStudioPreview(fontName) {
    state.studioPreviewFont = fontName || '';
    saveState();
    runStudioPreview();
}

function runStudioPreview() {
    const iframe = document.getElementById('studio-preview-iframe');
    if (!iframe) return;

    const htmlCode = document.getElementById('code-html')?.value ?? state.studio.html ?? '';
    const cssCode = document.getElementById('code-css')?.value ?? state.studio.css ?? '';
    const jsCode = document.getElementById('code-js')?.value ?? state.studio.js ?? '';
    const previewFont = state.studioPreviewFont || '';

    const fontLinkTag = previewFont
        ? `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${encodeURIComponent(previewFont)}:wght@400;600;700&display=swap"><style>body{font-family:'${previewFont.replace(/'/g, '')}',sans-serif;}</style>`
        : '';

    const bridgeScript = `<script>
(function(){
  const send = (level, args) => {
    try {
      const msg = Array.from(args).map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ');
      parent.postMessage({ source: 'devworkspace-studio', level, msg }, '*');
    } catch (_) {}
  };
  ['log','warn','error'].forEach(fn => {
    const orig = console[fn];
    console[fn] = function(){ send(fn, arguments); orig.apply(console, arguments); };
  });
  window.addEventListener('error', e => send('error', [e.message + ' (línea ' + e.lineno + ')']));
})();
<\/script>`;

    const srcDoc = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
${fontLinkTag}
<style>${cssCode}</style>
${bridgeScript}
</head>
<body>
${htmlCode}
<script>${jsCode}<\/script>
</body>
</html>`;

    iframe.srcdoc = srcDoc;
}

function appendStudioConsole(level, msg) {
    studioLogs.push({ level, msg, time: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) });
    if (studioLogs.length > 80) studioLogs.shift();
    renderStudioConsole();
}

function renderStudioConsole() {
    const out = document.getElementById('studio-console-output');
    const count = document.getElementById('studio-console-count');
    const filter = document.getElementById('studio-console-filter')?.value || 'all';
    if (!out) return;

    const visible = studioLogs.filter(l => filter === 'all' || l.level === filter);
    if (count) count.textContent = `${visible.length} logs`;
    out.innerHTML = visible.map(l => `<div class="console-line-${escapeHtml(l.level)}">[${escapeHtml(l.time)}] [${escapeHtml(l.level.toUpperCase())}] ${escapeHtml(l.msg)}</div>`).join('');
    out.scrollTop = out.scrollHeight;
}

function clearStudioConsole() {
    studioLogs = [];
    renderStudioConsole();
}

function setStudioViewport(widthCss) {
    const iframe = document.getElementById('studio-preview-iframe');
    if (iframe) iframe.style.width = widthCss;
    document.getElementById('vp-desktop')?.classList.toggle('active', widthCss === '100%');
    document.getElementById('vp-tablet')?.classList.toggle('active', widthCss === '768px');
    document.getElementById('vp-mobile')?.classList.toggle('active', widthCss === '375px');
}

function toggleStudioFullscreen() {
    document.getElementById('studio-workbench')?.classList.toggle('studio-fullscreen');
}

function formatStudioCode() {
    const tab = state.studio.activeTab;
    if (tab === 'css') {
        const el = document.getElementById('code-css');
        if (el) {
            el.value = el.value.replace(/\s*{\s*/g, ' {\n  ').replace(/;\s*/g, ';\n  ').replace(/\s*}\s*/g, '\n}\n').replace(/\n  \n}/g, '\n}');
            scheduleStudioAutoRun();
        }
    } else if (tab === 'html') {
        const el = document.getElementById('code-html');
        if (el) {
            el.value = el.value.replace(/>\s*</g, '>\n<');
            scheduleStudioAutoRun();
        }
    }
    showToast('Formato básico aplicado', 'info');
}

function inspectStudioDomStructure() {
    const html = document.getElementById('code-html')?.value || '';
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const ids = Array.from(doc.querySelectorAll('[id]')).map(el => `#${el.id} (${el.tagName.toLowerCase()})`);
    const classes = Array.from(new Set(Array.from(doc.querySelectorAll('[class]')).flatMap(el => Array.from(el.classList).map(c => `.${c}`))));
    appendStudioConsole('log', `DOM IDs: ${ids.join(', ') || 'ninguno'} | Clases: ${classes.join(', ') || 'ninguna'}`);
}

function loadStudioTemplate(tpl) {
    const templates = {
        blank: {
            title: 'HTML5 Base',
            html: '<main class="container">\n  <h1>Hola DevWorkspace</h1>\n  <p>Empieza a construir tu interfaz.</p>\n</main>',
            css: 'body { font-family: system-ui, sans-serif; padding: 2rem; background: #0f172a; color: #f8fafc; }\n.container { max-width: 720px; margin: auto; }',
            js: 'console.log("Plantilla base cargada");'
        },
        cybercard: DEFAULT_STUDIO_PROJECTS[0],
        flexgrid: {
            title: 'Layout Flexbox + Grid',
            html: '<header class="top">Navbar Flex</header>\n<section class="grid">\n  <article class="box">Tarjeta 1</article>\n  <article class="box">Tarjeta 2</article>\n  <article class="box">Tarjeta 3</article>\n</section>',
            css: 'body { margin: 0; font-family: sans-serif; background: #111827; color: #fff; }\n.top { display: flex; justify-content: space-between; padding: 1rem 2rem; background: #1f2937; }\n.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 1rem; padding: 1.5rem; }\n.box { background: #1e293b; border: 1px solid #38bdf8; padding: 1.5rem; border-radius: 8px; }',
            js: ''
        },
        domlab: {
            title: 'Práctica JavaScript DOM',
            html: '<div class="app">\n  <input id="item-in" placeholder="Nuevo elemento...">\n  <button id="item-add">Añadir</button>\n  <ul id="item-ul"></ul>\n</div>',
            css: 'body { font-family: sans-serif; padding: 20px; background: #090d16; color: #e2e8f0; }\ninput, button { padding: 8px; border-radius: 6px; border: 1px solid #38bdf8; background: #0f172a; color: #fff; }',
            js: 'const inp = document.getElementById("item-in");\nconst ul = document.getElementById("item-ul");\ndocument.getElementById("item-add").onclick = () => {\n  if (!inp.value.trim()) return;\n  const li = document.createElement("li");\n  li.textContent = inp.value;\n  ul.appendChild(li);\n  inp.value = "";\n};'
        }
    };
    const chosen = templates[tpl];
    if (!chosen) return;
    document.getElementById('studio-project-title').value = chosen.title;
    document.getElementById('code-html').value = chosen.html;
    document.getElementById('code-css').value = chosen.css;
    document.getElementById('code-js').value = chosen.js;
    scheduleStudioAutoRun();
    runStudioPreview();
    showToast(`Plantilla "${chosen.title}" cargada`, 'success');
}

function injectStudioCdn(cdn) {
    const snippets = {
        tailwind: '<script src="https://cdn.tailwindcss.com"><\/script>\n',
        bootstrap: '<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">\n',
        alpine: '<script defer src="https://cdn.jsdelivr.net/npm/alpinejs@3.x.x/dist/cdn.min.js"><\/script>\n',
        chartjs: '<script src="https://cdn.jsdelivr.net/npm/chart.js"><\/script>\n'
    };
    if (!snippets[cdn]) return;
    const htmlEl = document.getElementById('code-html');
    if (htmlEl && !htmlEl.value.includes(snippets[cdn].trim())) {
        htmlEl.value = snippets[cdn] + htmlEl.value;
        scheduleStudioAutoRun();
        runStudioPreview();
        showToast(`CDN ${cdn} inyectado en HTML`, 'success');
    }
}

function saveStudioProject() {
    const title = document.getElementById('studio-project-title')?.value.trim() || 'Proyecto Sin Título';
    const html = document.getElementById('code-html')?.value || '';
    const css = document.getElementById('code-css')?.value || '';
    const js = document.getElementById('code-js')?.value || '';
    const existing = state.studio.projects.find(p => p.title.toLowerCase() === title.toLowerCase());

    if (existing) {
        existing.html = html;
        existing.css = css;
        existing.js = js;
        existing.updatedAt = new Date().toLocaleString('es-ES');
        state.studio.activeProjectId = existing.id;
    } else {
        const newProj = {
            id: 'proj-' + Date.now(),
            title,
            updatedAt: new Date().toLocaleString('es-ES'),
            html,
            css,
            js
        };
        state.studio.projects.unshift(newProj);
        state.studio.activeProjectId = newProj.id;
    }
    state.studio.projectTitle = title;
    saveState();
    renderStudioSavedProjects();
    showToast(`Proyecto "${title}" guardado`, 'success');
}

function loadStudioSavedProject(id) {
    const proj = state.studio.projects.find(p => p.id === id);
    if (!proj) return;
    state.studio.activeProjectId = proj.id;
    state.studio.projectTitle = proj.title;
    document.getElementById('studio-project-title').value = proj.title;
    document.getElementById('code-html').value = proj.html || '';
    document.getElementById('code-css').value = proj.css || '';
    document.getElementById('code-js').value = proj.js || '';
    switchStudioEditorTab('html');
    runStudioPreview();
    showToast(`Cargado: ${proj.title}`, 'info');
}

function deleteStudioSavedProject(id) {
    const idx = state.studio.projects.findIndex(p => p.id === id);
    if (idx === -1) return;
    const [removed] = state.studio.projects.splice(idx, 1);
    saveState();
    renderStudioSavedProjects();
    showToast('Proyecto eliminado', 'info', registerUndo('eliminar proyecto web', () => {
        state.studio.projects.splice(idx, 0, removed);
        saveState();
        renderStudioSavedProjects();
    }));
}

function renderStudioSavedProjects() {
    const box = document.getElementById('studio-saved-projects-list');
    if (!box) return;
    const list = state.studio.projects || [];
    if (list.length === 0) {
        box.innerHTML = '<div class="mono-muted">No hay proyectos guardados todavía.</div>';
        return;
    }
    box.innerHTML = list.map(p => `
        <div class="hub-item-card">
            <div class="form-inline-between">
                <strong>📁 ${escapeHtml(p.title)}</strong>
                <div class="filter-pills-row">
                    <button type="button" class="btn-cyan btn-sm" onclick="loadStudioSavedProject('${escapeHtml(p.id)}')">Abrir</button>
                    <button type="button" class="btn-icon" onclick="deleteStudioSavedProject('${escapeHtml(p.id)}')" aria-label="Eliminar proyecto">🗑️</button>
                </div>
            </div>
            <div class="mono-muted">Actualizado: ${escapeHtml(p.updatedAt || 'Reciente')}</div>
        </div>
    `).join('');
}

function exportStudioSingleHtml() {
    const title = document.getElementById('studio-project-title')?.value.trim() || 'proyecto';
    const html = document.getElementById('code-html')?.value || '';
    const css = document.getElementById('code-css')?.value || '';
    const js = document.getElementById('code-js')?.value || '';
    const full = `<!DOCTYPE html>\n<html lang="es">\n<head>\n<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0">\n<title>${escapeHtml(title)}</title>\n<style>\n${css}\n</style>\n</head>\n<body>\n${html}\n<script>\n${js}\n<\/script>\n</body>\n</html>`;
    const blob = new Blob([full], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9-_]+/gi, '-')}.html`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Archivo .html exportado', 'success');
}

function importStudioHtmlFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
        const raw = String(e.target.result || '');
        const doc = new DOMParser().parseFromString(raw, 'text/html');
        const styles = Array.from(doc.querySelectorAll('style')).map(s => s.textContent).join('\n');
        const scripts = Array.from(doc.querySelectorAll('script:not([src])')).map(s => s.textContent).join('\n');
        doc.querySelectorAll('style, script:not([src])').forEach(el => el.remove());

        document.getElementById('studio-project-title').value = file.name.replace(/\.html?$/i, '');
        document.getElementById('code-html').value = doc.body ? doc.body.innerHTML.trim() : raw;
        document.getElementById('code-css').value = styles.trim();
        document.getElementById('code-js').value = scripts.trim();
        scheduleStudioAutoRun();
        runStudioPreview();
        showToast(`Archivo "${file.name}" importado`, 'success');
    };
    reader.readAsText(file);
    event.target.value = '';
}

/* ============================================================================
   9. ACADEMIA: KANBAN, NOTAS PONDERADAS, STUDY HUB Y PLANIFICADOR
   ============================================================================ */
function addKanbanTask() {
    const title = document.getElementById('kanban-new-title')?.value.trim() || '';
    const subject = document.getElementById('kanban-new-subject')?.value.trim() || 'General';
    const pomos = Math.max(1, Number(document.getElementById('kanban-new-pomos')?.value || 2));
    const priority = document.getElementById('kanban-new-prio')?.value || 'medium';
    if (!title) {
        showToast('Escribe el título del tema', 'error');
        return;
    }
    state.kanban.push({
        id: 'kb-' + Date.now(),
        title,
        subject,
        pomos,
        priority,
        status: 'todo'
    });
    document.getElementById('kanban-new-title').value = '';
    document.getElementById('form-kanban-add').style.display = 'none';
    saveState();
    renderKanban();
}

function moveKanbanTask(id, nextStatus) {
    const item = state.kanban.find(k => k.id === id);
    if (!item) return;
    item.status = nextStatus;
    saveState();
    renderKanban();
}

function deleteKanbanTask(id) {
    const idx = state.kanban.findIndex(k => k.id === id);
    if (idx === -1) return;
    const [removed] = state.kanban.splice(idx, 1);
    saveState();
    renderKanban();
    showToast('Tema eliminado', 'info', registerUndo('eliminar tema kanban', () => {
        state.kanban.splice(idx, 0, removed);
        saveState();
        renderKanban();
    }));
}

function toggleExamCramFilter() {
    state.examCramMode = !state.examCramMode;
    document.getElementById('btn-exam-cram-mode')?.classList.toggle('active', state.examCramMode);
    saveState();
    renderKanban();
}

function handleKanbanDragStart(event, id) {
    draggedKanbanId = id;
    event.currentTarget?.classList.add('dragging');
}

function handleKanbanDragEnd(event) {
    event.currentTarget?.classList.remove('dragging');
    document.querySelectorAll('.kanban-col').forEach(c => c.classList.remove('kanban-drop-hover'));
}

function initKanbanDragAndDrop() {
    document.querySelectorAll('.kanban-col').forEach(col => {
        col.addEventListener('dragover', e => {
            e.preventDefault();
            col.classList.add('kanban-drop-hover');
        });
        col.addEventListener('dragleave', () => col.classList.remove('kanban-drop-hover'));
        col.addEventListener('drop', e => {
            e.preventDefault();
            col.classList.remove('kanban-drop-hover');
            const targetStatus = col.dataset.kanbanCol;
            if (draggedKanbanId && targetStatus) {
                moveKanbanTask(draggedKanbanId, targetStatus);
                draggedKanbanId = null;
            }
        });
    });
}

function renderKanban() {
    const statuses = ['todo', 'doing', 'done'];
    const prioBadge = { high: '🔴', medium: '🟠', low: '🔵' };

    statuses.forEach(st => {
        const box = document.getElementById(`kanban-list-${st}`);
        const countEl = document.getElementById(`kanban-count-${st}`);
        if (!box) return;
        const items = (state.kanban || [])
            .filter(k => k.status === st)
            .filter(k => !state.examCramMode || k.priority === 'high');

        if (countEl) countEl.textContent = String(items.length);
        box.innerHTML = items.map(k => `
            <div class="kanban-card" draggable="true" ondragstart="handleKanbanDragStart(event, '${escapeHtml(k.id)}')" ondragend="handleKanbanDragEnd(event)">
                <div class="kanban-card-header">
                    <span class="kanban-subject-tag">${escapeHtml(k.subject)}</span>
                    <span>${prioBadge[k.priority] || '🟠'} 🍅${k.pomos}</span>
                </div>
                <div>${escapeHtml(k.title)}</div>
                <div class="kanban-card-footer">
                    <div>
                        ${st !== 'todo' ? `<button type="button" class="btn-icon" onclick="moveKanbanTask('${escapeHtml(k.id)}', '${st === 'done' ? 'doing' : 'todo'}')" aria-label="Mover atrás">◀</button>` : ''}
                        ${st !== 'done' ? `<button type="button" class="btn-icon" onclick="moveKanbanTask('${escapeHtml(k.id)}', '${st === 'todo' ? 'doing' : 'done'}')" aria-label="Mover adelante">▶</button>` : ''}
                    </div>
                    <button type="button" class="btn-icon" onclick="deleteKanbanTask('${escapeHtml(k.id)}')" aria-label="Eliminar tema">🗑️</button>
                </div>
            </div>
        `).join('');
    });
}

/* Calculadora de Notas Ponderadas */
function addGradeSubject() {
    const name = document.getElementById('new-grade-subj-name')?.value.trim() || '';
    const target = Number(document.getElementById('new-grade-subj-target')?.value || 5);
    const credits = Number(document.getElementById('new-grade-subj-credits')?.value || 6);
    if (!name) {
        showToast('Indica el nombre de la asignatura', 'error');
        return;
    }
    state.gradesSubjects.push({
        id: 'subj-' + Date.now(),
        name,
        target: Math.min(10, Math.max(0, target)),
        credits: Math.max(1, credits),
        items: []
    });
    document.getElementById('new-grade-subj-name').value = '';
    document.getElementById('form-add-grade-subject').style.display = 'none';
    saveState();
    renderGradesSubjects();
}

function addGradeItem(subjId) {
    const subj = state.gradesSubjects.find(s => s.id === subjId);
    if (!subj) return;
    openEditItemModal({
        title: `✚ Añadir Nota en ${subj.name}`,
        fields: [
            { key: 'name', label: 'Concepto (ej. Examen Parcial)', type: 'text', value: '' },
            { key: 'grade', label: 'Nota (0 - 10)', type: 'number', value: '7.5' },
            { key: 'weight', label: 'Peso (%)', type: 'number', value: '30' }
        ],
        onSave: vals => {
            const name = vals.name.trim();
            const grade = Math.min(10, Math.max(0, Number(vals.grade)));
            const weight = Math.min(100, Math.max(1, Number(vals.weight)));
            if (!name || !Number.isFinite(grade) || !Number.isFinite(weight)) {
                showToast('Completa concepto, nota y peso válidos', 'error');
                return false;
            }
            subj.items.push({ id: 'gr-' + Date.now(), name, grade, weight });
            saveState();
            renderGradesSubjects();
            return true;
        }
    });
}

function deleteGradeItem(subjId, itemId) {
    const subj = state.gradesSubjects.find(s => s.id === subjId);
    if (!subj) return;
    subj.items = subj.items.filter(i => i.id !== itemId);
    saveState();
    renderGradesSubjects();
}

function deleteGradeSubject(subjId) {
    state.gradesSubjects = state.gradesSubjects.filter(s => s.id !== subjId);
    saveState();
    renderGradesSubjects();
}

function renderGradesSubjects() {
    const box = document.getElementById('grades-subjects-container');
    const globalBadge = document.getElementById('global-course-avg-badge');
    if (!box) return;

    const subjects = state.gradesSubjects || [];
    if (subjects.length === 0) {
        box.innerHTML = '<div class="mono-muted">Añade un módulo para calcular medias ponderadas y nota necesaria.</div>';
        if (globalBadge) globalBadge.textContent = 'Media: --';
        return;
    }

    let weightedCourseSum = 0;
    let totalCredits = 0;

    box.innerHTML = subjects.map(s => {
        const totalWeight = s.items.reduce((acc, i) => acc + Number(i.weight || 0), 0);
        const earnedPoints = s.items.reduce((acc, i) => acc + (Number(i.grade || 0) * Number(i.weight || 0) / 100), 0);
        const currentAvg = totalWeight > 0 ? (earnedPoints / (totalWeight / 100)) : 0;

        if (totalWeight > 0) {
            weightedCourseSum += currentAvg * Number(s.credits || 1);
            totalCredits += Number(s.credits || 1);
        }

        const remainingWeight = Math.max(0, 100 - totalWeight);
        let simBanner = '';
        if (remainingWeight > 0) {
            const needed = ((Number(s.target || 5) - earnedPoints) / (remainingWeight / 100));
            const neededText = needed <= 0
                ? '🎯 Objetivo ya alcanzado con las notas actuales.'
                : needed > 10
                    ? `⚠️ Necesitarías ${needed.toFixed(2)} en el ${remainingWeight}% restante.`
                    : `🧮 Necesitas un <strong>${needed.toFixed(2)}</strong> en el ${remainingWeight}% restante para llegar a ${s.target}.`;
            simBanner = `<div class="grade-needed-banner">${neededText}</div>`;
        }

        const pass = currentAvg >= Number(s.target || 5);
        return `
            <div class="grade-subject-card">
                <div class="grade-subj-header">
                    <strong>${escapeHtml(s.name)} <span class="mono-muted">(${s.credits}h · Obj ${s.target})</span></strong>
                    <div class="filter-pills-row">
                        <span class="grade-subj-score ${pass ? 'score-pass' : 'score-fail'}">${currentAvg.toFixed(2)}</span>
                        <button type="button" class="btn-green btn-sm" onclick="addGradeItem('${escapeHtml(s.id)}')">+ Nota</button>
                        <button type="button" class="btn-icon" onclick="deleteGradeSubject('${escapeHtml(s.id)}')" aria-label="Eliminar módulo">🗑️</button>
                    </div>
                </div>
                <div class="grade-progress-bar-bg"><div class="grade-progress-bar-fill" style="width:${Math.min(100, totalWeight)}%"></div></div>
                ${simBanner}
                <div class="grade-items-list">
                    ${s.items.map(it => `
                        <div class="grade-item-row">
                            <span>${escapeHtml(it.name)} (${it.weight}%)</span>
                            <span><strong>${Number(it.grade).toFixed(2)}</strong> <button type="button" class="btn-icon" onclick="deleteGradeItem('${escapeHtml(s.id)}', '${escapeHtml(it.id)}')" aria-label="Borrar nota">✕</button></span>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }).join('');

    if (globalBadge) {
        const avg = totalCredits > 0 ? (weightedCourseSum / totalCredits).toFixed(2) : '--';
        globalBadge.textContent = `Media: ${avg}`;
    }
}

/* Study Hub: Flashcards, Bug Log y Dudas */
function setStudyHubTab(tab) {
    state.studyHub.activeTab = tab;
    ['flashcards', 'bugs', 'doubts'].forEach(t => {
        document.getElementById(`hub-tab-${t}`)?.classList.toggle('active', t === tab);
        document.getElementById(`hub-view-${t}`)?.classList.toggle('is-hidden', t !== tab);
    });
    saveState();
}

function getFilteredFlashcards() {
    const subjFilter = document.getElementById('fc-filter-subject')?.value || 'all';
    const unmasteredOnly = document.getElementById('fc-unmastered-only')?.checked || false;
    return (state.studyHub.flashcards || []).filter(fc => {
        if (subjFilter !== 'all' && fc.subject !== subjFilter) return false;
        if (unmasteredOnly && fc.mastered) return false;
        return true;
    });
}

function addFlashcard() {
    const subject = document.getElementById('fc-new-subj')?.value.trim() || 'General';
    const q = document.getElementById('fc-new-q')?.value.trim() || '';
    const a = document.getElementById('fc-new-a')?.value.trim() || '';
    if (!q || !a) {
        showToast('Completa pregunta y respuesta', 'error');
        return;
    }
    state.studyHub.flashcards.push({ id: 'fc-' + Date.now(), subject, q, a, mastered: false });
    document.getElementById('fc-new-q').value = '';
    document.getElementById('fc-new-a').value = '';
    document.getElementById('form-add-flashcard').style.display = 'none';
    isFlashcardFlipped = false;
    saveState();
    renderFlashcards();
}

function flipCurrentFlashcard() {
    isFlashcardFlipped = !isFlashcardFlipped;
    renderFlashcards();
}

function nextFlashcard() {
    const deck = getFilteredFlashcards();
    if (deck.length === 0) return;
    state.studyHub.currentCardIndex = ((state.studyHub.currentCardIndex || 0) + 1) % deck.length;
    isFlashcardFlipped = false;
    renderFlashcards();
}

function markFlashcardStatus(mastered) {
    const deck = getFilteredFlashcards();
    if (deck.length === 0) return;
    const idx = (state.studyHub.currentCardIndex || 0) % deck.length;
    deck[idx].mastered = mastered;
    isFlashcardFlipped = false;
    state.studyHub.currentCardIndex = idx + 1;
    saveState();
    renderFlashcards();
}

function deleteCurrentFlashcard() {
    const deck = getFilteredFlashcards();
    if (deck.length === 0) return;
    const idx = (state.studyHub.currentCardIndex || 0) % deck.length;
    const targetId = deck[idx].id;
    state.studyHub.flashcards = state.studyHub.flashcards.filter(c => c.id !== targetId);
    isFlashcardFlipped = false;
    saveState();
    renderFlashcards();
}

function renderFlashcards() {
    const stage = document.getElementById('flashcard-stage');
    const stats = document.getElementById('fc-deck-stats');
    const subjSel = document.getElementById('fc-filter-subject');
    if (!stage) return;

    if (subjSel) {
        const prevVal = subjSel.value;
        const subjects = Array.from(new Set((state.studyHub.flashcards || []).map(c => c.subject)));
        subjSel.innerHTML = '<option value="all">Todas las asignaturas</option>' +
            subjects.map(s => `<option value="${escapeHtml(s)}" ${s === prevVal ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('');
    }

    const deck = getFilteredFlashcards();
    const masteredTotal = (state.studyHub.flashcards || []).filter(c => c.mastered).length;
    if (stats) stats.textContent = `${masteredTotal}/${(state.studyHub.flashcards || []).length} dominadas`;

    if (deck.length === 0) {
        stage.innerHTML = '<div class="fc-hint">No hay tarjetas en este filtro. Añade una nueva con "+ Tarjeta".</div>';
        return;
    }

    const idx = (state.studyHub.currentCardIndex || 0) % deck.length;
    const card = deck[idx];
    stage.innerHTML = isFlashcardFlipped
        ? `<span class="badge-version">${escapeHtml(card.subject)} · Respuesta (${idx + 1}/${deck.length})</span><div class="fc-answer-text mt-6">${escapeHtml(card.a)}</div><div class="fc-hint mt-6">Clic para volver a la pregunta</div>`
        : `<span class="badge-version">${escapeHtml(card.subject)} · Pregunta (${idx + 1}/${deck.length})</span><div class="fc-question-text mt-6">${escapeHtml(card.q)}</div><div class="fc-hint mt-6">Clic para voltear</div>`;
}

function addBugLog() {
    const subject = document.getElementById('bug-new-subj')?.value.trim() || 'General';
    const error = document.getElementById('bug-new-error')?.value.trim() || '';
    const cause = document.getElementById('bug-new-cause')?.value.trim() || '';
    const fix = document.getElementById('bug-new-fix')?.value.trim() || '';
    if (!error) {
        showToast('Describe el mensaje de error', 'error');
        return;
    }
    state.studyHub.bugs.unshift({ id: 'bg-' + Date.now(), subject, error, cause, fix });
    ['bug-new-error', 'bug-new-cause', 'bug-new-fix'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    document.getElementById('form-add-bug').style.display = 'none';
    saveState();
    renderBugLogs();
}

function deleteBugLog(id) {
    state.studyHub.bugs = state.studyHub.bugs.filter(b => b.id !== id);
    saveState();
    renderBugLogs();
}

function renderBugLogs() {
    const box = document.getElementById('bug-log-list');
    if (!box) return;
    const q = (document.getElementById('bug-search-input')?.value || '').toLowerCase();
    const list = (state.studyHub.bugs || []).filter(b =>
        !q || b.subject.toLowerCase().includes(q) || b.error.toLowerCase().includes(q) || b.fix.toLowerCase().includes(q)
    );
    if (list.length === 0) {
        box.innerHTML = '<div class="mono-muted">Sin errores registrados.</div>';
        return;
    }
    box.innerHTML = list.map(b => `
        <div class="hub-item-card">
            <div class="form-inline-between">
                <strong>🐞 [${escapeHtml(b.subject)}] ${escapeHtml(b.error)}</strong>
                <button type="button" class="btn-icon" onclick="deleteBugLog('${escapeHtml(b.id)}')" aria-label="Eliminar bug">🗑️</button>
            </div>
            <div class="mono-muted">Causa: ${escapeHtml(b.cause || '-')}</div>
            <div>✅ Solución: ${escapeHtml(b.fix || '-')}</div>
        </div>
    `).join('');
}

function addClassDoubt() {
    const subject = document.getElementById('doubt-new-subj')?.value.trim() || 'Clase';
    const text = document.getElementById('doubt-new-text')?.value.trim() || '';
    if (!text) return;
    state.studyHub.doubts.unshift({ id: 'db-' + Date.now(), subject, text, resolved: false });
    document.getElementById('doubt-new-text').value = '';
    saveState();
    renderClassDoubts();
}

function toggleDoubtResolved(id) {
    const d = state.studyHub.doubts.find(x => x.id === id);
    if (!d) return;
    d.resolved = !d.resolved;
    saveState();
    renderClassDoubts();
}

function deleteClassDoubt(id) {
    state.studyHub.doubts = state.studyHub.doubts.filter(x => x.id !== id);
    saveState();
    renderClassDoubts();
}

function renderClassDoubts() {
    const box = document.getElementById('doubts-list');
    if (!box) return;
    const list = state.studyHub.doubts || [];
    if (list.length === 0) {
        box.innerHTML = '<div class="mono-muted">Sin dudas pendientes.</div>';
        return;
    }
    box.innerHTML = list.map(d => `
        <div class="grade-item-row">
            <label class="checkbox-inline">
                <input type="checkbox" ${d.resolved ? 'checked' : ''} onchange="toggleDoubtResolved('${escapeHtml(d.id)}')">
                <span style="${d.resolved ? 'text-decoration:line-through;opacity:0.6;' : ''}"><strong>[${escapeHtml(d.subject)}]</strong> ${escapeHtml(d.text)}</span>
            </label>
            <button type="button" class="btn-icon" onclick="deleteClassDoubt('${escapeHtml(d.id)}')" aria-label="Eliminar duda">🗑️</button>
        </div>
    `).join('');
}

function exportStudyHubMarkdown() {
    const fcs = (state.studyHub.flashcards || []).map(c => `- **${c.subject}**: ${c.q} → *${c.a}*`).join('\n');
    const bugs = (state.studyHub.bugs || []).map(b => `- **[${b.subject}] ${b.error}**: ${b.fix}`).join('\n');
    const doubts = (state.studyHub.doubts || []).map(d => `- [${d.resolved ? 'x' : ' '}] [${d.subject}] ${d.text}`).join('\n');
    copyToClipboard(`# Study Hub\n\n## Flashcards\n${fcs}\n\n## Bug Log\n${bugs}\n\n## Dudas\n${doubts}`, 'Study Hub copiado en Markdown');
}

/* Planificador de Examen & Proyectos */
function calculateStudyPlan() {
    const dateVal = document.getElementById('planner-exam-date')?.value || '';
    const topics = Math.max(1, Number(document.getElementById('planner-topics-count')?.value || 8));
    const minsPerTopic = Math.max(5, Number(document.getElementById('planner-mins-topic')?.value || 45));
    const out = document.getElementById('study-planner-result');
    if (!out) return;

    if (!dateVal) {
        out.textContent = 'Selecciona la fecha del examen.';
        return;
    }
    const target = new Date(`${dateVal}T09:00:00`);
    const daysLeft = Math.max(1, Math.ceil((target.getTime() - Date.now()) / 86400000));
    const totalMins = topics * minsPerTopic;
    const minsDay = Math.ceil(totalMins / daysLeft);
    const pomosDay = Math.ceil(minsDay / (state.pomodoro.focusMins || 25));

    out.innerHTML = `Quedan <strong>${daysLeft} días</strong> · Total: <strong>${(totalMins / 60).toFixed(1)}h</strong> → Ritmo recomendado: <strong>${minsDay} min/día</strong> (~${pomosDay} Pomodoros/día).`;
}

function addTeamProject() {
    const name = document.getElementById('proj-new-name')?.value.trim() || '';
    const repo = sanitizeUrl(document.getElementById('proj-new-repo')?.value || '');
    const working = document.getElementById('proj-new-working')?.value.trim() || '';
    const pending = document.getElementById('proj-new-pending')?.value.trim() || '';
    if (!name) {
        showToast('Indica el nombre del proyecto', 'error');
        return;
    }
    state.projects.unshift({ id: 'prj-' + Date.now(), name, repo, working, pending });
    ['proj-new-name', 'proj-new-repo', 'proj-new-working', 'proj-new-pending'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    document.getElementById('form-add-project').style.display = 'none';
    saveState();
    renderTeamProjects();
}

function deleteTeamProject(id) {
    state.projects = state.projects.filter(p => p.id !== id);
    saveState();
    renderTeamProjects();
}

function renderTeamProjects() {
    const box = document.getElementById('team-projects-list');
    if (!box) return;
    const list = state.projects || [];
    if (list.length === 0) {
        box.innerHTML = '<div class="mono-muted">Sin proyectos registrados.</div>';
        return;
    }
    box.innerHTML = list.map(p => `
        <div class="hub-item-card">
            <div class="form-inline-between">
                <strong>🚀 ${escapeHtml(p.name)}</strong>
                <div class="filter-pills-row">
                    ${p.repo ? `<a href="${escapeHtml(p.repo)}" target="_blank" rel="noopener noreferrer" class="footer-link-cyan">Repo ↗</a>` : ''}
                    <button type="button" class="btn-icon" onclick="deleteTeamProject('${escapeHtml(p.id)}')" aria-label="Eliminar proyecto">🗑️</button>
                </div>
            </div>
            <div class="mono-muted">✅ Hecho: ${escapeHtml(p.working || '-')}</div>
            <div class="mono-muted">⏳ Pendiente: ${escapeHtml(p.pending || '-')}</div>
        </div>
    `).join('');
}

/* ============================================================================
   10. DEV & SYSADMIN TOOLBOX, SERVIDORES, SNIPPETS Y ENLACES
   ============================================================================ */
function setToolboxTab(tab) {
    state.toolboxTab = tab;
    ['format', 'encode', 'regex', 'net', 'sys', 'gen'].forEach(t => {
        document.getElementById(`tb-tab-${t}`)?.classList.toggle('active', t === tab);
        document.getElementById(`tb-view-${t}`)?.classList.toggle('is-hidden', t !== tab);
    });
    saveState();
}

function tbFormatJson(minify) {
    const ta = document.getElementById('tb-json-input');
    const st = document.getElementById('tb-json-status');
    if (!ta) return;
    try {
        const parsed = JSON.parse(ta.value);
        ta.value = minify ? JSON.stringify(parsed) : JSON.stringify(parsed, null, 2);
        if (st) st.textContent = minify ? '✅ JSON minificado' : '✅ JSON formateado';
    } catch (e) {
        if (st) st.textContent = `❌ JSON inválido: ${e.message}`;
    }
}

function tbJsonToCsv() {
    const ta = document.getElementById('tb-json-input');
    const st = document.getElementById('tb-json-status');
    if (!ta) return;
    try {
        const arr = JSON.parse(ta.value);
        if (!Array.isArray(arr) || arr.length === 0) throw new Error('Debe ser un array de objetos');
        const headers = Array.from(new Set(arr.flatMap(o => Object.keys(o))));
        const rows = [headers.join(','), ...arr.map(o => headers.map(h => JSON.stringify(o[h] ?? '')).join(','))];
        ta.value = rows.join('\n');
        if (st) st.textContent = '✅ Convertido a CSV';
    } catch (e) {
        if (st) st.textContent = `❌ Error: ${e.message}`;
    }
}

function tbCsvToJson() {
    const ta = document.getElementById('tb-json-input');
    const st = document.getElementById('tb-json-status');
    if (!ta) return;
    const lines = ta.value.trim().split('\n').filter(Boolean);
    if (lines.length < 2) {
        if (st) st.textContent = '❌ Se requiere cabecera y al menos 1 fila';
        return;
    }
    const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
    const data = lines.slice(1).map(line => {
        const cols = line.split(',').map(c => c.trim().replace(/^"|"$/g, ''));
        return Object.fromEntries(headers.map((h, i) => [h, cols[i] ?? '']));
    });
    ta.value = JSON.stringify(data, null, 2);
    if (st) st.textContent = '✅ Convertido a JSON';
}

function tbFormatSql() {
    const ta = document.getElementById('tb-json-input');
    const st = document.getElementById('tb-json-status');
    if (!ta) return;
    const keywords = ['SELECT', 'FROM', 'WHERE', 'JOIN', 'LEFT JOIN', 'INNER JOIN', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM'];
    let sql = ta.value.replace(/\s+/g, ' ').trim();
    keywords.forEach(kw => {
        sql = sql.replace(new RegExp(`\\b${kw}\\b`, 'gi'), `\n${kw}`);
    });
    ta.value = sql.trim();
    if (st) st.textContent = '✅ SQL estructurado';
}

function tbEncodeAction(action) {
    const inp = document.getElementById('tb-encode-input')?.value || '';
    const out = document.getElementById('tb-encode-output');
    if (!out) return;
    try {
        if (action === 'b64e') {
            out.textContent = btoa(unescape(encodeURIComponent(inp)));
        } else if (action === 'b64d') {
            out.textContent = decodeURIComponent(escape(atob(inp.trim())));
        } else if (action === 'urle') {
            out.textContent = encodeURIComponent(inp);
        } else if (action === 'urld') {
            out.textContent = decodeURIComponent(inp);
        }
    } catch (e) {
        out.textContent = `❌ Error: ${e.message}`;
    }
}

function tbDecodeJwt() {
    const token = (document.getElementById('tb-encode-input')?.value || '').trim();
    const out = document.getElementById('tb-encode-output');
    if (!out) return;
    try {
        const parts = token.split('.');
        if (parts.length < 2) throw new Error('Token JWT inválido');
        const decodePart = str => JSON.parse(atob(str.replace(/-/g, '+').replace(/_/g, '/')));
        out.textContent = JSON.stringify({ header: decodePart(parts[0]), payload: decodePart(parts[1]) }, null, 2);
    } catch (e) {
        out.textContent = `❌ ${e.message}`;
    }
}

async function tbComputeHashes() {
    const text = document.getElementById('tb-encode-input')?.value || '';
    const out = document.getElementById('tb-encode-output');
    if (!out || !crypto?.subtle) return;
    const data = new TextEncoder().encode(text);
    const hashBuf = await crypto.subtle.digest('SHA-256', data);
    const hex = Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, '0')).join('');
    out.textContent = `SHA-256:\n${hex}`;
}

function runRegexTester() {
    const pattern = document.getElementById('tb-regex-pattern')?.value || '';
    const flags = document.getElementById('tb-regex-flags')?.value || 'g';
    const text = document.getElementById('tb-regex-text')?.value || '';
    const resEl = document.getElementById('tb-regex-result');
    if (!resEl) return;
    try {
        const rx = new RegExp(pattern, flags);
        const matches = text.match(rx) || [];
        resEl.textContent = `Coincidencias (${matches.length}): ${matches.slice(0, 20).join(' | ') || 'ninguna'}`;
    } catch (e) {
        resEl.textContent = `❌ Regex inválido: ${e.message}`;
    }
}

function runSimpleDiff() {
    const a = (document.getElementById('tb-regex-text')?.value || '').split('\n');
    const b = (document.getElementById('tb-diff-b')?.value || '').split('\n');
    const out = document.getElementById('tb-diff-output');
    if (!out) return;
    const maxLen = Math.max(a.length, b.length);
    const lines = [];
    for (let i = 0; i < maxLen; i++) {
        if (a[i] === b[i]) {
            lines.push(`  ${a[i] ?? ''}`);
        } else {
            if (a[i] !== undefined) lines.push(`- ${a[i]}`);
            if (b[i] !== undefined) lines.push(`+ ${b[i]}`);
        }
    }
    out.textContent = lines.join('\n');
}

function calculateSubnet() {
    const raw = document.getElementById('tb-ip-input')?.value || '192.168.1.50/24';
    const out = document.getElementById('tb-subnet-output');
    if (!out) return;
    try {
        const res = calcSubnetCore(raw);
        out.textContent = `Red: ${res.network}/${res.cidr}\nMáscara: ${res.mask}\nBroadcast: ${res.broadcast}\nRango útil: ${res.firstHost} - ${res.lastHost}\nHosts útiles: ${res.hosts}`;
    } catch (e) {
        out.textContent = `❌ ${e.message}`;
    }
}

function convertNumberBase(sourceBase, rawVal) {
    const parsed = parseBaseValue(sourceBase, rawVal);
    const ids = { dec: 'base-dec', bin: 'base-bin', hex: 'base-hex', oct: 'base-oct' };
    if (!parsed.valid) return;
    if (parsed.value === null) {
        Object.entries(ids).forEach(([k, id]) => {
            if (k !== sourceBase) {
                const el = document.getElementById(id);
                if (el) el.value = '';
            }
        });
        return;
    }
    const n = parsed.value;
    if (sourceBase !== 'dec') document.getElementById('base-dec').value = n.toString(10);
    if (sourceBase !== 'bin') document.getElementById('base-bin').value = n.toString(2);
    if (sourceBase !== 'hex') document.getElementById('base-hex').value = n.toString(16).toUpperCase();
    if (sourceBase !== 'oct') document.getElementById('base-oct').value = n.toString(8);
}

function updateChmodCalc() {
    const bit = id => (document.getElementById(id)?.checked ? 1 : 0);
    const u = bit('ch-ur') * 4 + bit('ch-uw') * 2 + bit('ch-ux');
    const g = bit('ch-gr') * 4 + bit('ch-gw') * 2 + bit('ch-gx');
    const o = bit('ch-or') * 4 + bit('ch-ow') * 2 + bit('ch-ox');
    const sym = ['ur', 'uw', 'ux', 'gr', 'gw', 'gx', 'or', 'ow', 'ox']
        .map((k, idx) => (bit(`ch-${k}`) ? 'rwx'[idx % 3] : '-'))
        .join('');
    const octEl = document.getElementById('chmod-octal');
    const symEl = document.getElementById('chmod-symbolic');
    if (octEl) octEl.textContent = `${u}${g}${o}`;
    if (symEl) symEl.textContent = sym;
}

function copyChmodCmd() {
    const oct = document.getElementById('chmod-octal')?.textContent || '755';
    copyToClipboard(`chmod ${oct} archivo`, `Copiado: chmod ${oct} archivo`);
}

function explainCronExpr() {
    const expr = (document.getElementById('cron-expr-input')?.value || '').trim();
    const out = document.getElementById('cron-explanation');
    if (!out) return;
    const parts = expr.split(/\s+/);
    if (parts.length !== 5) {
        out.textContent = 'Formato estándar: minuto hora día-mes mes día-semana (5 campos).';
        return;
    }
    out.textContent = `Minuto: ${parts[0]} | Hora: ${parts[1]} | Día mes: ${parts[2]} | Mes: ${parts[3]} | Día semana: ${parts[4]}`;
}

function generateMockUsers(count) {
    const names = ['Marcos', 'Lucía', 'Carlos', 'Elena', 'David', 'Sofía'];
    const roles = ['admin', 'developer', 'operator', 'auditor'];
    const users = Array.from({ length: count }, (_, idx) => {
        const name = names[idx % names.length];
        return {
            id: idx + 1,
            username: `${name.toLowerCase()}${10 + idx}`,
            email: `${name.toLowerCase()}${idx + 1}@devworkspace.local`,
            role: roles[idx % roles.length],
            active: true
        };
    });
    const out = document.getElementById('tb-gen-output');
    if (out) out.value = JSON.stringify(users, null, 2);
}

function generateUuidsAndDni() {
    const uuids = Array.from({ length: 3 }, () => crypto.randomUUID ? crypto.randomUUID() : `uuid-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    const letters = 'TRWAGMYFPDXBNJZSQVHLCKE';
    const num = Math.floor(10000000 + Math.random() * 89999999);
    const dni = `${num}${letters[num % 23]}`;
    const out = document.getElementById('tb-gen-output');
    if (out) out.value = `UUIDs:\n${uuids.join('\n')}\n\nDNI Prueba (España): ${dni}`;
}

function generateSecurePassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*_-';
    const arr = new Uint32Array(16);
    crypto.getRandomValues(arr);
    const pwd = Array.from(arr, n => chars[n % chars.length]).join('');
    const out = document.getElementById('tb-gen-output');
    if (out) out.value = pwd;
}

function loadBoilerplate(type) {
    const out = document.getElementById('tb-gen-output');
    if (!out) return;
    if (type === 'dockerfile') {
        out.value = 'FROM node:20-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --only=production\nCOPY . .\nEXPOSE 3000\nCMD ["node", "index.js"]';
    } else if (type === 'compose') {
        out.value = 'services:\n  app:\n    image: nginx:alpine\n    restart: unless-stopped\n    ports:\n      - "8080:80"\n    volumes:\n      - ./html:/usr/share/nginx/html:ro';
    }
}

/* Servidores, Snippets y Enlaces */
function addServer() {
    const name = document.getElementById('srv-name')?.value.trim() || '';
    const ip = document.getElementById('srv-ip')?.value.trim() || '';
    const port = document.getElementById('srv-port')?.value.trim() || '22';
    const creds = document.getElementById('srv-creds')?.value.trim() || 'root';
    const logs = document.getElementById('srv-logs')?.value.trim() || '';
    if (!name || !ip) {
        showToast('Nombre e IP/Dominio son obligatorios', 'error');
        return;
    }
    state.servers.unshift({ id: 'srv-' + Date.now(), name, ip, port, creds, logs });
    ['srv-name', 'srv-ip', 'srv-port', 'srv-creds', 'srv-logs'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    document.getElementById('form-servers').style.display = 'none';
    saveState();
    renderServers();
}

function deleteServer(id) {
    state.servers = state.servers.filter(s => s.id !== id);
    saveState();
    renderServers();
}

function renderServers() {
    const ul = document.getElementById('servers-list');
    if (!ul) return;
    const q = (document.getElementById('srv-search-filter')?.value || '').toLowerCase();
    const list = (state.servers || []).filter(s =>
        !q || s.name.toLowerCase().includes(q) || s.ip.toLowerCase().includes(q) || (s.logs || '').toLowerCase().includes(q)
    );
    if (list.length === 0) {
        ul.innerHTML = '<li class="mono-muted">Sin hosts coincidentes.</li>';
        return;
    }
    ul.innerHTML = list.map(s => {
        const sshCmd = `ssh -p ${s.port || '22'} ${s.creds || 'root'}@${s.ip}`;
        return `
            <li>
                <div>
                    <strong>${escapeHtml(s.name)}</strong> · <code>${escapeHtml(s.ip)}:${escapeHtml(s.port || '22')}</code>
                    <div class="mono-muted">User: ${escapeHtml(s.creds || 'root')}${s.logs ? ` · Logs: ${escapeHtml(s.logs)}` : ''}</div>
                </div>
                <div class="filter-pills-row">
                    <button type="button" class="btn-cyan btn-sm" onclick="copyToClipboard('${escapeHtml(sshCmd)}', 'SSH copiado')">SSH</button>
                    <button type="button" class="btn-icon" onclick="deleteServer('${escapeHtml(s.id)}')" aria-label="Eliminar servidor">🗑️</button>
                </div>
            </li>
        `;
    }).join('');
}

function exportServersJson() {
    copyToClipboard(JSON.stringify(state.servers, null, 2), 'Inventario JSON copiado');
}

function addInfraChangelog() {
    const inp = document.getElementById('infra-changelog-input');
    const text = inp?.value.trim() || '';
    if (!text) return;
    state.infraChangelog.unshift({
        id: 'chg-' + Date.now(),
        date: new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }),
        text
    });
    inp.value = '';
    saveState();
    renderInfraChangelog();
}

function renderInfraChangelog() {
    const box = document.getElementById('infra-changelog-list');
    if (!box) return;
    box.innerHTML = (state.infraChangelog || []).slice(0, 15).map(c =>
        `<div class="grade-item-row"><span><strong>[${escapeHtml(c.date)}]</strong> ${escapeHtml(c.text)}</span></div>`
    ).join('');
}

function addCustomSnippet() {
    const title = document.getElementById('snip-new-title')?.value.trim() || '';
    const cat = document.getElementById('snip-new-cat')?.value.trim() || 'Custom';
    const cmd = document.getElementById('snip-new-cmd')?.value.trim() || '';
    if (!title || !cmd) {
        showToast('Completa descripción y comando', 'error');
        return;
    }
    state.customSnippets.unshift({ id: 'csnp-' + Date.now(), cat, title, cmd });
    ['snip-new-title', 'snip-new-cat', 'snip-new-cmd'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    document.getElementById('form-add-snippet').style.display = 'none';
    saveState();
    renderSnippets();
}

function deleteCustomSnippet(id) {
    state.customSnippets = state.customSnippets.filter(s => s.id !== id);
    saveState();
    renderSnippets();
}

function renderSnippets() {
    const box = document.getElementById('snippet-list-container');
    if (!box) return;
    const userVal = document.getElementById('cli-var-user')?.value || 'root';
    const ipVal = document.getElementById('cli-var-ip')?.value || '192.168.1.10';
    const portVal = document.getElementById('cli-var-port')?.value || '22';
    state.cliVars = { user: userVal, ip: ipVal, port: portVal };

    const q = (document.getElementById('snippet-search')?.value || '').toLowerCase();
    const all = [...(state.customSnippets || []).map(s => ({ ...s, isCustom: true })), ...DEFAULT_SNIPPETS];
    const filtered = all.filter(s => !q || s.title.toLowerCase().includes(q) || s.cat.toLowerCase().includes(q) || s.cmd.toLowerCase().includes(q));

    box.innerHTML = filtered.map(s => {
        const resolved = s.cmd
            .replace(/\{\{USER\}\}/g, userVal)
            .replace(/\{\{IP\}\}/g, ipVal)
            .replace(/\{\{PORT\}\}/g, portVal);
        return `
            <div class="snippet-box">
                <div>
                    <div class="mono-muted">[${escapeHtml(s.cat)}] ${escapeHtml(s.title)}</div>
                    <div class="snippet-cmd-text">${escapeHtml(resolved)}</div>
                </div>
                <div class="filter-pills-row">
                    <button type="button" class="btn-cyan btn-sm" onclick="copyToClipboard('${escapeHtml(resolved)}', 'Comando copiado')">📋</button>
                    ${s.isCustom ? `<button type="button" class="btn-icon" onclick="deleteCustomSnippet('${escapeHtml(s.id)}')" aria-label="Eliminar snippet">🗑️</button>` : ''}
                </div>
            </div>
        `;
    }).join('');
}

function addBookmark() {
    const name = document.getElementById('bm-name')?.value.trim() || '';
    const url = sanitizeUrl(document.getElementById('bm-url')?.value || '');
    if (!name || !url) {
        showToast('Nombre y URL válidos requeridos', 'error');
        return;
    }
    state.bookmarks.unshift({ id: 'bm-' + Date.now(), name, url });
    document.getElementById('bm-name').value = '';
    document.getElementById('bm-url').value = '';
    document.getElementById('form-bookmarks').style.display = 'none';
    saveState();
    renderBookmarks();
}

function deleteBookmark(id) {
    state.bookmarks = state.bookmarks.filter(b => b.id !== id);
    saveState();
    renderBookmarks();
}

function renderBookmarks() {
    const ul = document.getElementById('bookmarks-list');
    if (!ul) return;
    ul.innerHTML = (state.bookmarks || []).map(b => `
        <li>
            <a href="${escapeHtml(b.url)}" target="_blank" rel="noopener noreferrer" class="footer-link-cyan">🔗 ${escapeHtml(b.name)}</a>
            <button type="button" class="btn-icon" onclick="deleteBookmark('${escapeHtml(b.id)}')" aria-label="Eliminar enlace">🗑️</button>
        </li>
    `).join('');
}

/* ============================================================================
   11. BUSCADOR GLOBAL, RESUMEN DIARIO, ATAJOS Y EXPORT/IMPORT
   ============================================================================ */
function openGlobalSearch() {
    const modal = document.getElementById('global-search-modal');
    const inp = document.getElementById('global-search-input');
    if (!modal || !inp) return;
    modal.style.display = 'flex';
    inp.value = '';
    selectedSearchIndex = -1;
    filterGlobalSearch();
    inp.focus();
}

function closeGlobalSearch() {
    const modal = document.getElementById('global-search-modal');
    if (modal) modal.style.display = 'none';
}

function filterGlobalSearch() {
    const q = (document.getElementById('global-search-input')?.value || '').trim().toLowerCase();
    const listEl = document.getElementById('global-search-results');
    if (!listEl) return;

    const results = [];
    (state.tasks || []).forEach(t => {
        if (!q || t.text.toLowerCase().includes(q)) {
            results.push({ type: 'Tarea', title: t.text, action: () => { switchWorkspace('cockpit'); closeGlobalSearch(); } });
        }
    });
    (state.deliveries || []).forEach(d => {
        if (!q || d.title.toLowerCase().includes(q) || d.subject.toLowerCase().includes(q)) {
            results.push({ type: d.type, title: `${d.title} (${d.subject})`, action: () => { switchWorkspace('cockpit'); closeGlobalSearch(); } });
        }
    });
    (state.studio.projects || []).forEach(p => {
        if (!q || p.title.toLowerCase().includes(q)) {
            results.push({ type: 'Code Studio', title: p.title, action: () => { switchWorkspace('studio'); loadStudioSavedProject(p.id); closeGlobalSearch(); } });
        }
    });
    (state.studyHub.flashcards || []).forEach(f => {
        if (!q || f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)) {
            results.push({ type: 'Flashcard', title: `${f.subject}: ${f.q}`, action: () => { switchWorkspace('academy'); setStudyHubTab('flashcards'); closeGlobalSearch(); } });
        }
    });
    (state.servers || []).forEach(s => {
        if (!q || s.name.toLowerCase().includes(q) || s.ip.toLowerCase().includes(q)) {
            results.push({ type: 'Servidor', title: `${s.name} (${s.ip})`, action: () => { switchWorkspace('devlab'); closeGlobalSearch(); } });
        }
    });

    globalSearchMatches = results.slice(0, 20);
    if (globalSearchMatches.length === 0) {
        listEl.innerHTML = '<li class="mono-muted">Sin resultados coincidentes.</li>';
        return;
    }

    listEl.innerHTML = globalSearchMatches.map((r, idx) => `
        <li class="search-result-item ${idx === selectedSearchIndex ? 'selected' : ''}" onclick="executeGlobalSearchMatch(${idx})">
            <span>${escapeHtml(r.title)}</span>
            <span class="badge-version">${escapeHtml(r.type)}</span>
        </li>
    `).join('');
}

function executeGlobalSearchMatch(idx) {
    const item = globalSearchMatches[idx];
    if (item && typeof item.action === 'function') item.action();
}

function handleGlobalSearchKeydown(event) {
    if (event.key === 'ArrowDown') {
        event.preventDefault();
        selectedSearchIndex = Math.min(globalSearchMatches.length - 1, selectedSearchIndex + 1);
        filterGlobalSearch();
    } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        selectedSearchIndex = Math.max(0, selectedSearchIndex - 1);
        filterGlobalSearch();
    } else if (event.key === 'Enter' && selectedSearchIndex >= 0) {
        event.preventDefault();
        executeGlobalSearchMatch(selectedSearchIndex);
    }
}

function generateDailySummaryModal() {
    const today = getTodayKey();
    const focusMins = state.stats.dailyHistory?.[today] ?? state.stats.focusMinutesToday ?? 0;
    const doneTasks = state.tasks.filter(t => t.done);
    const pendingTasks = state.tasks.filter(t => !t.done);
    const md = [
        `# 📊 Resumen de Jornada (${today})`,
        `- **Tiempo de enfoque:** ${focusMins} min`,
        `- **Racha actual:** ${state.stats.streakDays || 0} días`,
        `- **Tareas completadas (${doneTasks.length}):**`,
        ...(doneTasks.length ? doneTasks.map(t => `  - [x] ${t.text}`) : ['  - Ninguna todavía']),
        `- **Tareas pendientes (${pendingTasks.length}):**`,
        ...(pendingTasks.length ? pendingTasks.map(t => `  - [ ] ${t.text}`) : ['  - Todo al día'])
    ].join('\n');

    const out = document.getElementById('daily-summary-output');
    const modal = document.getElementById('daily-summary-modal');
    if (out) out.value = md;
    if (modal) modal.style.display = 'flex';
}

function closeDailySummaryModal() {
    const modal = document.getElementById('daily-summary-modal');
    if (modal) modal.style.display = 'none';
}

function openShortcutsModal() {
    const m = document.getElementById('shortcuts-modal');
    if (m) m.style.display = 'flex';
}

function closeShortcutsModal() {
    const m = document.getElementById('shortcuts-modal');
    if (m) m.style.display = 'none';
}

function closeAllModals() {
    document.querySelectorAll('.modal-overlay').forEach(m => { m.style.display = 'none'; });
}

function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `devworkspace-backup-${getTodayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON descargado', 'success');
}

function importData(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
        try {
            const parsed = JSON.parse(e.target.result);
            state = mergeState(createDefaultState(), parsed);
            saveState();
            renderAll();
            showToast('Backup importado correctamente', 'success');
        } catch (_) {
            showToast('Archivo JSON inválido', 'error');
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

function resetWorkspacePrompt() {
    if (!confirm('¿Vaciar todos los datos locales de DevWorkspace y restaurar valores base?')) return;
    const prev = structuredClone(state);
    state = createDefaultState();
    saveState();
    renderAll();
    showToast('Workspace restaurado', 'info', registerUndo('restaurar workspace', () => {
        state = prev;
        saveState();
        renderAll();
    }));
}

/* ============================================================================
   12. SINCRONIZACIÓN FIREBASE CLOUD
   ============================================================================ */
function initFirebaseCloud() {
    const cfg = window.DEVWORKSPACE_FIREBASE_CONFIG;
    if (!cfg || !cfg.apiKey) {
        setCloudSyncStatus('local');
        return;
    }
    try {
        const app = initializeApp(cfg);
        auth = getAuth(app);
        db = getFirestore(app);

        onAuthStateChanged(auth, async user => {
            currentUser = user;
            if (unsubscribeFirestore) {
                unsubscribeFirestore();
                unsubscribeFirestore = null;
            }
            if (user) {
                setCloudSyncStatus('syncing');
                await initialCloudMerge(user.uid);
                subscribeToCloudDoc(user.uid);
            } else {
                setCloudSyncStatus('local');
            }
            renderUserProfile();
        });
    } catch (e) {
        setCloudSyncStatus('error', e.message);
    }
}

async function initialCloudMerge(uid) {
    if (!db) return;
    try {
        const ref = doc(db, 'workspaces', uid);
        const snap = await getDoc(ref);
        if (snap.exists()) {
            const remote = snap.data()?.state;
            if (remote && (remote.updatedAt || 0) > (state.updatedAt || 0)) {
                state = mergeState(createDefaultState(), remote);
                persistLocalDebounced();
                renderAll();
            } else {
                await pushStateToCloud(false);
            }
        } else {
            await pushStateToCloud(false);
        }
        setCloudSyncStatus('synced');
    } catch (e) {
        setCloudSyncStatus('error', e.message);
    }
}

function subscribeToCloudDoc(uid) {
    if (!db) return;
    const ref = doc(db, 'workspaces', uid);
    unsubscribeFirestore = onSnapshot(ref, snap => {
        if (suppressNextCloudSnapshot) {
            suppressNextCloudSnapshot = false;
            return;
        }
        if (!snap.exists()) return;
        const remote = snap.data()?.state;
        if (remote && (remote.updatedAt || 0) > (state.updatedAt || 0)) {
            state = mergeState(createDefaultState(), remote);
            persistLocalDebounced();
            renderAll();
            setCloudSyncStatus('synced');
        }
    }, err => {
        setCloudSyncStatus('error', err.message);
    });
}

async function pushStateToCloud(manual = false) {
    if (!currentUser || !db) return;
    try {
        setCloudSyncStatus('syncing');
        suppressNextCloudSnapshot = true;
        const ref = doc(db, 'workspaces', currentUser.uid);
        await setDoc(ref, { state, updatedAt: state.updatedAt || Date.now() }, { merge: true });
        setCloudSyncStatus('synced');
        if (manual) showToast('Sincronizado con Firebase Cloud', 'success');
    } catch (e) {
        suppressNextCloudSnapshot = false;
        setCloudSyncStatus('error', e.message);
        if (manual) showToast(`Error al sincronizar: ${e.message}`, 'error');
    }
}

function renderUserProfile() {
    const widget = document.getElementById('user-profile-widget');
    const loginBtn = document.getElementById('btn-cloud-login');
    const nameEl = document.getElementById('user-name');
    const badgeEl = document.getElementById('cloud-sync-indicator');
    const lastEl = document.getElementById('cloud-last-sync');

    if (currentUser) {
        widget?.classList.remove('is-hidden');
        loginBtn?.classList.add('is-hidden');
        if (nameEl) nameEl.textContent = currentUser.email || 'Usuario Cloud';
        if (badgeEl) {
            badgeEl.className = 'sync-badge';
            if (cloudSyncStatus === 'syncing') {
                badgeEl.textContent = 'Sincronizando...';
                badgeEl.classList.add('sync-saving');
            } else if (cloudSyncStatus === 'error') {
                badgeEl.textContent = 'Error Sync';
                badgeEl.classList.add('sync-error');
            } else {
                badgeEl.textContent = 'Cloud OK';
            }
        }
        if (lastEl) lastEl.textContent = formatSyncTimestamp(lastCloudSyncAt);
    } else {
        widget?.classList.add('is-hidden');
        loginBtn?.classList.remove('is-hidden');
    }
}

function openAuthModal() {
    const m = document.getElementById('auth-modal');
    if (m) m.style.display = 'flex';
}

function closeAuthModal() {
    const m = document.getElementById('auth-modal');
    if (m) m.style.display = 'none';
}

function toggleAuthMode() {
    isAuthRegisterMode = !isAuthRegisterMode;
    const btn = document.getElementById('auth-main-btn');
    const title = document.getElementById('auth-title');
    if (btn) btn.textContent = isAuthRegisterMode ? '✨ Crear Cuenta Cloud' : '🔑 Iniciar Sesión';
    if (title) title.textContent = isAuthRegisterMode ? 'Registro DevWorkspace Cloud' : 'DevWorkspace Cloud';
}

async function handleEmailAuth() {
    if (!auth) {
        showToast('Firebase no disponible en este entorno', 'error');
        return;
    }
    const email = document.getElementById('auth-email')?.value.trim() || '';
    const pass = document.getElementById('auth-password')?.value || '';
    if (!email || !pass) {
        showToast('Introduce correo y contraseña', 'error');
        return;
    }
    try {
        if (isAuthRegisterMode) {
            await createUserWithEmailAndPassword(auth, email, pass);
            showToast('Cuenta creada y conectada', 'success');
        } else {
            await signInWithEmailAndPassword(auth, email, pass);
            showToast('Sesión iniciada', 'success');
        }
        closeAuthModal();
    } catch (e) {
        showToast(`Error Auth: ${e.message}`, 'error');
    }
}

async function sendPasswordReset() {
    if (!auth) return;
    const email = document.getElementById('auth-email')?.value.trim() || '';
    if (!email) {
        showToast('Escribe tu correo arriba primero', 'error');
        return;
    }
    try {
        await sendPasswordResetEmail(auth, email);
        showToast('Correo de recuperación enviado', 'success');
    } catch (e) {
        showToast(`Error: ${e.message}`, 'error');
    }
}

async function logoutUser() {
    if (!auth) return;
    await signOut(auth);
    showToast('Sesión cerrada (modo local activo)', 'info');
}

function continueAsGuest() {
    closeAuthModal();
    showToast('Trabajando en Modo Local', 'info');
}

/* ============================================================================
   13. PWA SERVICE WORKER, ATAJOS GLOBALES Y ARRANQUE
   ============================================================================ */
function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('./service-worker.js').then(reg => {
        swRegistration = reg;
        if (reg.waiting) {
            document.getElementById('sw-update-banner')?.classList.remove('is-hidden');
        }
        reg.addEventListener('updatefound', () => {
            const nw = reg.installing;
            if (!nw) return;
            nw.addEventListener('statechange', () => {
                if (nw.state === 'installed' && navigator.serviceWorker.controller) {
                    document.getElementById('sw-update-banner')?.classList.remove('is-hidden');
                }
            });
        });
    }).catch(() => {});
}

function applyServiceWorkerUpdate() {
    if (swRegistration && swRegistration.waiting) {
        swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
        window.location.reload();
    }
}

async function installApp() {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    document.getElementById('app-install-button')?.classList.add('is-hidden');
}

function initGlobalKeyboardShortcuts() {
    document.addEventListener('keydown', e => {
        const tag = (e.target?.tagName || '').toLowerCase();
        const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            openGlobalSearch();
            return;
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n' && !isTyping) {
            e.preventDefault();
            switchWorkspace('cockpit');
            document.getElementById('task-text')?.focus();
            return;
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p' && !isTyping) {
            e.preventDefault();
            if (state.pomodoro.running) stopPomodoro();
            else startCustomPomodoro('focus');
            return;
        }
        if (e.altKey && e.key.toLowerCase() === 'z') {
            e.preventDefault();
            toggleZenMode();
            return;
        }
        if (e.altKey && ['1', '2', '3', '4', '5'].includes(e.key)) {
            e.preventDefault();
            const map = { '1': 'cockpit', '2': 'studio', '3': 'academy', '4': 'devlab', '5': 'fonts' };
            switchWorkspace(map[e.key]);
            return;
        }
        if (e.key === 'Escape') {
            closeAllModals();
            return;
        }
        if (e.key === '?' && !isTyping) {
            openShortcutsModal();
        }
    });
}

function bindEditorListeners() {
    const scratchpad = document.getElementById('scratchpad');
    if (scratchpad) {
        scratchpad.value = state.notes.tabs[state.notes.activeTab] || '';
        updateScratchpadMetrics();
        scratchpad.addEventListener('input', () => {
            state.notes.tabs[state.notes.activeTab] = scratchpad.value;
            updateScratchpadMetrics();
            saveState();
        });
    }

    const sticky = document.getElementById('sticky-note-input');
    if (sticky) {
        sticky.value = state.notes.sticky || '';
        sticky.addEventListener('input', () => {
            state.notes.sticky = sticky.value;
            saveState();
        });
    }

    ['code-html', 'code-css', 'code-js'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('input', scheduleStudioAutoRun);
        el.addEventListener('keydown', e => {
            if (e.key === 'Tab') {
                e.preventDefault();
                const start = el.selectionStart;
                const end = el.selectionEnd;
                el.value = el.value.slice(0, start) + '  ' + el.value.slice(end);
                el.selectionStart = el.selectionEnd = start + 2;
                scheduleStudioAutoRun();
            }
        });
    });

    window.addEventListener('message', event => {
        if (event.data && event.data.source === 'devworkspace-studio') {
            appendStudioConsole(event.data.level || 'log', event.data.msg || '');
        }
    });

    document.getElementById('theme-select')?.addEventListener('change', e => applyTheme(e.target.value));
    window.addEventListener('online', updateConnectionStatus);
    window.addEventListener('offline', updateConnectionStatus);
    window.addEventListener('beforeinstallprompt', e => {
        e.preventDefault();
        deferredInstallPrompt = e;
        document.getElementById('app-install-button')?.classList.remove('is-hidden');
    });
}

function renderAll() {
    syncAppearanceInputs();
    applyAppearanceSettings();
    rebuildGoogleFontsStylesheet();
    applyTheme(state.theme);
    applyDensityMode();
    applyZenMode();
    applyPresentationMode();

    const presetSel = document.getElementById('workspace-preset-select');
    if (presetSel) presetSel.value = state.preset || 'default';

    switchWorkspace(state.activeWorkspace || 'cockpit');
    renderScheduleWidget();
    setDeliveriesFilter(state.deliveriesFilter || 'all');
    setTaskFilter(state.taskFilter || 'all');
    const blockSel = document.getElementById('task-block-filter');
    if (blockSel) blockSel.value = state.taskBlockFilter || 'all';
    renderTasks();
    populatePomodoroTaskSelect();
    renderPomodoroDisplay();
    updateAudioUi();
    renderStatsAndChart();

    setNotesTab(state.notes.activeTab || 'general');
    const sticky = document.getElementById('sticky-note-input');
    if (sticky) sticky.value = state.notes.sticky || '';

    document.getElementById('studio-project-title').value = state.studio.projectTitle || 'Mi Proyecto Web';
    document.getElementById('code-html').value = state.studio.html || '';
    document.getElementById('code-css').value = state.studio.css || '';
    document.getElementById('code-js').value = state.studio.js || '';
    switchStudioEditorTab(state.studio.activeTab || 'html');
    populateStudioFontSelect();
    runStudioPreview();

    document.getElementById('btn-exam-cram-mode')?.classList.toggle('active', Boolean(state.examCramMode));
    renderKanban();
    renderGradesSubjects();
    setStudyHubTab(state.studyHub.activeTab || 'flashcards');
    renderFlashcards();
    renderBugLogs();
    renderClassDoubts();
    renderTeamProjects();

    setToolboxTab(state.toolboxTab || 'format');
    updateChmodCalc();
    explainCronExpr();
    renderServers();
    renderInfraChangelog();
    renderSnippets();
    renderBookmarks();
    renderGoogleFontsFavorites();
    updateFontPlaygroundStyle();
    updateStorageBadge();
    renderUserProfile();
}

/* Exponer funciones globales usadas por handlers inline en index.html */
Object.assign(window, {
    forceCloudSyncNow,
    logoutUser,
    openAuthModal,
    closeAuthModal,
    toggleAuthMode,
    handleEmailAuth,
    sendPasswordReset,
    continueAsGuest,
    switchWorkspace,
    openGlobalSearch,
    closeGlobalSearch,
    filterGlobalSearch,
    executeGlobalSearchMatch,
    handleGlobalSearchKeydown,
    togglePresentationMode,
    toggleZenMode,
    openShortcutsModal,
    closeShortcutsModal,
    installApp,
    syncRealTimeNetwork,
    applyServiceWorkerUpdate,
    applyWorkspacePreset,
    toggleWeatherWidget,
    generateDailySummaryModal,
    closeDailySummaryModal,
    toggleDensityMode,
    openSnapshotsModal,
    closeSnapshotsModal,
    createManualSnapshot,
    restoreSnapshot,
    deleteSnapshot,
    toggleScheduleViewMode,
    openScheduleModal,
    closeScheduleModal,
    addScheduleClass,
    editScheduleClass,
    deleteScheduleClass,
    clearSchedule,
    exportScheduleJson,
    importScheduleJson,
    enableDeadlineNotifications,
    toggleForm,
    setDeliveriesFilter,
    addDelivery,
    toggleDeliveryDone,
    editDelivery,
    deleteDelivery,
    exportTasksMarkdown,
    setTaskFilter,
    setTaskBlockFilter,
    setTaskSort,
    addTask,
    toggleTaskDone,
    editTask,
    deleteTask,
    addTaskSubtask,
    toggleTaskSubtask,
    deleteTaskSubtask,
    setPomodoroLinkedTask,
    startCustomPomodoro,
    stopPomodoro,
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
    loadStudioSavedProject,
    deleteStudioSavedProject,
    setStudioViewport,
    renderStudioConsole,
    clearStudioConsole,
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
    markFlashcardStatus,
    nextFlashcard,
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
    exportServersJson,
    renderServers,
    addServer,
    deleteServer,
    addInfraChangelog,
    addCustomSnippet,
    deleteCustomSnippet,
    renderSnippets,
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
    closeEditItemModal,
    saveEditItemModal,
    resetWorkspacePrompt,
    exportData,
    importData
});

/* Inicialización */
document.addEventListener('DOMContentLoaded', () => {
    loadLocalState();
    bindEditorListeners();
    initKanbanDragAndDrop();
    initGlobalKeyboardShortcuts();
    renderAll();
    updateConnectionStatus();
    updateClockDisplay();
    syncRealTimeNetwork();
    if (state.weatherEnabled) fetchWeather();
    registerServiceWorker();
    initFirebaseCloud();

    setInterval(() => {
        updateClockDisplay();
        renderScheduleWidget();
        checkDeadlineAlerts();
    }, 1000);
});