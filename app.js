import {
    mergeState,
    createDebouncer,
    getMadridDateKey,
    getMadridClock,
    calculateSubnet,
    getNextRepeatDate,
    normalizeExternalUrl,
    parseBaseValue
} from './core.js';

/* ============================================================================
   DEVWORKSPACE v7.1 - STUDIO EDITION
   Arquitectura modular:
   1. Estado, Persistencia, Snapshots, Undo & Cloud Sync (Firebase)
   2. Reloj Europe/Madrid, Clima, Horario, Entregas, Tareas & Pomodoro
   3. Scratchpad Markdown, Live Code Studio (HTML/CSS/JS + Consola + Proyectos)
   4. Academia (Kanban, Notas Ponderadas, Study Hub, Planificador, Proyectos)
   5. Dev & SysAdmin Toolbox (15 herramientas + Servidores + Snippets + Links)
   6. Fonts Studio (Google Fonts dinámicos) & Temas (6 presets + Custom + Escala)
   ============================================================================ */

const STORAGE_KEY = 'devworkspace_v7_1_studio_state';
const LEGACY_KEYS = [
    'devworkspace_v7_0_studio_state',
    'devworkspace_v6_0_state',
    'devworkspace_v5_1_state',
    'devworkspace_v5_0_state',
    'devworkspace_v4_0_state'
];

const DEFAULT_FONT_UI = 'Inter';
const DEFAULT_FONT_MONO = 'JetBrains Mono';
const DEFAULT_CUSTOM_THEME = {
    bg: '#060813',
    card: '#0d131f',
    text: '#f1f5f9',
    cyan: '#38bdf8',
    violet: '#a855f7',
    green: '#22c55e'
};

function createDefaultState() {
    return {
        updatedAt: Date.now(),
        user: {
            name: 'Invitado',
            uid: null,
            email: null,
            provider: null
        },
        ui: {
            workspace: 'cockpit',
            viewProfile: 'default',
            theme: 'cyberpunk',
            zenMode: false,
            presentationMode: false,
            compactMode: false,
            uiScale: 100,
            scheduleViewMode: 'current',
            customTheme: { ...DEFAULT_CUSTOM_THEME },
            fonts: {
                ui: DEFAULT_FONT_UI,
                mono: DEFAULT_FONT_MONO,
                loaded: [DEFAULT_FONT_UI, DEFAULT_FONT_MONO, 'Space Grotesk', 'Fira Code'],
                previewSize: 16,
                previewSample: 'DevWorkspace Studio — Desarrollo, apuntes y código limpio 0123'
            }
        },
        weather: {
            useGeo: true,
            lastFetch: 0,
            data: null
        },
        schedule: [
            { id: 'sch-1', day: 1, start: '08:15', end: '09:10', subject: 'Programación de Servicios y Procesos', room: 'Aula 204' },
            { id: 'sch-2', day: 1, start: '09:10', end: '10:05', subject: 'Acceso a Datos', room: 'Aula 204' },
            { id: 'sch-3', day: 1, start: '10:05', end: '11:00', subject: 'Desarrollo de Interfaces', room: 'Lab 102' },
            { id: 'sch-4', day: 1, start: '11:30', end: '12:25', subject: 'Sistemas de Gestión Empresarial', room: 'Aula 204' },
            { id: 'sch-5', day: 2, start: '08:15', end: '10:05', subject: 'Acceso a Datos', room: 'Lab 102' },
            { id: 'sch-6', day: 2, start: '10:05', end: '11:00', subject: 'Programación Multimedia y Dispositivos Móviles', room: 'Aula 204' },
            { id: 'sch-7', day: 3, start: '08:15', end: '10:05', subject: 'Desarrollo de Interfaces', room: 'Lab 102' },
            { id: 'sch-8', day: 4, start: '09:10', end: '11:00', subject: 'Programación de Servicios y Procesos', room: 'Aula 204' },
            { id: 'sch-9', day: 5, start: '08:15', end: '10:05', subject: 'Sistemas de Gestión Empresarial', room: 'Aula 204' }
        ],
        deliveries: [
            {
                id: 'deliv-1',
                title: 'Práctica Sockets y Concurrencia',
                subject: 'PSP',
                type: 'practice',
                datetime: new Date(Date.now() + 36 * 3600 * 1000).toISOString().slice(0, 16),
                alertMins: 60,
                completed: false
            },
            {
                id: 'deliv-2',
                title: 'Examen ORM / JPA y Transacciones',
                subject: 'Acceso a Datos',
                type: 'exam',
                datetime: new Date(Date.now() + 96 * 3600 * 1000).toISOString().slice(0, 16),
                alertMins: 120,
                completed: false
            }
        ],
        tasks: [
            { id: 't-1', text: 'Repasar hilos y sincronización en Java', done: false, priority: 'high', block: 'morning', repeat: 'none', date: '', subtasks: [], pomodoroCount: 0 },
            { id: 't-2', text: 'Documentar endpoints de la API en Markdown', done: false, priority: 'normal', block: 'afternoon', repeat: 'none', date: '', subtasks: [], pomodoroCount: 0 }
        ],
        taskFilter: 'all',
        taskBlockFilter: 'all',
        taskSort: 'manual',
        deliveriesFilter: 'all',
        pomodoro: {
            mode: 'focus',
            focusMins: 25,
            breakMins: 5,
            remainingSeconds: 25 * 60,
            running: false,
            linkedTaskId: ''
        },
        stats: {
            completedPomos: 0,
            focusMinutesToday: 0,
            streakDays: 1,
            lastActiveDate: getMadridDateKey(),
            dailyHistory: {}
        },
        notes: {
            activeTab: 'general',
            tabs: {
                general: '# Notas rápidas\n\n- Recordatorio: revisar entregas y backups.\n- Usa **Preview MD** para ver el formato.',
                commands: '```bash\ndocker compose ps\ndocker compose logs -f --tail=100\nss -tulpn\n```',
                classes: '## Apuntes de clase\n\n> Anota aquí ideas clave, esquemas o comandos vistos en sesión.'
            },
            sticky: 'Revisar commit y push antes de cerrar sesión.',
            history: []
        },
        studio: {
            activeTab: 'html',
            autoRun: true,
            editorFont: 'JetBrains Mono',
            cdnUrl: '',
            html: '<div class="demo-card">\n  <span class="tag">LIVE STUDIO</span>\n  <h2>DevWorkspace Sandbox</h2>\n  <p>Edita HTML, CSS y JS con vista previa instantánea y consola integrada.</p>\n  <button id="btn-ping" type="button">Probar consola</button>\n</div>',
            css: 'body {\n  font-family: system-ui, sans-serif;\n  background: #0b1020;\n  color: #f8fafc;\n  display: grid;\n  place-items: center;\n  min-height: 100vh;\n  margin: 0;\n}\n.demo-card {\n  background: #131c31;\n  border: 1px solid #38bdf8;\n  border-radius: 12px;\n  padding: 24px;\n  max-width: 380px;\n  box-shadow: 0 12px 30px rgba(0,0,0,0.45);\n}\n.tag {\n  font-size: 11px;\n  color: #38bdf8;\n  font-weight: 700;\n  letter-spacing: 1px;\n}\nbutton {\n  margin-top: 12px;\n  background: #38bdf8;\n  color: #06101c;\n  border: none;\n  padding: 8px 14px;\n  border-radius: 6px;\n  font-weight: 700;\n  cursor: pointer;\n}',
            js: 'let clicks = 0;\ndocument.getElementById("btn-ping")?.addEventListener("click", () => {\n  clicks += 1;\n  console.log("Evento disparado #" + clicks, { timestamp: new Date().toLocaleTimeString() });\n});',
            savedProjects: []
        },
        kanban: [
            { id: 'kb-1', title: 'Configurar pool de conexiones JDBC', subject: 'Acceso a Datos', priority: 'high', status: 'todo' },
            { id: 'kb-2', title: 'Diseñar componentes reutilizables UI', subject: 'Interfaces', priority: 'normal', status: 'doing' },
            { id: 'kb-3', title: 'Montar entorno Docker local', subject: 'PSP', priority: 'low', status: 'done' }
        ],
        examReviewMode: false,
        gradesSubjects: [
            {
                id: 'subj-1',
                name: 'Programación y Servicios',
                target: 7,
                items: [
                    { id: 'g-1', name: 'Práctica Hilos', grade: 8.5, weight: 40 },
                    { id: 'g-2', name: 'Examen Parcial', grade: 7.0, weight: 60 }
                ]
            }
        ],
        studyHub: {
            activeTab: 'flashcards',
            flashcards: [
                { id: 'fc-1', subject: 'PSP', question: '¿Qué diferencia hay entre proceso e hilo?', answer: 'Un proceso tiene espacio de memoria propio; los hilos comparten memoria dentro del mismo proceso.', status: 'review' }
            ],
            currentCardIndex: 0,
            bugs: [
                { id: 'bug-1', title: 'CORS bloqueado en petición fetch', tech: 'JS / HTTP', solution: 'Verificar cabeceras Access-Control-Allow-Origin o servir ambos orígenes bajo el mismo dominio/proxy.' }
            ],
            doubts: [
                { id: 'dbt-1', subject: 'Acceso a Datos', text: '¿Cuándo conviene usar fetch JOIN frente a lazy loading?', resolved: false }
            ]
        },
        projects: [
            { id: 'prj-1', name: 'DevWorkspace Studio', stack: 'HTML · CSS · JS', repo: '' }
        ],
        servers: [
            { id: 'srv-1', name: 'Homelab Local', host: '192.168.1.50', role: 'Docker / Proxy', user: 'admin' }
        ],
        changelog: [
            { id: 'chg-1', text: 'Inicializado entorno DevWorkspace v7.1 Studio', date: getMadridDateKey() }
        ],
        cliVars: { user: 'admin', ip: '192.168.1.50', port: '8080' },
        snippets: [
            { id: 'snp-1', title: 'SSH rápido', cmd: 'ssh {{USER}}@{{IP}} -p {{PORT}}' },
            { id: 'snp-2', title: 'Ver puertos en escucha', cmd: 'ss -tulpn | grep {{PORT}}' }
        ],
        bookmarks: [
            { id: 'bm-1', title: 'MDN Web Docs', url: 'https://developer.mozilla.org' },
            { id: 'bm-2', title: 'GitHub', url: 'https://github.com' }
        ],
        snapshots: []
    };
}

let state = createDefaultState();
let editingContext = null;
let undoStack = [];
let notifiedDeadlines = new Set();
let currentUser = null;
let db = null;
let auth = null;
let unsubscribeFirestore = null;
let isApplyingRemoteState = false;
let suppressNextCloudSnapshot = false;
let authModeRegister = false;

function touchState() {
    state.updatedAt = Date.now();
}

const persistLocalDebounced = createDebouncer(() => {
    try {
        const serialized = JSON.stringify(state);
        localStorage.setItem(STORAGE_KEY, serialized);
        updateStorageIndicator(serialized);
    } catch (e) {
        console.warn('Error guardando en localStorage:', e);
        showToast('No se pudo guardar en localStorage (posible límite de espacio)', 'error');
    }
}, 250);

const syncCloudDebounced = createDebouncer(() => {
    if (currentUser && db && !isApplyingRemoteState) {
        pushStateToCloud(false);
    }
}, 1200);

function saveState(skipCloud = false) {
    touchState();
    persistLocalDebounced();
    if (!skipCloud && currentUser && db && !isApplyingRemoteState) {
        setSyncBadge('sync-saving', 'Guardando...');
        syncCloudDebounced();
    }
}

function loadState() {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
        for (const legacyKey of LEGACY_KEYS) {
            const legacyRaw = localStorage.getItem(legacyKey);
            if (legacyRaw) {
                raw = legacyRaw;
                break;
            }
        }
    }

    const base = createDefaultState();
    if (raw) {
        try {
            const parsed = JSON.parse(raw);
            state = mergeState(base, parsed);
        } catch (e) {
            console.warn('Error parseando estado guardado, usando por defecto:', e);
            state = base;
        }
    } else {
        state = base;
    }

    if (!Array.isArray(state.schedule)) state.schedule = [];
    state.schedule = state.schedule.map((item, idx) => ({
        id: String(item?.id || `sch-migrated-${idx + 1}`),
        day: Math.min(7, Math.max(1, parseInt(item?.day, 10) || 1)),
        start: String(item?.start || '08:00'),
        end: String(item?.end || '09:00'),
        subject: String(item?.subject || 'Clase'),
        room: String(item?.room || '')
    }));

    if (!state.ui.fonts) state.ui.fonts = { ...base.ui.fonts };
    if (!Array.isArray(state.ui.fonts.loaded) || !state.ui.fonts.loaded.length) {
        state.ui.fonts.loaded = [...base.ui.fonts.loaded];
    }
    if (!state.ui.customTheme) state.ui.customTheme = { ...DEFAULT_CUSTOM_THEME };
    if (!state.notes || !state.notes.tabs) state.notes = base.notes;
    if (!state.studio) state.studio = base.studio;
    if (!state.studyHub) state.studyHub = base.studyHub;

    checkDailyStreak();
    updateStorageIndicator();
}

function updateStorageIndicator(serializedOverride = null) {
    const el = document.getElementById('storage-usage');
    if (!el) return;
    const raw = serializedOverride || localStorage.getItem(STORAGE_KEY) || '';
    const kb = (new Blob([raw]).size / 1024).toFixed(1);
    el.textContent = `Almacenamiento: ${kb} KB`;
}

function registerUndo(label, undoFn) {
    undoStack.push({ label, undoFn });
    if (undoStack.length > 15) undoStack.shift();
}

function performUndo() {
    const entry = undoStack.pop();
    if (!entry) return;
    entry.undoFn();
    renderAll();
    saveState();
    showToast(`Deshecho: ${entry.label}`, 'info');
}

