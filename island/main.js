import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import map from "./terrain.json";
import { landscape } from "./land.js";
import initial from "../atlas/weeks.json";

const el = (id) => document.getElementById(id);
const canvas = document.querySelector("canvas"),
  stage = el("stage");
const gl = canvas.getContext("webgl2", {
  antialias: true,
  alpha: false,
  preserveDrawingBuffer: true,
});
if (!gl) {
  el("stats").textContent = "WebGL 2 unavailable. Opening the pixel landscape…";
  location.replace("lake/");
} else boot();

function boot() {
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 140);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = true;
  controls.screenSpacePanning = false;
  controls.maxTargetRadius = 16;
  controls.minZoom = 0.76;
  controls.maxZoom = 9;
  controls.minPolarAngle = 0.13;
  controls.maxPolarAngle = 1.44;
  function reset() {
    camera.position.set(5, 27, 39);
    camera.zoom = 1;
    controls.target.set(0, 0.42, 0);
    camera.updateProjectionMatrix();
    controls.update();
  }
  reset();
  const sun = new T.DirectionalLight(0xffecc9, 2.1);
  sun.position.set(-14, 21, 9);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -16,
    right: 16,
    top: 16,
    bottom: -16,
    near: 0.5,
    far: 65,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.022;
  sun.shadow.bias = -0.00015;
  scene.add(sun, new T.HemisphereLight(0xfffaff, 0x829abb, 1.44));
  const palettes = [
    [
      "16516b",
      "1a8694",
      "58c5b5",
      "efcd8b",
      "a4c65f",
      "658e45",
      "6b806b",
      "697779",
      "fffbec",
      "1e6643",
      "398347",
      "85b447",
      "c4502d",
    ],
    [
      "243659",
      "575783",
      "8d91ad",
      "ffd392",
      "e8a24d",
      "b97c3b",
      "965b52",
      "715870",
      "ffeede",
      "9c3320",
      "e35b1b",
      "efad2d",
      "392e46",
    ],
    [
      "284769",
      "4a90ad",
      "89d7dd",
      "e2f6f7",
      "c3e4ed",
      "96b6c7",
      "8ca9ba",
      "7892a7",
      "ffffff",
      "1f4b65",
      "437383",
      "e3fbff",
      "a33233",
    ],
  ];
  let style = 0,
    demo = false,
    live = initial,
    group;
  const sea = new T.ShaderMaterial({
    uniforms: {
      deep: { value: new T.Color() },
      shoal: { value: new T.Color() },
      time: { value: 0 },
    },
    vertexShader: `varying vec3 pos;
    void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
    fragmentShader: `varying vec3 pos;uniform vec3 deep,shoal;uniform float time;
  float wave(vec2 p){return sin(p.x*3.1+sin(p.y*6.)+time)*cos(p.y*8.-time*.7+sin(p.x*2.));}
  void main(){
    vec2 p=pos.xz;
    float swell=wave(p*.32)+.5*wave(p*.66);
    float d=length(p*vec2(.78,1.14))+.35*swell;
    float t=.1+.75*(1.-smoothstep(6.,17.,d))+.13*cos(p.y*.35+p.x*.18)+swell*.035;
    vec3 c=mix(deep,shoal,clamp(t,.0,1.));
    float spec=wave(p*vec2(1.3,2.4))+.32*wave(p*vec2(1.7,3.8));
    c+=vec3(.54,.91,.85)*smoothstep(1.13,1.28,spec)*(.16+.48*max(0.,cos(p.x*.45+p.y*.26)));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`,
  });
  const ocean = new T.Mesh(new T.PlaneGeometry(200, 200), sea);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.001;
  scene.add(ocean);
  const surface = landscape(map);
  const h = surface.h;
  let grounded = [];
  const geometries = {
    trunk: new T.CylinderGeometry(0.7, 1, 1, 6),
    cone: new T.ConeGeometry(1, 1, 7),
    cube: new T.BoxGeometry(),
    stone: new T.DodecahedronGeometry(1, 0),
    crown: new T.IcosahedronGeometry(1, 0),
  };
  const material = new T.MeshStandardMaterial({
    flatShading: true,
    roughness: 0.92,
  });
  function rebuild() {
    if (group) {
      scene.remove(group);
      group.children.forEach((m) => {
        if (m.isInstancedMesh) m.dispose();
      });
      grounded = [];
    }
    group = new T.Group();
    scene.add(group);
    let seed = 81245;
    function rand() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const colors = palettes[style].map((s) => new T.Color("#" + s));
    sea.uniforms.deep.value.set(["#083549", "#332540", "#183955"][style]);
    sea.uniforms.shoal.value.set(["#178c96", "#886278", "#498fb4"][style]);
    scene.background = colors[0];
    scene.fog = new T.Fog(colors[0], 58, 79);
    surface.attach(group, colors);
    const batches = {};
    function shape(type, color, x, y, z, w, t, d, ry = 0, rz = 0) {
      const node = new T.Object3D();
      node.position.set(x, y, z);
      node.scale.set(w, t, d);
      node.rotation.order = "YXZ";
      node.rotation.set(0, ry, rz);
      node.updateMatrix();
      (batches[type] ??= []).push([node.matrix, color]);
    }
    const wood = 0x6a3924;
    const lots = [];
    for (let week = 0; week < 53; week++) {
      const x = -10.64 + week * 0.41;
      let z = 13;
      while (z > -13 && h(x, z) < 0.012) z -= 0.022;
      if (z <= -13) throw new Error("Missing coast for week " + (week + 1));
      lots.push([x, z]);
    }
    let trees = 0;
    for (const [east, south, scale, yaw, leafy] of map.trees) {
      const x = east / 1000,
        z = south / 1000,
        y = h(x, z);
      if (
        y < 0.03 ||
        y > 0.8 ||
        lots.some(([a, b]) => (x - a) ** 2 + (z - b) ** 2 < 0.24)
      )
        continue;
      if (
        Math.abs(h(x + 0.22, z) - y) > 0.075 ||
        Math.abs(h(x, z + 0.22) - y) > 0.075
      )
        continue;
      const size = scale / 1950,
        angle = yaw / 1000;
      const tone = rand() < 0.48 ? 9 : 10;
      shape(
        "trunk",
        wood,
        x,
        y + 0.14 * size,
        z,
        0.046 * size,
        0.44 * size,
        0.046 * size,
      );
      if (y < 0.32 && leafy) {
        shape(
          "crown",
          colors[11],
          x,
          y + 0.52 * size,
          z,
          0.3 * size,
          0.39 * size,
          0.29 * size,
          angle,
          0.15,
        );
      } else {
        for (let k = 0; k < 3; k++) {
          const w = (0.29 - 0.054 * k) * size;
          shape(
            "cone",
            colors[style === 2 && k > 0 ? 11 : Math.min(tone + (k % 2), 11)],
            x,
            y + size * (0.4 + 0.23 * k),
            z,
            w,
            size * (0.58 - 0.045 * k),
            w,
            angle + k,
          );
        }
      }
      trees++;
    }
    for (let i = 0; i < 500; i++) {
      const x = rand() * 26 - 13,
        z = rand() * 20 - 10,
        y = h(x, z);
      if (
        y < -0.035 ||
        y > 0.065 ||
        lots.some(([a, b]) => (x - a) ** 2 + (z - b) ** 2 < 0.16)
      )
        continue;
      const s = 0.019 + rand() * 0.07;
      shape(
        "stone",
        colors[7],
        x,
        Math.max(0, y),
        z,
        s,
        s * 0.8,
        s * 0.85,
        rand() * 3,
      );
    }
    const weeks = demo
      ? Array.from({ length: 52 }, (_, i) =>
          i % 8 < 5 ? 2 + ((i * 3) % 11) : 0,
        )
      : live.weeks;

    weeks.forEach((n, i) => {
      if (!n || i >= 53) return;
      const [x, z] = lots[i],
        y = Math.max(0.12, h(x, z)) + 0.035;
      const t = 0.28 + 0.035 * Math.min(6, n);
      shape("cube", wood, x, y - 0.14, z, 0.405, 0.3, 0.51);
      shape("cube", 0xffe6ae, x, y + t * 0.5, z, 0.34, t, 0.41);
      for (const side of [-1, 1]) {
        shape(
          "cube",
          colors[12],
          x + side * 0.11,
          y + t + 0.057,
          z,
          0.314,
          0.055,
          0.52,
          0,
          -side * 0.67,
        );
        shape(
          "cube",
          side < 0 || n > 1 ? 0xffad27 : 0x493129,
          x + side * 0.09,
          y + 0.163,
          z + 0.21,
          0.068,
          0.107,
          0.026,
        );
      }
      shape(
        "cube",
        0x633f36,
        x + 0.085,
        y + t + 0.16,
        z - 0.107,
        0.067,
        0.21,
        0.076,
      );
      shape("cube", 0x563325, x, y + 0.095, z + 0.216, 0.077, 0.19, 0.018);
      shape(
        "cube",
        0xffda73,
        x + 0.025,
        y + 0.09,
        z + 0.227,
        0.011,
        0.011,
        0.01,
      );
      shape(
        "cube",
        0xf3cb8b,
        x,
        y + t - 0.01,
        z,
        0.213,
        0.213,
        0.405,
        0,
        Math.PI / 4,
      );
      for (let k = 0; k < 8; k++)
        shape(
          "cube",
          k % 2 ? 0xa86637 : 0xb37749,
          x,
          0.106,
          z + 0.25 + k * 0.065,
          0.19,
          0.032,
          0.061,
        );
      for (const dir of [-1, 1]) {
        shape("cube", wood, x + dir * 0.083, 0.08, z + 0.7, 0.024, 0.2, 0.024);
        shape(
          "cube",
          0x673621,
          x + dir * 0.158,
          y + t / 2,
          z + 0.205,
          0.028,
          t,
          0.024,
        );
        shape(
          "cube",
          0x6a4323,
          x + dir * 0.09,
          y + 0.1,
          z + 0.217,
          0.09,
          0.014,
          0.026,
        );
        shape(
          "cube",
          0xeeab44,
          x + dir * 0.171,
          y + 0.17,
          z + 0.025,
          0.016,
          0.095,
          0.089,
        );
      }
      if (n >= 3)
        shape(
          "cube",
          0xfed56a,
          x,
          y + t - 0.042,
          z + 0.211,
          0.23,
          0.043,
          0.023,
        );
    });
    for (let i = 0; i < 520; i++) {
      const x = rand() * 48 - 24,
        z = rand() * 42 - 21;
      if (h(x, z) < -0.11 && Math.hypot(x, z) < 15)
        shape(
          "cube",
          colors[1],
          x,
          0.016,
          z,
          0.08 + rand() * 0.31,
          0.012,
          0.022,
        );
    }
    for (const [type, items] of Object.entries(batches)) {
      const mesh = new T.InstancedMesh(
        geometries[type],
        material,
        items.length,
      );
      items.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, new T.Color(color));
      });
      if (type !== "cube") {
        const offsets = items.map(
          ([m]) => m.elements[13] - h(m.elements[12], m.elements[14]),
        );
        grounded.push((level) => {
          const v = mesh.instanceMatrix.array;
          for (let k = 0; k < offsets.length; k++)
            v[16 * k + 13] =
              offsets[k] + h(v[16 * k + 12], v[16 * k + 14], level);
          mesh.instanceMatrix.needsUpdate = true;
          mesh.computeBoundingSphere();
        });
        grounded.at(-1)(surface.level);
      }
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    renderer.shadowMap.needsUpdate = true;
    chart(weeks, lots, trees);
    draw();
  }
  let trip = 0,
    selected = -1,
    currentWeeks = [],
    places = [];
  const lead = el("lead").textContent;
  function info(week) {
    const date = new Date(Date.UTC(live.year, 0, 1 + week * 7));
    const d = date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    const n = currentWeeks[week];
    return d + " · " + n + (n === 1 ? " contribution" : " contributions");
  }
  function chart(weeks, lots, trees) {
    currentWeeks = weeks;
    places = lots;
    el("chart").replaceChildren();
    el("year").textContent = demo ? "SIMULATION" : live.year;
    el("stats").textContent =
      weeks.filter((n) => n > 0).length + " cabins  /  " + trees + " trees";
    for (let i = 0; i < 53; i++) {
      const n = weeks[i];
      const b = document.createElement(n ? "button" : "i");
      if (n) {
        b.style.setProperty(
          "--h",
          Math.min(31, 13 + Math.log2(n + 1) * 4) + "px",
        );
        b.setAttribute("aria-label", info(i));
        b.setAttribute("aria-pressed", String(selected === i));
        b.onclick = () => travel(i);
      }
      el("chart").append(b);
    }
    el("visit").style.display = weeks.some(Boolean) ? "flex" : "none";
  }
  function travel(i) {
    const token = ++trip,
      start = performance.now(),
      from = camera.position.clone().sub(controls.target),
      old = controls.target.clone(),
      zoom = camera.zoom;
    selected = i;
    const to =
      i < 0
        ? new T.Vector3(0, 0.42, 0)
        : new T.Vector3(places[i][0], 0.46, places[i][1]);
    const dest = new T.Vector3(i < 0 ? 5 : 13, i < 0 ? 27 : 19, 39);
    el("lead").textContent =
      i < 0 ? lead : "Week " + (i + 1) + " · " + info(i) + ".";
    el("visit").querySelector("span").textContent =
      i < 0 ? "Visit a cabin" : "Back to the island";
    [...el("chart").children].forEach((b, j) => {
      if (b.tagName === "BUTTON")
        b.setAttribute("aria-pressed", String(j === i));
    });
    const duration = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 1
      : 1250;
    function step(now) {
      if (token !== trip) return;
      const u = Math.max(0, Math.min(1, (now - start) / duration)),
        k = u * u * (3 - 2 * u);
      controls.target.lerpVectors(old, to, k);
      camera.position.lerpVectors(from, dest, k).add(controls.target);
      camera.zoom = zoom * Math.pow((i < 0 ? 1 : 7) / zoom, k);
      camera.updateProjectionMatrix();
      controls.update();
      if (u < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  el("visit").onclick = () =>
    travel(selected < 0 ? currentWeeks.findLastIndex((n) => n > 0) : -1);
  controls.addEventListener("start", () => ++trip);
  function draw() {
    if (surface.select(camera.zoom)) {
      for (const pin of grounded) pin(surface.level);
      renderer.shadowMap.needsUpdate = true;
    }
    canvas.dataset.lod = String(surface.level);
    renderer.render(scene, camera);
    el("needle").style.transform =
      "rotate(" + controls.getAzimuthalAngle() + "rad)";
  }
  function size() {
    const w = stage.clientWidth,
      b = stage.clientHeight,
      portrait = w <= 740 || w <= b;
    const half = portrait
      ? Math.max((14.5 * b) / w, 19)
      : Math.max(13.45, (22 * b) / w);
    const wide = (half * w) / b,
      x = portrait ? 0 : -wide * 0.275,
      y = portrait ? half * 0.118 : half * 0.03;
    renderer.setSize(w, b, false);
    Object.assign(camera, {
      top: half,
      bottom: -half,
      left: -wide,
      right: wide,
    });
    camera.setViewOffset(
      w,
      b,
      (w * x) / (2 * wide),
      (-b * y) / (2 * half),
      w,
      b,
    );
    camera.updateProjectionMatrix();
    draw();
  }
  el("reset").onclick = () => travel(-1);
  for (const [id, mul] of [
    ["plus", 1.3],
    ["minus", 1 / 1.3],
  ])
    el(id).onclick = () => {
      ++trip;
      camera.zoom = Math.max(0.76, Math.min(9, camera.zoom * mul));
      camera.updateProjectionMatrix();
      draw();
    };
  el("demo").onclick = (e) => {
    demo = !demo;
    el("demo").setAttribute("aria-pressed", String(demo));
    rebuild();
    travel(-1);
  };
  const buttons = el("styles").querySelectorAll("button");
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        style = i;
        buttons.forEach((c) => c.setAttribute("aria-pressed", String(c === b)));
        rebuild();
      }),
  );
  canvas.onkeydown = (e) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key))
      return;
    e.preventDefault();
    const offset = new T.Spherical().setFromVector3(
      camera.position.clone().sub(controls.target),
    );
    offset.theta +=
      e.key === "ArrowLeft" ? -0.13 : e.key === "ArrowRight" ? 0.13 : 0;
    offset.phi +=
      e.key === "ArrowDown" ? 0.09 : e.key === "ArrowUp" ? -0.09 : 0;
    camera.position.setFromSpherical(offset).add(controls.target);
    controls.update();
    draw();
  };
  controls.addEventListener("change", draw);
  surface
    .unpack()
    .then(draw)
    .catch((error) => console.warn("Detail unavailable", error));
  new ResizeObserver(size).observe(stage);
  size();
  rebuild();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    let last = 0;
    function tick(ms) {
      if (ms - last > 48 && !document.hidden) {
        last = ms;
        sea.uniforms.time.value = ms * 0.0006;
        draw();
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  if (location.protocol === "https:")
    fetch(
      "https://raw.githubusercontent.com/FORCOSS/FORCOSS/main/atlas/weeks.json",
    )
      .then((r) => r.json())
      .then((data) => {
        if (
          Array.isArray(data.weeks) &&
          data.weeks.length <= 53 &&
          data.weeks.every((n) => Number.isSafeInteger(n) && n >= 0)
        ) {
          live = data;
          if (!demo) rebuild();
        }
      })
      .catch(() => {
        el("stats").textContent += " · saved snapshot";
      });
}
