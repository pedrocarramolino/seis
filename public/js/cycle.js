/**
 * Lógica del ciclo de SEIS.
 *
 * Reglas:
 *  - Un sorteo por día (fecha local del dispositivo).
 *  - En cada ciclo salen los seis números, sin repetir.
 *  - Los números disponibles tienen la misma probabilidad.
 *  - Los días sin abrir la app no consumen números.
 *  - Al completar un ciclo, este se archiva y empieza uno nuevo.
 *
 * Todo el módulo es puro salvo `loadState` / `saveState`, que usan el
 * almacenamiento que se les pase (localStorage en el navegador).
 */

export const FACES = [1, 2, 3, 4, 5, 6];
export const STORAGE_KEY = "seis:v1";

/** Fecha local en formato AAAA-MM-DD. */
export function dayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function emptyState() {
  return { version: 1, cycle: [], history: [] };
}

/** Números que aún no han salido en el ciclo actual. */
export function available(state) {
  const used = new Set(state.cycle.map((r) => r.n));
  return FACES.filter((n) => !used.has(n));
}

/** Resultado de hoy, si ya se ha sorteado. */
export function todaysRoll(state, today = dayKey()) {
  const last = state.cycle[state.cycle.length - 1];
  return last && last.date === today ? last : null;
}

/**
 * Si el ciclo está completo y su último sorteo no es de hoy, lo archiva y
 * empieza uno nuevo. Así, el día que sale el sexto número el progreso se ve
 * completo, y al día siguiente vuelve a estar vacío.
 */
export function normalize(state, today = dayKey()) {
  if (state.cycle.length >= FACES.length && !todaysRoll(state, today)) {
    return { ...state, cycle: [], history: [...state.history, state.cycle] };
  }
  return state;
}

/** Entero uniforme en [0, max) usando crypto, sin sesgo de módulo. */
export function uniformIndex(max, cryptoObj = globalThis.crypto) {
  if (!cryptoObj?.getRandomValues) return Math.floor(Math.random() * max);
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do cryptoObj.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % max;
}

/**
 * Realiza el sorteo del día. Devuelve `{ state, roll, isNew }`.
 * Si ya hay sorteo hoy, no cambia nada y devuelve ese resultado.
 */
export function roll(state, today = dayKey(), pick = uniformIndex) {
  let s = normalize(state, today);
  const existing = todaysRoll(s, today);
  if (existing) return { state: s, roll: existing, isNew: false };

  const pool = available(s);
  const n = pool[pick(pool.length)];
  const entry = { n, date: today };
  s = { ...s, cycle: [...s.cycle, entry] };
  return { state: s, roll: entry, isNew: true };
}

/** Número de día dentro del ciclo (1–6) que se muestra como «Día X de 6». */
export function dayNumber(state, today = dayKey()) {
  return todaysRoll(state, today) ? state.cycle.length : state.cycle.length + 1;
}

/* ---------- Persistencia ---------- */

function isValidRoll(r) {
  return (
    r && FACES.includes(r.n) && typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date)
  );
}

function isValidCycle(c) {
  return (
    Array.isArray(c) &&
    c.length <= FACES.length &&
    c.every(isValidRoll) &&
    new Set(c.map((r) => r.n)).size === c.length
  );
}

export function parseState(raw) {
  try {
    const data = JSON.parse(raw);
    if (
      data &&
      data.version === 1 &&
      isValidCycle(data.cycle) &&
      Array.isArray(data.history) &&
      data.history.every(isValidCycle)
    ) {
      return { version: 1, cycle: data.cycle, history: data.history };
    }
  } catch {
    /* datos corruptos: se empieza de cero */
  }
  return emptyState();
}

export function loadState(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    return raw ? parseState(raw) : emptyState();
  } catch {
    return emptyState();
  }
}

export function saveState(state, storage = globalThis.localStorage) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
