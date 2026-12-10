import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FACES,
  available,
  dayKey,
  dayNumber,
  emptyState,
  normalize,
  parseState,
  roll,
  todaysRoll,
  uniformIndex,
} from "../public/js/cycle.js";

const days = (n, start = "2026-01-01") =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(`${start}T12:00:00`);
    d.setDate(d.getDate() + i);
    return dayKey(d);
  });

test("cada ciclo contiene los seis números exactamente una vez", () => {
  let s = emptyState();
  for (const day of days(60)) s = roll(s, day).state;
  // 60 días = 10 ciclos: 9 archivados + el 10.º completo (hoy es su último día)
  assert.equal(s.history.length, 9);
  for (const c of [...s.history, s.cycle]) {
    assert.deepEqual(c.map((r) => r.n).sort(), FACES);
  }
});

test("un solo sorteo por día", () => {
  const first = roll(emptyState(), "2026-03-01");
  const again = roll(first.state, "2026-03-01");
  assert.equal(again.isNew, false);
  assert.equal(again.roll.n, first.roll.n);
  assert.equal(again.state.cycle.length, 1);
});

test("los días sin uso no consumen números", () => {
  let s = roll(emptyState(), "2026-03-01").state;
  s = roll(s, "2026-03-20").state; // 19 días después
  assert.equal(s.cycle.length, 2);
  assert.equal(dayNumber(s, "2026-03-20"), 2);
});

test("el ciclo completo se ve el día del sexto y se reinicia al siguiente", () => {
  let s = emptyState();
  const ds = days(7);
  for (const d of ds.slice(0, 6)) s = roll(s, d).state;
  assert.equal(normalize(s, ds[5]).cycle.length, 6);
  assert.equal(dayNumber(s, ds[5]), 6);

  const next = normalize(s, ds[6]);
  assert.equal(next.cycle.length, 0);
  assert.equal(next.history.length, 1);
  assert.equal(dayNumber(next, ds[6]), 1);
  assert.equal(todaysRoll(next, ds[6]), null);
});

test("solo se eligen números disponibles", () => {
  let s = emptyState();
  for (const d of days(5)) {
    const before = available(s);
    const r = roll(s, d);
    assert.ok(before.includes(r.roll.n));
    s = r.state;
  }
  assert.equal(available(s).length, 1);
});

test("probabilidad uniforme entre los disponibles", () => {
  const counts = new Map();
  const N = 60000;
  for (let i = 0; i < N; i++) {
    const k = uniformIndex(6);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  for (let k = 0; k < 6; k++) {
    assert.ok(Math.abs(counts.get(k) / N - 1 / 6) < 0.01, `índice ${k}`);
  }
  // Con tres disponibles también es uniforme
  let s = emptyState();
  for (const d of days(3)) s = roll(s, d, () => 0).state;
  const tally = new Map();
  for (let i = 0; i < 30000; i++) {
    const n = roll(s, "2026-02-01").roll.n;
    tally.set(n, (tally.get(n) ?? 0) + 1);
  }
  assert.equal(tally.size, 3);
  for (const v of tally.values()) assert.ok(Math.abs(v / 30000 - 1 / 3) < 0.015);
});

test("datos corruptos o manipulados empiezan de cero", () => {
  assert.deepEqual(parseState("no es json"), emptyState());
  assert.deepEqual(
    parseState(JSON.stringify({ version: 1, cycle: [{ n: 2, date: "2026-01-01" }, { n: 2, date: "2026-01-02" }], history: [] })),
    emptyState()
  );
  const ok = { version: 1, cycle: [{ n: 4, date: "2026-01-01" }], history: [] };
  assert.deepEqual(parseState(JSON.stringify(ok)), ok);
});

test("dayKey usa la fecha local", () => {
  assert.equal(dayKey(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
  assert.equal(dayKey(new Date(2026, 0, 6, 0, 0)), "2026-01-06");
});
