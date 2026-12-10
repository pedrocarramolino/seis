/**
 * Geometría de las caras del dado, tomada de los dados de la cubierta:
 * cuadrado con esquinas redondeadas (≈16 % del lado) y puntos de ≈18 %.
 * Coordenadas en un lienzo de 100 × 100.
 */

const L = 27; // columna/fila exterior
const C = 50; // centro
const R = 73;

export const PIPS = {
  1: [[C, C]],
  2: [[R, L], [L, R]],
  3: [[R, L], [C, C], [L, R]],
  4: [[L, L], [R, L], [L, R], [R, R]],
  5: [[L, L], [R, L], [C, C], [L, R], [R, R]],
  6: [[L, L], [R, L], [L, C], [R, C], [L, R], [R, R]],
};

export const PIP_RADIUS = 9;
export const CORNER_RADIUS = 16;

const NS = "http://www.w3.org/2000/svg";

/**
 * SVG de una cara del dado.
 * @param {number} n        cara 1–6
 * @param {object} opts     { body, pip, stroke } colores CSS (body puede ser "none")
 */
export function faceSVG(n, { body = "currentColor", pip = "#fff", stroke = null } = {}) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");

  const sw = stroke ? 6 : 0;
  const rect = document.createElementNS(NS, "rect");
  rect.setAttribute("x", sw / 2);
  rect.setAttribute("y", sw / 2);
  rect.setAttribute("width", 100 - sw);
  rect.setAttribute("height", 100 - sw);
  rect.setAttribute("rx", CORNER_RADIUS - sw / 2);
  rect.setAttribute("fill", body);
  if (stroke) {
    rect.setAttribute("stroke", stroke);
    rect.setAttribute("stroke-width", sw);
  }
  svg.appendChild(rect);

  for (const [cx, cy] of PIPS[n]) {
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("cx", cx);
    c.setAttribute("cy", cy);
    c.setAttribute("r", PIP_RADIUS);
    c.setAttribute("fill", pip);
    svg.appendChild(c);
  }
  return svg;
}
