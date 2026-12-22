// «Покрутить»: та же модель, с которой снята картинка, но живая. Загружается только по нажатию.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { build, hasModel } from "./models.js";

export { hasModel };

export function openViewer(stage, { id, color, tone, size }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const paper = new THREE.Color(tone);
  scene.background = paper;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = pmrem.fromScene(new RoomEnvironment(), 0.03);
  scene.environment = room.texture;
  scene.environmentIntensity = 0.8;

  const { w, h, d } = size;
  const reach = Math.max(w, h, d);
  const camera = new THREE.PerspectiveCamera(24, 1, reach * 0.05, reach * 30);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, h * 0.48, 0);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minPolarAngle = 0.5;
  controls.maxPolarAngle = Math.PI / 2 - 0.03;
  controls.enableZoom = false;
  controls.autoRotate = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  controls.autoRotateSpeed = 1.6;
  controls.addEventListener("start", () => (controls.autoRotate = false));

  const sun = new THREE.DirectionalLight("#fff6e8", 2.1);
  sun.position.set(-reach * 1.2, reach * 2.4, reach * 1.4);
  sun.castShadow = true;
  const span = reach * 1.6;
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: reach * 0.1, far: reach * 7 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 7;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = reach * 0.0016;
  scene.add(sun);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(reach * 12, 64), new THREE.ShadowMaterial({ opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  floor.receiveShadow = true;
  const hung = id === "kolokol" || id === "polden";
  floor.visible = !hung;
  scene.add(floor);

  let item = null;
  function show(next) {
    if (item) {
      scene.remove(item);
      item.traverse((o) => o.geometry?.dispose());
    }
    item = build(id, next, id === "luna" ? { lit: 0.5 } : id === "kolokol" ? { drop: 60 } : undefined);
    item.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    scene.add(item);
  }
  show(color);

  function fit() {
    const box = stage.getBoundingClientRect();
    renderer.setSize(box.width, box.height, false);
    camera.aspect = box.width / box.height;
    camera.updateProjectionMatrix();
    const need = Math.max(h, Math.max(w, d) / camera.aspect) / 0.62 / (2 * Math.tan(THREE.MathUtils.degToRad(12)));
    const dir = camera.position.lengthSq() ? camera.position.clone().sub(controls.target).normalize() : new THREE.Vector3(-0.32, 0.26, 1).normalize();
    camera.position.copy(controls.target).addScaledVector(dir, need + reach * 0.4);
  }
  camera.position.set(0, 0, 0);
  fit();
  const watch = new ResizeObserver(fit);
  watch.observe(stage);

  stage.append(renderer.domElement);
  renderer.domElement.setAttribute("aria-label", "Товар в 3D, поворачивается пальцем или мышью");
  renderer.domElement.setAttribute("role", "img");
  renderer.domElement.tabIndex = 0;
  renderer.domElement.addEventListener("keydown", (e) => {
    const turn = { ArrowLeft: -0.2, ArrowRight: 0.2 }[e.key];
    if (!turn) return;
    e.preventDefault();
    controls.autoRotate = false;
    camera.position.sub(controls.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).add(controls.target);
  });
  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
  });

  return {
    color: show,
    close() {
      renderer.setAnimationLoop(null);
      watch.disconnect();
      controls.dispose();
      room.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
