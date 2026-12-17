import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { exportGLB } from './export.js';
import { createCharacter } from './character.js';

const actions = [
  ['idle', '待机', 'M12 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5M6 15v-3a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v3M9 13v8m6-8v8'],
  ['wave', '挥手', 'M9 12 5 6a1.5 1.5 0 0 1 2.5-1.6L11 10 8.2 4a1.5 1.5 0 0 1 2.7-1.2L14 9l-1.5-4a1.5 1.5 0 1 1 2.8-1l3.4 8.7c2.1 5-1 9-5.5 9-3.5 0-5.1-2-6.4-3.6L3 13.3a1.5 1.5 0 0 1 2.2-2L9 15M19 3l2 3M2 18l2 3'],
  ['sway', '摇摆', 'M3 8a11 11 0 0 1 18 0M3 4v4h4m10 0h4V4M12 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4M6 20q6-9 12 0'],
  ['bow', '鞠躬', 'M17 9a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5M4 20l2-8a3 3 0 0 1 4-2l3 2m-3 1 2 6m-6-6 3 7M8 4a11 11 0 0 1 12 2m-4 0h4V2'],
  ['hop', '蹦跳', 'M12 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5M5 6l4 5h6l4-5m-7 5v4l-5 5m5-5 5 5M2 13v4m20-4v4'],
];
const expressions = [
  ['neutral', '自然', 'M11 13v2m10-2v2m-7 4q2 1.5 4 0'],
  ['happy', '开心', 'M8.5 15q2-4 4 0m7 0q2-4 4 0M13 18q3 6 6 0Z'],
  ['wink', '眨眼', 'M11 13v2m12-2-4 1.5 4 1.5M14 19q2.5 3 5-.5'],
  ['surprised', '惊讶', 'M10 12v2.5m12-2.5v2.5M16 17a2 2.5 0 1 0 0 5 2 2.5 0 0 0 0-5'],
  ['sleepy', '困倦', 'M8 14q2.5 3 5 0m6 0q2.5 3 5 0M14.5 20h3'],
];
const angles = { front: 0, side: Math.PI / 2, back: Math.PI };
const state = {
  action: 'idle', expression: 'neutral', paused: false, elapsed: 0, speed: 1, blinkTime: 0,
  view: 'front', autoRotate: false, exporting: false,
};
let toastTimeout;

/** Locate the named control in the static viewer shell. */
function byId(id) {
  return document.getElementById(id);
}

/** Keep transient feedback separate from errors that prevent the scene from loading. */
function notify(message) {
  const toast = byId('toast');
  clearTimeout(toastTimeout);
  toast.textContent = message;
  toast.hidden = false;
  toastTimeout = setTimeout(() => { toast.hidden = true; }, 3200);
}

/** Leave the reference pane available even when WebGL is unavailable. */
function setupReference() {
  const drawer = byId('reference-drawer');
  const image = byId('reference-image');
  image.addEventListener('error', () => {
    image.hidden = true;
    byId('reference-error').hidden = false;
  });
  byId('reference').addEventListener('click', () => {
    if (!image.hasAttribute('src')) image.src = 'reference.jpg';
    drawer.showModal();
  });
  drawer.addEventListener('click', event => {
    if (event.target !== drawer) return;
    const bounds = drawer.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) drawer.close();
  });
}

/** Build the compact action and expression pickers from their model identifiers. */
function createPicker(key, choices) {
  const container = byId(`${key}s`);
  const face = key === 'expression';
  for (const [value, title, path] of choices) {
    const button = document.createElement('button');
    button.dataset[key] = value;
    button.setAttribute('aria-pressed', state[key] === value);
    const cheeks = '<circle cx="16" cy="16" r="13"/><path class="blush" d="M8 18h2m12 0h2"/>';
    const bars = '<span class="motion" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
    button.innerHTML = `<svg class="icon ${face ? 'face' : ''}" viewBox="0 0 ${face ? '32 32' : '24 24'}" aria-hidden="true">${face ? cheeks : ''}<path d="${path}"/></svg>${title}${face ? '' : bars}`;
    button.addEventListener('click', () => {
      state[key] = value;
      for (const option of container.children) option.setAttribute('aria-pressed', option === button);
    });
    container.append(button);
  }
}

