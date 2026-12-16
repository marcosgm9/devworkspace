export function mergeState(target, source) {
    if (!source || typeof source !== 'object') return target;
    const output = Array.isArray(target) ? [...target] : { ...target };
    for (const key of Object.keys(source)) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
        const srcVal = source[key];
        const tgtVal = target[key];
        if (srcVal && typeof srcVal === 'object' && !Array.isArray(srcVal)) {
            output[key] = mergeState(tgtVal && typeof tgtVal === 'object' && !Array.isArray(tgtVal) ? tgtVal : {}, srcVal);
        } else if (srcVal !== undefined) {
            output[key] = Array.isArray(srcVal) ? [...srcVal] : srcVal;
        }
    }
    return output;
}

export function createDebouncer(callback, delay) {
    if (typeof callback !== 'function' || !Number.isFinite(delay) || delay < 0) {
        throw new TypeError('Se requiere una función y un retraso válido');
    }

    let timer = null;
    const cancel = () => {
        if (timer !== null) clearTimeout(timer);
        timer = null;
    };
    const debounced = () => {
        cancel();
        timer = setTimeout(() => {
            timer = null;
            callback();
        }, delay);
    };
    debounced.cancel = cancel;
    debounced.flush = () => {
        if (timer === null) return false;
        cancel();
        callback();
        return true;
    };
    return debounced;
}

// Crear un Intl.DateTimeFormat es caro (~0,08 ms): se crean una vez y se
// reutilizan. Antes renderDeliveries creaba cientos por pintado al llamar
// a madridWallTimeToEpoch dentro del comparador de sort.
const madridDateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit'
});
const madridClockFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Madrid', weekday: 'short',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
});
const madridPartsFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Madrid', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
});
const madridDateTimeFormatter = new Intl.DateTimeFormat('es-ES', {
    timeZone: 'Europe/Madrid',
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
});
const madridTimeFormatter = new Intl.DateTimeFormat('es-ES', {
    timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', second: '2-digit'
});

export function getMadridDateKey(date = new Date()) {
    const parts = madridDateKeyFormatter.formatToParts(date);
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
}

export function getMadridClock(date = new Date()) {
    const parts = madridClockFormatter.formatToParts(date);
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    const day = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[values.weekday];
    const minutes = Number(values.hour) * 60 + Number(values.minute);
    const seconds = Number(values.second) || 0;
    return { day, minutes, seconds, totalSeconds: minutes * 60 + seconds };
}

// Hora de pared de Europe/Madrid ('YYYY-MM-DDTHH:MM[:SS]', como la que
// devuelve un input datetime-local) -> epoch ms, sin depender de la zona
// horaria del dispositivo. En el hueco de primavera (02:00-02:59 que no
// existe) devuelve el instante equivalente tras el salto; en la hora
// repetida de otoño elige una de las dos ocurrencias.
export function madridWallTimeToEpoch(value) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(value ?? '').trim());
    if (!m) return NaN;
    const wallAsUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
    const check = new Date(wallAsUtc);
    if (check.getUTCFullYear() !== +m[1] || check.getUTCMonth() !== +m[2] - 1 || check.getUTCDate() !== +m[3] ||
        check.getUTCHours() !== +m[4] || check.getUTCMinutes() !== +m[5]) return NaN;
    const offsetAt = epoch => {
        const parts = madridPartsFormatter.formatToParts(new Date(epoch));
        const v = Object.fromEntries(parts.map(part => [part.type, part.value]));
        const asUtc = Date.UTC(+v.year, +v.month - 1, +v.day, +v.hour % 24, +v.minute, +v.second);
        return asUtc - Math.floor(epoch / 1000) * 1000;
    };
    let epoch = wallAsUtc - offsetAt(wallAsUtc);
    epoch = wallAsUtc - offsetAt(epoch);
    return epoch;
}

export function formatMadridDateTime(date = new Date()) {
    return madridDateTimeFormatter.format(date);
}

