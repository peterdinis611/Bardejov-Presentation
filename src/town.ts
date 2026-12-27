/* Bardejov — dusk town in Three.js */
import type {
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  Wrapping,
} from 'three';
import type { CamPose, ThreeModule } from './types';

type TxOpts = {
  wrap?: Wrapping;
  aniso?: number;
  repeat?: [number, number];
};

type TownRig = {
  prog: number;
  smooth: number;
  mx: number;
  my: number;
  tmx: number;
  tmy: number;
  intro: number;
};

export type CreateTownParams = {
  THREE: ThreeModule;
  canvas: HTMLCanvasElement;
  MOBILE: boolean;
  REDUCE: boolean;
  vpW: () => number;
  vpH: () => number;
  clamp: (v: number, a: number, b: number) => number;
  lerp: (a: number, b: number, t: number) => number;
  CAM: CamPose[];
  setLoad: (n: number) => void;
  RIG: TownRig;
};

type BasicMesh = Mesh<BufferGeometry, MeshBasicMaterial>;

type PickableMesh = Mesh & {
  userData: { place?: string };
};

type SmokeState = { mesh: BasicMesh; baseY: number; phase: number; speed: number };
type BirdState = { mesh: BasicMesh; t: number; speed: number; amp: number; y: number; z: number };

export type TownApi = {
  readonly renderer: WebGLRenderer;
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  readonly lanterns: PointLight[];
  readonly moon: Mesh;
  readonly curveP: CatmullRomCurve3;
  readonly curveT: CatmullRomCurve3;
  applyCam: (u: number) => void;
  tick: (now: number) => void;
  setAfterDusk: (on: boolean) => void;
  setWeather: (code: number) => void;
  pickAt: (clientX: number, clientY: number) => string | null;
};