function showToast(message, type = 'info', allowUndo = false) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type === 'error' ? 'toast-error' : type === 'success' ? 'toast-success' : ''}`;

    const span = document.createElement('span');
    span.textContent = message;
    toast.appendChild(span);

    if (allowUndo && undoStack.length > 0) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-sm btn-cyan';
        btn.textContent = 'Deshacer';
        btn.onclick = () => {
            toast.remove();
            performUndo();
        };
        toast.appendChild(btn);
    }

    container.appendChild(toast);
    setTimeout(() => {
        if (toast.parentElement) toast.remove();
    }, allowUndo ? 6000 : 3400);
}

/* ============================================================================
   SNAPSHOTS MANUALES Y BACKUP JSON
   ============================================================================ */
function openSnapshotsModal() {
    renderSnapshotsList();
    document.getElementById('snapshots-modal').style.display = 'flex';
}

function closeSnapshotsModal() {
    document.getElementById('snapshots-modal').style.display = 'none';
}

function createManualSnapshot() {
    const input = document.getElementById('snapshot-label-input');
    const label = (input.value || '').trim() || `Snapshot ${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`;
    const clone = mergeState(createDefaultState(), state);
    clone.snapshots = [];

    if (!Array.isArray(state.snapshots)) state.snapshots = [];
    state.snapshots.unshift({
        id: 'snap-' + Date.now(),
        label,
        createdAt: new Date().toLocaleString('es-ES'),
        data: clone
    });
    if (state.snapshots.length > 12) state.snapshots.pop();

    input.value = '';
    saveState();
    renderSnapshotsList();
    showToast('Snapshot guardado', 'success');
}

function restoreSnapshot(id) {
    const snap = (state.snapshots || []).find(s => s.id === id);
    if (!snap || !snap.data) return;
    const previousState = mergeState(createDefaultState(), state);
    const savedSnaps = [...state.snapshots];

    isApplyingRemoteState = true;
    state = mergeState(createDefaultState(), snap.data);
    state.snapshots = savedSnaps;
    isApplyingRemoteState = false;

    registerUndo('restaurar snapshot', () => {
        const currentSnaps = [...state.snapshots];
        state = previousState;
        state.snapshots = currentSnaps;
    });

    renderAll();
    saveState();
    closeSnapshotsModal();
    showToast(`Snapshot "${snap.label}" restaurado`, 'success', true);
}

function deleteSnapshot(id) {
    state.snapshots = (state.snapshots || []).filter(s => s.id !== id);
    saveState();
    renderSnapshotsList();
}

function renderSnapshotsList() {
    const list = document.getElementById('snapshots-list');
    if (!list) return;
    const snaps = state.snapshots || [];
    if (!snaps.length) {
        list.innerHTML = '<div class="mono-muted">No hay snapshots creados todavía.</div>';
        return;
    }
    list.innerHTML = snaps.map(s => `
        <div class="grade-item-row">
            <div>
                <strong>${escapeHtml(s.label)}</strong>
                <div class="mono-muted">${escapeHtml(s.createdAt)}</div>
            </div>
            <div class="form-inline-row">
                <button type="button" class="btn-sm btn-cyan" onclick="restoreSnapshot('${escapeHtml(s.id)}')">Restaurar</button>
                <button type="button" class="btn-sm btn-danger" onclick="deleteSnapshot('${escapeHtml(s.id)}')">✕</button>
            </div>
        </div>
    `).join('');
}

function exportData() {
    const payload = { ...state, exportedAt: new Date().toISOString(), appVersion: '7.1-studio' };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `devworkspace-v7_1-backup-${getMadridDateKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Backup JSON exportado', 'success');
}

function importData(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
        try {
            const parsed = JSON.parse(e.target.result);
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                showToast('Archivo JSON inválido', 'error');
                return;
            }
            const previous = mergeState(createDefaultState(), state);
            state = mergeState(createDefaultState(), parsed);
            registerUndo('importar backup JSON', () => {
                state = previous;
            });
            saveState();
            renderAll();
            showToast('Backup importado correctamente', 'success', true);
        } catch (err) {
            showToast('Error al leer el archivo JSON', 'error');
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

function resetAllData() {
    if (!confirm('¿Reiniciar todos los datos de DevWorkspace v7.1 a los valores por defecto?')) return;
    const previous = mergeState(createDefaultState(), state);
    state = createDefaultState();
    localStorage.removeItem(STORAGE_KEY);
    registerUndo('reset general', () => {
        state = previous;
    });
    saveState();
    renderAll();
    showToast('Datos restablecidos', 'info', true);
}

/* ============================================================================
   FIREBASE AUTH + FIRESTORE REALTIME SYNC
   ============================================================================ */
async function initFirebaseIfConfigured() {
    const cfg = window.DEVWORKSPACE_FIREBASE_CONFIG;
    if (!cfg || !cfg.apiKey || !cfg.projectId) {
        setSyncBadge('', 'Local');
        return;
    }

    try {
        setSyncBadge('', 'Conectando...');
        const [{ initializeApp }, authMod, fsMod] = await Promise.all([
            import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
            import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'),
            import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js')
        ]);

        const app = initializeApp(cfg);
        auth = authMod.getAuth(app);
        db = fsMod.getFirestore(app);

        window._fbAuth = authMod;
        window._fbFs = fsMod;

        authMod.onAuthStateChanged(auth, async user => {
            currentUser = user || null;
            if (unsubscribeFirestore) {
                unsubscribeFirestore();
                unsubscribeFirestore = null;
            }

            if (user) {
                state.user.uid = user.uid;
                state.user.email = user.email || '';
                if (user.displayName && state.user.name === 'Invitado') {
                    state.user.name = user.displayName;
                }
                document.getElementById('btn-auth-action').textContent = 'Salir';
                document.getElementById('btn-sync-now').classList.remove('is-hidden');
                setSyncBadge('', 'Cloud OK');
                renderUserWidget();
                await startFirestoreSync(user.uid);
            } else {
                state.user.uid = null;
                document.getElementById('btn-auth-action').textContent = 'Cloud';
                document.getElementById('btn-sync-now').classList.add('is-hidden');
                setSyncBadge('', 'Local');
                renderUserWidget();
            }
        });
    } catch (err) {
        console.warn('Firebase no inicializado:', err);
        setSyncBadge('sync-error', 'Local');
    }
}

function setSyncBadge(cls, text) {
    const badge = document.getElementById('sync-status-badge');
    if (!badge) return;
    badge.className = `sync-badge ${cls || ''}`.trim();
    badge.textContent = text;
}

async function startFirestoreSync(uid) {
    if (!db || !window._fbFs) return;
    const { doc, getDoc, setDoc, onSnapshot } = window._fbFs;
    const docRef = doc(db, 'users', uid, 'workspace', 'state');

    try {
        const snap = await getDoc(docRef);
        if (snap.exists()) {
            const remoteData = snap.data()?.state;
            if (remoteData && typeof remoteData === 'object') {
                const remoteTs = remoteData.updatedAt || 0;
                const localTs = state.updatedAt || 0;
                if (remoteTs > localTs) {
                    isApplyingRemoteState = true;
                    state = mergeState(createDefaultState(), remoteData);
                    isApplyingRemoteState = false;
                    persistLocalDebounced.flush();
                    renderAll();
                    showToast('Datos sincronizados desde la nube', 'success');
                } else if (localTs > remoteTs) {
                    await pushStateToCloud(true);
                }
            }
        } else {
            await pushStateToCloud(true);
        }

        unsubscribeFirestore = onSnapshot(docRef, snapshot => {
            if (!snapshot.exists() || snapshot.metadata.hasPendingWrites) return;
            if (suppressNextCloudSnapshot) {
                suppressNextCloudSnapshot = false;
                return;
            }
            const incoming = snapshot.data()?.state;
            if (!incoming || typeof incoming !== 'object') return;
            const incomingTs = incoming.updatedAt || 0;
            if (incomingTs > (state.updatedAt || 0)) {
                isApplyingRemoteState = true;
                state = mergeState(createDefaultState(), incoming);
                isApplyingRemoteState = false;
                persistLocalDebounced.flush();
                renderAll();
                setSyncBadge('', 'Cloud OK');
            }
        }, err => {
            console.warn('Error en listener Firestore:', err);
            setSyncBadge('sync-error', 'Sync err');
        });
    } catch (err) {
        console.warn('Error iniciando sincronización Firestore:', err);
        setSyncBadge('sync-error', 'Sync err');
    }
}

async function pushStateToCloud(showFeedback = false) {
    if (!currentUser || !db || !window._fbFs) return;
    const { doc, setDoc } = window._fbFs;
    const docRef = doc(db, 'users', currentUser.uid, 'workspace', 'state');
    try {
        setSyncBadge('sync-saving', 'Subiendo...');
        suppressNextCloudSnapshot = true;
        const cleanCopy = mergeState(createDefaultState(), state);
        cleanCopy.snapshots = [];
        await setDoc(docRef, { state: cleanCopy, updatedAt: state.updatedAt || Date.now() }, { merge: true });
        setSyncBadge('', 'Cloud OK');
        if (showFeedback) showToast('Sincronizado con la nube', 'success');
    } catch (err) {
        suppressNextCloudSnapshot = false;
        console.warn('Error subiendo estado:', err);
        setSyncBadge('sync-error', 'Sync err');
        if (showFeedback) showToast('Error al sincronizar con la nube', 'error');
    }
}

function forceCloudSync() {
    if (!currentUser) {
        openAuthModal();
        return;
    }
    pushStateToCloud(true);
}

function handleAuthButton() {
    if (!window.DEVWORKSPACE_FIREBASE_CONFIG?.apiKey) {
        showToast('Configura DEVWORKSPACE_FIREBASE_CONFIG en index.html para usar Cloud Sync', 'info');
        return;
    }
    if (currentUser && auth && window._fbAuth) {
        window._fbAuth.signOut(auth).then(() => {
            showToast('Sesión cerrada', 'info');
        });
    } else {
        openAuthModal();
    }
}

function openAuthModal() {
    document.getElementById('auth-error-msg').textContent = '';
    document.getElementById('auth-modal').style.display = 'flex';
}

function closeAuthModal() {
    document.getElementById('auth-modal').style.display = 'none';
}

function toggleAuthMode() {
    authModeRegister = !authModeRegister;
    document.getElementById('btn-auth-submit').textContent = authModeRegister ? 'Crear cuenta' : 'Iniciar sesión';
    document.getElementById('btn-auth-toggle-mode').textContent = authModeRegister
        ? '¿Ya tienes cuenta? Inicia sesión'
        : '¿No tienes cuenta? Regístrate';
}

async function submitAuthForm() {
    if (!auth || !window._fbAuth) return;
    const email = document.getElementById('auth-email').value.trim();
    const pass = document.getElementById('auth-password').value;
    const errEl = document.getElementById('auth-error-msg');
    errEl.textContent = '';

    if (!email || pass.length < 6) {
        errEl.textContent = 'Introduce un correo válido y contraseña de al menos 6 caracteres.';
        return;
    }

    try {
        const { signInWithEmailAndPassword, createUserWithEmailAndPassword } = window._fbAuth;
        if (authModeRegister) {
            await createUserWithEmailAndPassword(auth, email, pass);
        } else {
            await signInWithEmailAndPassword(auth, email, pass);
        }
        closeAuthModal();
        showToast('Sesión iniciada', 'success');
    } catch (e) {
        errEl.textContent = e.message || 'Error de autenticación';
    }
}

async function loginWithGoogle() {
    if (!auth || !window._fbAuth) return;
    const errEl = document.getElementById('auth-error-msg');
    errEl.textContent = '';
    try {
        const { GoogleAuthProvider, signInWithPopup } = window._fbAuth;
        await signInWithPopup(auth, new GoogleAuthProvider());
        closeAuthModal();
        showToast('Conectado con Google', 'success');
    } catch (e) {
        errEl.textContent = e.message || 'Error con Google Sign-In';
    }
}

function editUserName() {
    const next = prompt('Nombre para tu perfil en DevWorkspace:', state.user.name || 'Invitado');
    if (next && next.trim()) {
        state.user.name = next.trim().slice(0, 32);
        renderUserWidget();
        saveState();
    }
}

function renderUserWidget() {
    const nameEl = document.getElementById('user-name');
    if (nameEl) {
        nameEl.textContent = state.user.name || 'Invitado';
    }
}

/* ============================================================================
   WORKSPACES, PERFILES DE VISTA, TEMAS Y MODOS RÁPIDOS
   ============================================================================ */
function switchWorkspace(wsName) {
    state.ui.workspace = wsName;
    document.querySelectorAll('.ws-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.ws === wsName);
    });
    document.querySelectorAll('.workspace-view').forEach(sec => {
        sec.classList.toggle('active', sec.id === `ws-${wsName}`);
    });
    if (wsName === 'studio') {
        runStudioPreview();
    } else if (wsName === 'fonts') {
        renderFontsStudio();
    } else if (wsName === 'academia') {
        renderAcademiaAll();
    } else if (wsName === 'devlab') {
        renderDevLabAll();
    }
    saveState(true);
}

function applyViewProfile(profileName) {
    state.ui.viewProfile = profileName;
    const sel = document.getElementById('view-profile-select');
    if (sel) sel.value = profileName;

    const map = {
        default: [],
        today: ['card-notes'],
        exam: ['card-notes'],
        dev: ['card-schedule', 'card-deliveries'],
        sysadmin: ['card-deliveries', 'card-grades']
    };
    const hiddenCards = map[profileName] || [];

    document.querySelectorAll('.card').forEach(card => {
        card.classList.toggle('hidden-card', hiddenCards.includes(card.id));
    });

    if (profileName === 'exam') {
        switchWorkspace('academia');
        if (!state.examReviewMode) toggleExamReviewMode();
    } else if (profileName === 'dev') {
        switchWorkspace('studio');
    } else if (profileName === 'sysadmin') {
        switchWorkspace('devlab');
    }
    saveState(true);
}

function applyTheme(themeName) {
    state.ui.theme = themeName;
    const sel = document.getElementById('theme-select');
    if (sel) sel.value = themeName;

    if (themeName === 'custom') {
        document.documentElement.removeAttribute('data-theme');
        applyCustomThemeValues(state.ui.customTheme);
    } else {
        clearCustomThemeValues();
        document.documentElement.setAttribute('data-theme', themeName);
    }
    saveState(true);
}

function clearCustomThemeValues() {
    const root = document.documentElement.style;
    ['--bg-color', '--card-bg', '--text-main', '--accent-cyan', '--accent-cyan-rgb', '--accent-violet', '--accent-violet-rgb', '--accent-green']
        .forEach(prop => root.removeProperty(prop));
}

function hexToRgbTuple(hex) {
    const clean = String(hex || '').replace('#', '');
    if (clean.length !== 6) return '56, 189, 248';
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if ([r, g, b].some(Number.isNaN)) return '56, 189, 248';
    return `${r}, ${g}, ${b}`;
}

function applyCustomThemeValues(ct) {
    const cfg = { ...DEFAULT_CUSTOM_THEME, ...(ct || {}) };
    const root = document.documentElement.style;
    root.setProperty('--bg-color', cfg.bg);
    root.setProperty('--card-bg', cfg.card);
    root.setProperty('--text-main', cfg.text);
    root.setProperty('--accent-cyan', cfg.cyan);
    root.setProperty('--accent-cyan-rgb', hexToRgbTuple(cfg.cyan));
    root.setProperty('--accent-violet', cfg.violet);
    root.setProperty('--accent-violet-rgb', hexToRgbTuple(cfg.violet));
    root.setProperty('--accent-green', cfg.green);

    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    setVal('custom-bg-color', cfg.bg);
    setVal('custom-card-color', cfg.card);
    setVal('custom-text-color', cfg.text);
    setVal('custom-cyan-color', cfg.cyan);
    setVal('custom-violet-color', cfg.violet);
    setVal('custom-green-color', cfg.green);
}

function updateCustomThemeFromPickers() {
    state.ui.customTheme = {
        bg: document.getElementById('custom-bg-color').value,
        card: document.getElementById('custom-card-color').value,
        text: document.getElementById('custom-text-color').value,
        cyan: document.getElementById('custom-cyan-color').value,
        violet: document.getElementById('custom-violet-color').value,
        green: document.getElementById('custom-green-color').value
    };
    state.ui.theme = 'custom';
    document.getElementById('theme-select').value = 'custom';
    applyCustomThemeValues(state.ui.customTheme);
    saveState();
}

function resetCustomTheme() {
    state.ui.customTheme = { ...DEFAULT_CUSTOM_THEME };
    applyCustomThemeValues(state.ui.customTheme);
    saveState();
    showToast('Colores personalizados restaurados', 'info');
}

function exportCustomThemeJson() {
    const blob = new Blob([JSON.stringify(state.ui.customTheme, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'devworkspace-custom-theme.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importCustomThemeJson(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
        try {
            const parsed = JSON.parse(e.target.result);
            state.ui.customTheme = { ...DEFAULT_CUSTOM_THEME, ...parsed };
            applyTheme('custom');
            saveState();
            showToast('Tema personalizado importado', 'success');
        } catch (_) {
            showToast('JSON de tema inválido', 'error');
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

function setUiScale(val) {
    const num = Math.min(120, Math.max(85, parseInt(val, 10) || 100));
    state.ui.uiScale = num;
    document.documentElement.style.setProperty('--ui-scale', (num / 100).toFixed(2));
    const lbl = document.getElementById('ui-scale-val');
    if (lbl) lbl.textContent = `${num}%`;
    const rng = document.getElementById('ui-scale-range');
    if (rng) rng.value = num;
    saveState(true);
}

function toggleZenMode() {
    state.ui.zenMode = !state.ui.zenMode;
    document.body.classList.toggle('zen-mode-active', state.ui.zenMode);
    document.getElementById('btn-zen-mode')?.classList.toggle('active', state.ui.zenMode);
    saveState(true);
}

function togglePresentationMode() {
    state.ui.presentationMode = !state.ui.presentationMode;
    document.body.classList.toggle('presentation-mode-active', state.ui.presentationMode);
    document.getElementById('btn-presentation-mode')?.classList.toggle('active', state.ui.presentationMode);
    saveState(true);
}

function toggleDensityMode() {
    state.ui.compactMode = !state.ui.compactMode;
    document.body.classList.toggle('density-compact', state.ui.compactMode);
    document.getElementById('btn-density-mode')?.classList.toggle('active', state.ui.compactMode);
    saveState(true);
}

/* ============================================================================
   GOOGLE FONTS STUDIO DINÁMICO
   ============================================================================ */
function rebuildGoogleFontsStylesheet() {
    const linkEl = document.getElementById('google-fonts-dynamic');
    if (!linkEl) return;
    const loaded = (state.ui.fonts?.loaded || [])
        .map(f => String(f || '').trim())
        .filter(f => f && f !== DEFAULT_FONT_UI && f !== DEFAULT_FONT_MONO && /^[a-zA-Z0-9\s]+$/.test(f));

    if (!loaded.length) {
        linkEl.href = '';
        return;
    }
    const families = loaded.map(name => `family=${encodeURIComponent(name)}:wght@400;500;600;700`).join('&');
    linkEl.href = `https://fonts.googleapis.com/css2?${families}&display=swap`;
}

function applyFontsToDocument() {
    rebuildGoogleFontsStylesheet();
    const uiFont = state.ui.fonts?.ui || DEFAULT_FONT_UI;
    const monoFont = state.ui.fonts?.mono || DEFAULT_FONT_MONO;
    document.documentElement.style.setProperty('--font-sans', `'${uiFont}', system-ui, sans-serif`);
    document.documentElement.style.setProperty('--font-mono', `'${monoFont}', monospace`);

    const ind = document.getElementById('active-fonts-indicator');
    if (ind) ind.textContent = `UI: ${uiFont} · Code: ${monoFont}`;
}

function loadGoogleFontByName(fontName) {
    const clean = String(fontName || '').trim().replace(/\s+/g, ' ');
    if (!clean || !/^[a-zA-Z0-9\s]+$/.test(clean)) return false;
    if (!state.ui.fonts.loaded.includes(clean)) {
        state.ui.fonts.loaded.push(clean);
    }
    applyFontsToDocument();
    saveState();
    return true;
}

function addCustomGoogleFont() {
    const input = document.getElementById('gfont-name-input');
    const name = (input.value || '').trim();
    if (!name) return;
    if (!loadGoogleFontByName(name)) {
        showToast('Nombre de fuente no válido', 'error');
        return;
    }
    input.value = '';
    renderFontsStudio();
    showToast(`Fuente "${name}" cargada`, 'success');
}

function quickLoadFont(name) {
    loadGoogleFontByName(name);
    renderFontsStudio();
    showToast(`Fuente "${name}" lista`, 'success');
}

function applyFontAssignment(target, fontName) {
    if (!fontName) return;
    loadGoogleFontByName(fontName);
    if (target === 'ui') {
        state.ui.fonts.ui = fontName;
    } else {
        state.ui.fonts.mono = fontName;
    }
    applyFontsToDocument();
    renderFontsStudio();
    saveState();
}

function removeLoadedFont(fontName) {
    if (fontName === DEFAULT_FONT_UI || fontName === DEFAULT_FONT_MONO) return;
    state.ui.fonts.loaded = state.ui.fonts.loaded.filter(f => f !== fontName);
    if (state.ui.fonts.ui === fontName) state.ui.fonts.ui = DEFAULT_FONT_UI;
    if (state.ui.fonts.mono === fontName) state.ui.fonts.mono = DEFAULT_FONT_MONO;
    applyFontsToDocument();
    renderFontsStudio();
    saveState();
}

function updateFontPreview() {
    const size = parseInt(document.getElementById('font-preview-size')?.value, 10) || 16;
    const sample = document.getElementById('font-preview-sample')?.value ?? 'DevWorkspace Studio';
    state.ui.fonts.previewSize = size;
    state.ui.fonts.previewSample = sample;

    const sizeLbl = document.getElementById('font-preview-size-val');
    if (sizeLbl) sizeLbl.textContent = `${size}px`;

    const uiBox = document.getElementById('font-preview-ui-box');
    const codeBox = document.getElementById('font-preview-code-box');
    if (uiBox) {
        uiBox.style.fontFamily = `var(--font-sans)`;
        uiBox.style.fontSize = `${size}px`;
        uiBox.textContent = sample;
    }
    if (codeBox) {
        codeBox.style.fontFamily = `var(--font-mono)`;
        codeBox.style.fontSize = `${Math.max(12, size - 1)}px`;
    }
}

function renderFontsStudio() {
    const loaded = state.ui.fonts?.loaded || [DEFAULT_FONT_UI, DEFAULT_FONT_MONO];
    const countEl = document.getElementById('fonts-loaded-count');
    if (countEl) countEl.textContent = `${loaded.length} cargadas`;

    const selUi = document.getElementById('select-font-ui');
    const selMono = document.getElementById('select-font-mono');
    const optionsHtml = loaded.map(f => `<option value="${escapeHtml(f)}">${escapeHtml(f)}</option>`).join('');

    if (selUi) {
        selUi.innerHTML = optionsHtml;
        selUi.value = state.ui.fonts.ui || DEFAULT_FONT_UI;
    }
    if (selMono) {
        selMono.innerHTML = optionsHtml;
        selMono.value = state.ui.fonts.mono || DEFAULT_FONT_MONO;
    }

    const sizeInput = document.getElementById('font-preview-size');
    const sampleInput = document.getElementById('font-preview-sample');
    if (sizeInput) sizeInput.value = state.ui.fonts.previewSize || 16;
    if (sampleInput) sampleInput.value = state.ui.fonts.previewSample || 'DevWorkspace Studio';
    updateFontPreview();

    const listEl = document.getElementById('fonts-catalog-list');
    if (listEl) {
        listEl.innerHTML = loaded.map(f => {
            const isBase = f === DEFAULT_FONT_UI || f === DEFAULT_FONT_MONO;
            return `
                <div class="grade-item-row">
                    <span style="font-family: '${escapeHtml(f)}', sans-serif; font-size: 0.85rem;">${escapeHtml(f)}</span>
                    <div class="form-inline-row">
                        <button type="button" class="btn-sm btn-ghost" onclick="applyFontAssignment('ui', '${escapeHtml(f)}')">Usar UI</button>
                        <button type="button" class="btn-sm btn-ghost" onclick="applyFontAssignment('mono', '${escapeHtml(f)}')">Usar Code</button>
                        ${!isBase ? `<button type="button" class="btn-sm btn-danger" onclick="removeLoadedFont('${escapeHtml(f)}')">✕</button>` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }
}

/* ============================================================================
   RELOJ EUROPE/MADRID, SINCRONIZACIÓN DE RED & CLIMA
   ============================================================================ */
let clockOffsetMs = 0;

function getEffectiveNow() {
    return new Date(Date.now() + clockOffsetMs);
}

function updateClock() {
    const now = getEffectiveNow();
    const timeEl = document.getElementById('time');
    const dateEl = document.getElementById('date');
    if (timeEl) {
        timeEl.textContent = now.toLocaleTimeString('es-ES', {
            timeZone: 'Europe/Madrid',
            hour12: false
        });
    }
    if (dateEl) {
        const formatted = now.toLocaleDateString('es-ES', {
            timeZone: 'Europe/Madrid',
            weekday: 'short',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
        const netDot = document.getElementById('net-status');
        const dotClass = netDot ? netDot.className : 'net-status';
        dateEl.innerHTML = `${escapeHtml(formatted)} <span id="net-status" class="${escapeHtml(dotClass)}">●</span>`;
    }
    renderScheduleWidget();
    renderDeliveries();
}

async function syncRealTimeNetwork() {
    const dot = document.getElementById('net-status');
    try {
        const res = await fetch('https://worldtimeapi.org/api/timezone/Europe/Madrid', { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        if (data?.datetime) {
            const serverMs = new Date(data.datetime).getTime();
            if (Number.isFinite(serverMs)) {
                clockOffsetMs = serverMs - Date.now();
                if (dot) dot.className = 'net-status connection-online';
                updateClock();
                showToast('Hora sincronizada con Europe/Madrid', 'success');
            }
        }
    } catch (_) {
        if (dot) dot.className = 'net-status connection-offline';
    }
}

function updateConnectionStatus() {
    const el = document.getElementById('connection-status');
    if (!el) return;
    if (navigator.onLine) {
        el.textContent = '● Online';
        el.className = 'connection-online';
    } else {
        el.textContent = '● Offline';
        el.className = 'connection-offline';
    }
}

async function fetchWeatherIfNeeded(force = false) {
    if (!state.weather?.useGeo) return;
    const now = Date.now();
    if (!force && state.weather.data && (now - (state.weather.lastFetch || 0)) < 30 * 60 * 1000) {
        return;
    }

    const loadCoords = async (lat, lon) => {
        try {
            const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`;
            const res = await fetch(url);
            if (!res.ok) return;
            const json = await res.json();
            if (json?.current_weather) {
                state.weather.data = {
                    temp: Math.round(json.current_weather.temperature),
                    wind: Math.round(json.current_weather.windspeed)
                };
                state.weather.lastFetch = Date.now();
                saveState(true);
            }
        } catch (_) { /* silencioso */ }
    };

    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            pos => loadCoords(pos.coords.latitude.toFixed(2), pos.coords.longitude.toFixed(2)),
            () => loadCoords(38.68, -6.41),
            { timeout: 4000 }
        );
    } else {
        loadCoords(38.68, -6.41);
    }
}

/* ============================================================================
   HORARIO SEMANAL & CLASE ACTUAL
   ============================================================================ */
const DAY_NAMES = {
    1: 'Lunes',
    2: 'Martes',
    3: 'Miércoles',
    4: 'Jueves',
    5: 'Viernes',
    6: 'Sábado',
    7: 'Domingo'
};

function timeToMinutes(hhmm) {
    const parts = String(hhmm || '').split(':');
    if (parts.length !== 2) return NaN;
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
        return NaN;
    }
    return h * 60 + m;
}

function toggleScheduleViewMode() {
    state.ui.scheduleViewMode = state.ui.scheduleViewMode === 'table' ? 'current' : 'table';
    renderScheduleWidget();
    saveState(true);
}

function renderScheduleWidget() {
    const box = document.getElementById('schedule-widget');
    if (!box) return;

    const clock = getMadridClock(getEffectiveNow());
    const todayIdx = clock.day === 0 ? 7 : clock.day;
    const nowMins = clock.minutes;
    const items = Array.isArray(state.schedule) ? [...state.schedule] : [];

    if (state.ui.scheduleViewMode === 'table') {
        const sorted = items.sort((a, b) => (a.day - b.day) || (timeToMinutes(a.start) - timeToMinutes(b.start)));
        if (!sorted.length) {
            box.innerHTML = '<div class="mono-muted">No hay clases configuradas en el horario.</div>';
            return;
        }
        box.innerHTML = `
            <table class="sch-table">
                <thead>
                    <tr><th>Día</th><th>Hora</th><th>Asignatura</th><th>Aula</th></tr>
                </thead>
                <tbody>
                    ${sorted.map(c => `
                        <tr>
                            <td>${escapeHtml(DAY_NAMES[c.day] || c.day)}</td>
                            <td>${escapeHtml(c.start)} - ${escapeHtml(c.end)}</td>
                            <td>${escapeHtml(c.subject)}</td>
                            <td>${escapeHtml(c.room || '-')}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        return;
    }

    const todayClasses = items
        .filter(c => Number(c.day) === todayIdx)
        .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));

    const current = todayClasses.find(c => {
        const s = timeToMinutes(c.start);
        const e = timeToMinutes(c.end);
        return Number.isFinite(s) && Number.isFinite(e) && nowMins >= s && nowMins < e;
    });

    if (current) {
        const s = timeToMinutes(current.start);
        const e = timeToMinutes(current.end);
        const pct = Math.min(100, Math.max(0, Math.round(((nowMins - s) / Math.max(1, e - s)) * 100)));
        const minsLeft = Math.max(0, e - nowMins);
        box.innerHTML = `
            <div class="sch-status">
                <span class="countdown-badge cd-ok">EN CURSO</span>
                <strong>${escapeHtml(current.subject)}</strong>
                ${current.room ? `<span class="mono-muted">(${escapeHtml(current.room)})</span>` : ''}
            </div>
            <div class="sch-detail">${escapeHtml(current.start)} – ${escapeHtml(current.end)} · Restan ${minsLeft} min (${pct}%)</div>
            <div class="sch-progress-track"><div class="sch-progress-fill" style="width:${pct}%"></div></div>
        `;
        return;
    }

    const next = todayClasses.find(c => timeToMinutes(c.start) > nowMins);
    if (next) {
        const diff = Math.max(0, timeToMinutes(next.start) - nowMins);
        box.innerHTML = `
            <div class="sch-status">
                <span class="countdown-badge cd-warn">PRÓXIMA</span>
                <strong>${escapeHtml(next.subject)}</strong>
            </div>
            <div class="sch-detail">Empieza a las ${escapeHtml(next.start)} (en ${diff} min)${next.room ? ` · ${escapeHtml(next.room)}` : ''}</div>
        `;
    } else {
        box.innerHTML = `
            <div class="sch-status">
                <span class="mono-muted">Sin más clases programadas hoy (${escapeHtml(DAY_NAMES[todayIdx] || '')}).</span>
            </div>
            <div class="sch-detail">Total semanal: ${items.length} bloques</div>
        `;
    }
}

function openScheduleModal() {
    renderScheduleEditorList();
    document.getElementById('schedule-modal').style.display = 'flex';
}

function closeScheduleModal() {
    document.getElementById('schedule-modal').style.display = 'none';
}

function renderScheduleEditorList() {
    const list = document.getElementById('schedule-list-editor');
    if (!list) return;
    const sorted = [...(state.schedule || [])].sort((a, b) => (a.day - b.day) || (timeToMinutes(a.start) - timeToMinutes(b.start)));
    if (!sorted.length) {
        list.innerHTML = '<div class="mono-muted">No hay clases en el horario.</div>';
        return;
    }
    list.innerHTML = sorted.map(c => {
        const safeId = escapeHtml(String(c.id));
        return `
            <div class="schedule-editor-row">
                <span class="schedule-editor-info">
                    <strong>${escapeHtml(DAY_NAMES[c.day] || c.day)}</strong> ${escapeHtml(c.start)}-${escapeHtml(c.end)} · ${escapeHtml(c.subject)} ${c.room ? `[${escapeHtml(c.room)}]` : ''}
                </span>
                <span class="schedule-editor-actions">
                    <button type="button" class="btn-icon" onclick="editScheduleClass('${safeId}')" title="Editar">✎</button>
                    <button type="button" class="btn-icon" onclick="deleteScheduleClass('${safeId}')" title="Borrar">✕</button>
                </span>
            </div>
        `;
    }).join('');
}

function addScheduleClass() {
    const day = Math.min(7, Math.max(1, parseInt(document.getElementById('sch-day').value, 10) || 1));
    const start = document.getElementById('sch-start').value.trim();
    const end = document.getElementById('sch-end').value.trim();
    const subject = document.getElementById('sch-subject').value.trim();
    const room = document.getElementById('sch-room').value.trim();

    if (!subject) {
        showToast('Escribe el nombre de la asignatura', 'error');
        return;
    }
    if (!Number.isFinite(timeToMinutes(start)) || !Number.isFinite(timeToMinutes(end)) || timeToMinutes(end) <= timeToMinutes(start)) {
        showToast('Revisa las horas de inicio y fin', 'error');
        return;
    }

    state.schedule.push({
        id: 'sch-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        day,
        start,
        end,
        subject,
        room
    });
    document.getElementById('sch-subject').value = '';
    document.getElementById('sch-room').value = '';
    saveState();
    renderScheduleEditorList();
    renderScheduleWidget();
    showToast('Clase añadida al horario', 'success');
}

function editScheduleClass(id) {
    const cleanId = String(id ?? '');
    const item = (state.schedule || []).find(c => String(c.id) === cleanId);
    if (!item) {
        showToast('No se encontró la clase seleccionada', 'error');
        return;
    }
    openEditModal('Editar clase del horario', [
        {
            key: 'day',
            label: 'Día',
            type: 'select',
            value: String(item.day),
            options: [
                { value: '1', label: 'Lunes' },
                { value: '2', label: 'Martes' },
                { value: '3', label: 'Miércoles' },
                { value: '4', label: 'Jueves' },
                { value: '5', label: 'Viernes' },
                { value: '6', label: 'Sábado' },
                { value: '7', label: 'Domingo' }
            ]
        },
        { key: 'start', label: 'Inicio (HH:MM)', type: 'time', value: item.start },
        { key: 'end', label: 'Fin (HH:MM)', type: 'time', value: item.end },
        { key: 'subject', label: 'Asignatura', type: 'text', value: item.subject },
        { key: 'room', label: 'Aula', type: 'text', value: item.room || '' }
    ], values => {
        const nextDay = Math.min(7, Math.max(1, parseInt(values.day, 10) || item.day));
        const nextStart = String(values.start || '').trim();
        const nextEnd = String(values.end || '').trim();
        const nextSubject = String(values.subject || '').trim();
        const nextRoom = String(values.room || '').trim();

        if (!nextSubject) {
            showToast('La asignatura no puede quedar vacía', 'error');
            return false;
        }
        if (!Number.isFinite(timeToMinutes(nextStart)) || !Number.isFinite(timeToMinutes(nextEnd)) || timeToMinutes(nextEnd) <= timeToMinutes(nextStart)) {
            showToast('Hora de inicio o fin no válida', 'error');
            return false;
        }

        item.day = nextDay;
        item.start = nextStart;
        item.end = nextEnd;
        item.subject = nextSubject;
        item.room = nextRoom;
        saveState();
        renderScheduleEditorList();
        renderScheduleWidget();
        showToast('Clase actualizada', 'success');
        return true;
    });
}

function deleteScheduleClass(id) {
    const cleanId = String(id ?? '');
    const beforeLen = (state.schedule || []).length;
    const prevList = [...(state.schedule || [])];
    state.schedule = prevList.filter(c => String(c.id) !== cleanId);
    if (state.schedule.length === beforeLen) {
        showToast('No se pudo borrar la clase', 'error');
        return;
    }
    registerUndo('borrar clase del horario', () => {
        state.schedule = prevList;
    });
    saveState();
    renderScheduleEditorList();
    renderScheduleWidget();
    showToast('Clase eliminada', 'info', true);
}

function clearSchedule() {
    if (!confirm('¿Vaciar todo el horario semanal?')) return;
    const prev = [...state.schedule];
    state.schedule = [];
    registerUndo('vaciar horario', () => { state.schedule = prev; });
    saveState();
    renderScheduleEditorList();
    renderScheduleWidget();
    showToast('Horario vaciado', 'info', true);
}

function exportScheduleJson() {
    const blob = new Blob([JSON.stringify(state.schedule, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'horario-semanal.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importScheduleJson(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
        try {
            const arr = JSON.parse(e.target.result);
            if (!Array.isArray(arr)) throw new Error('Formato inválido');
            state.schedule = arr.map((c, i) => ({
                id: String(c.id || `sch-imp-${Date.now()}-${i}`),
                day: Math.min(7, Math.max(1, parseInt(c.day, 10) || 1)),
                start: String(c.start || '08:00'),
                end: String(c.end || '09:00'),
                subject: String(c.subject || 'Clase'),
                room: String(c.room || '')
            }));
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
/* ============================================================================
   ENTREGAS & EXÁMENES
   ============================================================================ */
function setDeliveriesFilter(filter) {
    state.deliveriesFilter = filter;
    document.querySelectorAll('[data-dfilter]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.dfilter === filter);
    });
    renderDeliveries();
    saveState(true);
}

function addDelivery() {
    const title = document.getElementById('deliv-title').value.trim();
    const subject = document.getElementById('deliv-subject').value.trim();
    const type = document.getElementById('deliv-type').value;
    const datetime = document.getElementById('deliv-datetime').value;
    const alertMins = Math.max(5, Math.min(1440, parseInt(document.getElementById('deliv-alert-mins').value, 10) || 60));

    if (!title) {
        showToast('Escribe un título para la entrega o examen', 'error');
        return;
    }
    if (!datetime || !Number.isFinite(new Date(datetime).getTime())) {
        showToast('Selecciona una fecha y hora válidas', 'error');
        return;
    }

    state.deliveries.push({
        id: 'deliv-' + Date.now(),
        title,
        subject: subject || 'General',
        type,
        datetime,
        alertMins,
        completed: false
    });

    document.getElementById('deliv-title').value = '';
    document.getElementById('deliv-subject').value = '';
    document.getElementById('deliv-datetime').value = '';
    toggleForm('form-delivery', false);
    saveState();
    renderDeliveries();
    showToast('Entrega añadida', 'success');
}

function toggleDeliveryDone(id) {
    const d = (state.deliveries || []).find(item => item.id === id);
    if (!d) return;
    d.completed = !d.completed;
    saveState();
    renderDeliveries();
}

function deleteDelivery(id) {
    const prev = [...state.deliveries];
    state.deliveries = state.deliveries.filter(item => item.id !== id);
    registerUndo('borrar entrega', () => { state.deliveries = prev; });
    saveState();
    renderDeliveries();
    showToast('Entrega eliminada', 'info', true);
}

function editDelivery(id) {
    const d = (state.deliveries || []).find(item => item.id === id);
    if (!d) return;
    openEditModal('Editar entrega / examen', [
        { key: 'title', label: 'Título', type: 'text', value: d.title },
        { key: 'subject', label: 'Asignatura', type: 'text', value: d.subject },
        {
            key: 'type',
            label: 'Tipo',
            type: 'select',
            value: d.type,
            options: [
                { value: 'practice', label: 'Práctica / Entrega' },
                { value: 'exam', label: 'Examen' },
                { value: 'project', label: 'Proyecto' }
            ]
        },
        { key: 'datetime', label: 'Fecha y hora', type: 'datetime-local', value: d.datetime },
        { key: 'alertMins', label: 'Aviso previo (min)', type: 'number', value: d.alertMins }
    ], vals => {
        const nextTitle = (vals.title || '').trim();
        const nextDt = (vals.datetime || '').trim();
        if (!nextTitle) {
            showToast('El título no puede estar vacío', 'error');
            return false;
        }
        if (!nextDt || !Number.isFinite(new Date(nextDt).getTime())) {
            showToast('Fecha y hora no válidas', 'error');
            return false;
        }
        d.title = nextTitle;
        d.subject = (vals.subject || '').trim() || 'General';
        d.type = vals.type || 'practice';
        d.datetime = nextDt;
        d.alertMins = Math.max(5, Math.min(1440, parseInt(vals.alertMins, 10) || 60));
        saveState();
        renderDeliveries();
        showToast('Entrega actualizada', 'success');
        return true;
    });
}

function renderDeliveries() {
    const container = document.getElementById('deliveries-list');
    if (!container) return;

    const nowMs = getEffectiveNow().getTime();
    const filter = state.deliveriesFilter || 'all';

    const filtered = (state.deliveries || [])
        .filter(d => {
            const targetMs = new Date(d.datetime).getTime();
            const diffHours = Number.isFinite(targetMs) ? (targetMs - nowMs) / 3600000 : Infinity;
            if (filter === 'pending') return !d.completed;
            if (filter === 'soon') return !d.completed && diffHours >= 0 && diffHours <= 48;
            if (filter === 'exam') return d.type === 'exam';
            if (filter === 'practice') return d.type === 'practice' || d.type === 'project';
            return true;
        })
        .sort((a, b) => new Date(a.datetime).getTime() - new Date(b.datetime).getTime());

    if (!filtered.length) {
        container.innerHTML = '<div class="mono-muted">No hay entregas o exámenes en este filtro.</div>';
        return;
    }

    container.innerHTML = filtered.map(d => {
        const targetMs = new Date(d.datetime).getTime();
        const diffMs = Number.isFinite(targetMs) ? targetMs - nowMs : 0;
        const isOverdue = !d.completed && Number.isFinite(targetMs) && diffMs < 0;

        let badgeClass = 'cd-ok';
        let badgeText = 'Pendiente';

        if (d.completed) {
            badgeClass = 'cd-done';
            badgeText = 'Completado';
        } else if (!Number.isFinite(targetMs)) {
            badgeClass = 'cd-warn';
            badgeText = 'Fecha inválida';
        } else if (diffMs <= 0) {
            badgeClass = 'cd-urgent';
            badgeText = 'Vencido';
        } else {
            const totalMins = Math.floor(diffMs / 60000);
            const days = Math.floor(totalMins / 1440);
            const hours = Math.floor((totalMins % 1440) / 60);
            const mins = totalMins % 60;
            badgeText = days > 0 ? `En ${days}d ${hours}h` : `En ${hours}h ${mins}m`;
            if (totalMins <= 180) badgeClass = 'cd-urgent';
            else if (totalMins <= 2880) badgeClass = 'cd-warn';
        }

        const typeLabel = d.type === 'exam' ? 'EXAMEN' : d.type === 'project' ? 'PROYECTO' : 'PRÁCTICA';

        return `
            <div class="deadline-card-item ${isOverdue ? 'deadline-overdue' : ''}">
                <div class="deadline-card-top">
                    <label class="task-label">
                        <input type="checkbox" ${d.completed ? 'checked' : ''} onchange="toggleDeliveryDone('${escapeHtml(d.id)}')">
                        <span class="deadline-title">${escapeHtml(d.title)}</span>
                    </label>
                    <span class="countdown-badge ${badgeClass}">${escapeHtml(badgeText)}</span>
                </div>
                <div class="form-inline-between">
                    <div class="deadline-meta">
                        <span>${escapeHtml(typeLabel)}</span>
                        <span>·</span>
                        <span>${escapeHtml(d.subject)}</span>
                        <span>·</span>
                        <span>${escapeHtml(String(d.datetime).replace('T', ' '))}</span>
                    </div>
                    <div class="task-actions">
                        <button type="button" class="btn-icon" onclick="editDelivery('${escapeHtml(d.id)}')" title="Editar">✎</button>
                        <button type="button" class="btn-icon" onclick="deleteDelivery('${escapeHtml(d.id)}')" title="Borrar">✕</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function requestNotificationPermission() {
    if (!('Notification' in window)) {
        showToast('Este navegador no soporta notificaciones nativas', 'error');
        return;
    }
    Notification.requestPermission().then(perm => {
        updateNotifButtonState();
        showToast(perm === 'granted' ? 'Alertas de entrega activadas' : 'Permiso de notificación no concedido', perm === 'granted' ? 'success' : 'info');
    });
}

function updateNotifButtonState() {
    const btn = document.getElementById('btn-notif-status');
    if (!btn || !('Notification' in window)) return;
    btn.classList.toggle('active', Notification.permission === 'granted');
}

function checkDeadlineAlerts() {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const nowMs = getEffectiveNow().getTime();
    (state.deliveries || []).forEach(d => {
        if (d.completed || notifiedDeadlines.has(d.id)) return;
        const targetMs = new Date(d.datetime).getTime();
        if (!Number.isFinite(targetMs)) return;
        const diffMins = (targetMs - nowMs) / 60000;
        const alertWindow = Number(d.alertMins) || 60;
        if (diffMins > 0 && diffMins <= alertWindow) {
            notifiedDeadlines.add(d.id);
            try {
                new Notification(`DevWorkspace: ${d.title}`, {
                    body: `${d.subject} · vence en ${Math.ceil(diffMins)} min`
                });
            } catch (_) { /* ignorar si falla en contexto restringido */ }
        }
    });
}

/* ============================================================================
   TAREAS & SUBTAREAS
   ============================================================================ */
function setTaskFilter(filter) {
    state.taskFilter = filter;
    document.querySelectorAll('[data-tfilter]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tfilter === filter);
    });
    renderTasks();
    saveState(true);
}

function setTaskBlockFilter(block) {
    state.taskBlockFilter = block;
    document.querySelectorAll('[data-bfilter]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.bfilter === block);
    });
    renderTasks();
    saveState(true);
}

function setTaskSort(sortMode) {
    state.taskSort = sortMode;
    renderTasks();
    saveState(true);
}

function addTask() {
    const input = document.getElementById('new-task-input');
    const priority = document.getElementById('new-task-priority').value;
    const block = document.getElementById('new-task-block').value;
    const repeat = document.getElementById('new-task-repeat').value;
    const date = document.getElementById('new-task-date').value;
    const text = (input.value || '').trim();
    if (!text) return;

    state.tasks.push({
        id: 't-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        text,
        done: false,
        priority,
        block,
        repeat,
        date,
        subtasks: [],
        pomodoroCount: 0
    });

    input.value = '';
    saveState();
    renderTasks();
    populatePomodoroTaskSelect();
    renderStatsAndChart();
}

function toggleTaskDone(id) {
    const t = state.tasks.find(item => item.id === id);
    if (!t) return;
    t.done = !t.done;

    if (t.done && t.repeat && t.repeat !== 'none') {
        try {
            const baseDate = t.date || getMadridDateKey(getEffectiveNow());
            const nextDate = getNextRepeatDate(baseDate, t.repeat);
            state.tasks.push({
                ...t,
                id: 't-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
                done: false,
                date: nextDate,
                subtasks: (t.subtasks || []).map(s => ({ ...s, id: 'sub-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5), done: false }))
            });
            showToast(`Siguiente repetición programada para ${nextDate}`, 'info');
        } catch (_) { /* ignorar si fecha inválida */ }
    }

    saveState();
    renderTasks();
    populatePomodoroTaskSelect();
    renderStatsAndChart();
}

function deleteTask(id) {
    const prev = [...state.tasks];
    state.tasks = state.tasks.filter(item => item.id !== id);
    registerUndo('borrar tarea', () => { state.tasks = prev; });
    saveState();
    renderTasks();
    populatePomodoroTaskSelect();
    renderStatsAndChart();
    showToast('Tarea eliminada', 'info', true);
}

function editTask(id) {
    const t = state.tasks.find(item => item.id === id);
    if (!t) return;
    openEditModal('Editar tarea', [
        { key: 'text', label: 'Descripción', type: 'text', value: t.text },
        {
            key: 'priority',
            label: 'Prioridad',
            type: 'select',
            value: t.priority || 'normal',
            options: [
                { value: 'high', label: 'Alta' },
                { value: 'normal', label: 'Normal' },
                { value: 'low', label: 'Baja' }
            ]
        },
        {
            key: 'block',
            label: 'Bloque',
            type: 'select',
            value: t.block || 'morning',
            options: [
                { value: 'morning', label: 'Mañana' },
                { value: 'afternoon', label: 'Tarde' },
                { value: 'night', label: 'Noche' }
            ]
        },
        { key: 'date', label: 'Fecha límite', type: 'date', value: t.date || '' }
    ], vals => {
        const nextText = (vals.text || '').trim();
        if (!nextText) {
            showToast('La tarea no puede estar vacía', 'error');
            return false;
        }
        t.text = nextText;
        t.priority = vals.priority || 'normal';
        t.block = vals.block || 'morning';
        t.date = vals.date || '';
        saveState();
        renderTasks();
        populatePomodoroTaskSelect();
        showToast('Tarea actualizada', 'success');
        return true;
    });
}

function addSubtask(taskId) {
    const input = document.getElementById(`subtask-input-${taskId}`);
    if (!input) return;
    const text = (input.value || '').trim();
    if (!text) return;
    const t = state.tasks.find(item => item.id === taskId);
    if (!t) return;
    if (!Array.isArray(t.subtasks)) t.subtasks = [];
    t.subtasks.push({ id: 'sub-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5), text, done: false });
    input.value = '';
    saveState();
    renderTasks();
}

function toggleSubtask(taskId, subId) {
    const t = state.tasks.find(item => item.id === taskId);
    if (!t || !Array.isArray(t.subtasks)) return;
    const sub = t.subtasks.find(s => s.id === subId);
    if (!sub) return;
    sub.done = !sub.done;
    saveState();
    renderTasks();
}

function deleteSubtask(taskId, subId) {
    const t = state.tasks.find(item => item.id === taskId);
    if (!t || !Array.isArray(t.subtasks)) return;
    t.subtasks = t.subtasks.filter(s => s.id !== subId);
    saveState();
    renderTasks();
}

function clearCompletedTasks() {
    const prev = [...state.tasks];
    state.tasks = state.tasks.filter(t => !t.done);
    registerUndo('limpiar tareas completadas', () => { state.tasks = prev; });
    saveState();
    renderTasks();
    populatePomodoroTaskSelect();
    renderStatsAndChart();
    showToast('Tareas completadas eliminadas', 'info', true);
}

function exportTasksMarkdown() {
    const lines = ['# Tareas DevWorkspace', ''];
    (state.tasks || []).forEach(t => {
        lines.push(`- [${t.done ? 'x' : ' '}] ${t.text}${t.date ? ` (${t.date})` : ''}`);
        (t.subtasks || []).forEach(s => {
            lines.push(`  - [${s.done ? 'x' : ' '}] ${s.text}`);
        });
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tareas-${getMadridDateKey()}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderTasks() {
    const list = document.getElementById('tasks-list');
    const counter = document.getElementById('tasks-counter');
    if (!list) return;

    const allTasks = state.tasks || [];
    const doneCount = allTasks.filter(t => t.done).length;
    if (counter) counter.textContent = `${doneCount}/${allTasks.length}`;

    const todayKey = getMadridDateKey(getEffectiveNow());
    const tFilter = state.taskFilter || 'all';
    const bFilter = state.taskBlockFilter || 'all';

    let filtered = allTasks.filter(t => {
        if (bFilter !== 'all' && (t.block || 'morning') !== bFilter) return false;
        if (tFilter === 'pending') return !t.done;
        if (tFilter === 'done') return Boolean(t.done);
        if (tFilter === 'today') return t.date === todayKey;
        if (tFilter === 'overdue') return !t.done && Boolean(t.date) && t.date < todayKey;
        return true;
    });

    if (state.taskSort === 'priority') {
        const rank = { high: 0, normal: 1, low: 2 };
        filtered = [...filtered].sort((a, b) => (rank[a.priority] ?? 1) - (rank[b.priority] ?? 1));
    } else if (state.taskSort === 'date') {
        filtered = [...filtered].sort((a, b) => {
            if (!a.date && !b.date) return 0;
            if (!a.date) return 1;
            if (!b.date) return -1;
            return a.date.localeCompare(b.date);
        });
    }

    if (!filtered.length) {
        list.innerHTML = '<li class="mono-muted">No hay tareas que coincidan con el filtro.</li>';
        return;
    }

    list.innerHTML = filtered.map(t => {
        const subs = Array.isArray(t.subtasks) ? t.subtasks : [];
        const subsDone = subs.filter(s => s.done).length;
        const prioBadge = t.priority === 'high'
            ? '<span class="countdown-badge cd-urgent">ALTA</span>'
            : t.priority === 'low'
                ? '<span class="mono-muted">[Baja]</span>'
                : '';

        return `
            <li class="${t.done ? 'task-done' : ''}">
                <div class="task-main-row">
                    <label class="task-label">
                        <input type="checkbox" ${t.done ? 'checked' : ''} onchange="toggleTaskDone('${escapeHtml(t.id)}')">
                        <span>${escapeHtml(t.text)}</span>
                        ${prioBadge}
                        ${t.date ? `<span class="mono-muted">${escapeHtml(t.date)}</span>` : ''}
                        ${t.repeat && t.repeat !== 'none' ? `<span class="task-repeat-badge">↻ ${escapeHtml(t.repeat)}</span>` : ''}
                        ${t.pomodoroCount ? `<span class="task-pomo-badge">🍅 ${t.pomodoroCount}</span>` : ''}
                        ${subs.length ? `<span class="subtask-progress-pill">${subsDone}/${subs.length}</span>` : ''}
                    </label>
                    <div class="task-actions">
                        <button type="button" class="btn-icon" onclick="editTask('${escapeHtml(t.id)}')" title="Editar">✎</button>
                        <button type="button" class="btn-icon" onclick="deleteTask('${escapeHtml(t.id)}')" title="Borrar">✕</button>
                    </div>
                </div>
                <div class="task-subtasks">
                    ${subs.map(s => `
                        <div class="task-subtask-row ${s.done ? 'subtask-done' : ''}">
                            <label>
                                <input type="checkbox" ${s.done ? 'checked' : ''} onchange="toggleSubtask('${escapeHtml(t.id)}', '${escapeHtml(s.id)}')">
                                <span>${escapeHtml(s.text)}</span>
                            </label>
                            <button type="button" class="btn-icon" onclick="deleteSubtask('${escapeHtml(t.id)}', '${escapeHtml(s.id)}')" title="Quitar subtarea">✕</button>
                        </div>
                    `).join('')}
                    <div class="task-subtask-add">
                        <input type="text" id="subtask-input-${escapeHtml(t.id)}" placeholder="Añadir subtarea..." onkeydown="if(event.key==='Enter') addSubtask('${escapeHtml(t.id)}')">
                        <button type="button" class="btn-sm btn-ghost" onclick="addSubtask('${escapeHtml(t.id)}')">+ Sub</button>
                    </div>
                </div>
            </li>
        `;
    }).join('');
}

/* ============================================================================
   POMODORO, AUDIO AMBIENTE & ESTADÍSTICAS
   ============================================================================ */
let pomoInterval = null;
let audioCtx = null;
let ambientNodes = [];

function getModeDurationSeconds(mode) {
    if (mode === 'break') return (parseInt(state.pomodoro.breakMins, 10) || 5) * 60;
    if (mode === 'exam_sim') return 50 * 60;
    return (parseInt(state.pomodoro.focusMins, 10) || 25) * 60;
}

function setPomodoroMode(mode) {
    pausePomodoro();
    state.pomodoro.mode = mode;
    state.pomodoro.remainingSeconds = getModeDurationSeconds(mode);
    renderPomodoroDisplay();
    saveState(true);
}

function updatePomodoroDurations() {
    const focusInput = document.getElementById('pomo-focus-time');
    const breakInput = document.getElementById('pomo-break-time');
    state.pomodoro.focusMins = Math.max(1, Math.min(180, parseInt(focusInput?.value, 10) || 25));
    state.pomodoro.breakMins = Math.max(1, Math.min(60, parseInt(breakInput?.value, 10) || 5));

    if (!state.pomodoro.running) {
        const expectedFull = getModeDurationSeconds(state.pomodoro.mode);
        const currentRem = Number(state.pomodoro.remainingSeconds) || expectedFull;
        if (currentRem >= expectedFull || state.pomodoro.mode === 'focus' || state.pomodoro.mode === 'break') {
            state.pomodoro.remainingSeconds = getModeDurationSeconds(state.pomodoro.mode);
        }
    }
    renderPomodoroDisplay();
    saveState();
}

function renderPomodoroDisplay() {
    const disp = document.getElementById('pomodoro-display');
    if (!disp) return;
    const sec = Math.max(0, parseInt(state.pomodoro.remainingSeconds, 10) || 0);
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    disp.textContent = `${mm}:${ss}`;

    const modeSel = document.getElementById('pomo-mode-select');
    if (modeSel) modeSel.value = state.pomodoro.mode || 'focus';
    const fInput = document.getElementById('pomo-focus-time');
    if (fInput) fInput.value = state.pomodoro.focusMins || 25;
    const bInput = document.getElementById('pomo-break-time');
    if (bInput) bInput.value = state.pomodoro.breakMins || 5;
}

function startCustomPomodoro() {
    const sel = document.getElementById('pomo-linked-task');
    if (sel) state.pomodoro.linkedTaskId = sel.value;

    if (pomoInterval) clearInterval(pomoInterval);
    state.pomodoro.running = true;

    pomoInterval = setInterval(() => {
        if ((state.pomodoro.remainingSeconds || 0) > 1) {
            state.pomodoro.remainingSeconds -= 1;
            renderPomodoroDisplay();
        } else {
            clearInterval(pomoInterval);
            pomoInterval = null;
            state.pomodoro.running = false;
            if (state.pomodoro.mode === 'focus' || state.pomodoro.mode === 'exam_sim') {
                logCompletedPomodoro(false);
            } else {
                state.pomodoro.mode = 'focus';
                state.pomodoro.remainingSeconds = getModeDurationSeconds('focus');
                renderPomodoroDisplay();
                showToast('Descanso terminado. ¡Listo para el siguiente bloque!', 'info');
            }
        }
    }, 1000);
}

function pausePomodoro() {
    if (pomoInterval) {
        clearInterval(pomoInterval);
        pomoInterval = null;
    }
    state.pomodoro.running = false;
    renderPomodoroDisplay();
    saveState(true);
}

function resetPomodoro() {
    pausePomodoro();
    state.pomodoro.remainingSeconds = getModeDurationSeconds(state.pomodoro.mode);
    renderPomodoroDisplay();
    saveState(true);
}

function logCompletedPomodoro(manual = false) {
    const mins = state.pomodoro.mode === 'exam_sim'
        ? 50
        : (parseInt(state.pomodoro.focusMins, 10) || 25);

    checkDailyStreak();
    const todayKey = getMadridDateKey(getEffectiveNow());
    state.stats.completedPomos = (Number(state.stats.completedPomos) || 0) + 1;
    state.stats.focusMinutesToday = (Number(state.stats.focusMinutesToday) || 0) + mins;
    if (!state.stats.dailyHistory || typeof state.stats.dailyHistory !== 'object') {
        state.stats.dailyHistory = {};
    }
    state.stats.dailyHistory[todayKey] = (Number(state.stats.dailyHistory[todayKey]) || 0) + mins;

    const linkedId = state.pomodoro.linkedTaskId || document.getElementById('pomo-linked-task')?.value;
    if (linkedId) {
        const task = state.tasks.find(t => t.id === linkedId);
        if (task) task.pomodoroCount = (Number(task.pomodoroCount) || 0) + 1;
    }

    if (!manual) {
        state.pomodoro.mode = 'break';
        state.pomodoro.remainingSeconds = getModeDurationSeconds('break');
        renderPomodoroDisplay();
    }

    saveState();
    renderTasks();
    populatePomodoroTaskSelect();
    renderStatsAndChart();
    showToast(`Ciclo completado (+${mins} min de foco)`, 'success');
}

function populatePomodoroTaskSelect() {
    const sel = document.getElementById('pomo-linked-task');
    if (!sel) return;
    const pending = (state.tasks || []).filter(t => !t.done);
    sel.innerHTML = `<option value="">Sin tarea vinculada</option>` +
        pending.map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.text)}</option>`).join('');
    sel.value = pending.some(t => t.id === state.pomodoro.linkedTaskId) ? state.pomodoro.linkedTaskId : '';
}

function checkDailyStreak() {
    const todayKey = getMadridDateKey(getEffectiveNow());
    const lastKey = state.stats?.lastActiveDate;
    if (!lastKey) {
        state.stats.lastActiveDate = todayKey;
        state.stats.streakDays = 1;
        return;
    }
    if (lastKey === todayKey) return;

    const todayDate = new Date(`${todayKey}T12:00:00Z`);
    const lastDate = new Date(`${lastKey}T12:00:00Z`);
    const diffDays = Math.round((todayDate - lastDate) / 86400000);

    if (diffDays === 1) {
        state.stats.streakDays = (Number(state.stats.streakDays) || 0) + 1;
        state.stats.lastActiveDate = todayKey;
    } else if (diffDays > 1) {
        state.stats.streakDays = 1;
        state.stats.focusMinutesToday = 0;
        state.stats.completedPomos = 0;
        state.stats.lastActiveDate = todayKey;
    }
}

function renderStatsAndChart() {
    const pomosEl = document.getElementById('stat-pomos-today');
    const minsEl = document.getElementById('stat-focus-mins');
    const streakEl = document.getElementById('stat-streak-days');
    const rateEl = document.getElementById('stat-tasks-rate');
    const barsBox = document.getElementById('focus-chart-bars');
    const totalWeekEl = document.getElementById('chart-total-week');

    if (pomosEl) pomosEl.textContent = String(state.stats.completedPomos || 0);
    if (minsEl) minsEl.textContent = `${state.stats.focusMinutesToday || 0}m`;
    if (streakEl) streakEl.textContent = `${state.stats.streakDays || 0}d`;

    const totalTasks = (state.tasks || []).length;
    const doneTasks = (state.tasks || []).filter(t => t.done).length;
    const pct = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;
    if (rateEl) rateEl.textContent = `${pct}%`;

    if (!barsBox) return;
    const history = state.stats.dailyHistory || {};
    const now = getEffectiveNow();
    const days = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 86400000);
        const key = getMadridDateKey(d);
        const label = d.toLocaleDateString('es-ES', { timeZone: 'Europe/Madrid', weekday: 'short' }).slice(0, 2);
        days.push({ key, label, mins: Number(history[key]) || 0 });
    }

    const weekTotal = days.reduce((acc, item) => acc + item.mins, 0);
    if (totalWeekEl) totalWeekEl.textContent = `${weekTotal}m total`;

    const maxVal = Math.max(25, ...days.map(d => d.mins));
    barsBox.innerHTML = days.map(d => {
        const hPct = Math.max(4, Math.round((d.mins / maxVal) * 100));
        return `
            <div class="chart-bar-col" title="${d.key}: ${d.mins} min">
                <div class="chart-bar-fill" style="height:${hPct}%"></div>
                <span class="chart-bar-day">${escapeHtml(d.label)}</span>
            </div>
        `;
    }).join('');
}

/* Audio ambiental con Web Audio API */
function stopAmbientAudio() {
    ambientNodes.forEach(node => {
        try { node.stop?.(); } catch (_) { /* ignorar */ }
        try { node.disconnect?.(); } catch (_) { /* ignorar */ }
    });
    ambientNodes = [];
    document.getElementById('audio-wave')?.classList.remove('audio-playing');
}

function setAmbientVolume(val) {
    const vol = Math.max(0, Math.min(1, parseFloat(val) || 0));
    ambientNodes.forEach(node => {
        if (node && 'gain' in node && node.gain) {
            node.gain.value = vol;
        }
    });
}

function changeAmbientSound(mode) {
    stopAmbientAudio();
    if (!mode || mode === 'none') return;

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const vol = parseFloat(document.getElementById('ambient-volume')?.value || '0.25');
    const masterGain = audioCtx.createGain();
    masterGain.gain.value = vol;
    masterGain.connect(audioCtx.destination);
    ambientNodes.push(masterGain);

    if (mode === 'brown' || mode === 'pink' || mode === 'rain') {
        const bufferSize = audioCtx.sampleRate * 2;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            if (mode === 'brown') {
                data[i] = (lastOut + (0.02 * white)) / 1.02;
                lastOut = data[i];
                data[i] *= 2.5;
            } else {
                data[i] = (lastOut + (0.08 * white)) / 1.08;
                lastOut = data[i];
                data[i] *= 1.8;
            }
        }
        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        if (mode === 'rain') {
            const filter = audioCtx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.value = 1100;
            filter.Q.value = 0.7;
            noise.connect(filter);
            filter.connect(masterGain);
            ambientNodes.push(filter);
        } else {
            noise.connect(masterGain);
        }
        noise.start();
        ambientNodes.push(noise);
    } else if (mode === 'binaural_alpha' || mode === 'binaural_theta') {
        const beat = mode === 'binaural_alpha' ? 10 : 6;
        const oscL = audioCtx.createOscillator();
        const oscR = audioCtx.createOscillator();
        oscL.type = 'sine';
        oscR.type = 'sine';
        oscL.frequency.value = 220;
        oscR.frequency.value = 220 + beat;

        const gainSub = audioCtx.createGain();
        gainSub.gain.value = 0.25;
        oscL.connect(gainSub);
        oscR.connect(gainSub);
        gainSub.connect(masterGain);

        oscL.start();
        oscR.start();
        ambientNodes.push(oscL, oscR, gainSub);
    }

    document.getElementById('audio-wave')?.classList.add('audio-playing');
}
/* ============================================================================
   SCRATCHPAD MARKDOWN & STICKY
   ============================================================================ */
let markdownPreviewActive = false;

function switchNoteTab(tab) {
    state.notes.activeTab = tab;
    document.querySelectorAll('[data-ntab]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.ntab === tab);
    });
    const area = document.getElementById('notes-input');
    if (area) area.value = state.notes.tabs[tab] || '';
    updateNotesMetrics();
    if (markdownPreviewActive) renderMarkdownPreview();
    saveState(true);
}

function handleNotesInput() {
    const area = document.getElementById('notes-input');
    const tab = state.notes.activeTab || 'general';
    state.notes.tabs[tab] = area.value;
    updateNotesMetrics();
    if (markdownPreviewActive) renderMarkdownPreview();
    saveState();
}

function handleStickyInput() {
    const area = document.getElementById('sticky-note-input');
    state.notes.sticky = area.value;
    saveState();
}

function clearStickyNote() {
    const prev = state.notes.sticky;
    state.notes.sticky = '';
    const area = document.getElementById('sticky-note-input');
    if (area) area.value = '';
    registerUndo('limpiar nota fija', () => {
        state.notes.sticky = prev;
        if (area) area.value = prev;
    });
    saveState();
    showToast('Nota fija limpiada', 'info', true);
}

function updateNotesMetrics() {
    const area = document.getElementById('notes-input');
    const metrics = document.getElementById('notes-metrics');
    if (!area || !metrics) return;
    const text = area.value || '';
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const lines = text ? text.split('\n').length : 0;
    metrics.textContent = `${words} palabras · ${lines} líneas · ${text.length} chars`;
}

function formatNoteSelection(prefix, suffix) {
    const area = document.getElementById('notes-input');
    if (!area) return;
    const start = area.selectionStart;
    const end = area.selectionEnd;
    const selected = area.value.slice(start, end) || 'texto';
    area.value = area.value.slice(0, start) + prefix + selected + suffix + area.value.slice(end);
    area.focus();
    area.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    handleNotesInput();
}

function insertNoteTemplate(type) {
    const area = document.getElementById('notes-input');
    if (!area) return;
    const tpl = type === 'checklist'
        ? '\n- [ ] Punto 1\n- [ ] Punto 2\n- [ ] Punto 3\n'
        : '\n## Resumen de sesión\n- **Objetivo:** \n- **Claves:** \n- **Siguiente paso:** \n';
    area.value += tpl;
    handleNotesInput();
}

function insertTimestamp() {
    const area = document.getElementById('notes-input');
    if (!area) return;
    const stamp = `[${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}] `;
    const pos = area.selectionStart ?? area.value.length;
    area.value = area.value.slice(0, pos) + stamp + area.value.slice(pos);
    handleNotesInput();
}

function insertCodeBlock() {
    const area = document.getElementById('notes-input');
    if (!area) return;
    const pos = area.selectionStart ?? area.value.length;
    const block = '\n```js\n// código\n```\n';
    area.value = area.value.slice(0, pos) + block + area.value.slice(pos);
    handleNotesInput();
}

function replaceInCurrentNote() {
    const findVal = document.getElementById('note-find-text')?.value || '';
    const replVal = document.getElementById('note-replace-text')?.value || '';
    const area = document.getElementById('notes-input');
    if (!findVal || !area) return;
    pushNoteHistorySnapshot();
    const count = area.value.split(findVal).length - 1;
    area.value = area.value.split(findVal).join(replVal);
    handleNotesInput();
    showToast(`Reemplazadas ${count} coincidencias`, 'info');
}

function renderSimpleMarkdown(mdText) {
    const codeBlocks = [];
    let safe = escapeHtml(mdText || '');

    safe = safe.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
        const idx = codeBlocks.length;
        codeBlocks.push(`<pre><code>${code}</code></pre>`);
        return `__CODE_BLOCK_${idx}__`;
    });

    const lines = safe.split('\n');
    const out = [];
    let inList = false;

    for (const line of lines) {
        if (/^###\s+(.+)$/.test(line)) {
            if (inList) { out.push('</ul>'); inList = false; }
            out.push(`<h3>${line.replace(/^###\s+/, '')}</h3>`);
        } else if (/^##\s+(.+)$/.test(line)) {
            if (inList) { out.push('</ul>'); inList = false; }
            out.push(`<h2>${line.replace(/^##\s+/, '')}</h2>`);
        } else if (/^#\s+(.+)$/.test(line)) {
            if (inList) { out.push('</ul>'); inList = false; }
            out.push(`<h1>${line.replace(/^#\s+/, '')}</h1>`);
        } else if (/^&gt;\s+(.+)$/.test(line)) {
            if (inList) { out.push('</ul>'); inList = false; }
            out.push(`<blockquote>${line.replace(/^&gt;\s+/, '')}</blockquote>`);
        } else if (/^[-*]\s+(.+)$/.test(line)) {
            if (!inList) { out.push('<ul>'); inList = true; }
            const itemText = line
                .replace(/^[-*]\s+/, '')
                .replace(/^\[x\]\s+/i, '☑ ')
                .replace(/^\[\s\]\s+/, '☐ ');
            out.push(`<li>${itemText}</li>`);
        } else {
            if (inList) { out.push('</ul>'); inList = false; }
            out.push(line ? `<p>${line}</p>` : '<br>');
        }
    }
    if (inList) out.push('</ul>');

    let html = out.join('');
    html = html
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>');

    codeBlocks.forEach((block, i) => {
        html = html.replace(`__CODE_BLOCK_${i}__`, block);
    });
    return html;
}

function renderMarkdownPreview() {
    const box = document.getElementById('notes-markdown-preview');
    const area = document.getElementById('notes-input');
    if (!box || !area) return;
    box.innerHTML = renderSimpleMarkdown(area.value);
}

function toggleMarkdownPreview() {
    markdownPreviewActive = !markdownPreviewActive;
    const box = document.getElementById('notes-markdown-preview');
    const area = document.getElementById('notes-input');
    const btn = document.getElementById('btn-md-preview');
    if (box) box.classList.toggle('is-hidden', !markdownPreviewActive);
    if (area) area.classList.toggle('is-hidden', markdownPreviewActive);
    if (btn) btn.classList.toggle('active', markdownPreviewActive);
    if (markdownPreviewActive) renderMarkdownPreview();
}

function pushNoteHistorySnapshot() {
    const tab = state.notes.activeTab || 'general';
    const content = state.notes.tabs[tab] || '';
    if (!Array.isArray(state.notes.history)) state.notes.history = [];
    state.notes.history.unshift({
        id: 'nh-' + Date.now(),
        tab,
        date: new Date().toLocaleString('es-ES'),
        content
    });
    if (state.notes.history.length > 20) state.notes.history.pop();
}

function openNoteHistoryModal() {
    pushNoteHistorySnapshot();
    const list = state.notes.history || [];
    openEditModal('Historial de notas (últimas versiones)', [
        {
            key: 'revId',
            label: 'Selecciona versión para restaurar en la pestaña actual',
            type: 'select',
            value: list[0]?.id || '',
            options: list.map(h => ({
                value: h.id,
                label: `[${h.tab}] ${h.date} (${h.content.length} chars)`
            }))
        }
    ], vals => {
        const chosen = list.find(h => h.id === vals.revId);
        if (!chosen) return true;
        const tab = state.notes.activeTab || 'general';
        state.notes.tabs[tab] = chosen.content;
        const area = document.getElementById('notes-input');
        if (area) area.value = chosen.content;
        updateNotesMetrics();
        if (markdownPreviewActive) renderMarkdownPreview();
        saveState();
        showToast('Versión de nota restaurada', 'success');
        return true;
    });
}

function copyNotes() {
    const area = document.getElementById('notes-input');
    if (!area) return;
    copyTextToClipboard(area.value, 'Nota copiada al portapapeles');
}

function downloadNotes() {
    const tab = state.notes.activeTab || 'general';
    const content = state.notes.tabs[tab] || '';
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nota-${tab}-${getMadridDateKey()}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ============================================================================
   WORKSPACE 2: LIVE CODE STUDIO (HTML / CSS / JS SANDBOX)
   ============================================================================ */
const STUDIO_TEMPLATES = {
    blank: {
        html: '<h1>Hola Studio</h1>',
        css: 'body { font-family: sans-serif; padding: 20px; }',
        js: 'console.log("Listo");'
    },
    card: {
        html: '<section class="grid">\n  <article class="box"><h3>Tarjeta 1</h3><p>Contenido responsive con CSS Grid.</p></article>\n  <article class="box"><h3>Tarjeta 2</h3><p>Edita estilos en vivo.</p></article>\n</section>',
        css: 'body { background: #0f172a; color: #f8fafc; font-family: system-ui; padding: 24px; }\n.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; }\n.box { background: #1e293b; border: 1px solid #38bdf8; border-radius: 10px; padding: 16px; }',
        js: 'console.info("Grid renderizado");'
    },
    canvas: {
        html: '<canvas id="cv" width="320" height="200"></canvas>',
        css: 'body { margin: 0; display: grid; place-items: center; min-height: 100vh; background: #050811; }\ncanvas { border: 1px solid #38bdf8; border-radius: 8px; }',
        js: 'const cv = document.getElementById("cv");\nconst ctx = cv.getContext("2d");\nlet x = 20, dx = 2.5;\nfunction loop() {\n  ctx.fillStyle = "rgba(5,8,17,0.25)";\n  ctx.fillRect(0, 0, cv.width, cv.height);\n  ctx.fillStyle = "#38bdf8";\n  ctx.beginPath();\n  ctx.arc(x, 100, 14, 0, Math.PI * 2);\n  ctx.fill();\n  x += dx;\n  if (x > cv.width - 14 || x < 14) dx = -dx;\n  requestAnimationFrame(loop);\n}\nloop();'
    },
    todo_mini: {
        html: '<div class="app">\n  <h3>Mini Lista</h3>\n  <input id="inp" placeholder="Nuevo ítem...">\n  <button id="add">Añadir</button>\n  <ul id="ul"></ul>\n</div>',
        css: 'body { font-family: sans-serif; background: #111827; color: #f9fafb; padding: 24px; }\n.app { max-width: 340px; margin: auto; }\ninput, button { padding: 8px; border-radius: 6px; border: 1px solid #374151; }\nbutton { background: #22c55e; color: #000; font-weight: 700; cursor: pointer; }',
        js: 'const inp = document.getElementById("inp");\nconst ul = document.getElementById("ul");\ndocument.getElementById("add").onclick = () => {\n  if (!inp.value.trim()) return;\n  const li = document.createElement("li");\n  li.textContent = inp.value;\n  ul.appendChild(li);\n  console.log("Añadido:", inp.value);\n  inp.value = "";\n};'
    }
};

const runStudioPreviewDebounced = createDebouncer(() => {
    runStudioPreview();
}, 450);

function switchStudioTab(tab) {
    state.studio.activeTab = tab;
    document.querySelectorAll('[data-stab]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.stab === tab);
    });
    ['html', 'css', 'js'].forEach(key => {
        document.getElementById(`editor-wrap-${key}`)?.classList.toggle('active', key === tab);
    });
    saveState(true);
}

function handleStudioCodeInput() {
    state.studio.html = document.getElementById('code-html')?.value || '';
    state.studio.css = document.getElementById('code-css')?.value || '';
    state.studio.js = document.getElementById('code-js')?.value || '';
    state.studio.cdnUrl = document.getElementById('studio-cdn-input')?.value || '';
    saveState();
    if (state.studio.autoRun) {
        runStudioPreviewDebounced();
    }
}

function handleEditorTab(event, textarea) {
    if (event.key !== 'Tab') return;
    event.preventDefault();
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    textarea.value = textarea.value.slice(0, start) + '  ' + textarea.value.slice(end);
    textarea.selectionStart = textarea.selectionEnd = start + 2;
    handleStudioCodeInput();
}

function toggleStudioAutoRun(checked) {
    state.studio.autoRun = Boolean(checked);
    saveState(true);
}

function setStudioEditorFont(fontName) {
    state.studio.editorFont = fontName;
    document.querySelectorAll('.code-editor-textarea').forEach(el => {
        el.style.fontFamily = `'${fontName}', monospace`;
    });
    saveState(true);
}

function loadStudioTemplate(key) {
    const tpl = STUDIO_TEMPLATES[key];
    if (!tpl) return;
    state.studio.html = tpl.html;
    state.studio.css = tpl.css;
    state.studio.js = tpl.js;
    syncStudioEditorsFromState();
    runStudioPreview();
    saveState();
    document.getElementById('studio-template-select').value = '';
}

function syncStudioEditorsFromState() {
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val ?? ''; };
    setVal('code-html', state.studio.html);
    setVal('code-css', state.studio.css);
    setVal('code-js', state.studio.js);
    setVal('studio-cdn-input', state.studio.cdnUrl);
    const autoCb = document.getElementById('studio-autorun');
    if (autoCb) autoCb.checked = state.studio.autoRun !== false;
    const fontSel = document.getElementById('studio-font-select');
    if (fontSel) fontSel.value = state.studio.editorFont || 'JetBrains Mono';
    setStudioEditorFont(state.studio.editorFont || 'JetBrains Mono');
    renderStudioSavedProjects();
}

