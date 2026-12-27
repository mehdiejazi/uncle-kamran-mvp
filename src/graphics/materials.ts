import * as THREE from "three";
import { fbm, hash2 } from "./noise";

export interface SurfaceMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function makeCanvas(size: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  if (!g) throw new Error("canvas");
  return { c, g };
}

function tex(c: HTMLCanvasElement, repeat: number, srgb: boolean): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

function heightToNormal(height: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const { c, g } = makeCanvas(size);
  const img = g.createImageData(size, size);
  const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)]!;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      img.data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

function grayCanvas(size: number, values: Float32Array): HTMLCanvasElement {
  const { c, g } = makeCanvas(size);
  const img = g.createImageData(size, size);
  for (let i = 0; i < values.length; i++) {
    const v = Math.max(0, Math.min(255, Math.round(values[i]! * 255)));
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

function pack(
  albedo: HTMLCanvasElement,
  height: Float32Array,
  rough: Float32Array,
  size: number,
  repeat: number,
  normalStrength: number,
): SurfaceMaps {
  return {
    map: tex(albedo, repeat, true),
    normalMap: tex(heightToNormal(height, size, normalStrength), repeat, false),
    roughnessMap: tex(grayCanvas(size, rough), repeat, false),
  };
}

export function plasterMaps(size = 256): SurfaceMaps {
  const { c, g } = makeCanvas(size);
  const img = g.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm(x / 28, y / 28, 3, 5);
      const stain = Math.max(0, (y / size - 0.72) * 1.6) * fbm(x / 18, y / 10, 9, 3);
      const crack = fbm(x / 9, y / 42, 21, 3) > 0.72 ? 0.18 : 0;
      const i = y * size + x;
      height[i] = n * 0.7 + crack;
      rough[i] = 0.78 + n * 0.16 - stain * 0.12;
      const shade = 118 + n * 46 - stain * 38 - crack * 40;
      const p = i * 4;
      img.data[p] = shade + 10;
      img.data[p + 1] = shade + 2;
      img.data[p + 2] = shade - 10;
      img.data[p + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return pack(c, height, rough, size, 2.4, 2.4);
}

export function brickMaps(size = 256): SurfaceMaps {
  const { c, g } = makeCanvas(size);
  const img = g.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const bh = 28;
  const bw = 58;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const row = Math.floor(y / bh);
      const ox = row % 2 === 0 ? 0 : bw / 2;
      const lx = (x + ox) % bw;
      const ly = y % bh;
      const mortar = lx < 3 || ly < 3;
      const n = fbm(x / 16, y / 16, 5, 4);
      const i = y * size + x;
      height[i] = mortar ? 0.15 : 0.55 + n * 0.25;
      rough[i] = mortar ? 0.92 : 0.8 + n * 0.12;
      const p = i * 4;
      if (mortar) {
        img.data[p] = 62;
        img.data[p + 1] = 54;
        img.data[p + 2] = 46;
      } else {
        img.data[p] = 92 + n * 36;
        img.data[p + 1] = 52 + n * 16;
        img.data[p + 2] = 38 + n * 10;
      }
      img.data[p + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return pack(c, height, rough, size, 3, 3.2);
}

export function woodMaps(size = 256): SurfaceMaps {
  const { c, g } = makeCanvas(size);
  const img = g.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const grain = fbm(x / 48, y / 6, 11, 4);
      const ring = Math.sin((x + grain * 18) * 0.18) * 0.5 + 0.5;
      const i = y * size + x;
      height[i] = grain * 0.45 + ring * 0.2;
      rough[i] = 0.48 + grain * 0.28;
      const p = i * 4;
      img.data[p] = 62 + ring * 38 + grain * 16;
      img.data[p + 1] = 38 + ring * 20;
      img.data[p + 2] = 22 + ring * 10;
      img.data[p + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return pack(c, height, rough, size, 1.6, 1.8);
}

export function metalMaps(size = 256): SurfaceMaps {
  const { c, g } = makeCanvas(size);
  const img = g.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const brush = fbm(x / 3, y / 28, 14, 3);
      const rust = Math.max(0, fbm(x / 14, y / 14, 27, 4) - 0.62) * 2.2;
      const i = y * size + x;
      height[i] = brush * 0.25 + rust * 0.4;
      rough[i] = 0.32 + brush * 0.2 + rust * 0.4;
      const p = i * 4;
      img.data[p] = 78 + brush * 40 + rust * 50;
      img.data[p + 1] = 82 + brush * 36 + rust * 18;
      img.data[p + 2] = 86 + brush * 34;
      img.data[p + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return pack(c, height, rough, size, 2, 1.6);
}

export function floorMaps(size = 256): SurfaceMaps {
  const { c, g } = makeCanvas(size);
  const img = g.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tile = 32;
      const lx = x % tile;
      const ly = y % tile;
      const grout = lx < 2 || ly < 2;
      const wet = fbm(x / 22, y / 22, 33, 4);
      const puddle = wet > 0.62;
      const n = fbm(x / 10, y / 10, 8, 3);
      const i = y * size + x;
      height[i] = grout ? 0.1 : puddle ? 0.22 : 0.4 + n * 0.15;
      rough[i] = grout ? 0.94 : puddle ? 0.2 + (1 - wet) * 0.05 : 0.48 + n * 0.07;
      const p = i * 4;
      const base = grout ? 22 : puddle ? 18 : 34 + n * 12;
      img.data[p] = base + 6;
      img.data[p + 1] = base + 2;
      img.data[p + 2] = base;
      img.data[p + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return pack(c, height, rough, size, 8, 2.2);
}

export function fabricMaps(size = 256): SurfaceMaps {
  const { c, g } = makeCanvas(size);
  const img = g.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const weave = ((x % 4 < 2 ? 1 : 0) ^ (y % 4 < 2 ? 1 : 0)) * 0.15;
      const n = fbm(x / 12, y / 12, 17, 3);
      const i = y * size + x;
      height[i] = weave + n * 0.2;
      rough[i] = 0.78 + n * 0.14;
      const p = i * 4;
      const v = 22 + weave * 40 + n * 10;
      img.data[p] = v + 4;
      img.data[p + 1] = v + 2;
      img.data[p + 2] = v;
      img.data[p + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return pack(c, height, rough, size, 3, 1.2);
}

export function marbleMaps(size = 256): SurfaceMaps {
  const { c, g } = makeCanvas(size);
  const img = g.createImageData(size, size);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const vein = Math.abs(fbm(x / 30, y / 18, 41, 5) - 0.5);
      const crack = hash2(Math.floor(x / 3), Math.floor(y / 3), 4) > 0.985 ? 1 : 0;
      const i = y * size + x;
      height[i] = 0.4 - vein * 0.3 - crack * 0.2;
      rough[i] = 0.18 + vein * 0.35 + crack * 0.3;
      const p = i * 4;
      const v = 28 + vein * 70 - crack * 16;
      img.data[p] = v;
      img.data[p + 1] = v + 2;
      img.data[p + 2] = v + 6;
      img.data[p + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return pack(c, height, rough, size, 4, 2);
}

export interface NoirMaterials {
  plaster: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  fabric: THREE.MeshStandardMaterial;
  marble: THREE.MeshPhysicalMaterial;
  glass: THREE.MeshPhysicalMaterial;
  brass: THREE.MeshStandardMaterial;
}

function std(maps: SurfaceMaps, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: maps.map,
    normalMap: maps.normalMap,
    roughnessMap: maps.roughnessMap,
    roughness: 1,
    metalness: 0.04,
    envMapIntensity: 0.55,
    ...extra,
  });
}

let cached: NoirMaterials | null = null;

export function noirMaterials(): NoirMaterials {
  if (cached) return cached;
  cached = {
    plaster: std(plasterMaps(), { color: 0x6a6e72 }),
    brick: std(brickMaps(), { color: 0xb08970 }),
    wood: std(woodMaps(), { color: 0xc4a07a, roughness: 0.7 }),
    metal: std(metalMaps(), { color: 0x9aa3aa, metalness: 0.72, roughness: 0.45 }),
    floor: std(floorMaps(), { color: 0x6f6a62, metalness: 0.02, roughness: 1, envMapIntensity: 0.12 }),
    fabric: std(fabricMaps(), { color: 0x3a342e }),
    marble: new THREE.MeshPhysicalMaterial({
      map: marbleMaps().map,
      normalMap: marbleMaps().normalMap,
      roughnessMap: marbleMaps().roughnessMap,
      color: 0xb7c0c8,
      metalness: 0.35,
      roughness: 0.28,
      clearcoat: 0.55,
      clearcoatRoughness: 0.2,
      envMapIntensity: 0.9,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x8eacc0,
      metalness: 0.05,
      roughness: 0.08,
      transmission: 0.35,
      transparent: true,
      opacity: 0.42,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.1,
      side: THREE.DoubleSide,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xc6a15a,
      metalness: 0.85,
      roughness: 0.32,
      envMapIntensity: 0.9,
    }),
  };
  return cached;
}

export function applyShadow(root: THREE.Object3D, cast = true, receive = true): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
    }
  });
}
