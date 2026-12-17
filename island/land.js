import * as T from "three";

// One continuous mesh at each zoom. Even-numbered vertices are shared exactly.
export function landscape(map) {
  const N = map.height_m.length,
    span = 28,
    scale = map.vertical_scale;
  const levels = [Float32Array.from(map.height_m.flat())];
  const count = (level) => (N - 1) * (1 << level) + 1;
  let active = 0,
    land,
    colors;
  const geometries = [];
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
  });
  async function unpack() {
    const packed = Uint8Array.from(atob(map.detail), (c) => c.charCodeAt(0));
    const stream = new Blob([packed])
      .stream()
      .pipeThrough(new DecompressionStream("gzip"));
    const bytes = new DataView(await new Response(stream).arrayBuffer());
    if (bytes.byteLength !== count(2) ** 2 * 2)
      throw Error("Missing terrain samples");
    for (let k = 1; k <= 2; k++) {
      const n = count(k),
        stride = 1 << (2 - k),
        z = new Float32Array(n * n);
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          z[j * n + i] =
            j % 2 || i % 2
              ? bytes.getInt16(2 * stride * (j * count(2) + i), true) / 4
              : levels[k - 1][(j / 2) * count(k - 1) + i / 2];
        }
      levels.push(z);
    }
  }
  function h(x, z, level = 0) {
    const n = count(level),
      u = (x / span + 0.5) * (n - 1),
      v = (z / span + 0.5) * (n - 1),
      i = Math.floor(u),
      j = Math.floor(v);
    if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return -2;
    const a = u - i,
      b = v - j,
      p = j * n + i,
      m = levels[level];
    return (
      scale *
      (a + b <= 1
        ? m[p] * (1 - a - b) + m[p + 1] * a + m[p + n] * b
        : m[p + n + 1] * (a + b - 1) + m[p + n] * (1 - a) + m[p + 1] * (1 - b))
    );
  }
  function make(level) {
    const n = count(level),
      m = levels[level],
      pts = new Float32Array(n * n * 3);
    const indices = new Uint32Array(6 * (n - 1) ** 2);
    let at = 0;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        pts[3 * k] = span * (i / (n - 1) - 0.5);
        pts[3 * k + 1] = m[k] * scale;
        pts[3 * k + 2] = span * (j / (n - 1) - 0.5);
        if (
          i === n - 1 ||
          j === n - 1 ||
          Math.max(m[k], m[k + 1], m[k + n], m[k + n + 1]) < -40
        )
          continue;
        indices[at++] = k;
        indices[at++] = k + n;
        indices[at++] = k + 1;
        indices[at++] = k + 1;
        indices[at++] = k + n;
        indices[at++] = k + n + 1;
      }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pts, 3));
    geo.setIndex(new T.BufferAttribute(indices.slice(0, at), 1));
    geo.computeVertexNormals();
    geo.setAttribute(
      "color",
      new T.BufferAttribute(new Float32Array(pts.length), 3),
    );
    geometries[level] = geo;
    paint(level);
    return geo;
  }
  function paint(level) {
    const { color, normal } = geometries[level].attributes;
    const c = new T.Color(),
      m = levels[level];
    const bands = [-800, -160, -35, 26, 145, 920, 2100, 3500, 4600];
    for (let k = 0; k < m.length; k++) {
      if (m[k] < -100) {
        color.setXYZ(k, colors[2].r, colors[2].g, colors[2].b);
        continue;
      }
      const height = m[k];
      let hi = 1;
      while (hi < 8 && height > bands[hi]) hi++;
      const lo = hi - 1;
      c.copy(colors[lo]).lerp(
        colors[hi],
        T.MathUtils.smoothstep(height, bands[lo], bands[hi]),
      );
      if (height > 700)
        c.lerp(colors[6], Math.min(0.5, (1 - normal.getY(k)) * 1.12));
      color.setXYZ(k, c.r, c.g, c.b);
    }
    color.needsUpdate = true;
  }
  function attach(group, palette) {
    colors = palette;
    geometries.forEach((g, i) => paint(i));
    land = new T.Mesh(geometries[active] || make(active), material);
    land.castShadow = land.receiveShadow = true;
    group.add(land);
  }
  function select(zoom) {
    const target =
      zoom >= (active === 2 ? 4.1 : 4.6)
        ? 2
        : zoom >= (active >= 1 ? 1.8 : 2.1)
          ? 1
          : 0;
    if (!land || active === target || !levels[target]) return false;
    active = target;
    land.geometry = geometries[active] || make(active);
    return true;
  }
  return {
    h,
    unpack,
    attach,
    select,
    get level() {
      return active;
    },
  };
}