/** Display the counts reported by the actual character. */
function setupCharacterPanel(character) {
  createPicker('action', actions);
  createPicker('expression', expressions);
  const stats = character.getStats();
  for (const key of ['meshes', 'bones', 'triangles']) {
    byId(key).textContent = stats[key].toLocaleString('zh-CN');
  }
  const speed = byId('speed');
  speed.addEventListener('change', () => { state.speed = Number(speed.value); });
  const pause = byId('pause');
  pause.disabled = false;
  pause.addEventListener('click', () => {
    state.paused = !state.paused;
    byId('actions').classList.toggle('paused', state.paused);
    pause.querySelector('span').textContent = state.paused ? '播放' : '暂停';
    pause.querySelector('path').setAttribute('d', state.paused ? 'M6 4v16l14-8Z' : 'M6 5h4v14H6zM14 5h4v14h-4z');
  });
}

/** Light the face softly and let the plinth receive the character's shadow. */
function setupStudio(scene) {
  const key = new THREE.DirectionalLight(0xfff7ee, 1.85);
  key.position.set(4, 9, 5);
  key.target.position.y = 2.4;
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -4, right: 4, bottom: -4, top: 4, near: .2, far: 21 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = .012;
  key.shadow.bias = -.0002;
  const fill = new THREE.DirectionalLight(0xe1e7ff, .95);
  fill.position.set(-5, 3, 4);
  scene.add(new THREE.HemisphereLight(0xfffcff, 0xd9d9f5, 1.95), key, key.target, fill);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.12, 2.13, .095, 96), [
    new THREE.MeshBasicMaterial({ color: 0xd4d5ef }),
    new THREE.MeshBasicMaterial({ color: 0xfafaff }),
    new THREE.MeshBasicMaterial({ color: 0xc8c8e6 }),
  ]);
  base.position.y = -.051;
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(2.12, 96),
    new THREE.ShadowMaterial({ color: 0x555280, opacity: .18 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -.002;
  shadow.receiveShadow = true;
  scene.add(base, shadow);
}

/** Preserve the full figure at the default zoom, including narrow portrait layouts. */
function resize(renderer, camera) {
  const { clientWidth: width, clientHeight: height } = byId('stage');
  if (!width || !height) return;
  const aspect = width / height;
  const halfHeight = Math.max(6.25, 4.95 / aspect) / 2;
  camera.left = -halfHeight * aspect;
  camera.right = halfHeight * aspect;
  camera.top = halfHeight;
  camera.bottom = -halfHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height, false);
}

/** Synchronize the orbit controls with the three camera presets and the rotation switch. */
function setupCamera(camera, canvas) {
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.zoomToCursor = true;
  controls.minZoom = .6;
  controls.maxZoom = 3.2;
  controls.minPolarAngle = .21 * Math.PI;
  controls.cursor.set(0, 2.5, 0);
  controls.maxTargetRadius = 2.2;
  controls.maxPolarAngle = Math.PI * .499;
  controls.autoRotateSpeed = 1.25;
  controls.dampingFactor = .1;
  const presets = byId('presets').children;
  const spin = byId('auto-rotate');

  /** Manual orbit no longer corresponds to a fixed preset. */
  function selectView(view, rotate) {
    state.view = view;
    state.autoRotate = controls.autoRotate = rotate;
    spin.setAttribute('aria-checked', rotate);
    for (const button of presets) button.setAttribute('aria-pressed', view === button.dataset.view);
  }

  /** Clear pending inertial movement before snapping to an exact angle. */
  function pointCamera(view, angle = angles[view]) {
    selectView(view, false);
    controls.enableDamping = false;
    controls.update();
    controls.target.set(0, 2.5, 0);
    camera.position.setFromSphericalCoords(9.5, Math.PI / 2 - .075, angle).add(controls.target);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    controls.update();
    controls.enableDamping = true;
  }

  for (const button of presets) button.addEventListener('click', () => pointCamera(button.dataset.view));
  controls.addEventListener('start', () => selectView(null, false));
  spin.disabled = byId('reset').disabled = false;
  spin.addEventListener('click', () => selectView(null, !state.autoRotate));
  byId('reset').addEventListener('click', () => pointCamera('front'));
  pointCamera('front', .045);
  return controls;
}