function runStudioPreview() {
    const iframe = document.getElementById('studio-preview-iframe');
    if (!iframe) return;
    clearStudioConsole();

    const htmlCode = state.studio.html || '';
    const cssCode = (state.studio.css || '').replace(/<\/style>/gi, '<\\/style>');
    const jsCode = (state.studio.js || '').replace(/<\/script>/gi, '<\\/script>');
    const safeCdn = normalizeExternalUrl(document.getElementById('studio-cdn-input')?.value || state.studio.cdnUrl || '');
    const cdnTag = safeCdn ? `<script src="${escapeHtml(safeCdn)}"><\/script>` : '';

    const bridgeScript = `
        <script>
        (function() {
            const send = (level, args) => {
                try {
                    const text = args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ');
                    parent.postMessage({ source: 'devworkspace-studio', level, text }, '*');
                } catch (_) {}
            };
            ['log', 'warn', 'error', 'info'].forEach(fn => {
                const orig = console[fn];
                console[fn] = function(...args) {
                    send(fn === 'info' ? 'log' : fn, args);
                    orig.apply(console, args);
                };
            });
            window.onerror = function(msg, src, line) {
                send('error', [msg + ' (línea ' + line + ')']);
            };
        })();
        <\/script>
    `;

    iframe.srcdoc = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<style>${cssCode}</style>
${cdnTag}
</head>
<body>
${htmlCode}
${bridgeScript}
<script>${jsCode}<\/script>
</body>
</html>`;
}

function appendStudioConsole(level, text) {
    const out = document.getElementById('studio-console-output');
    if (!out) return;
    if (out.children.length > 120) {
        out.removeChild(out.firstChild);
    }
    const line = document.createElement('div');
    line.className = level === 'error' ? 'console-line-error' : level === 'warn' ? 'console-line-warn' : 'console-line-log';
    line.textContent = `[${level.toUpperCase()}] ${text}`;
    out.appendChild(line);
    out.scrollTop = out.scrollHeight;
}

function clearStudioConsole() {
    const out = document.getElementById('studio-console-output');
    if (out) out.innerHTML = '';
}

function formatStudioCode() {
    const tab = state.studio.activeTab || 'html';
    if (tab === 'css') {
        const el = document.getElementById('code-css');
        el.value = el.value
            .replace(/\s*\{\s*/g, ' {\n  ')
            .replace(/;\s*/g, ';\n  ')
            .replace(/\s*\}\s*/g, '\n}\n')
            .replace(/\n\s*\n/g, '\n')
            .trim();
        handleStudioCodeInput();
        showToast('CSS formateado', 'success');
    } else if (tab === 'html') {
        const el = document.getElementById('code-html');
        el.value = el.value.replace(/>\s*</g, '>\n<').trim();
        handleStudioCodeInput();
        showToast('HTML formateado', 'success');
    } else {
        const el = document.getElementById('code-js');
        el.value = el.value
            .replace(/;\s*(?=[^\n])/g, ';\n')
            .replace(/\{\s*(?=[^\n])/g, '{\n  ')
            .replace(/\s*\}/g, '\n}')
            .trim();
        handleStudioCodeInput();
        showToast('JavaScript formateado', 'success');
    }
}

function setPreviewViewport(width, btnEl) {
    const iframe = document.getElementById('studio-preview-iframe');
    if (iframe) iframe.style.width = width;
    btnEl?.parentElement?.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
    btnEl?.classList.add('active');
}

function toggleStudioFullscreen() {
    document.getElementById('studio-workbench')?.classList.toggle('studio-fullscreen');
}

function inspectStudioDom() {
    const lines = (state.studio.html || '').split('\n').length;
    appendStudioConsole('log', `DOM fuente: ${lines} líneas · ${(state.studio.html || '').length} caracteres`);
}

function saveStudioProject() {
    const titleInput = document.getElementById('studio-project-title');
    const title = (titleInput?.value || '').trim() || `Proyecto ${(state.studio.savedProjects?.length || 0) + 1}`;
    if (!Array.isArray(state.studio.savedProjects)) state.studio.savedProjects = [];

    const existing = state.studio.savedProjects.find(p => p.title.toLowerCase() === title.toLowerCase());
    if (existing) {
        existing.html = state.studio.html;
        existing.css = state.studio.css;
        existing.js = state.studio.js;
        existing.updatedAt = new Date().toLocaleDateString('es-ES');
    } else {
        state.studio.savedProjects.unshift({
            id: 'sp-' + Date.now(),
            title,
            html: state.studio.html,
            css: state.studio.css,
            js: state.studio.js,
            updatedAt: new Date().toLocaleDateString('es-ES')
        });
    }
    saveState();
    renderStudioSavedProjects();
    showToast(`Proyecto "${title}" guardado`, 'success');
}

function toggleStudioSavedProjects() {
    document.getElementById('studio-saved-panel')?.classList.toggle('is-hidden');
}

function loadStudioSavedProject(id) {
    const p = (state.studio.savedProjects || []).find(item => item.id === id);
    if (!p) return;
    state.studio.html = p.html;
    state.studio.css = p.css;
    state.studio.js = p.js;
    const titleInput = document.getElementById('studio-project-title');
    if (titleInput) titleInput.value = p.title;
    syncStudioEditorsFromState();
    runStudioPreview();
    saveState();
    showToast(`Cargado: ${p.title}`, 'info');
}

function deleteStudioSavedProject(id) {
    state.studio.savedProjects = (state.studio.savedProjects || []).filter(item => item.id !== id);
    saveState();
    renderStudioSavedProjects();
}

function renderStudioSavedProjects() {
    const countEl = document.getElementById('studio-saved-count');
    const listEl = document.getElementById('studio-saved-list');
    const list = state.studio.savedProjects || [];
    if (countEl) countEl.textContent = String(list.length);
    if (!listEl) return;
    if (!list.length) {
        listEl.innerHTML = '<div class="mono-muted">Aún no has guardado proyectos.</div>';
        return;
    }
    listEl.innerHTML = list.map(p => `
        <div class="grade-item-row">
            <span><strong>${escapeHtml(p.title)}</strong> <span class="mono-muted">(${escapeHtml(p.updatedAt || '')})</span></span>
            <div class="form-inline-row">
                <button type="button" class="btn-sm btn-cyan" onclick="loadStudioSavedProject('${escapeHtml(p.id)}')">Cargar</button>
                <button type="button" class="btn-sm btn-danger" onclick="deleteStudioSavedProject('${escapeHtml(p.id)}')">✕</button>
            </div>
        </div>
    `).join('');
}

function exportStudioHtmlFile() {
    const doc = `<!DOCTYPE html>\n<html lang="es">\n<head>\n<meta charset="UTF-8">\n<title>Export DevWorkspace</title>\n<style>\n${state.studio.css || ''}\n</style>\n</head>\n<body>\n${state.studio.html || ''}\n<script>\n${state.studio.js || ''}\n<\/script>\n</body>\n</html>`;
    const blob = new Blob([doc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'studio-export.html';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importStudioHtmlFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
        const raw = String(e.target.result || '');
        const styleMatch = raw.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
        const scriptMatch = raw.match(/<script[^>]*>([\s\S]*?)<\/script>/i);
        const bodyMatch = raw.match(/<body[^>]*>([\s\S]*?)<\/body>/i);

        state.studio.css = styleMatch ? styleMatch[1].trim() : '';
        state.studio.js = scriptMatch ? scriptMatch[1].trim() : '';
        state.studio.html = (bodyMatch ? bodyMatch[1] : raw)
            .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
            .trim();

        syncStudioEditorsFromState();
        runStudioPreview();
        saveState();
        showToast('Archivo HTML importado al Studio', 'success');
    };
    reader.readAsText(file);
    event.target.value = '';
}

/* ============================================================================
   WORKSPACE 3: ACADEMIA (KANBAN, NOTAS PONDERADAS, STUDY HUB & PLANIFICADOR)
   ============================================================================ */
let draggedKanbanId = null;

function toggleExamReviewMode() {
    state.examReviewMode = !state.examReviewMode;
    document.getElementById('btn-exam-review-mode')?.classList.toggle('active', state.examReviewMode);
    renderKanban();
    saveState(true);
}

function addKanbanItem() {
    const title = document.getElementById('kb-title').value.trim();
    const subject = document.getElementById('kb-subject').value.trim() || 'General';
    const priority = document.getElementById('kb-priority').value;
    if (!title) return;

    state.kanban.push({
        id: 'kb-' + Date.now(),
        title,
        subject,
        priority,
        status: 'todo'
    });
    document.getElementById('kb-title').value = '';
    toggleForm('form-kanban', false);
    saveState();
    renderKanban();
}

function moveKanbanItem(id, newStatus) {
    const item = (state.kanban || []).find(k => k.id === id);
    if (!item) return;
    item.status = newStatus;
    saveState();
    renderKanban();
}

function deleteKanbanItem(id) {
    state.kanban = (state.kanban || []).filter(k => k.id !== id);
    saveState();
    renderKanban();
}

function handleKanbanDragStart(event, id) {
    draggedKanbanId = id;
    event.currentTarget.classList.add('dragging');
}

function handleKanbanDragEnd(event) {
    event.currentTarget.classList.remove('dragging');
    draggedKanbanId = null;
}

function handleKanbanDragOver(event) {
    event.preventDefault();
    event.currentTarget.classList.add('kanban-drop-hover');
}

function handleKanbanDragLeave(event) {
    event.currentTarget.classList.remove('kanban-drop-hover');
}

function handleKanbanDrop(event, status) {
    event.preventDefault();
    event.currentTarget.classList.remove('kanban-drop-hover');
    if (draggedKanbanId) {
        moveKanbanItem(draggedKanbanId, status);
        draggedKanbanId = null;
    }
}

function renderKanban() {
    const statuses = ['todo', 'doing', 'done'];
    const items = (state.kanban || []).filter(k => !state.examReviewMode || k.priority === 'high');

    statuses.forEach(st => {
        const col = document.getElementById(`kb-col-${st}`);
        const count = document.getElementById(`kb-count-${st}`);
        const list = items.filter(k => k.status === st);
        if (count) count.textContent = String(list.length);
        if (!col) return;

        col.innerHTML = list.map(k => `
            <div class="kanban-card" draggable="true" ondragstart="handleKanbanDragStart(event, '${escapeHtml(k.id)}')" ondragend="handleKanbanDragEnd(event)">
                <div class="kanban-card-header">
                    <span class="kanban-subject-tag">${escapeHtml(k.subject)}</span>
                    <button type="button" class="btn-icon" onclick="deleteKanbanItem('${escapeHtml(k.id)}')">✕</button>
                </div>
                <div>${escapeHtml(k.title)}</div>
                <div class="kanban-card-footer">
                    <span>${k.priority === 'high' ? '🔥 Examen' : k.priority === 'low' ? 'Baja' : 'Normal'}</span>
                    <div class="form-inline-row">
                        ${st !== 'todo' ? `<button type="button" class="btn-sm btn-ghost" onclick="moveKanbanItem('${escapeHtml(k.id)}', '${st === 'done' ? 'doing' : 'todo'}')">◀</button>` : ''}
                        ${st !== 'done' ? `<button type="button" class="btn-sm btn-ghost" onclick="moveKanbanItem('${escapeHtml(k.id)}', '${st === 'todo' ? 'doing' : 'done'}')">▶</button>` : ''}
                    </div>
                </div>
            </div>
        `).join('');
    });
}

/* Notas ponderadas */
function addGradeSubject() {
    const name = document.getElementById('grade-subj-name').value.trim();
    const target = Math.min(10, Math.max(0, parseFloat(document.getElementById('grade-subj-target').value) || 5));
    if (!name) return;

    state.gradesSubjects.push({
        id: 'subj-' + Date.now(),
        name,
        target,
        items: []
    });
    document.getElementById('grade-subj-name').value = '';
    toggleForm('form-grade-subject', false);
    saveState();
    renderGradesSubjects();
}

function addGradeItem(subjId) {
    const nameEl = document.getElementById(`g-item-name-${subjId}`);
    const gradeEl = document.getElementById(`g-item-grade-${subjId}`);
    const weightEl = document.getElementById(`g-item-weight-${subjId}`);
    const name = (nameEl?.value || '').trim();
    const grade = parseFloat(gradeEl?.value);
    const weight = parseFloat(weightEl?.value);

    if (!name || !Number.isFinite(grade) || grade < 0 || grade > 10 || !Number.isFinite(weight) || weight <= 0 || weight > 100) {
        showToast('Introduce nombre, nota (0-10) y peso (1-100%) válidos', 'error');
        return;
    }

    const subj = state.gradesSubjects.find(s => s.id === subjId);
    if (!subj) return;
    subj.items.push({ id: 'gi-' + Date.now(), name, grade, weight });
    saveState();
    renderGradesSubjects();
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
    const listEl = document.getElementById('grades-subjects-list');
    const globalEl = document.getElementById('grades-global-avg');
    if (!listEl) return;

    const subjects = state.gradesSubjects || [];
    if (!subjects.length) {
        listEl.innerHTML = '<div class="mono-muted">Añade una asignatura para calcular notas ponderadas.</div>';
        if (globalEl) globalEl.textContent = 'Media: --';
        return;
    }

    let sumWeightedAll = 0;
    let countValid = 0;

    listEl.innerHTML = subjects.map(s => {
        const items = s.items || [];
        const totalWeight = items.reduce((acc, it) => acc + (Number(it.weight) || 0), 0);
        const earnedPoints = items.reduce((acc, it) => acc + ((Number(it.grade) || 0) * (Number(it.weight) || 0) / 100), 0);
        const currentAvg = totalWeight > 0 ? (earnedPoints / (totalWeight / 100)) : 0;

        if (totalWeight > 0) {
            sumWeightedAll += currentAvg;
            countValid += 1;
        }

        const remainingWeight = Math.max(0, 100 - totalWeight);
        let neededBanner = '';
        if (totalWeight > 100) {
            neededBanner = `Aviso: la suma de pesos es ${totalWeight}% (supera el 100%).`;
        } else if (remainingWeight > 0) {
            const needed = ((s.target - earnedPoints) / (remainingWeight / 100));
            neededBanner = needed <= 0
                ? `Objetivo (${s.target}) ya asegurado con los puntos actuales.`
                : `Necesitas un ${needed.toFixed(2)} en el ${remainingWeight}% restante para llegar a ${s.target}.`;
        } else {
            neededBanner = `Evaluación completa (100%). Nota final: ${earnedPoints.toFixed(2)}.`;
        }

        return `
            <div class="grade-subject-card">
                <div class="grade-subj-header">
                    <strong>${escapeHtml(s.name)} <span class="mono-muted">(Obj: ${s.target})</span></strong>
                    <div class="form-inline-row">
                        <span class="grade-subj-score ${currentAvg >= 5 ? 'score-pass' : 'score-fail'}">${currentAvg.toFixed(2)}</span>
                        <button type="button" class="btn-icon" onclick="deleteGradeSubject('${escapeHtml(s.id)}')">✕</button>
                    </div>
                </div>
                <div class="grade-progress-bar-bg">
                    <div class="grade-progress-bar-fill" style="width:${Math.min(100, totalWeight)}%"></div>
                </div>
                <div class="grade-needed-banner">${escapeHtml(neededBanner)}</div>
                <div class="grade-items-list">
                    ${items.map(it => `
                        <div class="grade-item-row">
                            <span>${escapeHtml(it.name)} (${it.weight}%)</span>
                            <div class="form-inline-row">
                                <strong>${Number(it.grade).toFixed(2)}</strong>
                                <button type="button" class="btn-icon" onclick="deleteGradeItem('${escapeHtml(s.id)}', '${escapeHtml(it.id)}')">✕</button>
                            </div>
                        </div>
                    `).join('')}
                </div>
                <div class="form-inline-row">
                    <input type="text" id="g-item-name-${escapeHtml(s.id)}" placeholder="Prueba">
                    <input type="number" id="g-item-grade-${escapeHtml(s.id)}" placeholder="Nota" step="0.1" min="0" max="10" class="w-65">
                    <input type="number" id="g-item-weight-${escapeHtml(s.id)}" placeholder="%" min="1" max="100" class="w-65">
                    <button type="button" class="btn-sm btn-green" onclick="addGradeItem('${escapeHtml(s.id)}')">+</button>
                </div>
            </div>
        `;
    }).join('');

    if (globalEl) {
        globalEl.textContent = countValid ? `Media: ${(sumWeightedAll / countValid).toFixed(2)}` : 'Media: --';
    }
}

/* Study Hub: Flashcards, Bug Log y Dudas */
let flashcardFlipped = false;

function switchStudyHubTab(tab) {
    state.studyHub.activeTab = tab;
    document.querySelectorAll('[data-htab]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.htab === tab);
    });
    ['flashcards', 'bugs', 'doubts'].forEach(k => {
        document.getElementById(`hub-pane-${k}`)?.classList.toggle('is-hidden', k !== tab);
    });
    saveState(true);
}

function getFilteredFlashcards() {
    const filter = document.getElementById('fc-filter-subject')?.value || 'all';
    const all = state.studyHub.flashcards || [];
    return filter === 'all' ? all : all.filter(c => c.subject === filter);
}

function addFlashcard() {
    const subject = document.getElementById('fc-subject').value.trim() || 'General';
    const question = document.getElementById('fc-question').value.trim();
    const answer = document.getElementById('fc-answer').value.trim();
    if (!question || !answer) return;

    state.studyHub.flashcards.push({
        id: 'fc-' + Date.now(),
        subject,
        question,
        answer,
        status: 'review'
    });
    document.getElementById('fc-question').value = '';
    document.getElementById('fc-answer').value = '';
    toggleForm('form-flashcard', false);
    flashcardFlipped = false;
    saveState();
    renderFlashcards();
}

function flipFlashcard() {
    flashcardFlipped = !flashcardFlipped;
    const ansEl = document.getElementById('fc-answer-display');
    if (ansEl) ansEl.classList.toggle('is-hidden', !flashcardFlipped);
}

function nextFlashcard() {
    const deck = getFilteredFlashcards();
    if (!deck.length) return;
    state.studyHub.currentCardIndex = ((state.studyHub.currentCardIndex || 0) + 1) % deck.length;
    flashcardFlipped = false;
    renderFlashcards();
}

function prevFlashcard() {
    const deck = getFilteredFlashcards();
    if (!deck.length) return;
    state.studyHub.currentCardIndex = ((state.studyHub.currentCardIndex || 0) - 1 + deck.length) % deck.length;
    flashcardFlipped = false;
    renderFlashcards();
}

function markFlashcardStatus(status) {
    const deck = getFilteredFlashcards();
    if (!deck.length) return;
    const idx = (state.studyHub.currentCardIndex || 0) % deck.length;
    deck[idx].status = status;
    state.studyHub.currentCardIndex = (idx + 1) % deck.length;
    flashcardFlipped = false;
    saveState();
    renderFlashcards();
}

function deleteCurrentFlashcard() {
    const deck = getFilteredFlashcards();
    if (!deck.length) return;
    const idx = (state.studyHub.currentCardIndex || 0) % deck.length;
    const targetId = deck[idx].id;
    state.studyHub.flashcards = state.studyHub.flashcards.filter(c => c.id !== targetId);
    const nextDeckLen = Math.max(0, deck.length - 1);
    state.studyHub.currentCardIndex = nextDeckLen > 0 ? Math.min(idx, nextDeckLen - 1) : 0;
    flashcardFlipped = false;
    saveState();
    renderFlashcards();
}

function renderFlashcards() {
    const sel = document.getElementById('fc-filter-subject');
    const prevSelected = sel?.value || 'all';
    const subjects = [...new Set((state.studyHub.flashcards || []).map(c => c.subject).filter(Boolean))];
    if (sel) {
        sel.innerHTML = `<option value="all">Todas las asignaturas</option>` +
            subjects.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
        sel.value = subjects.includes(prevSelected) ? prevSelected : 'all';
    }

    const deck = getFilteredFlashcards();
    const counter = document.getElementById('fc-counter');
    const qEl = document.getElementById('fc-question-display');
    const aEl = document.getElementById('fc-answer-display');

    if (!deck.length) {
        if (counter) counter.textContent = '0 / 0';
        if (qEl) qEl.textContent = 'Sin tarjetas en este filtro';
        if (aEl) { aEl.textContent = ''; aEl.classList.add('is-hidden'); }
        return;
    }

    const idx = (state.studyHub.currentCardIndex || 0) % deck.length;
    state.studyHub.currentCardIndex = idx;
    const card = deck[idx];
    if (counter) counter.textContent = `${idx + 1} / ${deck.length} · [${card.subject}] · ${card.status === 'mastered' ? 'Dominada' : 'Repasar'}`;
    if (qEl) qEl.textContent = card.question;
    if (aEl) {
        aEl.textContent = card.answer;
        aEl.classList.toggle('is-hidden', !flashcardFlipped);
    }
}
/* Bug Log & Dudas */
function addBugLog() {
    const title = document.getElementById('bug-title').value.trim();
    const tech = document.getElementById('bug-tech').value.trim() || 'General';
    const solution = document.getElementById('bug-solution').value.trim();
    if (!title) return;

    state.studyHub.bugs.unshift({
        id: 'bug-' + Date.now(),
        title,
        tech,
        solution
    });
    document.getElementById('bug-title').value = '';
    document.getElementById('bug-solution').value = '';
    toggleForm('form-buglog', false);
    saveState();
    renderBugLogs();
}

function deleteBugLog(id) {
    state.studyHub.bugs = state.studyHub.bugs.filter(b => b.id !== id);
    saveState();
    renderBugLogs();
}

function renderBugLogs() {
    const list = document.getElementById('buglog-list');
    if (!list) return;
    const bugs = state.studyHub.bugs || [];
    if (!bugs.length) {
        list.innerHTML = '<div class="mono-muted">Sin errores registrados.</div>';
        return;
    }
    list.innerHTML = bugs.map(b => `
        <div class="hub-item-card">
            <div class="form-inline-between">
                <strong>${escapeHtml(b.title)} <span class="kanban-subject-tag">${escapeHtml(b.tech)}</span></strong>
                <button type="button" class="btn-icon" onclick="deleteBugLog('${escapeHtml(b.id)}')">✕</button>
            </div>
            <div class="mono-muted">${escapeHtml(b.solution || 'Pendiente de documentar solución')}</div>
        </div>
    `).join('');
}

function addDoubt() {
    const subject = document.getElementById('doubt-subject').value.trim() || 'General';
    const text = document.getElementById('doubt-text').value.trim();
    if (!text) return;

    state.studyHub.doubts.unshift({
        id: 'dbt-' + Date.now(),
        subject,
        text,
        resolved: false
    });
    document.getElementById('doubt-text').value = '';
    saveState();
    renderDoubts();
}

function toggleDoubtResolved(id) {
    const d = (state.studyHub.doubts || []).find(item => item.id === id);
    if (!d) return;
    d.resolved = !d.resolved;
    saveState();
    renderDoubts();
}

function deleteDoubt(id) {
    state.studyHub.doubts = state.studyHub.doubts.filter(item => item.id !== id);
    saveState();
    renderDoubts();
}

function renderDoubts() {
    const list = document.getElementById('doubts-list');
    if (!list) return;
    const doubts = state.studyHub.doubts || [];
    if (!doubts.length) {
        list.innerHTML = '<div class="mono-muted">No hay dudas pendientes.</div>';
        return;
    }
    list.innerHTML = doubts.map(d => `
        <div class="grade-item-row ${d.resolved ? 'task-done' : ''}">
            <label class="task-label">
                <input type="checkbox" ${d.resolved ? 'checked' : ''} onchange="toggleDoubtResolved('${escapeHtml(d.id)}')">
                <span><strong>[${escapeHtml(d.subject)}]</strong> ${escapeHtml(d.text)}</span>
            </label>
            <button type="button" class="btn-icon" onclick="deleteDoubt('${escapeHtml(d.id)}')">✕</button>
        </div>
    `).join('');
}

/* Planificador & Proyectos */
function calculateStudyPlan() {
    const dateVal = document.getElementById('plan-exam-date')?.value;
    const total = parseFloat(document.getElementById('plan-total-topics')?.value);
    const out = document.getElementById('plan-result');
    if (!out) return;

    if (!dateVal || !Number.isFinite(total) || total <= 0) {
        out.textContent = 'Introduce una fecha futura y una cantidad válida.';
        return;
    }

    const todayKey = getMadridDateKey(getEffectiveNow());
    const todayMs = new Date(`${todayKey}T12:00:00Z`).getTime();
    const examMs = new Date(`${dateVal}T12:00:00Z`).getTime();
    const diffDays = Math.round((examMs - todayMs) / 86400000);

    if (diffDays <= 0) {
        out.textContent = diffDays === 0
            ? `El examen es hoy: repasa los ${total} bloques clave.`
            : 'La fecha seleccionada ya ha pasado.';
        return;
    }

    const perDay = (total / diffDays).toFixed(2);
    out.textContent = `Quedan ${diffDays} días · Ritmo recomendado: ${perDay} temas/horas al día.`;
}

function addProject() {
    const name = document.getElementById('proj-name').value.trim();
    const stack = document.getElementById('proj-stack').value.trim() || 'General';
    const repo = normalizeExternalUrl(document.getElementById('proj-repo').value);
    if (!name) return;

    state.projects.unshift({
        id: 'prj-' + Date.now(),
        name,
        stack,
        repo
    });
    document.getElementById('proj-name').value = '';
    document.getElementById('proj-stack').value = '';
    document.getElementById('proj-repo').value = '';
    saveState();
    renderProjects();
}

function deleteProject(id) {
    state.projects = state.projects.filter(p => p.id !== id);
    saveState();
    renderProjects();
}

function renderProjects() {
    const list = document.getElementById('projects-list');
    if (!list) return;
    const projects = state.projects || [];
    if (!projects.length) {
        list.innerHTML = '<div class="mono-muted">No hay proyectos registrados.</div>';
        return;
    }
    list.innerHTML = projects.map(p => {
        const safeUrl = normalizeExternalUrl(p.repo);
        return `
            <div class="grade-item-row">
                <div>
                    <strong>${escapeHtml(p.name)}</strong>
                    <span class="mono-muted">· ${escapeHtml(p.stack)}</span>
                    ${safeUrl ? ` · <a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="footer-link-cyan">Repo</a>` : ''}
                </div>
                <button type="button" class="btn-icon" onclick="deleteProject('${escapeHtml(p.id)}')">✕</button>
            </div>
        `;
    }).join('');
}

function renderAcademiaAll() {
    renderKanban();
    renderGradesSubjects();
    switchStudyHubTab(state.studyHub?.activeTab || 'flashcards');
    renderFlashcards();
    renderBugLogs();
    renderDoubts();
    renderProjects();
}

/* ============================================================================
   WORKSPACE 4: DEV & SYSADMIN TOOLBOX, SERVIDORES, SNIPPETS & ENLACES
   ============================================================================ */
function switchToolboxTool(toolKey) {
    document.querySelectorAll('.tb-pane').forEach(p => p.classList.add('is-hidden'));
    document.getElementById(`tb-pane-${toolKey}`)?.classList.remove('is-hidden');
}

function tbCopyOutput(elementId) {
    const text = document.getElementById(elementId)?.textContent || '';
    if (!text) return;
    copyTextToClipboard(text, 'Resultado copiado');
}

function tbFormatJson(indent) {
    const raw = document.getElementById('tb-json-input')?.value || '';
    const out = document.getElementById('tb-json-output');
    if (!out) return;
    try {
        const obj = JSON.parse(raw);
        out.textContent = JSON.stringify(obj, null, indent);
    } catch (e) {
        out.textContent = `Error JSON: ${e.message}`;
    }
}

function tbFormatSql() {
    const raw = document.getElementById('tb-sql-input')?.value || '';
    const out = document.getElementById('tb-sql-output');
    if (!out) return;
    const keywords = ['SELECT', 'FROM', 'WHERE', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'JOIN', 'ON', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM'];
    let formatted = raw.trim().replace(/\s+/g, ' ');
    keywords.forEach(kw => {
        const re = new RegExp(`\\b${kw}\\b`, 'gi');
        formatted = formatted.replace(re, `\n${kw}`);
    });
    out.textContent = formatted.trim();
}

function tbBase64(encode) {
    const raw = document.getElementById('tb-b64-input')?.value || '';
    const out = document.getElementById('tb-b64-output');
    if (!out) return;
    try {
        if (encode) {
            const bytes = new TextEncoder().encode(raw);
            let bin = '';
            bytes.forEach(b => { bin += String.fromCharCode(b); });
            out.textContent = btoa(bin);
        } else {
            const bin = atob(raw.trim());
            const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
            out.textContent = new TextDecoder().decode(bytes);
        }
    } catch (e) {
        out.textContent = `Error Base64: ${e.message}`;
    }
}

function tbUrlEncode(encode) {
    const raw = document.getElementById('tb-url-input')?.value || '';
    const out = document.getElementById('tb-url-output');
    if (!out) return;
    try {
        out.textContent = encode ? encodeURIComponent(raw) : decodeURIComponent(raw);
    } catch (e) {
        out.textContent = `Error URL: ${e.message}`;
    }
}

function decodeBase64UrlJson(segment) {
    const b64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
}

function tbDecodeJwt() {
    const raw = (document.getElementById('tb-jwt-input')?.value || '').trim();
    const out = document.getElementById('tb-jwt-output');
    if (!out) return;
    const parts = raw.split('.');
    if (parts.length < 2) {
        out.textContent = 'Token JWT inválido (debe contener header.payload.signature).';
        return;
    }
    try {
        const header = decodeBase64UrlJson(parts[0]);
        const payload = decodeBase64UrlJson(parts[1]);
        out.textContent = `HEADER:\n${JSON.stringify(header, null, 2)}\n\nPAYLOAD:\n${JSON.stringify(payload, null, 2)}`;
    } catch (e) {
        out.textContent = `No se pudo decodificar el JWT: ${e.message}`;
    }
}

async function tbGenerateSha256() {
    const raw = document.getElementById('tb-hash-input')?.value || '';
    const out = document.getElementById('tb-hash-output');
    if (!out) return;
    if (!crypto?.subtle) {
        out.textContent = 'Web Crypto API requiere contexto seguro (HTTPS o localhost).';
        return;
    }
    const data = new TextEncoder().encode(raw);
    const digest = await crypto.subtle.digest('SHA-256', data);
    out.textContent = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function tbTestRegex() {
    const pattern = document.getElementById('tb-regex-pattern')?.value || '';
    const flags = document.getElementById('tb-regex-flags')?.value || '';
    const text = document.getElementById('tb-regex-text')?.value || '';
    const out = document.getElementById('tb-regex-output');
    if (!out) return;
    try {
        const re = new RegExp(pattern, flags);
        const matches = flags.includes('g') ? [...text.matchAll(re)].map(m => m[0]) : (text.match(re) ? [text.match(re)[0]] : []);
        out.textContent = matches.length
            ? `Coincidencias (${matches.length}):\n${matches.join('\n')}`
            : 'Sin coincidencias.';
    } catch (e) {
        out.textContent = `Regex inválida: ${e.message}`;
    }
}

function tbComputeDiff() {
    const aLines = (document.getElementById('tb-diff-a')?.value || '').split('\n');
    const bLines = (document.getElementById('tb-diff-b')?.value || '').split('\n');
    const out = document.getElementById('tb-diff-output');
    if (!out) return;
    const maxLen = Math.max(aLines.length, bLines.length);
    const result = [];
    for (let i = 0; i < maxLen; i++) {
        const a = aLines[i];
        const b = bLines[i];
        if (a === b) {
            result.push(`  ${a ?? ''}`);
        } else {
            if (a !== undefined) result.push(`- ${a}`);
            if (b !== undefined) result.push(`+ ${b}`);
        }
    }
    out.textContent = result.join('\n');
}

function tbCalcSubnet() {
    const raw = document.getElementById('tb-subnet-cidr')?.value || '';
    const out = document.getElementById('tb-subnet-output');
    if (!out) return;
    try {
        const info = calculateSubnet(raw);
        out.textContent = [
            `Red:        ${info.network}/${info.cidr}`,
            `Máscara:    ${info.mask}`,
            `Broadcast:  ${info.broadcast}`,
            `Primer IP:  ${info.firstHost}`,
            `Última IP:  ${info.lastHost}`,
            `Hosts:      ${info.hosts}${info.roleNote ? ` (${info.roleNote})` : ''}`
        ].join('\n');
    } catch (e) {
        out.textContent = e.message;
    }
}

function convertNumberBase(sourceBase, rawVal) {
    const statusEl = document.getElementById('tb-bases-status');
    const parsed = parseBaseValue(sourceBase, rawVal);
    const ids = ['dec', 'bin', 'hex', 'oct'];

    if (!parsed.valid) {
        if (statusEl) statusEl.textContent = `Valor inválido en base ${sourceBase.toUpperCase()}`;
        return;
    }
    if (statusEl) statusEl.textContent = '';

    if (parsed.value === null) {
        ids.forEach(b => {
            if (b !== sourceBase) {
                const el = document.getElementById(`base-${b}`);
                if (el) el.value = '';
            }
        });
        return;
    }

    const num = parsed.value;
    const map = {
        dec: num.toString(10),
        bin: num.toString(2),
        hex: num.toString(16).toUpperCase(),
        oct: num.toString(8)
    };
    ids.forEach(b => {
        if (b !== sourceBase) {
            const el = document.getElementById(`base-${b}`);
            if (el) el.value = map[b];
        }
    });
}

function calcChmod() {
    let o = 0;
    let g = 0;
    let p = 0;
    document.querySelectorAll('.chmod-cb:checked').forEach(cb => {
        const v = parseInt(cb.dataset.val, 10) || 0;
        if (v >= 100) o += v / 100;
        else if (v >= 10) g += v / 10;
        else p += v;
    });
    const toSym = d => `${d & 4 ? 'r' : '-'}${d & 2 ? 'w' : '-'}${d & 1 ? 'x' : '-'}`;
    const octEl = document.getElementById('chmod-octal-val');
    const symEl = document.getElementById('chmod-symbolic-val');
    if (octEl) octEl.textContent = `${o}${g}${p}`;
    if (symEl) symEl.textContent = `${toSym(o)}${toSym(g)}${toSym(p)}`;
}

function tbExplainCron() {
    const raw = (document.getElementById('tb-cron-input')?.value || '').trim();
    const out = document.getElementById('tb-cron-output');
    if (!out) return;
    const parts = raw.split(/\s+/);
    if (parts.length !== 5) {
        out.textContent = 'Formato cron estándar requerido: 5 campos (min hora día_mes mes día_semana).';
        return;
    }
    const labels = ['Minuto (0-59)', 'Hora (0-23)', 'Día del mes (1-31)', 'Mes (1-12)', 'Día semana (0-6)'];
    out.textContent = parts.map((val, i) => `${labels[i]}: ${val === '*' ? 'Cada unidad (*)' : val}`).join('\n');
}

function parseCsvLine(line) {
    const cols = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i += 1;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === ',' && !inQuotes) {
            cols.push(current.trim());
            current = '';
        } else {
            current += ch;
        }
    }
    cols.push(current.trim());
    return cols;
}

function tbCsvToJson() {
    const raw = (document.getElementById('tb-csvjson-input')?.value || '').trim();
    const out = document.getElementById('tb-csvjson-output');
    if (!out || !raw) return;
    const lines = raw.split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) {
        out.textContent = 'Se requiere cabecera y al menos una fila CSV.';
        return;
    }
    const headers = parseCsvLine(lines[0]);
    const rows = lines.slice(1).map(line => {
        const vals = parseCsvLine(line);
        const obj = {};
        headers.forEach((h, idx) => { obj[h || `col_${idx}`] = vals[idx] ?? ''; });
        return obj;
    });
    out.textContent = JSON.stringify(rows, null, 2);
}

function tbJsonToCsv() {
    const raw = (document.getElementById('tb-csvjson-input')?.value || '').trim();
    const out = document.getElementById('tb-csvjson-output');
    if (!out || !raw) return;
    try {
        const arr = JSON.parse(raw);
        if (!Array.isArray(arr) || !arr.length) throw new Error('Debe ser un array JSON no vacío');
        const headers = [...new Set(arr.flatMap(item => Object.keys(item || {})))];
        const escapeCsv = val => {
            const s = String(val ?? '');
            return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        };
        const lines = [
            headers.map(escapeCsv).join(','),
            ...arr.map(row => headers.map(h => escapeCsv(row?.[h])).join(','))
        ];
        out.textContent = lines.join('\n');
    } catch (e) {
        out.textContent = `Error JSON → CSV: ${e.message}`;
    }
}

function generateMockUser() {
    const names = ['Laura', 'Carlos', 'Marta', 'Diego', 'Elena', 'Javier'];
    const surnames = ['Gómez', 'Navarro', 'Ruiz', 'Ortega', 'Molina', 'Castro'];
    const name = names[Math.floor(Math.random() * names.length)];
    const surname = surnames[Math.floor(Math.random() * surnames.length)];
    const user = `${name.toLowerCase()}.${surname.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')}${Math.floor(10 + Math.random() * 89)}`;
    const out = document.getElementById('tb-gen-output');
    if (out) {
        out.textContent = JSON.stringify({
            nombre: `${name} ${surname}`,
            username: user,
            email: `${user}@devlab.local`,
            rol: 'developer'
        }, null, 2);
    }
}

function generateUuidsAndDni() {
    const uuid = crypto?.randomUUID
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
            const r = (crypto.getRandomValues(new Uint8Array(1))[0] & 15);
            return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
        });
    const num = Math.floor(10000000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 89999999));
    const letters = 'TRWAGMYFPDXBNJZSQVHLCKE';
    const dni = `${num}${letters[num % 23]}`;
    const out = document.getElementById('tb-gen-output');
    if (out) out.textContent = `UUID v4: ${uuid}\nDNI test: ${dni}`;
}

function generateStrongPassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*_-+=';
    const arr = new Uint32Array(18);
    crypto.getRandomValues(arr);
    const pwd = [...arr].map(n => chars[n % chars.length]).join('');
    const out = document.getElementById('tb-gen-output');
    if (out) out.textContent = `Password (18 chars): ${pwd}`;
}

function generateDockerFiles() {
    const stack = document.getElementById('docker-stack-type')?.value || 'node';
    const port = Math.min(65535, Math.max(1, parseInt(document.getElementById('docker-port')?.value, 10) || 3000));
    const out = document.getElementById('tb-docker-output');
    if (!out) return;

    const dockerfiles = {
        node: `FROM node:20-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --only=production\nCOPY . .\nEXPOSE ${port}\nCMD ["node", "index.js"]`,
        python: `FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nEXPOSE ${port}\nCMD ["python", "app.py"]`,
        nginx: `FROM nginx:alpine\nCOPY ./dist /usr/share/nginx/html\nEXPOSE 80\nCMD ["nginx", "-g", "daemon off;"]`
    };

    const compose = `services:\n  app:\n    build: .\n    restart: unless-stopped\n    ports:\n      - "${port}:${stack === 'nginx' ? 80 : port}"`;
    out.textContent = `# Dockerfile\n${dockerfiles[stack]}\n\n# docker-compose.yml\n${compose}`;
}

