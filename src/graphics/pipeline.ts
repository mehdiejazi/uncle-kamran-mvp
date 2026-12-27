import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type QualityMode = "auto" | "high" | "mobile";

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    time: { value: 0 },
    vignette: { value: 0.42 },
    grain: { value: 0.045 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float time;
    uniform float vignette;
    uniform float grain;
    varying vec2 vUv;
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      float dist = distance(vUv, vec2(0.5));
      color.rgb *= 1.0 - smoothstep(0.35, 0.92, dist) * vignette;
      float n = hash(vUv * vec2(1920.0, 1080.0) + time) - 0.5;
      color.rgb += n * grain;
      color.rgb = mix(color.rgb, color.rgb * vec3(1.04, 0.98, 0.92), 0.18);
      gl_FragColor = color;
    }
  `,
};

export function isMobileLike(): boolean {
  return window.matchMedia("(pointer: coarse)").matches || Math.min(window.innerWidth, window.innerHeight) < 820;
}

export class GraphicsPipeline {
  readonly renderer: THREE.WebGLRenderer;
  quality: QualityMode = "auto";
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private grade: ShaderPass | null = null;
  private env: THREE.Texture | null = null;
  private pmrem: THREE.PMREMGenerator;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobileLike(), alpha: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.applyQuality();
  }

  effectiveMobile(): boolean {
    if (this.quality === "mobile") return true;
    if (this.quality === "high") return false;
    return isMobileLike();
  }

  pixelCap(): number {
    return this.effectiveMobile() ? 1.5 : 2;
  }

  applyQuality(): void {
    const mobile = this.effectiveMobile();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.pixelCap()));
    this.renderer.shadowMap.enabled = true;
    if (this.bloom) {
      this.bloom.strength = mobile ? 0.32 : 0.44;
      this.bloom.threshold = mobile ? 0.84 : 0.8;
      this.bloom.radius = 0.4;
    }
  }

  cycleQuality(): QualityMode {
    this.quality = this.quality === "auto" ? "high" : this.quality === "high" ? "mobile" : "auto";
    this.applyQuality();
    return this.quality;
  }

  qualityLabel(): string {
    if (this.quality === "high") return "کیفیت: بالا";
    if (this.quality === "mobile") return "کیفیت: موبایل";
    return "کیفیت: خودکار";
  }

  ensureEnvironment(scene: THREE.Scene): void {
    if (!this.env) {
      const room = new RoomEnvironment();
      this.env = this.pmrem.fromScene(room, 0.04).texture;
      room.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      });
    }
    scene.environment = this.env;
  }

  configureShadowLight(light: THREE.DirectionalLight | THREE.SpotLight): void {
    const size = this.effectiveMobile() ? 1024 : 2048;
    light.castShadow = true;
    light.shadow.mapSize.set(size, size);
    light.shadow.bias = -0.00025;
    light.shadow.normalBias = 0.035;
    light.shadow.camera.near = 0.4;
    light.shadow.camera.far = 48;
    if (light instanceof THREE.DirectionalLight) {
      light.shadow.camera.left = -16;
      light.shadow.camera.right = 16;
      light.shadow.camera.top = 16;
      light.shadow.camera.bottom = -16;
    }
  }

  setSize(w: number, h: number): void {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.pixelCap()));
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
    this.bloom?.setSize(w, h);
  }

  render(scene: THREE.Scene, camera: THREE.Camera, time: number): void {
    this.ensureEnvironment(scene);
    if (!this.composer) this.buildComposer(scene, camera);
    const renderPass = this.composer!.passes[0] as RenderPass;
    renderPass.scene = scene;
    renderPass.camera = camera;
    if (this.grade) this.grade.uniforms.time.value = time * 0.001;
    this.composer!.render();
  }

  private buildComposer(scene: THREE.Scene, camera: THREE.Camera): void {
    const size = this.renderer.getSize(new THREE.Vector2());
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(size, this.effectiveMobile() ? 0.32 : 0.44, 0.4, this.effectiveMobile() ? 0.84 : 0.8);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
  }
}

export function makeLightShaft(color: number, height: number, radius: number): THREE.Mesh {
  const geo = new THREE.ConeGeometry(radius, height, 16, 1, true);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = -height / 2;
  return mesh;
}
