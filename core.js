export function mergeState(target, source) {
    const safeTarget = target && typeof target === 'object' ? target : {};
    if (!source || typeof source !== 'object') {
        return Array.isArray(safeTarget) ? [...safeTarget] : { ...safeTarget };
    }
    const output = Array.isArray(safeTarget) ? [...safeTarget] : { ...safeTarget };
    for (const key of Object.keys(source)) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
        const srcVal = source[key];
        const tgtVal = safeTarget[key];
        if (srcVal && typeof srcVal === 'object' && !Array.isArray(srcVal)) {
            output[key] = mergeState(
                tgtVal && typeof tgtVal === 'object' && !Array.isArray(tgtVal) ? tgtVal : {},
                srcVal
            );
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

export function getMadridDateKey(date = new Date()) {
    const validDate = date instanceof Date && Number.isFinite(date.getTime()) ? date : new Date();
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Madrid',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(validDate);
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
}

export function getMadridClock(date = new Date()) {
    const validDate = date instanceof Date && Number.isFinite(date.getTime()) ? date : new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Europe/Madrid',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
    }).formatToParts(validDate);
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    const dayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const day = dayMap[values.weekday] ?? 0;
    const hour = Number(values.hour) || 0;
    const minute = Number(values.minute) || 0;
    return { day, minutes: hour * 60 + minute };
}

export function calculateSubnet(raw) {
    const value = String(raw ?? '').trim();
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

    let firstHost;
    let lastHost;
    let hosts;
    let roleNote = '';

    if (cidr === 32) {
        firstHost = ip;
        lastHost = ip;
        hosts = 1;
        roleNote = 'Host único (/32)';
    } else if (cidr === 31) {
        firstHost = network;
        lastHost = broadcast;
        hosts = 2;
        roleNote = 'Enlace punto a punto (/31)';
    } else {
        firstHost = (network + 1) >>> 0;
        lastHost = (broadcast - 1) >>> 0;
        hosts = Math.pow(2, 32 - cidr) - 2;
    }

    return {
        cidr,
        network: toIp(network),
        mask: toIp(mask),
        broadcast: toIp(broadcast),
        firstHost: toIp(firstHost),
        lastHost: toIp(lastHost),
        hosts,
        roleNote
    };
}

export function getNextRepeatDate(dateValue, repeat) {
    const cleanDate = String(dateValue ?? '').trim();
    const date = new Date(`${cleanDate}T12:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) ||
        !Number.isFinite(date.getTime()) ||
        date.toISOString().slice(0, 10) !== cleanDate) {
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