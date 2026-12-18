import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const LIGHT_THEMES = {
  warm: [0xffd27d, 0xfff1c9, 0xffaa44, 0xff8c42],
  rainbow: [0xff4d6d, 0xffbe0b, 0x38e54d, 0x3a86ff, 0xc77dff],
  aurora: [0x5ef2d6, 0x70d6ff, 0xb892ff, 0xe8f7ff],
  candle: [0xffb74d, 0xff9800, 0xffe0b2, 0xffcc80],
};

const GIFT_PALETTES = [
  { box: 0xb71c2b, ribbon: 0xf7c96b, name: 'Kado Merah Beludru' },
  { box: 0x136f47, ribbon: 0xf8ebd2, name: 'Kado Zamrud Damai' },
  { box: 0x1e3f8a, ribbon: 0xdbe9ff, name: 'Kado Biru Malam' },
  { box: 0xd49b35, ribbon: 0xa6192e, name: 'Kado Emas Hangat' },
  { box: 0x6a2c70, ribbon: 0xffd97d, name: 'Kado Ungu Bintang' },
  { box: 0xf2f4f8, ribbon: 0xd62839, name: 'Kado Salju Putih' },
  { box: 0x145a6e, ribbon: 0xf5cb5c, name: 'Kado Musim Dingin' },
];

const CAMERA_PRESETS = {
  overview: { pos: [0, 4.65, 13.8], target: [0, 3.3, 0] },
  star: { pos: [1.8, 7.7, 4.6], target: [0, 6.8, 0] },
  gifts: { pos: [3.5, 2.35, 5.9], target: [0, 0.85, 0] },
};

