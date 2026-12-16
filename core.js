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
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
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
    return { day, minutes: Number(values.hour) * 60 + Number(values.minute) };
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

    return {
        cidr,
        network: toIp(network),
        mask: toIp(mask),
        broadcast: toIp(broadcast),
        firstHost: toIp(firstHost),
        lastHost: toIp(lastHost),
        hosts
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