/* Servidores, Changelog, Snippets y Enlaces */
function addServer() {
    const name = document.getElementById('srv-name').value.trim();
    const host = document.getElementById('srv-host').value.trim();
    const role = document.getElementById('srv-role').value.trim() || 'Server';
    const user = document.getElementById('srv-user').value.trim() || 'root';
    if (!name || !host) return;

    state.servers.push({ id: 'srv-' + Date.now(), name, host, role, user });
    ['srv-name', 'srv-host', 'srv-role', 'srv-user'].forEach(id => { document.getElementById(id).value = ''; });
    toggleForm('form-server', false);
    saveState();
    renderServers();
}

function deleteServer(id) {
    state.servers = state.servers.filter(s => s.id !== id);
    saveState();
    renderServers();
}

function renderServers() {
    const list = document.getElementById('servers-list');
    if (!list) return;
    const servers = state.servers || [];
    if (!servers.length) {
        list.innerHTML = '<div class="mono-muted">Sin servidores registrados.</div>';
        return;
    }
    list.innerHTML = servers.map(s => {
        const sshCmd = `ssh ${s.user}@${s.host}`;
        return `
            <div class="grade-item-row">
                <span><strong>${escapeHtml(s.name)}</strong> · ${escapeHtml(s.user)}@${escapeHtml(s.host)} <span class="mono-muted">[${escapeHtml(s.role)}]</span></span>
                <div class="form-inline-row">
                    <button type="button" class="btn-sm btn-cyan" data-copy="${escapeHtml(sshCmd)}" onclick="copyTextToClipboard(this.dataset.copy, 'Comando SSH copiado')">SSH</button>
                    <button type="button" class="btn-icon" onclick="deleteServer('${escapeHtml(s.id)}')">✕</button>
                </div>
            </div>
        `;
    }).join('');
}