export function formatMadridTime(date = new Date()) {
    return madridTimeFormatter.format(date);
}

export function calculateSubnet(raw) {
    const value = String(raw).trim();
    const match = /^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/.exec(value);
    if (!match) throw new TypeError('Formato inválido. Usa ej: 192.168.1.50/24');

    const octets = match[1].split('.').map(Number);
    const cidr = Number(match[2]);
    if (octets.some(octet => octet < 0 || octet > 255) || cidr < 0 || cidr > 32) {
        throw new TypeError('Formato inválido. Usa ej: 192.168.1.50/24');
    }

    const ip = ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0;
    const mask = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0;
    const network = (ip & mask) >>> 0;
    const broadcast = (network | (~mask >>> 0)) >>> 0;
    const toIp = number => [
        (number >>> 24) & 255,
        (number >>> 16) & 255,
        (number >>> 8) & 255,
        number & 255
    ].join('.');
    const firstHost = cidr >= 31 ? network : network + 1;
    const lastHost = cidr >= 31 ? broadcast : broadcast - 1;
    const hosts = cidr === 32 ? 1 : cidr === 31 ? 2 : Math.pow(2, 32 - cidr) - 2;

    const wildcard = (~mask) >>> 0;
    const ipClass = octets[0] < 128 ? 'A' : octets[0] < 192 ? 'B' : octets[0] < 224 ? 'C'
        : octets[0] < 240 ? 'D (multicast)' : 'E (experimental)';
    const binary = n => [24, 16, 8, 0].map(s => ((n >>> s) & 255).toString(2).padStart(8, '0')).join('.');
    return {
        cidr,
        ip: toIp(ip),
        network: toIp(network),
        mask: toIp(mask),
        wildcard: toIp(wildcard),
        broadcast: toIp(broadcast),
        firstHost: toIp(firstHost),
        lastHost: toIp(lastHost),
        hosts,
        totalAddresses: Math.pow(2, 32 - cidr),
        ipClass,
        scope: ipv4Scope(octets),
        binaryIp: binary(ip),
        binaryMask: binary(mask),
        binaryNetwork: binary(network)
    };
}

export function getNextRepeatDate(dateValue, repeat) {
    const date = new Date(`${dateValue}T12:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue) ||
        !Number.isFinite(date.getTime()) ||
        date.toISOString().slice(0, 10) !== dateValue) {
        throw new TypeError('Fecha de tarea inválida');
    }

    if (repeat === 'daily') {
        date.setUTCDate(date.getUTCDate() + 1);
    } else if (repeat === 'weekly') {
        date.setUTCDate(date.getUTCDate() + 7);
    } else if (repeat === 'monthly') {
        const day = date.getUTCDate();
        date.setUTCDate(1);
        date.setUTCMonth(date.getUTCMonth() + 1);
        const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
        date.setUTCDate(Math.min(day, lastDay));
    } else {
        throw new TypeError('Frecuencia de repetición inválida');
    }

    return date.toISOString().slice(0, 10);
}

export function normalizeExternalUrl(rawUrl) {
    const trimmed = String(rawUrl ?? '').trim();
    if (!trimmed) return '';
    if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return '';

    const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)
        ? trimmed
        : `https://${trimmed}`;

    try {
        const parsed = new URL(withScheme);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            return parsed.href;
        }
        return '';
    } catch (_) {
        return '';
    }
}

export function parseBaseValue(base, rawValue) {
    const clean = String(rawValue ?? '').trim();
    if (!clean) return { valid: true, value: null };

    const patterns = {
        dec: { radix: 10, regex: /^[+-]?\d+$/ },
        bin: { radix: 2, regex: /^[+-]?[01]+$/ },
        hex: { radix: 16, regex: /^[+-]?[0-9a-fA-F]+$/ },
        oct: { radix: 8, regex: /^[+-]?[0-7]+$/ }
    };

    const spec = patterns[base];
    if (!spec || !spec.regex.test(clean)) {
        return { valid: false, value: null };
    }

    const parsed = parseInt(clean, spec.radix);
    if (!Number.isSafeInteger(parsed)) {
        return { valid: false, value: null };
    }

    return { valid: true, value: parsed };
}