function createSoftGlowTexture(innerColor = 'rgba(255,255,255,1)', outerColor = 'rgba(255,255,255,0)') {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.35, innerColor.replace('1)', '0.65)'));
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ChristmasScene {
  constructor(container, { onGiftClick, onHoverChange } = {}) {
    this.container = container;
    this.onGiftClick = onGiftClick;
    this.onHoverChange = onHoverChange;

    this.state = {
      theme: 'warm',
      twinkle: true,
      snowEnabled: true,
      autoRotate: true,
    };

    this.clock = new THREE.Clock();
    this.gifts = [];
    this.sparkles = [];
    this.treeLightsData = [];
    this.treeLightColors = [];
    this.treePointLights = [];
    this.hoveredGiftIndex = -1;

    this.cameraTransition = null;
    this.pointer = new THREE.Vector2(-99, -99);
    this.pointerDownPos = { x: 0, y: 0 };
    this.raycaster = new THREE.Raycaster();

    this._initRenderer();
    this._initSceneAndCamera();
    this._initSkyAndAtmosphere();
    this._initGroundAndForest();
    this._initChristmasTree();
    this._initTreeLights();
    this._initGifts();
    this._initSnow();
    this._initEvents();

    this.animate();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);
  }

  _initSceneAndCamera() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x081328, 0.022);

    this.camera = new THREE.PerspectiveCamera(
      46,
      window.innerWidth / window.innerHeight,
      0.1,
      140
    );
    this.camera.position.set(...CAMERA_PRESETS.overview.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...CAMERA_PRESETS.overview.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 19;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minPolarAngle = 0.18;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.55;

    // Postprocessing for genuine warm Christmas light glow
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.62,
      0.45,
      0.74
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Ambient & Moonlighting
    const hemiLight = new THREE.HemisphereLight(0x88b4ff, 0x162238, 0.65);
    this.scene.add(hemiLight);

    const moonLight = new THREE.DirectionalLight(0xcbe2ff, 1.35);
    moonLight.position.set(9, 15, 8);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(2048, 2048);
    moonLight.shadow.camera.near = 2;
    moonLight.shadow.camera.far = 40;
    const d = 9;
    moonLight.shadow.camera.left = -d;
    moonLight.shadow.camera.right = d;
    moonLight.shadow.camera.top = d;
    moonLight.shadow.camera.bottom = -d;
    moonLight.shadow.bias = -0.0005;
    this.scene.add(moonLight);

    const warmFill = new THREE.DirectionalLight(0xffb86b, 0.42);
    warmFill.position.set(-7, 5, -6);
    this.scene.add(warmFill);
  }

  _initSkyAndAtmosphere() {
    // Gradient Night Sky Dome
    const skyGeo = new THREE.SphereGeometry(75, 32, 24);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x020612) },
        midColor: { value: new THREE.Color(0x091632) },
        horizonColor: { value: new THREE.Color(0x162c52) },
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition).y;
          vec3 col = mix(horizonColor, midColor, smoothstep(-0.05, 0.35, h));
          col = mix(col, topColor, smoothstep(0.3, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Glowing Full Moon
    const moonGroup = new THREE.Group();
    moonGroup.position.set(22, 26, -38);
    const moonDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.1, 32),
      new THREE.MeshBasicMaterial({ color: 0xfff6dc, toneMapped: false })
    );
    moonGroup.add(moonDisc);

    const moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createSoftGlowTexture('rgba(210,230,255,1)', 'rgba(150,190,255,0)'),
        color: 0xcbe2ff,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    moonHalo.scale.set(16, 16, 1);
    moonGroup.add(moonHalo);
    moonGroup.lookAt(0, 3, 0);
    this.scene.add(moonGroup);

    // Starfield
    const starCount = 1200;
    const starPos = new Float32Array(starCount * 3);
    const starSizes = new Float32Array(starCount);
    for (let i = 0; i < starCount; i++) {
      const r = 42 + Math.random() * 26;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.48;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = Math.max(2.5, r * Math.cos(phi));
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      starSizes[i] = 0.22 + Math.random() * 0.42;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.34,
      map: createSoftGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)'),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xe6f0ff,
    });
    this.starField = new THREE.Points(starGeo, starMat);
    this.scene.add(this.starField);

    // Subtle Aurora Borealis Ribbon
    const auroraGeo = new THREE.PlaneGeometry(58, 12, 48, 8);
    const auroraMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.z += sin(p.x * 0.16 + uTime * 0.45) * 3.2;
          p.y += cos(p.x * 0.11 - uTime * 0.3) * 1.1;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float wave = 0.5 + 0.5 * sin(vUv.x * 10.0 + uTime * 0.5);
          float vertFade = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.2, vUv.y);
          float edgeFade = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
          vec3 c1 = vec3(0.12, 0.85, 0.68);
          vec3 c2 = vec3(0.45, 0.32, 0.92);
          vec3 col = mix(c1, c2, wave);
          float alpha = vertFade * edgeFade * (0.14 + 0.1 * wave);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.auroraMesh = new THREE.Mesh(auroraGeo, auroraMat);
    this.auroraMesh.position.set(-4, 17, -34);
    this.auroraMesh.rotation.y = 0.18;
    this.scene.add(this.auroraMesh);
  }

  _initGroundAndForest() {
    // Rolling Snowy Clearing
    const groundGeo = new THREE.CircleGeometry(42, 72, 0, Math.PI * 2);
    groundGeo.rotateX(-Math.PI / 2);

    // Subdivide radial height organically by creating a Plane or Ring-like radial displacement
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const dist = Math.hypot(x, z);
      if (dist > 3.6) {
        const mound =
          Math.sin(x * 0.24) * Math.cos(z * 0.24) * 0.45 +
          Math.max(0, (dist - 10) * 0.045);
        pos.setY(i, mound);
      } else {
        // Gentle snow bed around tree base
        pos.setY(i, Math.max(0, (1.4 - dist) * 0.18));
      }
    }
    groundGeo.computeVertexNormals();

    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xe6effc,
      roughness: 0.88,
      metalness: 0.04,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Snow surface frost sparkles
    const glitterCount = 450;
    const gPos = new Float32Array(glitterCount * 3);
    for (let i = 0; i < glitterCount; i++) {
      const r = 1.6 + Math.random() * 14;
      const a = Math.random() * Math.PI * 2;
      gPos[i * 3] = Math.cos(a) * r;
      gPos[i * 3 + 1] = 0.05 + Math.random() * 0.08;
      gPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
    const gMat = new THREE.PointsMaterial({
      size: 0.14,
      map: createSoftGlowTexture('rgba(255,255,255,1)', 'rgba(200,230,255,0)'),
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: 0xd9ecff,
    });
    this.scene.add(new THREE.Points(gGeo, gMat));

    // Distant Forest Pine Silhouettes
    const pineGroup = new THREE.Group();
    const darkPineMat = new THREE.MeshStandardMaterial({
      color: 0x0b2220,
      roughness: 0.95,
    });
    const snowCapMat = new THREE.MeshStandardMaterial({
      color: 0xc2d5ed,
      roughness: 0.9,
    });

    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.15;
      const dist = 16 + Math.random() * 11;
      const scale = 0.7 + Math.random() * 0.95;
      const tree = new THREE.Group();
      for (let t = 0; t < 3; t++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry((1.4 - t * 0.3) * scale, (2.2 - t * 0.3) * scale, 7),
          darkPineMat
        );
        cone.position.y = (1.1 + t * 1.25) * scale;
        tree.add(cone);

        const cap = new THREE.Mesh(
          new THREE.ConeGeometry((1.05 - t * 0.25) * scale, (0.75 - t * 0.1) * scale, 7),
          snowCapMat
        );
        cap.position.y = (1.65 + t * 1.25) * scale;
        tree.add(cap);
      }
      tree.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
      tree.rotation.y = Math.random() * Math.PI;
      pineGroup.add(tree);
    }
    this.scene.add(pineGroup);
  }

  _initChristmasTree() {
    this.treeGroup = new THREE.Group();
    this.scene.add(this.treeGroup);

    // Trunk
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.48, 1.8, 16),
      new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.92 })
    );
    trunk.position.y = 0.85;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    this.treeGroup.add(trunk);

    // Circular wooden tree collar / snow ring
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.65, 0.16, 12, 28),
      new THREE.MeshStandardMaterial({ color: 0xd9e6f6, roughness: 0.85 })
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.16;
    collar.receiveShadow = true;
    this.treeGroup.add(collar);

    // 9 Sculpted Organic Foliage Tiers with Frosted Snow Tips
    const tierCount = 9;
    this.tierSpecs = [];
    const foliageMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.04,
      flatShading: false,
    });

    for (let i = 0; i < tierCount; i++) {
      const t = i / (tierCount - 1);
      const radius = THREE.MathUtils.lerp(2.45, 0.58, Math.pow(t, 0.92));
      const height = THREE.MathUtils.lerp(1.75, 1.05, t);
      const yPos = THREE.MathUtils.lerp(1.75, 6.7, t);
      const lobes = Math.max(7, Math.round(14 - t * 6));

      this.tierSpecs.push({ yPos, radius, height });

      const geo = new THREE.ConeGeometry(radius, height, 48, 10, false);
      const pos = geo.attributes.position;
      const colors = new Float32Array(pos.count * 3);

      const deepGreen = new THREE.Color(0x0b3821);
      const brightSpruce = new THREE.Color(0x165935);
      const snowTip = new THREE.Color(0xdae9fa);
      const tmp = new THREE.Color();

      for (let v = 0; v < pos.count; v++) {
        let vx = pos.getX(v);
        let vy = pos.getY(v);
        let vz = pos.getZ(v);
        const r = Math.hypot(vx, vz);
        const normH = (vy + height / 2) / height; // 0 bottom, 1 top

        if (r > 0.001) {
          const angle = Math.atan2(vz, vx);
          const radialRatio = r / Math.max(0.01, radius * (1 - normH));
          const flute = Math.sin(angle * lobes + i * 1.3) * 0.14 + Math.cos(angle * lobes * 2) * 0.05;
          const droop = (1 - normH) * 0.18 * radialRatio;
          const scaleXZ = 1 + flute * (1 - normH * 0.7);
          vx *= scaleXZ;
          vz *= scaleXZ;
          vy -= droop;
          pos.setXYZ(v, vx, vy, vz);

          // Vertex color: deeper inside, spruce mid, snow frost on outer lower tips
          tmp.copy(deepGreen).lerp(brightSpruce, Math.min(1, radialRatio * 0.85));
          const snowFactor = Math.max(0, (radialRatio - 0.62) * 1.7) * (0.45 + 0.55 * Math.sin(angle * lobes + i));
          if (snowFactor > 0.12) {
            tmp.lerp(snowTip, Math.min(0.75, snowFactor));
          }
        } else {
          tmp.copy(deepGreen);
        }

        colors[v * 3] = tmp.r;
        colors[v * 3 + 1] = tmp.g;
        colors[v * 3 + 2] = tmp.b;
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();

      const tierMesh = new THREE.Mesh(geo, foliageMat);
      tierMesh.position.y = yPos;
      tierMesh.rotation.y = i * 0.48;
      tierMesh.castShadow = true;
      tierMesh.receiveShadow = true;
      this.treeGroup.add(tierMesh);
    }

    // Dual Golden Tinsel Garlands spiraling around the tree
    for (let g = 0; g < 2; g++) {
      const points = [];
      const steps = 90;
      const turns = 4.6;
      const phase = g * Math.PI;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const y = THREE.MathUtils.lerp(1.25, 6.85, u);
        const r = this._treeRadiusAtY(y) + 0.08;
        const angle = u * Math.PI * 2 * turns + phase;
        const sag = Math.sin(u * Math.PI * 14) * 0.06;
        points.push(new THREE.Vector3(Math.cos(angle) * r, y - sag, Math.sin(angle) * r));
      }
      const curve = new THREE.CatmullRomCurve3(points);
      const garlandGeo = new THREE.TubeGeometry(curve, 140, 0.036, 8, false);
      const garlandMat = new THREE.MeshStandardMaterial({
        color: g === 0 ? 0xf5c451 : 0xffe4a0,
        metalness: 0.85,
        roughness: 0.22,
        emissive: 0x3b2604,
        emissiveIntensity: 0.35,
      });
      const garland = new THREE.Mesh(garlandGeo, garlandMat);
      garland.castShadow = true;
      this.treeGroup.add(garland);
    }

    // Glossy Metallic & Glass Ornaments (Baubles)
    const ornamentColors = [0xd62839, 0xf7c96b, 0x2ec4b6, 0xe8eef5, 0x3a86ff, 0xff6b6b];
    const baubleGeo = new THREE.SphereGeometry(0.145, 24, 18);
    const capGeo = new THREE.CylinderGeometry(0.035, 0.04, 0.05, 10);
    const capMat = new THREE.MeshStandardMaterial({ color: 0xf7c96b, metalness: 0.9, roughness: 0.2 });

    const ornamentMats = ornamentColors.map(
      (col) =>
        new THREE.MeshPhysicalMaterial({
          color: col,
          metalness: 0.78,
          roughness: 0.14,
          clearcoat: 1.0,
          clearcoatRoughness: 0.08,
        })
    );

    const ornamentCount = 64;
    for (let i = 0; i < ornamentCount; i++) {
      const u = (i + 0.5) / ornamentCount;
      const y = THREE.MathUtils.lerp(1.35, 6.65, Math.pow(u, 0.9));
      const r = this._treeRadiusAtY(y) + 0.05;
      const angle = i * 2.39996 + (Math.random() - 0.5) * 0.25; // Golden angle distribution

      const ornament = new THREE.Group();
      const scale = THREE.MathUtils.lerp(1.12, 0.68, u);
      const ball = new THREE.Mesh(baubleGeo, ornamentMats[i % ornamentMats.length]);
      ball.castShadow = true;
      ornament.add(ball);

      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.y = 0.15;
      ornament.add(cap);

      ornament.scale.setScalar(scale);
      ornament.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      this.treeGroup.add(ornament);
    }

    // 3D Glowing Beveled Star Topper
    this._createStarTopper();
  }

  _treeRadiusAtY(y) {
    const t = THREE.MathUtils.clamp((y - 1.1) / (7.15 - 1.1), 0, 1);
    return THREE.MathUtils.lerp(2.4, 0.22, Math.pow(t, 0.9));
  }

  _createStarTopper() {
    const starShape = new THREE.Shape();
    const outerR = 0.56;
    const innerR = 0.24;
    const spikes = 5;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = -Math.sin(a) * r;
      if (i === 0) starShape.moveTo(x, y);
      else starShape.lineTo(x, y);
    }
    starShape.closePath();

    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 3,
    });
    starGeo.center();

    const starMat = new THREE.MeshStandardMaterial({
      color: 0xffe69a,
      emissive: 0xffc64b,
      emissiveIntensity: 2.1,
      metalness: 0.5,
      roughness: 0.2,
      toneMapped: false,
    });

    this.starGroup = new THREE.Group();
    this.starGroup.position.set(0, 7.62, 0);

    const starMesh = new THREE.Mesh(starGeo, starMat);
    this.starGroup.add(starMesh);

    const finial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.09, 0.45, 12),
      new THREE.MeshStandardMaterial({ color: 0xf7c96b, metalness: 0.9, roughness: 0.2 })
    );
    finial.position.y = -0.45;
    this.starGroup.add(finial);

    const starHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createSoftGlowTexture('rgba(255,235,165,1)', 'rgba(255,180,60,0)'),
        color: 0xffd578,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    starHalo.scale.set(2.9, 2.9, 1);
    this.starGroup.add(starHalo);

    this.starLight = new THREE.PointLight(0xffcf70, 3.2, 12, 1.6);
    this.starGroup.add(this.starLight);

    this.treeGroup.add(this.starGroup);
  }

  _initTreeLights() {
    const bulbCount = 176;
    const bulbGeo = new THREE.SphereGeometry(0.068, 12, 10);
    const bulbMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
    });

    this.bulbInstanced = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbCount);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < bulbCount; i++) {
      const u = i / (bulbCount - 1);
      const y = THREE.MathUtils.lerp(1.18, 7.02, u);
      const r = this._treeRadiusAtY(y) + 0.1;
      const turns = 6.8;
      const angle = u * Math.PI * 2 * turns + (i % 2 === 0 ? 0 : 0.22);

      dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      dummy.scale.setScalar(THREE.MathUtils.lerp(1.05, 0.75, u));
      dummy.updateMatrix();
      this.bulbInstanced.setMatrixAt(i, dummy.matrix);

      this.treeLightsData.push({
        u,
        phase: Math.random() * Math.PI * 2,
        speed: 1.8 + Math.random() * 2.4,
        paletteIndex: i,
      });
      this.treeLightColors.push(new THREE.Color());
    }

    this.bulbInstanced.instanceMatrix.needsUpdate = true;
    this.treeGroup.add(this.bulbInstanced);

    // 5 Dynamic PointLights inside tree to cast warm colored illumination on needles & snow
    for (let p = 0; p < 5; p++) {
      const u = (p + 0.5) / 5;
      const y = THREE.MathUtils.lerp(1.6, 6.2, u);
      const a = p * 2.1;
      const r = this._treeRadiusAtY(y) * 0.68;
      const pl = new THREE.PointLight(0xffcb74, 2.2, 7.5, 1.7);
      pl.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      this.treeGroup.add(pl);
      this.treePointLights.push(pl);
    }

    this._applyLightPalette(0);
  }

  _applyLightPalette(time) {
    const palette = LIGHT_THEMES[this.state.theme] || LIGHT_THEMES.warm;
    const baseColor = new THREE.Color();

    for (let i = 0; i < this.treeLightsData.length; i++) {
      const item = this.treeLightsData[i];
      const hex = palette[item.paletteIndex % palette.length];
      baseColor.setHex(hex);

      let intensity = 1.65;
      if (this.state.twinkle) {
        if (this.state.theme === 'candle') {
          intensity = 1.15 + 0.65 * Math.sin(time * 2.2 + item.phase);
        } else if (this.state.theme === 'rainbow') {
          const wave = Math.sin(time * 3.4 - item.u * 14.0);
          intensity = 1.0 + 0.95 * Math.max(0, wave);
        } else {
          const tw = 0.5 + 0.5 * Math.sin(time * item.speed + item.phase);
          intensity = 0.72 + Math.pow(tw, 2) * 1.45;
        }
      }

      this.treeLightColors[i].copy(baseColor).multiplyScalar(intensity);
      this.bulbInstanced.setColorAt(i, this.treeLightColors[i]);
    }
    if (this.bulbInstanced.instanceColor) {
      this.bulbInstanced.instanceColor.needsUpdate = true;
    }

    // Update ambient point lights softly to match active theme
    for (let p = 0; p < this.treePointLights.length; p++) {
      const pl = this.treePointLights[p];
      const targetHex = palette[p % palette.length];
      pl.color.lerp(new THREE.Color(targetHex), 0.08);
      pl.intensity = this.state.twinkle
        ? 1.9 + 0.45 * Math.sin(time * 2.0 + p * 1.4)
        : 2.1;
    }
  }

  _initGifts() {
    const giftSpecs = [
      { angle: 0.45, dist: 2.75, w: 0.86, h: 0.68, d: 0.86, rot: 0.3 },
      { angle: 1.32, dist: 3.15, w: 1.02, h: 0.56, d: 0.78, rot: -0.4 },
      { angle: 2.18, dist: 2.65, w: 0.72, h: 0.84, d: 0.72, rot: 0.6 },
      { angle: 3.05, dist: 3.05, w: 0.95, h: 0.64, d: 0.95, rot: -0.2 },
      { angle: 3.92, dist: 2.75, w: 0.78, h: 0.58, d: 0.92, rot: 0.45 },
      { angle: 4.82, dist: 3.22, w: 0.68, h: 0.72, d: 0.68, rot: -0.55 },
      { angle: 5.65, dist: 2.82, w: 0.92, h: 0.74, d: 0.78, rot: 0.15 },
    ];

    giftSpecs.forEach((spec, index) => {
      const palette = GIFT_PALETTES[index % GIFT_PALETTES.length];
      const giftRoot = new THREE.Group();
      giftRoot.position.set(
        Math.cos(spec.angle) * spec.dist,
        0,
        Math.sin(spec.angle) * spec.dist
      );
      giftRoot.rotation.y = spec.rot;

      const boxMat = new THREE.MeshStandardMaterial({
        color: palette.box,
        roughness: 0.42,
        metalness: 0.12,
      });
      const ribbonMat = new THREE.MeshStandardMaterial({
        color: palette.ribbon,
        roughness: 0.25,
        metalness: 0.55,
      });

      // Main Box
      const boxMesh = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w, spec.h, spec.d),
        boxMat
      );
      boxMesh.position.y = spec.h / 2;
      boxMesh.castShadow = true;
      boxMesh.receiveShadow = true;
      giftRoot.add(boxMesh);

      // Vertical Ribbon Bands on Base Box
      const band1 = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w + 0.02, spec.h + 0.005, spec.d * 0.18),
        ribbonMat
      );
      band1.position.y = spec.h / 2;
      giftRoot.add(band1);

      const band2 = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w * 0.18, spec.h + 0.005, spec.d + 0.02),
        ribbonMat
      );
      band2.position.y = spec.h / 2;
      giftRoot.add(band2);

      // Hinged Lid Group
      const lidGroup = new THREE.Group();
      const lidH = 0.14;
      lidGroup.position.set(0, spec.h, -spec.d / 2);

      const lidPivotOffset = new THREE.Group();
      lidPivotOffset.position.set(0, 0, spec.d / 2);
      lidGroup.add(lidPivotOffset);

      const lidMesh = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w + 0.07, lidH, spec.d + 0.07),
        boxMat
      );
      lidMesh.position.y = lidH * 0.28;
      lidMesh.castShadow = true;
      lidPivotOffset.add(lidMesh);

      const lidRibbon1 = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w + 0.085, lidH + 0.015, spec.d * 0.19),
        ribbonMat
      );
      lidRibbon1.position.y = lidH * 0.28;
      lidPivotOffset.add(lidRibbon1);

      const lidRibbon2 = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w * 0.19, lidH + 0.015, spec.d + 0.085),
        ribbonMat
      );
      lidRibbon2.position.y = lidH * 0.28;
      lidPivotOffset.add(lidRibbon2);

      // Sculpted 3D Bow on top of lid
      const bowGroup = new THREE.Group();
      bowGroup.position.y = lidH * 0.78 + 0.04;
      const loopGeo = new THREE.TorusGeometry(0.11, 0.032, 10, 20);
      for (let b = 0; b < 4; b++) {
        const loop = new THREE.Mesh(loopGeo, ribbonMat);
        const ba = (b / 4) * Math.PI * 2 + Math.PI / 4;
        loop.position.set(Math.cos(ba) * 0.09, 0.05, Math.sin(ba) * 0.09);
        loop.rotation.y = -ba;
        loop.rotation.x = Math.PI * 0.34;
        bowGroup.add(loop);
      }
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), ribbonMat);
      knot.position.y = 0.03;
      bowGroup.add(knot);
      lidPivotOffset.add(bowGroup);

      giftRoot.add(lidGroup);

      // Tag all child meshes for raycasting
      giftRoot.traverse((child) => {
        if (child.isMesh) {
          child.userData.giftIndex = index;
        }
      });

      this.scene.add(giftRoot);
      this.gifts.push({
        index,
        root: giftRoot,
        lidGroup,
        opened: false,
        openProgress: 0,
        baseScale: 1,
        name: palette.name,
      });
    });
  }

  _initSnow() {
    const snowCount = 1700;
    const positions = new Float32Array(snowCount * 3);
    this.snowVelocities = [];

    for (let i = 0; i < snowCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 34;
      positions[i * 3 + 1] = Math.random() * 19;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 34;

      this.snowVelocities.push({
        y: 0.75 + Math.random() * 1.15,
        swayFreq: 0.5 + Math.random() * 1.2,
        swayAmp: 0.18 + Math.random() * 0.38,
        phase: Math.random() * Math.PI * 2,
      });
    }

    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const snowMat = new THREE.PointsMaterial({
      size: 0.19,
      map: createSoftGlowTexture('rgba(255,255,255,1)', 'rgba(220,238,255,0)'),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.snowPoints = new THREE.Points(snowGeo, snowMat);
    this.scene.add(this.snowPoints);
  }

  _spawnGiftSparkles(origin) {
    const count = 38;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const vels = [];

    for (let i = 0; i < count; i++) {
      pos[i * 3] = origin.x + (Math.random() - 0.5) * 0.3;
      pos[i * 3 + 1] = origin.y + 0.55;
      pos[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.3;

      const a = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 1.8;
      vels.push({
        vx: Math.cos(a) * spd,
        vy: 1.8 + Math.random() * 2.4,
        vz: Math.sin(a) * spd,
      });
    }

    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.24,
      map: createSoftGlowTexture('rgba(255,235,160,1)', 'rgba(255,190,60,0)'),
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: 0xffe082,
    });

    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.sparkles.push({ points, vels, life: 1.4, maxLife: 1.4 });
  }

  _initEvents() {
    window.addEventListener('resize', () => this._onResize());

    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this._checkHover();
    });

    dom.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    dom.addEventListener('pointerup', (e) => {
      const moved = Math.hypot(
        e.clientX - this.pointerDownPos.x,
        e.clientY - this.pointerDownPos.y
      );
      if (moved > 8) return; // Ignore orbit drags

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      const hitIndex = this._raycastGift();
      if (hitIndex !== -1) {
        this.openGift(hitIndex);
        this.onGiftClick?.(hitIndex);
      }
    });
  }

  _raycastGift() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const roots = this.gifts.map((g) => g.root);
    const hits = this.raycaster.intersectObjects(roots, true);
    if (hits.length > 0 && hits[0].object.userData.giftIndex !== undefined) {
      return hits[0].object.userData.giftIndex;
    }
    return -1;
  }

  _checkHover() {
    const idx = this._raycastGift();
    if (idx !== this.hoveredGiftIndex) {
      this.hoveredGiftIndex = idx;
      this.onHoverChange?.(idx !== -1);
    }
  }

  openGift(index) {
    const gift = this.gifts[index];
    if (!gift) return;
    if (!gift.opened) {
      gift.opened = true;
      this._spawnGiftSparkles(gift.root.position);
    }
    return gift.opened;
  }

  getGiftTotal() {
    return this.gifts.length;
  }

  getOpenedCount() {
    return this.gifts.filter((g) => g.opened).length;
  }

  setLightTheme(theme) {
    if (LIGHT_THEMES[theme]) {
      this.state.theme = theme;
    }
  }

  setTwinkle(enabled) {
    this.state.twinkle = enabled;
  }

  setSnow(enabled) {
    this.state.snowEnabled = enabled;
    if (this.snowPoints) {
      this.snowPoints.visible = enabled;
    }
  }

  setAutoRotate(enabled) {
    this.state.autoRotate = enabled;
    this.controls.autoRotate = enabled;
  }

  focusPreset(name) {
    const preset = CAMERA_PRESETS[name];
    if (!preset) return;
    this.cameraTransition = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...preset.pos),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...preset.target),
      progress: 0,
    };
  }

  captureCanvas() {
    this.composer.render();
    return this.renderer.domElement;
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    // Camera preset smooth transition
    if (this.cameraTransition) {
      this.cameraTransition.progress += dt * 1.6;
      const p = Math.min(1, this.cameraTransition.progress);
      const ease = 1 - Math.pow(1 - p, 3);
      this.camera.position.lerpVectors(
        this.cameraTransition.startPos,
        this.cameraTransition.endPos,
        ease
      );
      this.controls.target.lerpVectors(
        this.cameraTransition.startTarget,
        this.cameraTransition.endTarget,
        ease
      );
      if (p >= 1) {
        this.cameraTransition = null;
      }
    }

    this.controls.update();

    // Animate Aurora
    if (this.auroraMesh) {
      this.auroraMesh.material.uniforms.uTime.value = elapsed;
    }

    // Animate Star Topper
    if (this.starGroup) {
      this.starGroup.rotation.y = Math.sin(elapsed * 0.7) * 0.25;
      this.starLight.intensity = 2.8 + Math.sin(elapsed * 2.5) * 0.55;
    }

    // Animate Tree Lights
    this._applyLightPalette(elapsed);

    // Animate Snowfall
    if (this.state.snowEnabled && this.snowPoints) {
      const posAttr = this.snowPoints.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const vel = this.snowVelocities[i];
        let x = posAttr.getX(i);
        let y = posAttr.getY(i) - vel.y * dt;
        let z = posAttr.getZ(i);

        x += Math.sin(elapsed * vel.swayFreq + vel.phase) * vel.swayAmp * dt;
        z += Math.cos(elapsed * vel.swayFreq * 0.8 + vel.phase) * vel.swayAmp * 0.6 * dt;

        if (y < 0.05) {
          y = 18.5 + Math.random() * 1.5;
          x = (Math.random() - 0.5) * 34;
          z = (Math.random() - 0.5) * 34;
        }
        posAttr.setXYZ(i, x, y, z);
      }
      posAttr.needsUpdate = true;
    }

    // Animate Gifts (hover bounce + lid open)
    for (const gift of this.gifts) {
      const targetScale = gift.index === this.hoveredGiftIndex ? 1.07 : 1.0;
      gift.baseScale = THREE.MathUtils.lerp(gift.baseScale, targetScale, 0.14);
      gift.root.scale.setScalar(gift.baseScale);

      if (gift.opened && gift.openProgress < 1) {
        gift.openProgress = Math.min(1, gift.openProgress + dt * 2.6);
        const ease = 1 - Math.pow(1 - gift.openProgress, 3);
        gift.lidGroup.rotation.x = -ease * 1.15;
        gift.lidGroup.position.y = gift.lidGroup.position.y;
      }
    }

    // Animate Sparkle Bursts
    for (let s = this.sparkles.length - 1; s >= 0; s--) {
      const sp = this.sparkles[s];
      sp.life -= dt;
      if (sp.life <= 0) {
        this.scene.remove(sp.points);
        sp.points.geometry.dispose();
        sp.points.material.dispose();
        this.sparkles.splice(s, 1);
        continue;
      }
      const posAttr = sp.points.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const v = sp.vels[i];
        v.vy -= 3.4 * dt;
        posAttr.setXYZ(
          i,
          posAttr.getX(i) + v.vx * dt,
          posAttr.getY(i) + v.vy * dt,
          posAttr.getZ(i) + v.vz * dt
        );
      }
      posAttr.needsUpdate = true;
      sp.points.material.opacity = sp.life / sp.maxLife;
    }

    this.composer.render();
  }
}
