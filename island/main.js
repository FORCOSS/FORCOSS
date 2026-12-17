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
    camera = new T.OrthographicCamera(-1, 1, 1, -1, -320, 420);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = true;
  controls.screenSpacePanning = false;
  controls.maxTargetRadius = 16;
  controls.minZoom = 0.76;
  controls.maxZoom = 9;
  controls.minPolarAngle = 0.13;
  controls.maxPolarAngle = 1.30;
  function reset() {
    camera.position.set(5, 27, 39);
    camera.zoom = 1;
    controls.target.set(0, 0.42, 0);
    camera.updateProjectionMatrix();
    controls.update();
  }
  reset();
  const sun = new T.DirectionalLight(0xffecc9, 2.2);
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
  const hemi = new T.HemisphereLight(0xfffaff, 0x7c98b8, 1.45);
  scene.add(sun, hemi);
  const lights = [
    {
      sunColor: 0xffecc9,
      sunInt: 2.2,
      sunPos: [-14, 21, 9],
      hemiSky: 0xfffaff,
      hemiGnd: 0x7c98b8,
      hemiInt: 1.45,
    },
    {
      sunColor: 0xff9a52,
      sunInt: 2.35,
      sunPos: [-20, 10, 12],
      hemiSky: 0xffb48a,
      hemiGnd: 0x3a2d4c,
      hemiInt: 1.05,
    },
    {
      sunColor: 0xdff3ff,
      sunInt: 1.95,
      sunPos: [-12, 16, 12],
      hemiSky: 0xd4ecff,
      hemiGnd: 0x526b8a,
      hemiInt: 1.35,
    },
  ];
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
    group,
    cabins = [],
    smokeData = [],
    smokeMesh = null;
  const mapSize = map.height_m.length;
  const depthBytes = new Uint8Array(mapSize * mapSize);
  for (let j = 0; j < mapSize; j++) {
    const row = map.height_m[j];
    for (let i = 0; i < mapSize; i++) {
      const norm = Math.max(0, Math.min(1, (row[i] + 350) / 400));
      depthBytes[j * mapSize + i] = Math.round(norm * 255);
    }
  }
  const depthMap = new T.DataTexture(
    depthBytes,
    mapSize,
    mapSize,
    T.RedFormat,
    T.UnsignedByteType,
  );
  depthMap.minFilter = T.LinearFilter;
  depthMap.magFilter = T.LinearFilter;
  depthMap.wrapS = T.ClampToEdgeWrapping;
  depthMap.wrapT = T.ClampToEdgeWrapping;
  depthMap.unpackAlignment = 1;
  depthMap.needsUpdate = true;

  const sea = new T.ShaderMaterial({
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
    uniforms: {
      deep: { value: new T.Color() },
      shoal: { value: new T.Color() },
      foam: { value: new T.Color() },
      horizon: { value: new T.Color() },
      time: { value: 0 },
      depthMap: { value: depthMap },
    },
    vertexShader: `varying vec3 pos;
    varying float vDepth;
    void main(){
      pos=(modelMatrix*vec4(position,1.)).xyz;
      vec4 mvPos=viewMatrix*vec4(pos,1.);
      vDepth=-mvPos.z;
      gl_Position=projectionMatrix*mvPos;
    }`,
    fragmentShader: `varying vec3 pos;
    varying float vDepth;
    uniform vec3 deep,shoal,foam,horizon;
    uniform float time;
    uniform sampler2D depthMap;
    float ring6(vec2 uv,float rad){
      float r=rad/28.0;
      float r866=r*0.8660254;
      float r5=r*0.5;
      return (
        texture2D(depthMap,uv+vec2(r,0.0)).r+
        texture2D(depthMap,uv-vec2(r,0.0)).r+
        texture2D(depthMap,uv+vec2(r5,r866)).r+
        texture2D(depthMap,uv+vec2(-r5,r866)).r+
        texture2D(depthMap,uv+vec2(r5,-r866)).r+
        texture2D(depthMap,uv+vec2(-r5,-r866)).r
      )/6.0;
    }
    void main(){
      vec2 p=pos.xz;
      vec2 uv=(p/28.0+0.5)*(192.0/193.0)+0.5/193.0;
      float inIsland=1.0-smoothstep(0.0,3.2,length(max(abs(p)-vec2(13.6),0.0)));
      float h0=texture2D(depthMap,uv).r;
      float nearShore=ring6(uv,0.34);
      float midShore=ring6(uv,1.15);
      float farShore=ring6(uv,2.55);
      vec2 warp=vec2(sin(p.y*0.17+time*0.55),cos(p.x*0.19-time*0.48))*1.35;
      vec2 wp=p+warp;
      float w1=sin(dot(wp,vec2(0.24,0.16))+time*0.85);
      float w2=sin(dot(wp,vec2(-0.18,0.29))-time*0.68);
      float w3=sin(dot(p,vec2(0.11,-0.22))+time*0.52);
      float swell=(w1+0.7*w2+0.5*w3)/2.2;
      float shoalAmt=clamp((h0*0.22+nearShore*0.36+midShore*0.54+farShore*0.46)*inIsland+swell*0.022*inIsland,0.0,1.0);
      vec3 c=mix(deep,shoal,smoothstep(0.02,0.82,shoalAmt));
      float coastProx=(h0*0.38+nearShore*0.62)*inIsland;
      float tide=0.055*sin(wp.x*0.85-wp.y*0.62-time*1.55)+0.03*cos(p.x*0.52+p.y*0.95+time*1.1);
      float outerRibbon=smoothstep(0.10,0.42,coastProx+tide*0.5)*(1.0-smoothstep(0.46,0.78,coastProx));
      float surfEdge=smoothstep(0.28,0.74,coastProx+tide);
      float foamAmt=clamp(surfEdge*0.52+outerRibbon*0.24,0.0,0.68)*inIsland;
      c=mix(c,foam,foamAmt);
      float waveAtten=1.0-smoothstep(18.0,65.0,length(p));
      float sheen1=0.5+0.5*sin(wp.x*0.42+wp.y*0.27+time*0.95);
      float sheen2=0.5+0.5*sin(-wp.x*0.31+wp.y*0.47-time*0.78);
      float oceanSheen=(sheen1*sheen2)*0.075*waveAtten;
      float broadSwell=max(0.0,swell)*0.045*waveAtten;
      c+=mix(shoal,foam,0.35)*(oceanSheen+broadSwell);
      float farFog=smoothstep(52.0,118.0,vDepth);
      float edgeFog=smoothstep(90.0,260.0,length(p));
      c=mix(c,horizon,max(farFog,edgeFog));
      gl_FragColor=vec4(c,1.0);
      #include <colorspace_fragment>
    }`,
  });
  const ocean = new T.Mesh(new T.PlaneGeometry(1600, 1600), sea);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.005;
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
  const glowMaterial = new T.MeshStandardMaterial({
    flatShading: true,
    roughness: 0.4,
    emissive: 0xffb347,
    emissiveIntensity: 0.45,
  });
  const smokeMaterial = new T.MeshStandardMaterial({
    flatShading: true,
    roughness: 1,
    transparent: true,
    opacity: 0.68,
  });
  const smokeDummy = new T.Object3D();
  function updateSmoke(t) {
    if (!smokeMesh || !smokeData.length) return;
    for (let k = 0; k < smokeData.length; k++) {
      const p = smokeData[k];
      const u = (p.phase + t * 0.28) % 1;
      const s = p.scale * Math.sin(u * Math.PI) * (0.72 + 0.55 * u);
      smokeDummy.position.set(
        p.x + Math.sin(u * 6.283 + p.phase * 6.283) * 0.025 + u * 0.045,
        p.y + u * 0.34,
        p.z + Math.cos(u * 4.712 + p.phase * 6.283) * 0.015,
      );
      smokeDummy.scale.set(s, s * 0.85, s);
      smokeDummy.rotation.set(u * 0.4, u * 0.8, 0);
      smokeDummy.updateMatrix();
      smokeMesh.setMatrixAt(k, smokeDummy.matrix);
    }
    smokeMesh.instanceMatrix.needsUpdate = true;
  }
  function rebuild() {
    if (group) {
      scene.remove(group);
      group.children.forEach((m) => {
        if (m.isInstancedMesh) m.dispose();
      });
      grounded = [];
    }
    cabins = [];
    smokeData = [];
    smokeMesh = null;
    el("cabinTip").hidden = true;
    canvas.style.cursor = "";
    group = new T.Group();
    scene.add(group);
    let seed = 81245;
    function rand() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const colors = palettes[style].map((s) => new T.Color("#" + s));
    const lit = lights[style];
    sun.color.setHex(lit.sunColor);
    sun.intensity = lit.sunInt;
    sun.position.set(...lit.sunPos);
    sun.shadow.camera.updateMatrixWorld();
    hemi.color.setHex(lit.hemiSky);
    hemi.groundColor.setHex(lit.hemiGnd);
    hemi.intensity = lit.hemiInt;
    glowMaterial.emissiveIntensity = [0.45, 1.25, 0.85][style];
    sea.uniforms.deep.value.set(["#083549", "#332540", "#183955"][style]);
    sea.uniforms.shoal.value.set(["#1ea6ae", "#8e667e", "#4e9ec0"][style]);
    sea.uniforms.foam.value.set(["#e3fbf5", "#ffd9ba", "#ecfcff"][style]);
    sea.uniforms.horizon.value.copy(colors[0]);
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
      cabins.push({
        week: i,
        x,
        y: y + t * 0.5 + (n >= 30 ? 0.12 : 0.02),
        z: z + 0.05,
        r: n >= 30 ? 0.52 : 0.44,
      });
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
          side < 0 || n > 1 ? "glow" : "cube",
          side < 0 || n > 1 ? 0xffc65c : 0x493129,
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
      const pierLen = n >= 15 ? 14 : 8;
      for (let k = 0; k < pierLen; k++)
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
          "glow",
          0xffbe52,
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
          "glow",
          0xffe07d,
          x,
          y + t - 0.042,
          z + 0.211,
          0.23,
          0.043,
          0.023,
        );
      if (n >= 8) {
        const smokeTone = style === 1 ? 0xd9c2b8 : style === 2 ? 0xe4eff5 : 0xdde5e3;
        for (let k = 0; k < 3; k++) {
          smokeData.push({
            x: x + 0.085,
            y: y + t + 0.28,
            z: z - 0.107,
            phase: 0.2 + k * 0.31,
            scale: 0.048 + k * 0.008,
          });
          shape("smoke", smokeTone, x + 0.085, y + t + 0.28, z - 0.107, 0.05, 0.05, 0.05);
        }
      }
      if (n >= 15) {
        shape("cube", wood, x - 0.083, 0.08, z + 1.09, 0.024, 0.2, 0.024);
        shape("cube", wood, x + 0.088, 0.145, z + 1.09, 0.026, 0.33, 0.026);
        shape("cube", 0x3b2c2a, x + 0.088, 0.345, z + 1.09, 0.064, 0.018, 0.064);
        shape("glow", 0xffd578, x + 0.088, 0.315, z + 1.09, 0.046, 0.052, 0.046);
        const bx = x - 0.16,
          bz = z + 1.22;
        shape("cube", 0x7c4427, bx, 0.012, bz, 0.11, 0.036, 0.24, 0.42);
        shape("cube", 0x542c1a, bx, 0.025, bz, 0.082, 0.02, 0.18, 0.42);
        shape("cube", 0xb87a4a, bx, 0.032, bz, 0.092, 0.014, 0.032, 0.42);
        shape("cube", 0x935332, bx + 0.042, 0.015, bz + 0.095, 0.065, 0.032, 0.065, 0.42 + Math.PI / 4);
      }
      if (n >= 30) {
        shape("cube", 0xffe6ae, x, y + t + 0.14, z + 0.04, 0.20, 0.18, 0.24);
        shape("cube", 0xf3cb8b, x, y + t + 0.225, z + 0.04, 0.128, 0.128, 0.235, 0, Math.PI / 4);
        for (const side of [-1, 1]) {
          shape(
            "cube",
            colors[12],
            x + side * 0.065,
            y + t + 0.265,
            z + 0.04,
            0.195,
            0.038,
            0.30,
            0,
            -side * 0.67,
          );
          shape("cube", 0x673621, x + side * 0.094, y + t + 0.14, z + 0.155, 0.018, 0.18, 0.018);
          shape("glow", 0xffca63, x + side * 0.102, y + t + 0.155, z + 0.04, 0.016, 0.072, 0.092);
        }
        shape("glow", 0xffd578, x, y + t + 0.155, z + 0.162, 0.084, 0.082, 0.018);
        shape("cube", 0x563325, x, y + t + 0.315, z + 0.10, 0.042, 0.06, 0.042);
        shape("glow", 0xffe799, x, y + t + 0.362, z + 0.10, 0.064, 0.062, 0.064);
        shape("cube", 0x3b2c2a, x, y + t + 0.398, z + 0.10, 0.088, 0.02, 0.088);
      }
    });
    for (const [type, items] of Object.entries(batches)) {
      const mesh = new T.InstancedMesh(
        geometries[type === "glow" || type === "smoke" ? "cube" : type],
        type === "glow"
          ? glowMaterial
          : type === "smoke"
            ? smokeMaterial
            : material,
        items.length,
      );
      items.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, new T.Color(color));
      });
      if (type !== "cube" && type !== "glow" && type !== "smoke") {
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
      if (type === "smoke") {
        mesh.castShadow = mesh.receiveShadow = false;
        smokeMesh = mesh;
      } else if (type === "glow") {
        mesh.castShadow = mesh.receiveShadow = false;
      } else {
        mesh.castShadow = mesh.receiveShadow = true;
      }
      group.add(mesh);
    }
    updateSmoke(sea.uniforms.time.value);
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
    const year = live.year,
      endYear = Date.UTC(year, 11, 31),
      s = new Date(Date.UTC(year, 0, 1 + week * 7)),
      e = new Date(Math.min(endYear, Date.UTC(year, 0, 1 + week * 7 + 6))),
      fmt = (dt) =>
        dt.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          timeZone: "UTC",
        });
    const range =
      s.getUTCMonth() === e.getUTCMonth()
        ? s.getUTCDate() === e.getUTCDate()
          ? fmt(s)
          : fmt(s) + "–" + e.getUTCDate()
        : fmt(s) + "–" + fmt(e);
    const n = currentWeeks[week];
    return range + " · " + n + (n === 1 ? " contribution" : " contributions");
  }
  function syncSelectionUI() {
    const active = selected >= 0 && currentWeeks[selected] > 0;
    if (selected >= 0 && !active) selected = -1;
    el("lead").textContent =
      selected < 0 ? lead : "Week " + (selected + 1) + " · " + info(selected) + ".";
    el("visit").querySelector("span").textContent =
      selected < 0 ? "Visit a cabin" : "Back to the island";
    el("cabinNav").hidden = selected < 0;
    [...el("chart").children].forEach((b, j) => {
      if (b.tagName === "BUTTON")
        b.setAttribute("aria-pressed", String(j === selected));
    });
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
    syncSelectionUI();
  }
  function travel(i) {
    const token = ++trip,
      start = performance.now(),
      from = camera.position.clone().sub(controls.target),
      old = controls.target.clone(),
      zoom = camera.zoom;
    selected = i;
    el("cabinTip").hidden = true;
    const to =
      i < 0
        ? new T.Vector3(0, 0.42, 0)
        : new T.Vector3(places[i][0], 0.46, places[i][1]);
    const dest = new T.Vector3(i < 0 ? 5 : 13, i < 0 ? 27 : 19, 39);
    syncSelectionUI();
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
  function stepCabin(delta) {
    const active = [];
    for (let w = 0; w < 53; w++) if (currentWeeks[w] > 0) active.push(w);
    if (!active.length) return;
    const pos = active.indexOf(selected);
    const nextIdx =
      pos < 0
        ? delta > 0
          ? 0
          : active.length - 1
        : (pos + delta + active.length) % active.length;
    travel(active[nextIdx]);
  }
  el("prevCabin").onclick = () => stepCabin(-1);
  el("nextCabin").onclick = () => stepCabin(1);
  el("visit").onclick = () =>
    travel(selected < 0 ? currentWeeks.findLastIndex((n) => n > 0) : -1);
  const raycaster = new T.Raycaster(),
    pointer = new T.Vector2(),
    hitPt = new T.Vector3(),
    tmpVec = new T.Vector3();
  function pickCabin(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    let best = null,
      bestScore = Infinity;
    for (const c of cabins) {
      hitPt.set(c.x, c.y, c.z);
      const d2 = raycaster.ray.distanceSqToPoint(hitPt);
      if (d2 < c.r * c.r) {
        const along = tmpVec
          .copy(hitPt)
          .sub(raycaster.ray.origin)
          .dot(raycaster.ray.direction);
        const score = along * 0.25 + Math.sqrt(d2);
        if (score < bestScore) {
          bestScore = score;
          best = c;
        }
      }
    }
    return best;
  }
  let downX = 0,
    downY = 0,
    isDown = false;
  const tip = el("cabinTip");
  canvas.addEventListener("pointerdown", (e) => {
    isDown = true;
    downX = e.clientX;
    downY = e.clientY;
    tip.hidden = true;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (isDown) {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) >= 5) {
        tip.hidden = true;
        canvas.style.cursor = "";
      }
      return;
    }
    if (e.pointerType !== "mouse") return;
    const hit = pickCabin(e.clientX, e.clientY);
    if (hit) {
      canvas.style.cursor = "pointer";
      tip.textContent = "Week " + (hit.week + 1) + " · " + info(hit.week);
      tip.hidden = false;
      const rect = stage.getBoundingClientRect();
      const pad = Math.min(rect.width * 0.45, Math.max(84, tip.offsetWidth / 2 + 12));
      const tx = Math.max(pad, Math.min(rect.width - pad, e.clientX - rect.left));
      const ty = Math.max(44, e.clientY - rect.top);
      tip.style.left = tx + "px";
      tip.style.top = ty + "px";
    } else {
      canvas.style.cursor = "";
      tip.hidden = true;
    }
  });
  canvas.addEventListener("pointerup", (e) => {
    if (isDown && Math.hypot(e.clientX - downX, e.clientY - downY) < 5) {
      const hit = pickCabin(e.clientX, e.clientY);
      if (hit) travel(hit.week);
    }
    isDown = false;
  });
  for (const ev of ["pointerleave", "pointercancel"])
    canvas.addEventListener(ev, () => {
      isDown = false;
      canvas.style.cursor = "";
      tip.hidden = true;
    });
  const labBtn = el("labBtn"),
    labMenu = el("labMenu");
  if (labBtn && labMenu) {
    const closeLab = () => {
      labMenu.hidden = true;
      labBtn.setAttribute("aria-expanded", "false");
    };
    labBtn.onclick = (e) => {
      e.stopPropagation();
      const open = labMenu.hidden;
      labMenu.hidden = !open;
      labBtn.setAttribute("aria-expanded", String(open));
    };
    document.addEventListener("click", (e) => {
      if (!labMenu.hidden && !labMenu.contains(e.target) && e.target !== labBtn)
        closeLab();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !labMenu.hidden) {
        closeLab();
        labBtn.focus();
      }
    });
  }
  const mainEl = document.querySelector("main");
  controls.addEventListener("start", () => ++trip);
  function draw() {
    if (surface.select(camera.zoom)) {
      for (const pin of grounded) pin(surface.level);
      renderer.shadowMap.needsUpdate = true;
    }
    canvas.dataset.lod = String(surface.level);
    renderer.render(scene, camera);
    if (mainEl && mainEl.classList.contains("loading"))
      mainEl.classList.remove("loading");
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
        updateSmoke(sea.uniforms.time.value);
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