function addChangelogEntry() {
    const input = document.getElementById('changelog-input');
    const text = (input?.value || '').trim();
    if (!text) return;
    state.changelog.unshift({ id: 'chg-' + Date.now(), text, date: getMadridDateKey() });
    input.value = '';
    saveState();
    renderChangelog();
}

function deleteChangelogEntry(id) {
    state.changelog = state.changelog.filter(c => c.id !== id);
    saveState();
    renderChangelog();
}

function renderChangelog() {
    const list = document.getElementById('changelog-list');
    if (!list) return;
    const entries = state.changelog || [];
    if (!entries.length) {
        list.innerHTML = '<div class="mono-muted">Sin cambios registrados.</div>';
        return;
    }
    list.innerHTML = entries.map(c => `
        <div class="grade-item-row">
            <span><span class="mono-muted">[${escapeHtml(c.date)}]</span> ${escapeHtml(c.text)}</span>
            <button type="button" class="btn-icon" onclick="deleteChangelogEntry('${escapeHtml(c.id)}')">✕</button>
        </div>
    `).join('');
}

function addSnippet() {
    const title = document.getElementById('snip-title').value.trim();
    const cmd = document.getElementById('snip-cmd').value.trim();
    if (!title || !cmd) return;
    state.snippets.push({ id: 'snp-' + Date.now(), title, cmd });
    document.getElementById('snip-title').value = '';
    document.getElementById('snip-cmd').value = '';
    toggleForm('form-snippet', false);
    saveState();
    renderSnippets();
}