/* --------------------------------------------------------------------------
   UTILIDADES INFORMATIC EDITION v8.2 (cálculo local, sin red)
   -------------------------------------------------------------------------- */
export function ipv4Scope(octets) {
    const [a, b] = octets;
    if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return 'Privada (RFC 1918)';
    if (a === 127) return 'Loopback (este equipo)';
    if (a === 169 && b === 254) return 'Enlace local (APIPA)';
    if (a === 100 && b >= 64 && b <= 127) return 'CGNAT (RFC 6598)';
    if (a >= 224 && a <= 239) return 'Multicast';
    if (a === 0) return 'Reservada («esta red»)';
    if (a >= 240) return 'Reservada';
    if ((a === 192 && b === 0) || (a === 198 && (b === 18 || b === 51)) || (a === 203 && b === 0)) return 'Reservada / documentación';
    return 'Pública';
}

export function parseIpv6(raw) {
    let value = String(raw ?? '').trim().toLowerCase();
    let prefix = null;
    const slash = value.lastIndexOf('/');
    if (slash >= 0) {
        prefix = Number(value.slice(slash + 1));
        value = value.slice(0, slash);
        if (!Number.isInteger(prefix) || prefix < 0 || prefix > 128) throw new TypeError('Prefijo IPv6 inválido: debe estar entre /0 y /128');
    }
    if (!value) throw new TypeError('Escribe una dirección IPv6, por ejemplo 2001:db8::1/64');
    // IPv4 incrustada al final, p. ej. ::ffff:192.168.1.1
    const v4 = /(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(value);
    if (v4) {
        const o = v4.slice(1).map(Number);
        if (o.some(n => n > 255)) throw new TypeError('La parte IPv4 incrustada no es válida');
        const hi = ((o[0] << 8) | o[1]).toString(16);
        const lo = ((o[2] << 8) | o[3]).toString(16);
        value = value.slice(0, v4.index) + hi + ':' + lo;
    }
    const halves = value.split('::');
    if (halves.length > 2) throw new TypeError('IPv6 inválida: «::» solo puede aparecer una vez');
    const parseGroups = part => part === '' ? [] : part.split(':').map(g => {
        if (!/^[0-9a-f]{1,4}$/.test(g)) throw new TypeError(`Grupo IPv6 inválido: «${g}»`);
        return parseInt(g, 16);
    });
    let groups;
    if (halves.length === 2) {
        const left = parseGroups(halves[0]);
        const right = parseGroups(halves[1]);
        if (left.length + right.length > 7) throw new TypeError('IPv6 inválida: demasiados grupos para usar «::»');
        groups = [...left, ...Array(8 - left.length - right.length).fill(0), ...right];
    } else {
        groups = parseGroups(value);
        if (groups.length !== 8) throw new TypeError('IPv6 inválida: sin «::» hacen falta 8 grupos');
    }
    const expanded = groups.map(g => g.toString(16).padStart(4, '0')).join(':');
    // Compresión RFC 5952: la racha de ceros más larga (mínimo 2)
    let bestStart = -1, bestLen = 0, curStart = -1, curLen = 0;
    groups.forEach((g, i) => {
        if (g === 0) { if (curStart < 0) { curStart = i; curLen = 1; } else curLen++; if (curLen > bestLen) { bestLen = curLen; bestStart = curStart; } }
        else { curStart = -1; curLen = 0; }
    });
    let compressed;
    if (bestLen >= 2) {
        const left = groups.slice(0, bestStart).map(g => g.toString(16)).join(':');
        const right = groups.slice(bestStart + bestLen).map(g => g.toString(16)).join(':');
        compressed = `${left}::${right}`;
    } else {
        compressed = groups.map(g => g.toString(16)).join(':');
    }
    const first = groups[0];
    let type = 'Global unicast';
    if (groups.every(g => g === 0)) type = 'No especificada (::)';
    else if (groups.slice(0, 7).every(g => g === 0) && groups[7] === 1) type = 'Loopback (::1)';
    else if ((first & 0xffc0) === 0xfe80) type = 'Enlace local (fe80::/10)';
    else if ((first & 0xfe00) === 0xfc00) type = 'Local única / privada (fc00::/7)';
    else if ((first & 0xff00) === 0xff00) type = 'Multicast (ff00::/8)';
    else if (first === 0x2001 && groups[1] === 0x0db8) type = 'Documentación (2001:db8::/32)';
    let network = null;
    if (prefix !== null) {
        const addr = groups.reduce((acc, g) => (acc << 16n) | BigInt(g), 0n);
        const mask = prefix === 0 ? 0n : ((1n << BigInt(prefix)) - 1n) << BigInt(128 - prefix);
        const net = addr & mask;
        const netGroups = Array.from({ length: 8 }, (_, i) => Number((net >> BigInt(112 - 16 * i)) & 0xffffn));
        network = parseIpv6(netGroups.map(g => g.toString(16)).join(':')).compressed + '/' + prefix;
    }
    return { groups, expanded, compressed, type, prefix, network };
}

export function bitwiseOperation(a, b, op, width = 32) {
    if (![8, 16, 32].includes(width)) throw new TypeError('Ancho no válido: usa 8, 16 o 32 bits');
    const mask = width === 32 ? 0xffffffff : (1 << width) - 1;
    const ua = (Number(a) >>> 0) & mask;
    const ub = (Number(b) >>> 0) & mask;
    if (!Number.isFinite(Number(a)) || !Number.isFinite(Number(b))) throw new TypeError('Escribe dos números enteros');
    let result;
    if (op === 'AND') result = ua & ub;
    else if (op === 'OR') result = ua | ub;
    else if (op === 'XOR') result = ua ^ ub;
    else if (op === 'NOT') result = ~ua;
    else if (op === '<<') result = ua << (ub % width);
    else if (op === '>>') result = ua >>> (ub % width);
    else throw new TypeError('Operación no válida');
    result = (result >>> 0) & mask;
    const signed = result >= 2 ** (width - 1) ? result - 2 ** width : result;
    return {
        a: ua, b: ub, result, signed, width,
        binary: result.toString(2).padStart(width, '0'),
        hex: '0x' + result.toString(16).toUpperCase().padStart(width / 4, '0')
    };
}

export function passwordEntropy(password) {
    const pwd = String(password ?? '');
    if (!pwd) return { bits: 0, charset: 0, length: 0, label: 'Sin contraseña', classes: [] };
    const classes = [];
    let charset = 0;
    if (/[a-z]/.test(pwd)) { charset += 26; classes.push('minúsculas'); }
    if (/[A-Z]/.test(pwd)) { charset += 26; classes.push('mayúsculas'); }
    if (/\d/.test(pwd)) { charset += 10; classes.push('números'); }
    if (/[^A-Za-z0-9]/.test(pwd)) { charset += 33; classes.push('símbolos'); }
    const bits = Math.round(pwd.length * Math.log2(charset || 1));
    const label = bits < 40 ? 'Débil' : bits < 60 ? 'Aceptable' : bits < 80 ? 'Fuerte' : bits < 100 ? 'Muy fuerte' : 'Excelente';
    // Estimación orientativa: mitad del espacio a 10.000 millones/s (GPU, hash rápido)
    const seconds = Math.pow(2, bits - 1) / 1e10;
    const crack = seconds < 60 ? 'segundos' : seconds < 3600 ? 'minutos' : seconds < 86400 ? 'horas'
        : seconds < 31557600 ? 'días o meses' : seconds < 31557600 * 100 ? 'años' : 'siglos o más';
    return { bits, charset, length: pwd.length, label, classes, crack };
}

export function parseColor(raw) {
    const value = String(raw ?? '').trim().toLowerCase();
    let m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(value);
    if (m) {
        let hex = m[1];
        if (hex.length === 3) hex = [...hex].map(c => c + c).join('');
        return { r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16), b: parseInt(hex.slice(4, 6), 16) };
    }
    m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)$/.exec(value);
    if (m) {
        const [r, g, b] = m.slice(1).map(Number);
        if ([r, g, b].some(n => n > 255)) throw new TypeError('RGB fuera de rango (0-255)');
        return { r, g, b };
    }
    m = /^hsla?\(\s*(\d{1,3})(?:deg)?\s*,\s*(\d{1,3})%\s*,\s*(\d{1,3})%(?:\s*,\s*[\d.]+)?\s*\)$/.exec(value);
    if (m) {
        const h = Number(m[1]) % 360, s = Number(m[2]) / 100, l = Number(m[3]) / 100;
        if (s > 1 || l > 1) throw new TypeError('HSL fuera de rango');
        const c = (1 - Math.abs(2 * l - 1)) * s;
        const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
        const base = l - c / 2;
        const rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x]
            : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
        const [r, g, b] = rgb.map(v => Math.round((v + base) * 255));
        return { r, g, b };
    }
    throw new TypeError('Color no válido. Usa #38bdf8, rgb(56,189,248) o hsl(199,93%,60%)');
}

