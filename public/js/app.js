import {
  FACES,
  dayKey,
  dayNumber,
  loadState,
  normalize,
  roll,
  saveState,
  todaysRoll,
} from "./cycle.js";
import { faceSVG } from "./dice.js";

/* ---------- Referencias ---------- */

const $ = (sel) => document.querySelector(sel);
const dieBtn = $(".die");
const toss = $(".die__toss");
const cube = $(".die__cube");
const resultEl = $(".message__result");
const routineEl = $(".message__routine");
const focusEl = $(".message__focus");
const noteEl = $(".message__note");
const dayEl = $(".day");
const cycleEl = $(".cycle");
const drawer = $(".drawer");

// Rutinas del libro: se llaman por su número; la descripción indica su foco
const ROUTINES = [
  { name: "Rutina 1", focus: "Centro de la nota · Respiración" },
  { name: "Rutina 2", focus: "Doble picado · Estilo orquestal" },
  { name: "Rutina 3", focus: "Flexibilidad en el grave · Estilo barroco" },
  { name: "Rutina 4", focus: "Lenguaje jazz · Dedos y labios" },
  { name: "Rutina 5", focus: "Frase larga · Estilo romántico" },
  { name: "Rutina 6", focus: "Resistencia · Fanfarria" },
];
const TEXT = {
  idle: "Pulsa el dado para probar tu suerte",
  result: (n) => `Tu número de hoy es el <em>${n}</em>`,
  already: "Ya tienes tu número de hoy.\nMañana te espera otro.",
};

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- Dado 3D ---------- */

// Caras opuestas suman 7. Cada cara: transformación de colocación,
// normal en el espacio del cubo y giro del cubo que la deja de frente.
const FACE_GEOMETRY = {
  1: { place: "rotateY(0deg)", normal: [0, 0, 1], show: { x: 0, y: 0 } },
  6: { place: "rotateY(180deg)", normal: [0, 0, -1], show: { x: 0, y: 180 } },
  3: { place: "rotateY(90deg)", normal: [1, 0, 0], show: { x: 0, y: -90 } },
  4: { place: "rotateY(-90deg)", normal: [-1, 0, 0], show: { x: 0, y: 90 } },
  2: { place: "rotateX(90deg)", normal: [0, -1, 0], show: { x: -90, y: 0 } },
  5: { place: "rotateX(-90deg)", normal: [0, 1, 0], show: { x: 90, y: 0 } },
};

const faces = [];
let pose = { x: 0, y: 0 };

function buildCube() {
  // Núcleo: tres planos interiores que rellenan las aristas redondeadas
  for (const t of ["none", "rotateY(90deg)", "rotateX(90deg)"]) {
    const core = document.createElement("span");
    core.className = "die__core";
    core.style.transform = t;
    cube.appendChild(core);
  }
  for (const n of FACES) {
    const face = document.createElement("span");
    face.className = "die__face";
    face.style.transform = `${FACE_GEOMETRY[n].place} translateZ(calc(var(--die-fit) / 2))`;
    face.appendChild(faceSVG(n, { body: "none", pip: "#fff" }));
    faces.push({ el: face, normal: FACE_GEOMETRY[n].normal });
    cube.appendChild(face);
  }
}

const cubeTransform = ({ x, y }) => `rotateX(${x}deg) rotateY(${y}deg)`;

function setPose(p) {
  pose = p;
  cube.style.transform = cubeTransform(p);
  shade();
}

/** Oscurece cada cara según lo que se aleja de la vista. De frente: 0. */
function shade() {
  const m = new DOMMatrixReadOnly(getComputedStyle(cube).transform);
  for (const { el, normal } of faces) {
    const z = m.transformPoint(new DOMPoint(...normal, 0)).z;
    el.style.setProperty("--shade", ((1 - Math.max(0, z)) * 0.42).toFixed(3));
  }
}

/** Ángulo destino ≥ desde + vueltas, equivalente a `base` módulo 360. */
function spinTo(from, base, turns) {
  const min = from + turns * 360;
  return base + Math.ceil((min - base) / 360) * 360;
}