/** Release the blob URL after the browser has had time to pick up the download. */
function download(blob, filename) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

/** Save just the transparent WebGL layer, excluding the interface and decorative background. */
function capture(canvas) {
  try {
    canvas.toBlob(blob => {
      if (!blob) return notify('截图失败，请重试');
      download(blob, '蓝色大肥鱼.png');
      notify('截图已生成');
    }, 'image/png');
  } catch (error) {
    console.error(error);
    notify('截图失败，请检查浏览器的下载设置');
  }
}

/** Freeze rendering until the exporter has finished reading the neutral bind pose. */
async function exportCharacter(character) {
  if (state.exporting) return;
  const button = byId('export');
  const panel = document.querySelector('.panel');
  panel.inert = button.disabled = state.exporting = true;
  button.querySelector('span').textContent = '导出中…';
  try {
    const binary = await exportGLB(character, expressions.map(([id]) => id));
    download(new Blob([binary], { type: 'model/gltf-binary' }), '蓝色大肥鱼.glb');
    notify('GLB 已生成');
  } catch (error) {
    console.error(error);
    notify('GLB 导出失败，请重试');
  } finally {
    panel.inert = button.disabled = state.exporting = false;
    button.querySelector('span').textContent = '导出 GLB';
  }
}

/** Display a persistent error when rendering cannot continue. */
function fail(error) {
  console.error(error);
  if (window.__whale) window.__whale.ready = false;
  const loading = byId('loading');
  loading.classList.add('error');
  loading.setAttribute('role', 'alert');
  loading.textContent = '角色加载失败，请检查浏览器是否支持 WebGL 2，并刷新页面。';
  loading.hidden = false;
}

/** Initialize the offline viewer and make the rendered scene available for inspection. */
function start() {
  const canvas = byId('view');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  setupStudio(scene);
  const character = createCharacter();
  character.object.traverse(node => { if (node.isMesh) node.receiveShadow = false; });
  scene.add(character.object);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 80);
  const controls = setupCamera(camera, canvas);
  /** The observer and display changes share the same sizing logic. */
  function fit() {
    resize(renderer, camera);
  }
  fit();
  new ResizeObserver(fit).observe(byId('stage'));
  window.addEventListener('resize', fit);
  setupCharacterPanel(character);
  byId('screenshot').disabled = byId('export').disabled = false;
  byId('screenshot').addEventListener('click', () => capture(canvas));
  byId('export').addEventListener('click', () => exportCharacter(character));
  canvas.addEventListener('webglcontextlost', () => notify('图形上下文已丢失，请刷新页面'));
  let last = performance.now();

  /** Keep elapsed motion time fixed during pause, while still applying expressions and the camera. */
  function frame(now) {
    const delta = THREE.MathUtils.clamp((now - last) / 1000, 0, .1);
    last = now;
    try {
      if (!state.exporting) {
        const seconds = state.paused ? 0 : delta;
        state.blinkTime += seconds;
        const motionDelta = seconds * state.speed;
        state.elapsed += motionDelta;
        character.update(motionDelta, state.elapsed, state);
        controls.update(delta);
        renderer.render(scene, camera);
      }
      requestAnimationFrame(frame);
    } catch (error) {
      fail(error);
    }
  }

  window.__whale = { character, renderer, scene, camera, controls, state, ready: true };
  byId('loading').hidden = true;
  frame(last);
}

setupReference();
try {
  start();
} catch (error) {
  fail(error);
}