export function describeColor({ r, g, b }) {
    const hex = '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('').toUpperCase();
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn), d = max - min;
    let h = 0;
    if (d) {
        if (max === rn) h = 60 * (((gn - bn) / d) % 6);
        else if (max === gn) h = 60 * ((bn - rn) / d + 2);
        else h = 60 * ((rn - gn) / d + 4);
    }
    if (h < 0) h += 360;
    const l = (max + min) / 2;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    const lin = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    const luminance = 0.2126 * lin(rn) + 0.7152 * lin(gn) + 0.0722 * lin(bn);
    return {
        hex, r, g, b,
        rgb: `rgb(${r}, ${g}, ${b})`,
        hsl: `hsl(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`,
        luminance
    };
}

export function contrastRatio(colorA, colorB) {
    const la = describeColor(parseColor(colorA)).luminance;
    const lb = describeColor(parseColor(colorB)).luminance;
    const ratio = (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    return {
        ratio: Math.round(ratio * 100) / 100,
        aaNormal: ratio >= 4.5, aaLarge: ratio >= 3, aaaNormal: ratio >= 7
    };
}

export const DATA_UNITS = { B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4 };
export function convertDataUnits(value, unit) {
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0 || !(unit in DATA_UNITS)) throw new TypeError('Escribe una cantidad válida y elige la unidad');
    const bytes = num * DATA_UNITS[unit];
    return Object.fromEntries(Object.entries(DATA_UNITS).map(([u, f]) => [u, bytes / f]));
}