function deleteSnippet(id) {
    state.snippets = state.snippets.filter(s => s.id !== id);
    saveState();
    renderSnippets();
}

function renderSnippets(persistVars = true) {
    const userEl = document.getElementById('cli-var-user');
    const ipEl = document.getElementById('cli-var-ip');
    const portEl = document.getElementById('cli-var-port');

    const nextVars = {
        user: userEl ? userEl.value : (state.cliVars?.user || 'admin'),
        ip: ipEl ? ipEl.value : (state.cliVars?.ip || '192.168.1.50'),
        port: portEl ? portEl.value : (state.cliVars?.port || '8080')
    };

    const changed = !state.cliVars ||
        state.cliVars.user !== nextVars.user ||
        state.cliVars.ip !== nextVars.ip ||
        state.cliVars.port !== nextVars.port;

    state.cliVars = nextVars;
    if (changed && persistVars) {
        saveState();
    }

    const list = document.getElementById('snippets-list');
    if (!list) return;
    const snippets = state.snippets || [];
    if (!snippets.length) {
        list.innerHTML = '<div class="mono-muted">Sin snippets guardados.</div>';
        return;
    }

    list.innerHTML = snippets.map(s => {
        const resolved = String(s.cmd || '')
            .replace(/\{\{USER\}\}/g, nextVars.user || '{{USER}}')
            .replace(/\{\{IP\}\}/g, nextVars.ip || '{{IP}}')
            .replace(/\{\{PORT\}\}/g, nextVars.port || '{{PORT}}');
        return `
            <div class="snippet-box">
                <div>
                    <div class="mono-muted">${escapeHtml(s.title)}</div>
                    <div class="snippet-cmd-text">${escapeHtml(resolved)}</div>
                </div>
                <div class="form-inline-row">
                    <button type="button" class="btn-sm btn-cyan" data-cmd="${escapeHtml(resolved)}" onclick="copyTextToClipboard(this.dataset.cmd, 'Snippet copiado')">Copiar</button>
                    <button type="button" class="btn-icon" onclick="deleteSnippet('${escapeHtml(s.id)}')">✕</button>
                </div>
            </div>
        `;
    }).join('');
}