function throwDie(n) {
  const show = FACE_GEOMETRY[n].show;

  if (reduceMotion.matches) {
    setPose(show);
    return Promise.resolve();
  }

  const duration = 1350;
  const target = {
    x: spinTo(pose.x, show.x, 2),
    y: spinTo(pose.y, show.y, 1 + Math.random()),
  };

  const spin = cube.animate(
    [{ transform: cubeTransform(pose) }, { transform: cubeTransform(target) }],
    { duration, easing: "cubic-bezier(0.18, 0.62, 0.22, 1)", fill: "forwards" }
  );

  // Lanzamiento: sube, cae y rebota suavemente sobre la mesa
  toss.animate(
    [
      { transform: "translateY(0) scale(1)", easing: "cubic-bezier(0.2, 0.8, 0.4, 1)" },
      { transform: "translateY(-24%) scale(1.06)", offset: 0.28, easing: "cubic-bezier(0.6, 0, 0.9, 0.5)" },
      { transform: "translateY(0) scale(1)", offset: 0.58, easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
      { transform: "translateY(-6%) scale(1.02)", offset: 0.72, easing: "cubic-bezier(0.6, 0, 0.9, 0.5)" },
      { transform: "translateY(0) scale(1)", offset: 0.84, easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
      { transform: "translateY(-2%) scale(1)", offset: 0.92 },
      { transform: "translateY(0) scale(1)" },
    ],
    { duration }
  );

  let raf = requestAnimationFrame(function tick() {
    shade();
    raf = requestAnimationFrame(tick);
  });

  return spin.finished.then(() => {
    cancelAnimationFrame(raf);
    // Normaliza el ángulo para que no crezca sin límite
    setPose({ x: ((target.x % 360) + 360) % 360, y: ((target.y % 360) + 360) % 360 });
    spin.cancel();
  });
}

/* ---------- Progreso del ciclo ---------- */

const items = new Map();

function buildCycle() {
  for (const n of FACES) {
    const li = document.createElement("li");
    li.className = "cycle__item";
    const icon = document.createElement("span");
    icon.className = "cycle__icon";
    const label = document.createElement("span");
    label.className = "cycle__label";
    const name = document.createElement("span");
    name.className = "cycle__name";
    name.textContent = ROUTINES[n - 1].name;
    const focus = document.createElement("span");
    focus.className = "cycle__focus";
    focus.textContent = ROUTINES[n - 1].focus.replace(" · ", "\n");
    label.append(name, focus);
    const sr = document.createElement("span");
    sr.className = "visually-hidden";
    li.append(icon, label, sr);
    cycleEl.appendChild(li);
    items.set(n, { li, icon, sr, status: null });
  }
}

function renderCycle(state, today, animateNew = false) {
  const drawn = new Map(state.cycle.map((r) => [r.n, r]));
  for (const [n, item] of items) {
    const r = drawn.get(n);
    const status = !r ? "pending" : r.date === today ? "today" : "done";
    if (status === item.status) continue;

    const look = {
      pending: { body: "none", pip: "#000", stroke: "#000" },
      done: { body: "#000", pip: "#fff" },
      today: { body: "#fff", pip: "#000" },
    }[status];
    item.icon.replaceChildren(faceSVG(n, look));
    item.li.className = `cycle__item is-${status}`;
    item.sr.textContent = status === "pending" ? ": pendiente" : ": ya ha salido";

    if (animateNew && status === "today") {
      void item.li.offsetWidth;
      item.li.classList.add("is-new");
    }
    item.status = status;
  }
}

/* ---------- Panel de rutinas ---------- */

function setDrawer(open, animate = true) {
  if (drawer.classList.contains("is-open") === open) return;
  if (!animate) drawer.classList.add("no-anim");
  drawer.classList.toggle("is-open", open);
  drawer.inert = !open;
  if (!animate) {
    void drawer.offsetWidth;
    drawer.classList.remove("no-anim");
  }
}

/* ---------- Mensajes ---------- */

function enter(el) {
  el.classList.remove("is-entering");
  void el.offsetWidth;
  el.classList.add("is-entering");
}

function renderMessage(state, today, mode) {
  const r = todaysRoll(state, today);
  if (!r) {
    resultEl.hidden = true;
    routineEl.hidden = true;
    focusEl.hidden = true;
    noteEl.textContent = TEXT.idle;
  } else {
    resultEl.hidden = false;
    resultEl.innerHTML = TEXT.result(r.n);
    routineEl.hidden = false;
    routineEl.textContent = ROUTINES[r.n - 1].name;
    focusEl.hidden = false;
    focusEl.textContent = ROUTINES[r.n - 1].focus;
    noteEl.textContent = mode === "fresh" ? "" : TEXT.already;
    noteEl.hidden = mode === "fresh";
  }
  if (!r) noteEl.hidden = false;
  if (mode !== "silent") {
    enter(resultEl);
    enter(routineEl);
    enter(focusEl);
    enter(noteEl);
  }
  dayEl.textContent = `Día ${dayNumber(state, today)} de ${FACES.length}`;
  dieBtn.setAttribute(
    "aria-label",
    r ? `Dado: hoy ha salido el ${r.n}, ${ROUTINES[r.n - 1].name}: ${ROUTINES[r.n - 1].focus}` : "Lanzar el dado"
  );
}

/* ---------- Ciclo de vida ---------- */

let state = loadState();
let currentDay = dayKey();
let rolling = false;

function refresh({ mode = "silent" } = {}) {
  currentDay = dayKey();
  const next = normalize(state, currentDay);
  if (next !== state) {
    state = next;
    saveState(state);
  }
  const r = todaysRoll(state, currentDay);
  if (!rolling) setPose(FACE_GEOMETRY[r ? r.n : 1].show);
  renderCycle(state, currentDay);
  renderMessage(state, currentDay, mode);
  if (!rolling) setDrawer(Boolean(r), mode !== "initial");
}

async function onDieClick() {
  if (rolling) return;

  // Recalcula el día por si la app lleva abierta desde ayer
  if (dayKey() !== currentDay) refresh();

  const result = roll(state, currentDay);
  if (!result.isNew) {
    dieBtn.classList.remove("is-nudge");
    void dieBtn.offsetWidth;
    dieBtn.classList.add("is-nudge");
    renderMessage(state, currentDay, "again");
    return;
  }

  state = result.state;
  saveState(state); // se guarda antes de animar: recargar no permite repetir

  rolling = true;
  noteEl.classList.remove("is-entering");
  noteEl.style.opacity = "0";
  await throwDie(result.roll.n);
  noteEl.style.opacity = "";
  rolling = false;

  renderCycle(state, currentDay, true);
  renderMessage(state, currentDay, "fresh");
  navigator.vibrate?.(12);
  setTimeout(() => setDrawer(true), 450);
}

function scheduleMidnight() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  setTimeout(() => {
    refresh({ mode: "entering" });
    scheduleMidnight();
  }, next - now);
}

function onWake() {
  if (document.visibilityState === "visible" && dayKey() !== currentDay) {
    refresh({ mode: "entering" });
  }
}

// Otras pestañas abiertas: mantener el mismo estado
addEventListener("storage", (e) => {
  if (e.key === null || e.key === "seis:v1") {
    state = loadState();
    refresh();
  }
});

// Pantalla fija: sin desplazamiento, rebote ni zoom al deslizar o pellizcar (iOS)
document.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
document.addEventListener("gesturestart", (e) => e.preventDefault());

buildCube();
buildCycle();
refresh({ mode: "initial" });
dieBtn.disabled = false;
dieBtn.addEventListener("click", onDieClick);
document.addEventListener("visibilitychange", onWake);
addEventListener("focus", onWake);
addEventListener("pageshow", onWake);
scheduleMidnight();