export const TIME_UNITS = { ms: 1, s: 1000, min: 60000, h: 3600000, dia: 86400000, semana: 604800000 };
export function convertTimeUnits(value, unit) {
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0 || !(unit in TIME_UNITS)) throw new TypeError('Escribe una cantidad válida y elige la unidad');
    const ms = num * TIME_UNITS[unit];
    return Object.fromEntries(Object.entries(TIME_UNITS).map(([u, f]) => [u, ms / f]));
}

export function textStats(text) {
    const value = String(text ?? '');
    const words = value.trim() ? value.trim().split(/\s+/).length : 0;
    return {
        chars: value.length,
        charsNoSpaces: value.replace(/\s/g, '').length,
        words,
        lines: value ? value.split('\n').length : 0,
        sentences: (value.match(/[.!?…]+(?=\s|$)/g) || []).length,
        bytes: new TextEncoder().encode(value).length,
        readingMinutes: Math.round((words / 200) * 10) / 10
    };
}

// MD5 propio (RFC 1321), solo para prácticas: no sirve para seguridad.
export function md5Hex(input) {
    const bytes = new TextEncoder().encode(String(input ?? ''));
    const S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
    const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296));
    const padded = [...bytes, 0x80];
    while (padded.length % 64 !== 56) padded.push(0);
    const bitLen = bytes.length * 8;
    for (let i = 0; i < 8; i++) padded.push(Math.floor(bitLen / 2 ** (8 * i)) % 256);
    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    const rotl = (x, c) => (x << c) | (x >>> (32 - c));
    for (let chunk = 0; chunk < padded.length; chunk += 64) {
        const M = Array.from({ length: 16 }, (_, i) =>
            padded[chunk + i * 4] | (padded[chunk + i * 4 + 1] << 8) |
            (padded[chunk + i * 4 + 2] << 16) | (padded[chunk + i * 4 + 3] << 24));
        let A = a0, B = b0, C = c0, D = d0;
        for (let i = 0; i < 64; i++) {
            let F, g;
            if (i < 16) { F = (B & C) | (~B & D); g = i; }
            else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
            else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
            else { F = C ^ (B | ~D); g = (7 * i) % 16; }
            const tmp = D;
            D = C; C = B;
            B = (B + rotl((A + F + K[i] + M[g]) | 0, S[i])) | 0;
            A = tmp;
        }
        a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
    }
    return [a0, b0, c0, d0].map(n =>
        [0, 8, 16, 24].map(shift => ((n >>> shift) & 255).toString(16).padStart(2, '0')).join('')
    ).join('');
}