function addBookmark() {
    const title = document.getElementById('bm-title').value.trim();
    const url = normalizeExternalUrl(document.getElementById('bm-url').value);
    if (!title || !url) {
        showToast('Introduce un título y una URL http/https válida', 'error');
        return;
    }
    state.bookmarks.push({ id: 'bm-' + Date.now(), title, url });
    document.getElementById('bm-title').value = '';
    document.getElementById('bm-url').value = '';
    toggleForm('form-bookmark', false);
    saveState();
    renderBookmarks();
}

function deleteBookmark(id) {
    state.bookmarks = state.bookmarks.filter(b => b.id !== id);
    saveState();
    renderBookmarks();
}

function renderBookmarks() {
    const list = document.getElementById('bookmarks-list');
    if (!list) return;
    const bms = state.bookmarks || [];
    if (!bms.length) {
        list.innerHTML = '<div class="mono-muted">No hay enlaces rápidos.</div>';
        return;
    }
    list.innerHTML = bms.map(b => {
        const safeUrl = normalizeExternalUrl(b.url);
        if (!safeUrl) return '';
        return `
            <div class="grade-item-row">
                <a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="footer-link-cyan">${escapeHtml(b.title)}</a>
                <button type="button" class="btn-icon" onclick="deleteBookmark('${escapeHtml(b.id)}')">✕</button>
            </div>
        `;
    }).join('');
}

function renderDevLabAll() {
    renderServers();
    renderChangelog();
    const userEl = document.getElementById('cli-var-user');
    const ipEl = document.getElementById('cli-var-ip');
    const portEl = document.getElementById('cli-var-port');
    if (userEl) userEl.value = state.cliVars?.user || '';
    if (ipEl) ipEl.value = state.cliVars?.ip || '';
    if (portEl) portEl.value = state.cliVars?.port || '';
    renderSnippets(false);
    renderBookmarks();
}

/* ============================================================================
   MODALES GENÉRICOS, BÚSQUEDA GLOBAL, RESUMEN & ATAJOS
   ============================================================================ */
function toggleForm(id, forceState = null) {
    const el = document.getElementById(id);
    if (!el) return;
    const isVisible = el.style.display === 'block';
    const next = forceState !== null ? forceState : !isVisible;
    el.style.display = next ? 'block' : 'none';
}

function openEditModal(title, fields, onSave) {
    const modal = document.getElementById('edit-item-modal');
    const titleEl = document.getElementById('edit-modal-title');
    const fieldsEl = document.getElementById('edit-modal-fields');
    if (!modal || !fieldsEl) return;

    titleEl.textContent = title;
    editingContext = { fields, onSave };

    fieldsEl.innerHTML = fields.map(f => {
        const fieldId = `edit-field-${escapeHtml(f.key)}`;
        if (f.type === 'select') {
            return `
                <label class="mono-muted">${escapeHtml(f.label)}
                    <select id="${fieldId}" class="w-full mt-4">
                        ${(f.options || []).map(opt => `<option value="${escapeHtml(opt.value)}" ${String(opt.value) === String(f.value) ? 'selected' : ''}>${escapeHtml(opt.label)}</option>`).join('')}
                    </select>
                </label>
            `;
        }
        return `
            <label class="mono-muted">${escapeHtml(f.label)}
                <input type="${escapeHtml(f.type || 'text')}" id="${fieldId}" value="${escapeHtml(f.value ?? '')}" class="w-full mt-4" onkeydown="if(event.key==='Enter'){event.preventDefault();saveEditedItem();}">
            </label>
        `;
    }).join('');

    modal.style.display = 'flex';
    const firstInput = fieldsEl.querySelector('input, select');
    if (firstInput) firstInput.focus();
}

function closeEditModal() {
    editingContext = null;
    const modal = document.getElementById('edit-item-modal');
    if (modal) modal.style.display = 'none';
}

function saveEditedItem() {
    if (!editingContext) return;
    const values = {};
    editingContext.fields.forEach(f => {
        const el = document.getElementById(`edit-field-${f.key}`);
        values[f.key] = el ? el.value : '';
    });
    const ok = editingContext.onSave(values);
    if (ok !== false) {
        closeEditModal();
    }
}

/* Búsqueda Global (Ctrl+K) */
let globalSearchMatches = [];
let globalSearchIndex = 0;

function openGlobalSearch() {
    const modal = document.getElementById('global-search-modal');
    const input = document.getElementById('global-search-input');
    if (!modal || !input) return;
    modal.style.display = 'flex';
    input.value = '';
    runGlobalSearch('');
    input.focus();
}

function closeGlobalSearch() {
    const modal = document.getElementById('global-search-modal');
    if (modal) modal.style.display = 'none';
}

function runGlobalSearch(query) {
    const q = String(query || '').trim().toLowerCase();
    const listEl = document.getElementById('global-search-results');
    if (!listEl) return;

    const pool = [
        { type: 'Acción', label: 'Ir a Cockpit Diario', action: () => switchWorkspace('cockpit') },
        { type: 'Acción', label: 'Abrir Live Code Studio', action: () => switchWorkspace('studio') },
        { type: 'Acción', label: 'Abrir Academia (Kanban / Notas)', action: () => switchWorkspace('academia') },
        { type: 'Acción', label: 'Abrir Dev & SysAdmin Toolbox', action: () => switchWorkspace('devlab') },
        { type: 'Acción', label: 'Editar Horario Semanal', action: () => openScheduleModal() },
        ...(state.tasks || []).map(t => ({
            type: 'Tarea',
            label: t.text,
            action: () => switchWorkspace('cockpit')
        })),
        ...(state.deliveries || []).map(d => ({
            type: 'Entrega',
            label: `${d.title} (${d.subject})`,
            action: () => switchWorkspace('cockpit')
        })),
        ...(state.snippets || []).map(s => ({
            type: 'Snippet',
            label: `${s.title}: ${s.cmd}`,
            action: () => switchWorkspace('devlab')
        })),
        ...(state.bookmarks || []).map(b => ({
            type: 'Enlace',
            label: b.title,
            action: () => {
                const safe = normalizeExternalUrl(b.url);
                if (safe) window.open(safe, '_blank', 'noopener,noreferrer');
            }
        }))
    ];

    globalSearchMatches = q
        ? pool.filter(item => item.label.toLowerCase().includes(q) || item.type.toLowerCase().includes(q))
        : pool.slice(0, 10);
    globalSearchIndex = 0;
    renderGlobalSearchResults();
}

function renderGlobalSearchResults() {
    const listEl = document.getElementById('global-search-results');
    if (!listEl) return;
    if (!globalSearchMatches.length) {
        listEl.innerHTML = '<li class="mono-muted">Sin resultados.</li>';
        return;
    }
    listEl.innerHTML = globalSearchMatches.map((m, idx) => `
        <li class="search-result-item ${idx === globalSearchIndex ? 'selected' : ''}" onclick="executeGlobalSearchItem(${idx})">
            <span>${escapeHtml(m.label)}</span>
            <span class="badge-version">${escapeHtml(m.type)}</span>
        </li>
    `).join('');
}

function executeGlobalSearchItem(idx) {
    const item = globalSearchMatches[idx];
    closeGlobalSearch();
    if (item && typeof item.action === 'function') item.action();
}

function handleGlobalSearchKeydown(event) {
    if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (globalSearchMatches.length) {
            globalSearchIndex = (globalSearchIndex + 1) % globalSearchMatches.length;
            renderGlobalSearchResults();
        }
    } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (globalSearchMatches.length) {
            globalSearchIndex = (globalSearchIndex - 1 + globalSearchMatches.length) % globalSearchMatches.length;
            renderGlobalSearchResults();
        }
    } else if (event.key === 'Enter') {
        event.preventDefault();
        executeGlobalSearchItem(globalSearchIndex);
    }
}

function openShortcutsModal() {
    document.getElementById('shortcuts-modal').style.display = 'flex';
}

function closeShortcutsModal() {
    document.getElementById('shortcuts-modal').style.display = 'none';
}

function showDailySummaryModal() {
    const pendingTasks = (state.tasks || []).filter(t => !t.done).length;
    const pendingDeliv = (state.deliveries || []).filter(d => !d.completed).length;
    const weatherStr = state.weather?.data ? ` · Clima: ${state.weather.data.temp}°C` : '';
    showToast(
        `Hoy: ${state.stats.completedPomos || 0} ciclos (${state.stats.focusMinutesToday || 0}m) · ${pendingTasks} tareas y ${pendingDeliv} entregas pendientes${weatherStr}`,
        'info'
    );
}

function closeAllModals() {
    closeEditModal();
    closeScheduleModal();
    closeSnapshotsModal();
    closeGlobalSearch();
    closeShortcutsModal();
    closeAuthModal();
}

function initGlobalKeyboardShortcuts() {
    document.addEventListener('keydown', event => {
        const tag = document.activeElement?.tagName;
        const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

        if (event.key === 'Escape') {
            closeAllModals();
            return;
        }

        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
            event.preventDefault();
            openGlobalSearch();
            return;
        }

        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'n' && !isTyping) {
            event.preventDefault();
            switchWorkspace('cockpit');
            document.getElementById('new-task-input')?.focus();
            return;
        }

        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'p' && !isTyping) {
            event.preventDefault();
            if (state.pomodoro.running) pausePomodoro();
            else startCustomPomodoro();
            return;
        }

        if (event.altKey && ['1', '2', '3', '4', '5'].includes(event.key)) {
            event.preventDefault();
            const map = { '1': 'cockpit', '2': 'studio', '3': 'academia', '4': 'devlab', '5': 'fonts' };
            switchWorkspace(map[event.key]);
            return;
        }

        if (event.altKey && event.key.toLowerCase() === 'z') {
            event.preventDefault();
            toggleZenMode();
            return;
        }

        if (event.key === '?' && !isTyping) {
            event.preventDefault();
            openShortcutsModal();
        }
    });
}

/* ============================================================================
   UTILIDADES COMUNES, SERVICE WORKER & ARRANQUE
   ============================================================================ */
function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function copyTextToClipboard(text, successMsg = 'Copiado') {
    if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text)
            .then(() => showToast(successMsg, 'success'))
            .catch(() => fallbackCopy(text, successMsg));
    } else {
        fallbackCopy(text, successMsg);
    }
}

function fallbackCopy(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
        document.execCommand('copy');
        showToast(successMsg, 'success');
    } catch (_) {
        showToast('No se pudo copiar al portapapeles', 'error');
    }
    ta.remove();
}

function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('./service-worker.js').then(reg => {
        reg.addEventListener('updatefound', () => {
            const nw = reg.installing;
            if (!nw) return;
            nw.addEventListener('statechange', () => {
                if (nw.state === 'installed' && navigator.serviceWorker.controller) {
                    persistLocalDebounced.flush();
                    nw.postMessage({ type: 'SKIP_WAITING' });
                }
            });
        });
    }).catch(() => { /* ignorar en entornos sin SW */ });
}

function renderAll() {
    renderUserWidget();
    applyTheme(state.ui.theme || 'cyberpunk');
    setUiScale(state.ui.uiScale || 100);
    applyFontsToDocument();

    document.body.classList.toggle('zen-mode-active', Boolean(state.ui.zenMode));
    document.getElementById('btn-zen-mode')?.classList.toggle('active', Boolean(state.ui.zenMode));
    document.body.classList.toggle('presentation-mode-active', Boolean(state.ui.presentationMode));
    document.getElementById('btn-presentation-mode')?.classList.toggle('active', Boolean(state.ui.presentationMode));
    document.body.classList.toggle('density-compact', Boolean(state.ui.compactMode));
    document.getElementById('btn-density-mode')?.classList.toggle('active', Boolean(state.ui.compactMode));

    const profSel = document.getElementById('view-profile-select');
    if (profSel) profSel.value = state.ui.viewProfile || 'default';

    document.querySelectorAll('[data-dfilter]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.dfilter === (state.deliveriesFilter || 'all'));
    });
    document.querySelectorAll('[data-tfilter]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tfilter === (state.taskFilter || 'all'));
    });
    document.querySelectorAll('[data-bfilter]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.bfilter === (state.taskBlockFilter || 'all'));
    });
    const sortSel = document.getElementById('task-sort-select');
    if (sortSel) sortSel.value = state.taskSort || 'manual';

    renderScheduleWidget();
    renderDeliveries();
    renderTasks();
    renderPomodoroDisplay();
    populatePomodoroTaskSelect();
    renderStatsAndChart();

    const activeNoteTab = state.notes?.activeTab || 'general';
    document.querySelectorAll('[data-ntab]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.ntab === activeNoteTab);
    });
    const notesArea = document.getElementById('notes-input');
    if (notesArea) notesArea.value = state.notes?.tabs?.[activeNoteTab] || '';
    const stickyArea = document.getElementById('sticky-note-input');
    if (stickyArea) stickyArea.value = state.notes?.sticky || '';
    updateNotesMetrics();
    if (markdownPreviewActive) renderMarkdownPreview();

    syncStudioEditorsFromState();
    switchStudioTab(state.studio?.activeTab || 'html');
    renderAcademiaAll();
    renderDevLabAll();
    renderFontsStudio();
    updateNotifButtonState();
    updateConnectionStatus();

    const ws = state.ui.workspace || 'cockpit';
    document.querySelectorAll('.ws-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.ws === ws);
    });
    document.querySelectorAll('.workspace-view').forEach(sec => {
        sec.classList.toggle('active', sec.id === `ws-${ws}`);
    });
}

window.addEventListener('message', event => {
    if (event.data?.source === 'devworkspace-studio') {
        appendStudioConsole(event.data.level || 'log', event.data.text || '');
    }
});

window.addEventListener('online', updateConnectionStatus);
window.addEventListener('offline', updateConnectionStatus);
window.addEventListener('beforeunload', () => {
    persistLocalDebounced.flush();
});

Object.assign(window, {
    switchWorkspace,
    applyViewProfile,
    applyTheme,
    updateCustomThemeFromPickers,
    resetCustomTheme,
    exportCustomThemeJson,
    importCustomThemeJson,
    setUiScale,
    toggleZenMode,
    togglePresentationMode,
    toggleDensityMode,
    addCustomGoogleFont,
    quickLoadFont,
    applyFontAssignment,
    removeLoadedFont,
    updateFontPreview,
    syncRealTimeNetwork,
    toggleScheduleViewMode,
    openScheduleModal,
    closeScheduleModal,
    addScheduleClass,
    editScheduleClass,
    deleteScheduleClass,
    clearSchedule,
    exportScheduleJson,
    importScheduleJson,
    setDeliveriesFilter,
    addDelivery,
    toggleDeliveryDone,
    deleteDelivery,
    editDelivery,
    requestNotificationPermission,
    setTaskFilter,
    setTaskBlockFilter,
    setTaskSort,
    addTask,
    toggleTaskDone,
    deleteTask,
    editTask,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    clearCompletedTasks,
    exportTasksMarkdown,
    setPomodoroMode,
    updatePomodoroDurations,
    startCustomPomodoro,
    pausePomodoro,
    resetPomodoro,
    logCompletedPomodoro,
    changeAmbientSound,
    setAmbientVolume,
    switchNoteTab,
    handleNotesInput,
    handleStickyInput,
    clearStickyNote,
    formatNoteSelection,
    insertNoteTemplate,
    insertTimestamp,
    insertCodeBlock,
    replaceInCurrentNote,
    toggleMarkdownPreview,
    openNoteHistoryModal,
    copyNotes,
    downloadNotes,
    switchStudioTab,
    handleStudioCodeInput,
    handleEditorTab,
    toggleStudioAutoRun,
    setStudioEditorFont,
    loadStudioTemplate,
    runStudioPreview,
    clearStudioConsole,
    formatStudioCode,
    setPreviewViewport,
    toggleStudioFullscreen,
    inspectStudioDom,
    saveStudioProject,
    toggleStudioSavedProjects,
    loadStudioSavedProject,
    deleteStudioSavedProject,
    exportStudioHtmlFile,
    importStudioHtmlFile,
    toggleExamReviewMode,
    addKanbanItem,
    moveKanbanItem,
    deleteKanbanItem,
    handleKanbanDragStart,
    handleKanbanDragEnd,
    handleKanbanDragOver,
    handleKanbanDragLeave,
    handleKanbanDrop,
    addGradeSubject,
    addGradeItem,
    deleteGradeItem,
    deleteGradeSubject,
    switchStudyHubTab,
    addFlashcard,
    flipFlashcard,
    nextFlashcard,
    prevFlashcard,
    markFlashcardStatus,
    deleteCurrentFlashcard,
    renderFlashcards,
    addBugLog,
    deleteBugLog,
    addDoubt,
    toggleDoubtResolved,
    deleteDoubt,
    calculateStudyPlan,
    addProject,
    deleteProject,
    switchToolboxTool,
    tbCopyOutput,
    tbFormatJson,
    tbFormatSql,
    tbBase64,
    tbUrlEncode,
    tbDecodeJwt,
    tbGenerateSha256,
    tbTestRegex,
    tbComputeDiff,
    tbCalcSubnet,
    convertNumberBase,
    calcChmod,
    tbExplainCron,
    tbCsvToJson,
    tbJsonToCsv,
    generateMockUser,
    generateUuidsAndDni,
    generateStrongPassword,
    generateDockerFiles,
    addServer,
    deleteServer,
    addChangelogEntry,
    deleteChangelogEntry,
    addSnippet,
    deleteSnippet,
    renderSnippets,
    addBookmark,
    deleteBookmark,
    toggleForm,
    closeEditModal,
    saveEditedItem,
    openSnapshotsModal,
    closeSnapshotsModal,
    createManualSnapshot,
    restoreSnapshot,
    deleteSnapshot,
    openGlobalSearch,
    closeGlobalSearch,
    runGlobalSearch,
    executeGlobalSearchItem,
    handleGlobalSearchKeydown,
    openShortcutsModal,
    closeShortcutsModal,
    showDailySummaryModal,
    handleAuthButton,
    forceCloudSync,
    openAuthModal,
    closeAuthModal,
    toggleAuthMode,
    submitAuthForm,
    loginWithGoogle,
    editUserName,
    exportData,
    importData,
    resetAllData,
    copyTextToClipboard
});

document.addEventListener('DOMContentLoaded', () => {
    loadState();
    renderAll();
    updateClock();
    setInterval(() => {
        updateClock();
        checkDeadlineAlerts();
    }, 1000);
    syncRealTimeNetwork();
    fetchWeatherIfNeeded();
    initGlobalKeyboardShortcuts();
    registerServiceWorker();
    initFirebaseIfConfigured();
    if (state.ui.workspace === 'studio') {
        runStudioPreview();
    }
});