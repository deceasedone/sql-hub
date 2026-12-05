// Tiny isometric helpers: project 3D points to the SVG plane and build boxes.
//   x runs down-right, y runs down-left, z runs straight up.

export const COS = Math.cos(Math.PI / 6);
export const SIN = Math.sin(Math.PI / 6);

export const r = (n) => Math.round(n * 100) / 100;
const f = (n) => n.toFixed(4);

export const project = (x, y, z = 0) => [(x - y) * COS, (x + y) * SIN - z];

const points = (list) => list.map(([x, y, z]) => project(x, y, z).map(r).join(',')).join(' ');

// A box with its back corner at the origin: w along x, d along y, h up.
// Returns the polygon points of the three faces you can see.
export function prism(w, d, h) {
  return {
    top: points([[0, 0, h], [w, 0, h], [w, d, h], [0, d, h]]),
    left: points([[0, d, 0], [w, d, 0], [w, d, h], [0, d, h]]),
    right: points([[w, 0, 0], [w, d, 0], [w, d, h], [w, 0, h]]),
  };
}

// Transforms that lay flat text onto a face, centred on screen point (x, y).
export const faceMatrix = {
  top: (x, y) => `matrix(${f(COS)} ${f(SIN)} ${f(-COS)} ${f(SIN)} ${r(x)} ${r(y)})`,
  left: (x, y) => `matrix(${f(COS)} ${f(SIN)} 0 1 ${r(x)} ${r(y)})`,
  right: (x, y) => `matrix(${f(COS)} ${f(-SIN)} 0 1 ${r(x)} ${r(y)})`,
};

// A repeating floor grid whose lines follow the two iso axes.
export function gridPattern(id, unit) {
  const w = r(2 * unit * COS);
  const h = r(2 * unit * SIN);
  return `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse">
    <path class="iso-grid-line" d="M0 0L${w} ${h}M0 ${h}L${w} 0"/>
  </pattern>`;
}