export function createTown({
  THREE,
  canvas,
  MOBILE,
  REDUCE,
  vpW,
  vpH,
  clamp,
  lerp,
  CAM,
  setLoad,
  RIG,
}: CreateTownParams): TownApi {
  let renderer!: WebGLRenderer;
  let scene!: Scene;
  let camera!: PerspectiveCamera;
  let town!: Group;
  const lanterns: PointLight[] = [];
  const thresholds: PointLight[] = [];
  let floorMat: MeshStandardMaterial | null = null;
  let plazaMat: MeshStandardMaterial | null = null;
  let moon!: Mesh<CircleGeometry, MeshBasicMaterial>;
  let moonGlow!: Mesh<CircleGeometry, MeshBasicMaterial>;
  let wordMesh!: BasicMesh;
  let sun!: DirectionalLight;
  let fill!: DirectionalLight;
  let hemi!: HemisphereLight;
  let curveP!: CatmullRomCurve3;
  let curveT!: CatmullRomCurve3;
  let fog!: FogExp2;
  let stars: Points<BufferGeometry, PointsMaterial> | undefined;
  let embers: Points<BufferGeometry, PointsMaterial> | undefined;
  let birds: Group | undefined;
  let mist: Group | undefined;
  let rain: Points<BufferGeometry, PointsMaterial> | undefined;
  let afterDusk = false;
  let wxCode = 0;
  let winterSky = false;
  const pickables: PickableMesh[] = [];
  let raycaster: Raycaster | null = null;
  let pointer: Vector2 | null = null;
  const rainState = { pos: null as Float32Array | null, vel: null as Float32Array | null };
  const emberState = { pos: null as Float32Array | null, vel: null as Float32Array | null };
  const smokeState: SmokeState[] = [];
  const birdState: BirdState[] = [];

  function cvs(w: number, h: number): { c: HTMLCanvasElement; x: CanvasRenderingContext2D } {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('2d context unavailable');
    return { c, x: ctx };
  }
  function tx(el: CanvasImageSource, o?: TxOpts): CanvasTexture<CanvasImageSource> {
    o = o || {};
    const t = new THREE.CanvasTexture(el);
    t.wrapS = t.wrapT = o.wrap || THREE.RepeatWrapping;
    t.anisotropy = MOBILE ? 1 : o.aniso || 8;
    t.colorSpace = THREE.SRGBColorSpace;
    if (o.repeat) t.repeat.set(o.repeat[0], o.repeat[1]);
    return t;
  }

  function texCobble() {
    const { c, x } = cvs(512, 512);
    x.fillStyle = '#4a4038';
    x.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 14) {
      const off = (y / 14) % 2 ? 10 : 0;
      for (let px = -10; px < 512; px += 20) {
        const n = 70 + Math.random() * 50;
        x.fillStyle = `rgb(${n + 18},${n + 8},${n - 8})`;
        x.beginPath();
        x.ellipse(px + off + 10, y + 7, 8 + Math.random() * 2, 5.5, 0, 0, Math.PI * 2);
        x.fill();
        x.strokeStyle = 'rgba(20,14,10,.35)';
        x.stroke();
      }
    }
    return c;
  }
  function texPlaster(r: number, g: number, b: number): HTMLCanvasElement {
    const { c, x } = cvs(256, 256);
    x.fillStyle = `rgb(${r},${g},${b})`;
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      x.fillStyle = `rgba(0,0,0,${Math.random() * 0.07})`;
      x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    x.fillStyle = 'rgba(255,255,255,.08)';
    x.fillRect(0, 0, 256, 8);
    x.fillStyle = 'rgba(0,0,0,.12)';
    x.fillRect(0, 248, 256, 8);
    return c;
  }
  function texRoof() {
    const { c, x } = cvs(256, 256);
    x.fillStyle = '#7a2816';
    x.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 8) {
      x.fillStyle = y % 16 ? '#9a3418' : '#6a1e10';
      x.fillRect(0, y, 256, 6);
      x.fillStyle = 'rgba(20,6,2,.25)';
      for (let px = (y / 8) % 2 ? 9 : 0; px < 256; px += 18) x.fillRect(px, y, 1, 6);
    }
    return c;
  }
  function texBrick() {
    const { c, x } = cvs(256, 256);
    x.fillStyle = '#3a2a24';
    x.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 12) {
      const off = (y / 12) % 2 ? 14 : 0;
      for (let px = -14; px < 256; px += 28) {
        x.fillStyle = `rgb(${90 + Math.random() * 40},${42 + Math.random() * 18},${32 + Math.random() * 12})`;
        x.fillRect(px + off + 1, y + 1, 25, 10);
      }
    }
    return c;
  }
  function texSky() {
    const { c, x } = cvs(8, 512);
    const g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#1a141c');
    g.addColorStop(0.42, '#24160f');
    g.addColorStop(0.72, '#3a1c12');
    g.addColorStop(1, '#120c09');
    x.fillStyle = g;
    x.fillRect(0, 0, 8, 512);
    return c;
  }
  function texSmoke() {
    const { c, x } = cvs(64, 64);
    const g = x.createRadialGradient(32, 40, 4, 32, 28, 28);
    g.addColorStop(0, 'rgba(210,190,170,.55)');
    g.addColorStop(0.45, 'rgba(160,140,120,.22)');
    g.addColorStop(1, 'rgba(80,60,40,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return c;
  }
  function texMist() {
    const { c, x } = cvs(256, 64);
    const g = x.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(180,150,120,0)');
    g.addColorStop(0.45, 'rgba(160,130,100,.22)');
    g.addColorStop(1, 'rgba(100,70,50,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 64);
    return c;
  }

  function gableRoof(w: number, d: number, h: number): BufferGeometry {
    const geo = new THREE.BufferGeometry();
    const hw = w / 2,
      hd = d / 2;
    const pos = new Float32Array([
      -hw,
      0,
      -hd,
      hw,
      0,
      -hd,
      0,
      h,
      -hd,
      -hw,
      0,
      hd,
      0,
      h,
      hd,
      hw,
      0,
      hd,
      -hw,
      0,
      -hd,
      -hw,
      0,
      hd,
      0,
      h,
      hd,
      0,
      h,
      -hd,
      hw,
      0,
      -hd,
      0,
      h,
      -hd,
      0,
      h,
      hd,
      hw,
      0,
      hd,
    ]);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8, 6, 8, 9, 10, 11, 12, 10, 12, 13]);
    geo.computeVertexNormals();
    return geo;
  }

  function windows(
    group: Group,
    w: number,
    h: number,
    z: number,
    rows: number,
    cols: number,
    mat: MeshBasicMaterial
  ): void {
    const gw = w / (cols + 1);
    const gh = h / (rows + 1.2);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (Math.random() < 0.18) continue;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(gw * 0.32, gh * 0.42), mat);
        m.position.set(-w / 2 + gw * (c + 1), 0.45 + gh * (r + 0.55), z + 0.02);
        group.add(m);
      }
    }
  }

  let roofTex!: CanvasTexture<CanvasImageSource>;
  function house(
    x: number,
    z: number,
    rot: number,
    w: number,
    d: number,
    stories: number,
    plaster: HTMLCanvasElement
  ): Group {
    const g = new THREE.Group();
    const h = 1.05 + stories * 1.05;
    const wall = new THREE.MeshStandardMaterial({
      map: tx(plaster, { repeat: [1.4, stories] }),
      roughness: 0.92,
      metalness: 0.02,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wall);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const roofMat = new THREE.MeshStandardMaterial({
      map: roofTex,
      roughness: 0.78,
      metalness: 0.04,
      color: 0xc44520,
    });
    const roof = new THREE.Mesh(gableRoof(w + 0.18, d + 0.18, 0.85 + stories * 0.12), roofMat);
    roof.position.y = h;
    roof.castShadow = true;
    g.add(roof);

    /* Chimney on taller houses */
    if (stories >= 2 && Math.random() > 0.45) {
      const brick = new THREE.MeshStandardMaterial({ color: 0x5a3a2e, roughness: 0.9 });
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 0.28), brick);
      chim.position.set(w * 0.22, h + 0.9, -d * 0.12);
      g.add(chim);
      if (!MOBILE) addSmoke(g, chim.position.x, chim.position.y + 0.35, chim.position.z);
    }

    const lit = new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0.82 });
    const dark = new THREE.MeshBasicMaterial({ color: 0x1a100c, transparent: true, opacity: 0.7 });
    windows(g, w, h, d / 2, stories, Math.max(2, Math.round(w)), Math.random() > 0.35 ? lit : dark);
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    return g;
  }

  function rowHouses(
    parent: Group,
    axis: 'x' | 'z',
    start: number,
    step: number,
    count: number,
    zOrX: number,
    toward: number,
    plasterFns: HTMLCanvasElement[]
  ): void {
    for (let i = 0; i < count; i++) {
      const w = 1.35 + Math.random() * 0.7;
      const d = 1.7 + Math.random() * 0.5;
      const stories = 1 + (Math.random() > 0.35 ? 1 : 0) + (Math.random() > 0.82 ? 1 : 0);
      const plaster = plasterFns[i % plasterFns.length];
      let x, z, rot;
      if (axis === 'x') {
        x = start + i * step;
        z = zOrX;
        rot = toward;
      } else {
        z = start + i * step;
        x = zOrX;
        rot = toward;
      }
      parent.add(house(x, z, rot, w, d, stories, plaster));
    }
  }

  function basilica(
    parent: Group,
    plaster: HTMLCanvasElement,
    roofC: HTMLCanvasElement,
    brickC: HTMLCanvasElement
  ): void {
    const g = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({
      map: tx(plaster, { repeat: [2.4, 2] }),
      roughness: 0.9,
      color: 0xc8b49a,
    });
    const nave = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.2, 12.4), stone);
    nave.position.set(0, 2.6, -14.6);
    nave.castShadow = true;
    g.add(nave);
    const roofMat = new THREE.MeshStandardMaterial({
      map: tx(roofC, { repeat: [3, 2] }),
      roughness: 0.76,
      color: 0xa83218,
    });
    const roof = new THREE.Mesh(gableRoof(6.2, 13, 2.1), roofMat);
    roof.position.set(0, 5.2, -14.6);
    g.add(roof);
    const brick = new THREE.MeshStandardMaterial({
      map: tx(brickC, { repeat: [1.2, 3] }),
      roughness: 0.88,
      color: 0x8a5a44,
    });
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.2, 9.6, 2.2), brick);
    tower.position.set(0, 4.8, -8.6);
    tower.castShadow = true;
    tower.userData.place = 'basilica';
    pickables.push(tower);
    g.add(tower);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.4, 4), roofMat);
    spire.position.set(0, 11.4, -8.6);
    spire.rotation.y = Math.PI / 4;
    g.add(spire);
    const gold = new THREE.MeshStandardMaterial({
      color: 0xc9a24a,
      metalness: 0.7,
      roughness: 0.32,
    });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), gold);
    ball.position.set(0, 13.2, -8.6);
    g.add(ball);
    /* Cross atop the ball */
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.07), gold);
    arm.position.set(0, 13.55, -8.6);
    g.add(arm);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.7, 0.07), gold);
    stem.position.set(0, 13.7, -8.6);
    g.add(stem);
    const glass = new THREE.MeshBasicMaterial({
      color: 0xffb060,
      transparent: true,
      opacity: 0.55,
    });
    const rose = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16), glass);
    rose.position.set(0, 4.6, -8.48);
    g.add(rose);
    /* Warm nave windows */
    for (let i = -1; i <= 1; i++) {
      if (!i) continue;
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.6), glass);
      w.position.set(i * 1.8, 3.2, -8.48);
      g.add(w);
    }
    parent.add(g);
  }

  function townHall(parent: Group, plaster: HTMLCanvasElement, roofC: HTMLCanvasElement): void {
    const g = new THREE.Group();
    const wall = new THREE.MeshStandardMaterial({
      map: tx(plaster, { repeat: [1.6, 1.4] }),
      roughness: 0.86,
      color: 0xd2c0a4,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.6, 2.6), wall);
    body.position.y = 1.8;
    body.castShadow = true;
    body.userData.place = 'hall';
    pickables.push(body);
    g.add(body);
    const roofMat = new THREE.MeshStandardMaterial({
      map: tx(roofC, { repeat: [2, 1] }),
      roughness: 0.74,
      color: 0xb83a18,
    });
    const roof = new THREE.Mesh(gableRoof(4.8, 3.0, 1.6), roofMat);
    roof.position.y = 3.6;
    g.add(roof);
    const dark = new THREE.MeshBasicMaterial({ color: 0x140c08 });
    for (let i = -1; i <= 1; i++) {
      const arch = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.15), dark);
      arch.position.set(i * 1.15, 0.95, 1.32);
      g.add(arch);
    }
    const gold = new THREE.MeshStandardMaterial({
      color: 0xc9a24a,
      metalness: 0.65,
      roughness: 0.4,
    });
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, 0.18), gold);
    ridge.position.set(0, 5.5, 0);
    g.add(ridge);
    /* Clock face */
    const dial = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 20),
      new THREE.MeshBasicMaterial({ color: 0xf0e2cc })
    );
    dial.position.set(0, 3.05, 1.34);
    g.add(dial);
    const hand = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.22, 0.02),
      new THREE.MeshBasicMaterial({ color: 0x2a1810 })
    );
    hand.position.set(0, 3.1, 1.36);
    hand.rotation.z = -0.4;
    g.add(hand);
    g.position.set(0, 0, -1.2);
    parent.add(g);
  }

  function walls(parent: Group, brickC: HTMLCanvasElement): void {
    const brick = new THREE.MeshStandardMaterial({
      map: tx(brickC, { repeat: [8, 1.4] }),
      roughness: 0.92,
      color: 0x6a4a3a,
    });
    const west = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 38), brick);
    west.position.set(-16.4, 1.6, -6);
    parent.add(west);
    const east = west.clone();
    east.position.x = 16.4;
    parent.add(east);
    const bast = new THREE.MeshStandardMaterial({
      map: tx(brickC, { repeat: [2, 2] }),
      roughness: 0.9,
      color: 0x5a3a2e,
    });
    [
      [-16.4, -22],
      [16.4, -22],
      [-16.4, 10],
      [16.4, 10],
    ].forEach((p) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 4.4, 8), bast);
      b.position.set(p[0], 2.2, p[1]);
      b.userData.place = 'walls';
      pickables.push(b);
      parent.add(b);
    });
  }

  function lantern(parent: Group, x: number, z: number): void {
    const g = new THREE.Group();
    const iron = new THREE.MeshStandardMaterial({
      color: 0x1a140e,
      roughness: 0.5,
      metalness: 0.4,
    });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.4, 8), iron);
    pole.position.y = 1.2;
    g.add(pole);
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.38, 0.28),
      new THREE.MeshBasicMaterial({ color: 0xffc070 })
    );
    lamp.position.y = 2.5;
    g.add(lamp);
    /* Soft halo */
    const halo = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 16),
      new THREE.MeshBasicMaterial({
        color: 0xffa040,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
      })
    );
    halo.position.y = 2.5;
    halo.rotation.x = -Math.PI / 2;
    g.add(halo);
    const light = new THREE.PointLight(0xffb060, 1.15, 7.5, 2);
    light.position.y = 2.5;
    g.add(light);
    lanterns.push(light);
    g.position.set(x, 0, z);
    parent.add(g);
  }

  function well(parent: Group): void {
    const g = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: 0x6a5a4a, roughness: 0.9 });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.55, 16), stone);
    rim.position.y = 0.28;
    rim.castShadow = true;
    g.add(rim);
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(0.72, 20),
      new THREE.MeshBasicMaterial({ color: 0x2a3a42, transparent: true, opacity: 0.75 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.42;
    g.add(water);
    const iron = new THREE.MeshStandardMaterial({
      color: 0x1a140e,
      metalness: 0.5,
      roughness: 0.45,
    });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.04, 6, 20, Math.PI), iron);
    arch.rotation.y = Math.PI / 2;
    arch.position.y = 1.05;
    g.add(arch);
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6), iron);
    postL.position.set(-0.55, 0.7, 0);
    g.add(postL);
    const postR = postL.clone();
    postR.position.x = 0.55;
    g.add(postR);
    g.position.set(0, 0, 3.4);
    parent.add(g);
  }

  function stalls(parent: Group, plaster: HTMLCanvasElement): void {
    const cloth = new THREE.MeshStandardMaterial({
      color: 0x8a2a18,
      roughness: 0.85,
      map: tx(plaster, { repeat: [1, 1] }),
    });
    const wood = new THREE.MeshStandardMaterial({ color: 0x3a2818, roughness: 0.9 });
    [-3.2, 3.2].forEach((x, i) => {
      const g = new THREE.Group();
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 1.1), wood);
      board.position.y = 0.85;
      g.add(board);
      const awning = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.0), cloth);
      awning.rotation.x = -0.55;
      awning.position.set(0, 1.35, 0.1);
      g.add(awning);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), wood);
      [
        [-0.7, 0.42, -0.4],
        [0.7, 0.42, -0.4],
        [-0.7, 0.42, 0.4],
        [0.7, 0.42, 0.4],
      ].forEach((p) => {
        const l = leg.clone();
        l.position.set(p[0], p[1], p[2]);
        g.add(l);
      });
      g.position.set(x, 0, 6.8);
      g.rotation.y = i ? -0.15 : 0.15;
      parent.add(g);
    });
  }

  function addSmoke(parent: Object3D, x: number, y: number, z: number): void {
    const mat = new THREE.MeshBasicMaterial({
      map: tx(texSmoke(), { wrap: THREE.ClampToEdgeWrapping }),
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      fog: true,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.4), mat) as BasicMesh;
    mesh.position.set(x, y, z);
    parent.add(mesh);
    smokeState.push({
      mesh,
      baseY: y,
      phase: Math.random() * Math.PI * 2,
      speed: 0.35 + Math.random() * 0.35,
    });
  }

  function buildStars() {
    const n = MOBILE ? 180 : 420;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = 0.15 + Math.random() * 0.95;
      const r = 58 + Math.random() * 28;
      pos[i * 3] = Math.cos(th) * Math.sin(ph) * r;
      pos[i * 3 + 1] = Math.cos(ph) * r * 0.55 + 8;
      pos[i * 3 + 2] = Math.sin(th) * Math.sin(ph) * r - 8;
      const warm = Math.random() > 0.7;
      col[i * 3] = warm ? 1 : 0.85 + Math.random() * 0.15;
      col[i * 3 + 1] = warm ? 0.82 : 0.88 + Math.random() * 0.12;
      col[i * 3 + 2] = warm ? 0.55 : 1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: MOBILE ? 0.22 : 0.28,
      vertexColors: true,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      sizeAttenuation: true,
      fog: false,
    });
    stars = new THREE.Points(geo, mat);
    scene.add(stars);
  }

  function buildEmbers() {
    const n = MOBILE ? 40 : 90;
    const pos = new Float32Array(n * 3);
    const vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) resetEmber(pos, vel, i, true);
    emberState.pos = pos;
    emberState.vel = vel;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      size: MOBILE ? 0.06 : 0.08,
      color: 0xffb060,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: true,
    });
    embers = new THREE.Points(geo, mat);
    scene.add(embers);
  }

  function resetEmber(pos: Float32Array, vel: Float32Array, i: number, scatter: boolean): void {
    const lx = (Math.random() - 0.5) * 10;
    const lz = (Math.random() - 0.5) * 18 - 2;
    pos[i * 3] = lx;
    pos[i * 3 + 1] = scatter ? Math.random() * 5 + 0.4 : 0.3 + Math.random() * 0.6;
    pos[i * 3 + 2] = lz;
    vel[i * 3] = (Math.random() - 0.5) * 0.12;
    vel[i * 3 + 1] = 0.15 + Math.random() * 0.35;
    vel[i * 3 + 2] = (Math.random() - 0.5) * 0.1;
  }

  function buildBirds() {
    if (MOBILE || REDUCE) return;
    birds = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0x120c09, fog: true });
    for (let i = 0; i < 5; i++) {
      const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.12), mat);
      wing.position.set(-40 + Math.random() * 20, 9 + Math.random() * 5, -18 - Math.random() * 12);
      birds.add(wing);
      birdState.push({
        mesh: wing as BasicMesh,
        t: Math.random() * Math.PI * 2,
        speed: 0.35 + Math.random() * 0.4,
        amp: 0.4 + Math.random() * 0.5,
        y: wing.position.y,
        z: wing.position.z,
      });
    }
    scene.add(birds);
  }

  function buildMist() {
    mist = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      map: tx(texMist(), { wrap: THREE.ClampToEdgeWrapping }),
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      fog: true,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < (MOBILE ? 2 : 4); i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(28, 3.2), mat.clone());
      m.position.set((i - 1.5) * 8, 0.6 + (i % 2) * 0.3, -6 + i * 3.5);
      m.rotation.x = -0.08;
      mist.add(m);
    }
    town.add(mist);
  }

  function wordmark(parent: Group): void {
    const { c, x } = cvs(2048, 320);
    x.clearRect(0, 0, 2048, 320);
    x.font = '600 210px "Cormorant Garamond", Palatino, serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#f0e2cc';
    x.fillText('BARDEJOV', 1024, 168);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({
      map: t,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      fog: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(22, 3.4), mat) as BasicMesh;
    mesh.position.set(0, 0.04, 6.2);
    mesh.rotation.x = -Math.PI / 2;
    parent.add(mesh);
    wordMesh = mesh;
  }

  function buildTown() {
    town = new THREE.Group();
    scene.add(town);

    const cobble = texCobble();
    const roofC = texRoof();
    roofTex = tx(roofC, { repeat: [2, 1.2] });
    const brickC = texBrick();
    const plasters = [
      texPlaster(214, 196, 168),
      texPlaster(196, 168, 138),
      texPlaster(224, 210, 186),
      texPlaster(186, 154, 122),
      texPlaster(206, 176, 148),
    ];
    setLoad(22);

    floorMat = new THREE.MeshStandardMaterial({
      map: tx(cobble, { repeat: [18, 18], aniso: 16 }),
      roughness: 0.95,
      metalness: 0.02,
      color: 0x6a5c50,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    town.add(floor);

    plazaMat = new THREE.MeshStandardMaterial({
      map: tx(cobble, { repeat: [4, 8], aniso: 16 }),
      roughness: 0.9,
      color: 0x7a6a58,
    });
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 26), plazaMat);
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(0, 0.03, -2);
    plaza.receiveShadow = true;
    town.add(plaza);
    setLoad(38);

    rowHouses(town, 'x', -10.4, 2.05, 11, 12.8, Math.PI, plasters);
    rowHouses(town, 'z', -18.5, 2.35, 12, -12.2, Math.PI / 2, plasters);
    rowHouses(town, 'z', -18.5, 2.35, 12, 12.2, -Math.PI / 2, plasters);
    setLoad(58);

    basilica(town, plasters[2], roofC, brickC);
    townHall(town, plasters[0], roofC);
    walls(town, brickC);
    well(town);
    stalls(town, plasters[1]);
    setLoad(72);

    [
      [-4.8, 8.2],
      [4.8, 8.2],
      [-4.8, 2.2],
      [4.8, 2.2],
      [-4.8, -4.4],
      [4.8, -4.4],
      [-7.2, -10.5],
      [7.2, -10.5],
      [0, 10.4],
      [-9.5, 5.5],
      [9.5, 5.5],
    ].forEach((p) => {
      lantern(town, p[0], p[1]);
    });

    /* Threshold lamps: hall, basilica porch, south gate, well — lit after dusk */
    (
      [
        [0, 2.4, -1.2],
        [0, 3.4, -8.2],
        [0, 2.6, 12.6],
        [1.6, 1.8, 2.4],
      ] as [number, number, number][]
    ).forEach(([x, y, z]) => {
      const lamp = new THREE.PointLight(0xffc070, 0, 12, 2);
      lamp.position.set(x, y, z);
      town.add(lamp);
      thresholds.push(lamp);
    });

    const moonGeo = new THREE.CircleGeometry(2.4, 32);
    moon = new THREE.Mesh(
      moonGeo,
      new THREE.MeshBasicMaterial({ color: 0xe07040, fog: false, toneMapped: false })
    );
    moon.position.set(8.5, 14.5, -28);
    town.add(moon);

    moonGlow = new THREE.Mesh(
      new THREE.CircleGeometry(5.4, 24),
      new THREE.MeshBasicMaterial({
        color: 0xc44520,
        transparent: true,
        opacity: 0.18,
        fog: false,
        depthWrite: false,
      })
    );
    moonGlow.position.copy(moon.position);
    town.add(moonGlow);

    /* Soft moon shaft */
    if (!MOBILE) {
      const shaft = new THREE.Mesh(
        new THREE.PlaneGeometry(4.5, 22),
        new THREE.MeshBasicMaterial({
          color: 0xc44520,
          transparent: true,
          opacity: 0.045,
          depthWrite: false,
          fog: false,
          side: THREE.DoubleSide,
        })
      );
      shaft.position.set(6.2, 6, -18);
      shaft.rotation.z = -0.35;
      shaft.rotation.x = 0.2;
      town.add(shaft);
    }

    wordmark(town);
    buildMist();

    const hill = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 28),
      new THREE.MeshBasicMaterial({ color: 0x1a1410, fog: true })
    );
    hill.position.set(0, 4, -42);
    town.add(hill);
    setLoad(80);

    buildStars();
    if (!REDUCE) buildEmbers();
    buildBirds();
    if (!REDUCE && !MOBILE) buildRain();
    winterSky = new Date().getMonth() <= 2 || new Date().getMonth() >= 10;
    applySeason();
  }

  function buildRain() {
    const n = 220;
    const pos = new Float32Array(n * 3);
    const vel = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 40;
      pos[i * 3 + 1] = Math.random() * 18 + 2;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 40 - 4;
      vel[i] = 8 + Math.random() * 10;
    }
    rainState.pos = pos;
    rainState.vel = vel;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    rain = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.05,
        color: 0xa8b8c8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: true,
      })
    );
    rain.visible = false;
    scene.add(rain);
  }

  function initGL() {
    if (!THREE) throw new Error('three missing');
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !MOBILE,
      alpha: false,
      stencil: false,
      depth: true,
      powerPreference: MOBILE ? 'default' : 'high-performance',
      failIfMajorPerformanceCaveat: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MOBILE ? 1.25 : 1.75));
    renderer.setSize(vpW(), vpH(), false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    renderer.shadowMap.enabled = !MOBILE;
    if (!MOBILE) renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    canvas.addEventListener(
      'webglcontextlost',
      (e: Event) => {
        e.preventDefault();
        document.body.classList.add('no-webgl');
      },
      false
    );

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x120c09);
    fog = new THREE.FogExp2(0x140e0b, 0.036);
    scene.fog = fog;

    camera = new THREE.PerspectiveCamera(36, vpW() / vpH(), 0.25, 180);

    scene.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(90, MOBILE ? 16 : 24, MOBILE ? 12 : 16),
        new THREE.MeshBasicMaterial({
          map: tx(texSky(), { wrap: THREE.ClampToEdgeWrapping }),
          side: THREE.BackSide,
          fog: false,
        })
      )
    );

    hemi = new THREE.HemisphereLight(0x6a8498, 0x3a2014, 0.55);
    scene.add(hemi);
    sun = new THREE.DirectionalLight(0xffd0a8, 0.85);
    sun.position.set(-12, 18, 10);
    sun.castShadow = !MOBILE;
    if (!MOBILE) {
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 60;
      sun.shadow.camera.left = -22;
      sun.shadow.camera.right = 22;
      sun.shadow.camera.top = 18;
      sun.shadow.camera.bottom = -12;
    }
    scene.add(sun);
    fill = new THREE.DirectionalLight(0x8899aa, 0.22);
    fill.position.set(10, 6, 8);
    scene.add(fill);

    buildTown();
    curveP = new THREE.CatmullRomCurve3(
      CAM.map((c) => new THREE.Vector3(c.p[0], c.p[1], c.p[2])),
      false,
      'catmullrom',
      0.42
    );
    curveT = new THREE.CatmullRomCurve3(
      CAM.map((c) => new THREE.Vector3(c.t[0], c.t[1], c.t[2])),
      false,
      'catmullrom',
      0.42
    );
  }

  let _p: Vector3 | undefined;
  let _t: Vector3 | undefined;
  function applyCam(u: number): void {
    if (!THREE || !curveP || !camera) return;
    if (!_p) {
      _p = new THREE.Vector3();
      _t = new THREE.Vector3();
    }
    const p = _p!;
    const look = _t!;
    const n = CAM.length - 1;
    const t = clamp(u / n, 0, 1);
    curveP.getPoint(t, p);
    curveT.getPoint(t, look);
    p.x += RIG.mx * 0.55;
    p.y += RIG.my * 0.25;
    camera.position.copy(p);
    camera.lookAt(look);
    const i = clamp(u, 0, n);
    const a = CAM[Math.floor(i)];
    const b = CAM[Math.min(n, Math.ceil(i))];
    camera.fov = lerp(a.fov, b.fov, i - Math.floor(i));
    camera.aspect = vpW() / vpH();
    camera.updateProjectionMatrix();
    if (wordMesh) wordMesh.material.opacity = clamp(1.05 - u * 0.55, 0.08, 0.9);
  }

  function isWet(code: number | null | undefined): boolean {
    if (code == null) return false;
    return (code >= 51 && code <= 67) || (code >= 71 && code <= 77) || code >= 80;
  }
  function isFoggy(code: number | null | undefined): boolean {
    return code != null && code >= 45 && code <= 48;
  }

  function applySeason() {
    if (!fog) return;
    if (winterSky) {
      if (moon) moon.material.color.set(afterDusk ? 0xc8d0e0 : 0xd8c8b8);
      if (moonGlow) {
        moonGlow.material.color.set(0x8899aa);
        moonGlow.material.opacity = afterDusk ? 0.22 : 0.12;
      }
      fog.color.set(afterDusk ? 0x0c1014 : 0x12161a);
    }
  }

  function setWeather(code: number): void {
    wxCode = code | 0;
    if (!fog) return;
    const wet = isWet(wxCode);
    const foggy = isFoggy(wxCode);
    let dens = afterDusk ? 0.048 : 0.036;
    if (foggy) dens += 0.022;
    if (wet) dens += 0.012;
    if (winterSky) dens += 0.006;
    fog.density = dens;
    if (rain) {
      rain.visible = wet;
      rain.material.opacity = wet ? (afterDusk ? 0.45 : 0.35) : 0;
    }
    if (mist) {
      mist.children.forEach((child) => {
        const m = child as BasicMesh;
        m.material.opacity = foggy || wet ? 0.48 : afterDusk ? 0.4 : 0.26;
      });
    }
  }

  function setAfterDusk(on: boolean): void {
    afterDusk = !!on;
    if (!renderer || !fog) return;
    if (afterDusk) {
      fog.density = 0.048;
      fog.color.set(winterSky ? 0x0c1014 : 0x0e0a08);
      renderer.toneMappingExposure = winterSky ? 0.68 : 0.72;
      if (hemi) hemi.intensity = 0.32;
      if (sun) sun.intensity = 0.45;
      if (fill) fill.intensity = 0.12;
      if (stars) stars.material.opacity = 0.85;
      if (moon) moon.material.color.set(winterSky ? 0xc8d0e0 : 0xd06038);
      if (moonGlow) {
        moonGlow.material.color.set(winterSky ? 0x8899aa : 0xc44520);
        moonGlow.material.opacity = 0.28;
      }
    } else {
      fog.density = 0.036;
      fog.color.set(winterSky ? 0x12161a : 0x140e0b);
      renderer.toneMappingExposure = 0.88;
      if (hemi) hemi.intensity = 0.55;
      if (sun) sun.intensity = 0.85;
      if (fill) fill.intensity = 0.22;
      if (stars) stars.material.opacity = 0.55;
      if (moon) moon.material.color.set(winterSky ? 0xd8c8b8 : 0xe07040);
      if (moonGlow) {
        moonGlow.material.color.set(winterSky ? 0x8899aa : 0xc44520);
        moonGlow.material.opacity = 0.18;
      }
    }
    if (floorMat) floorMat.color.set(afterDusk ? 0x4c433a : 0x6a5c50);
    if (plazaMat) plazaMat.color.set(afterDusk ? 0x5a4e42 : 0x7a6a58);
    thresholds.forEach((l) => {
      l.intensity = afterDusk ? 1.85 : 0;
      l.distance = afterDusk ? 12.5 : 8;
    });
    setWeather(wxCode);
    applySeason();
  }

  function pickAt(clientX: number, clientY: number): string | null {
    if (!THREE || !camera || !renderer || !pickables.length) return null;
    if (!raycaster) {
      raycaster = new THREE.Raycaster();
      pointer = new THREE.Vector2();
    }
    const ptr = pointer;
    if (!ptr) return null;
    const rect = canvas.getBoundingClientRect();
    ptr.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ptr.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ptr, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    const place = hits[0]?.object?.userData?.place;
    return typeof place === 'string' ? place : null;
  }

  function tick(now: number): void {
    const t = now * 0.001;
    lanterns.forEach((l, i) => {
      const base = afterDusk ? 1.35 : 0.95;
      l.intensity = base + Math.sin(now * 0.004 + i * 1.7) * (afterDusk ? 0.28 : 0.18);
      l.distance = afterDusk ? 9.2 : 7.5;
    });
    if (afterDusk) {
      thresholds.forEach((l, i) => {
        l.intensity = 1.45 + Math.sin(now * 0.0034 + i * 1.3) * 0.22;
      });
    }
    if (moon) {
      moon.position.x = 8.5 + Math.sin(now * 0.00012) * 0.4;
      moon.position.y = 14.5 + Math.sin(now * 0.00009) * 0.15;
      if (moonGlow) moonGlow.position.copy(moon.position);
    }
    if (REDUCE) return;

    if (stars) {
      stars.rotation.y = now * 0.000015;
      stars.material.opacity = (afterDusk ? 0.85 : 0.55) * (0.88 + Math.sin(now * 0.0012) * 0.12);
    }

    if (embers && emberState.pos && emberState.vel) {
      const pos = emberState.pos;
      const vel = emberState.vel;
      const n = pos.length / 3;
      const dt = 0.016;
      for (let i = 0; i < n; i++) {
        pos[i * 3] += vel[i * 3] * dt;
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
        pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        vel[i * 3] += Math.sin(t + i) * 0.002;
        if (pos[i * 3 + 1] > 6.5 || Math.abs(pos[i * 3]) > 14) resetEmber(pos, vel, i, false);
      }
      embers.geometry.attributes.position.needsUpdate = true;
      embers.material.opacity = afterDusk ? 0.85 : 0.65;
    }

    smokeState.forEach((s) => {
      const m = s.mesh;
      if (!m) return;
      const rise = ((t * s.speed + s.phase) % 4) / 4;
      m.position.y = s.baseY + rise * 2.4;
      m.position.x += Math.sin(t * 0.4 + s.phase) * 0.002;
      m.material.opacity = (1 - rise) * (afterDusk ? 0.45 : 0.32);
      m.scale.setScalar(0.7 + rise * 1.4);
      if (camera) m.quaternion.copy(camera.quaternion);
    });

    birdState.forEach((b) => {
      b.t += b.speed * 0.016;
      const m = b.mesh;
      m.position.x = -28 + ((b.t * 4) % 56);
      m.position.y = b.y + Math.sin(b.t * 2.2) * b.amp;
      m.position.z = b.z + Math.sin(b.t * 0.7) * 2;
      m.rotation.z = Math.sin(b.t * 8) * 0.35;
    });

    if (mist && !isFoggy(wxCode) && !isWet(wxCode)) {
      mist.children.forEach((child, i) => {
        const m = child as BasicMesh;
        m.position.x = Math.sin(t * 0.08 + i) * 1.2 + (i - 1.5) * 8;
        m.material.opacity = (afterDusk ? 0.4 : 0.26) * (0.85 + Math.sin(t * 0.3 + i) * 0.15);
      });
    }

    if (rain?.visible && rainState.pos && rainState.vel) {
      const pos = rainState.pos;
      const vel = rainState.vel;
      const n = vel.length;
      for (let i = 0; i < n; i++) {
        pos[i * 3 + 1] -= vel[i] * 0.016;
        pos[i * 3] += 0.02;
        if (pos[i * 3 + 1] < 0) {
          pos[i * 3 + 1] = 14 + Math.random() * 6;
          pos[i * 3] = (Math.random() - 0.5) * 40;
          pos[i * 3 + 2] = (Math.random() - 0.5) * 40 - 4;
        }
      }
      rain.geometry.attributes.position.needsUpdate = true;
    }

    /* Keep after-dusk in sync with body class without polling every frame from CSS */
    const duskNow = document.body.classList.contains('is-after-dusk');
    if (duskNow !== afterDusk) setAfterDusk(duskNow);
  }

  initGL();

  return {
    get renderer() {
      return renderer;
    },
    get scene() {
      return scene;
    },
    get camera() {
      return camera;
    },
    get lanterns() {
      return lanterns;
    },
    get moon() {
      return moon;
    },
    get curveP() {
      return curveP;
    },
    get curveT() {
      return curveT;
    },
    applyCam,
    tick,
    setAfterDusk,
    setWeather,
    pickAt,
  } satisfies TownApi;
}