// Cuenta atrás legible: 45 s, 12:34, 1:05:09. Nunca negativa.
export function formatCountdown(totalSeconds) {
    const sec = Math.max(0, Math.round(Number(totalSeconds) || 0));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), r = sec % 60;
    const mm = h ? String(m).padStart(2, '0') : String(m);
    return h ? `${h}:${mm}:${String(r).padStart(2, '0')}` : `${mm}:${String(r).padStart(2, '0')}`;
}
export function formatDurationEs(totalSeconds) {
    const sec = Math.max(0, Math.round(Number(totalSeconds) || 0));
    if (sec < 60) return `${sec} s`;
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
}
const hhmmToMinutes = v => { const [h, m] = String(v).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
// Estado de clase puro y testeable. clock = getMadridClock() (Europe/Madrid).
export function getClassStatus(schedule, clock) {
    const list = (Array.isArray(schedule) ? schedule : [])
        .filter(c => c && Number(c.day) === clock.day)
        .sort((a, b) => hhmmToMinutes(a.start) - hhmmToMinutes(b.start));
    const nowSec = clock.totalSeconds ?? clock.minutes * 60;
    const active = list.find(c => nowSec >= hhmmToMinutes(c.start) * 60 && nowSec < hhmmToMinutes(c.end) * 60) || null;
    const next = list.find(c => hhmmToMinutes(c.start) * 60 > nowSec) || null;
    const remainingSec = active ? hhmmToMinutes(active.end) * 60 - nowSec : 0;
    const untilNextSec = next ? hhmmToMinutes(next.start) * 60 - nowSec : 0;
    const elapsedSec = active ? nowSec - hhmmToMinutes(active.start) * 60 : 0;
    const durationSec = active ? Math.max(1, (hhmmToMinutes(active.end) - hhmmToMinutes(active.start)) * 60) : 0;
    const pct = active ? Math.min(100, Math.max(0, (elapsedSec / durationSec) * 100)) : 0;
    // Minutos de clase que quedan hoy contando la actual y las siguientes.
    const dayRemainingSec = list.reduce((acc, c) => {
        const end = hhmmToMinutes(c.end) * 60, start = hhmmToMinutes(c.start) * 60;
        return acc + Math.max(0, end - Math.max(start, nowSec));
    }, 0);
    const doneToday = list.filter(c => hhmmToMinutes(c.end) * 60 <= nowSec).length;
    return { today: list, active, next, remainingSec, untilNextSec, elapsedSec, durationSec, pct, dayRemainingSec, doneToday };
}
