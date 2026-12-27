import * as THREE from "three";

export interface CameraWall {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const desired = new THREE.Vector3();
const origin = new THREE.Vector3();
const look = new THREE.Vector3();

export function placeShoulderCamera(
  camera: THREE.PerspectiveCamera,
  playerX: number,
  playerZ: number,
  camYaw: number,
  camPitch: number,
  crouch: boolean,
  aiming: boolean,
  walls: CameraWall[],
  ceilingY: number,
  lerp: number,
): void {
  const dist = aiming ? 3.25 : 3.55;
  const shoulder = aiming ? 0.52 : 0.48;
  const height = crouch ? 1.28 : 1.78;
  const sx = Math.cos(camYaw) * shoulder;
  const sz = -Math.sin(camYaw) * shoulder;
  origin.set(playerX + sx * 0.35, height, playerZ + sz * 0.35);
  desired.set(
    playerX - Math.sin(camYaw) * dist + sx,
    Math.min(ceilingY - 0.18, height + camPitch * 1.15),
    playerZ - Math.cos(camYaw) * dist + sz,
  );

  const pulled = pullCamera(origin, desired, walls, ceilingY);
  camera.position.lerp(pulled, lerp);

  look.set(
    playerX + Math.sin(camYaw) * 6 + sx * 0.35,
    height - 0.08 - camPitch * 2.4,
    playerZ + Math.cos(camYaw) * 6 + sz * 0.35,
  );
  camera.lookAt(look);
}

function pullCamera(from: THREE.Vector3, to: THREE.Vector3, walls: CameraWall[], ceilingY: number): THREE.Vector3 {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  let best = 1;
  for (const w of walls) {
    const hit = segmentAabbT(from.x, from.z, to.x, to.z, w);
    if (hit !== null && hit < best) best = hit;
  }
  if (to.y > ceilingY - 0.12) {
    const t = (ceilingY - 0.12 - from.y) / (dy || 0.0001);
    if (t > 0 && t < best) best = t;
  }
  best = Math.max(0.18, best - 0.04);
  desired.set(from.x + dx * best, Math.min(ceilingY - 0.16, from.y + dy * best), from.z + dz * best);
  return desired;
}

function segmentAabbT(x0: number, z0: number, x1: number, z1: number, w: CameraWall): number | null {
  const dx = x1 - x0;
  const dz = z1 - z0;
  let t0 = 0;
  let t1 = 1;
  const clip = (p: number, q: number): boolean => {
    if (Math.abs(p) < 1e-8) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };
  if (!clip(-dx, x0 - w.minX)) return null;
  if (!clip(dx, w.maxX - x0)) return null;
  if (!clip(-dz, z0 - w.minZ)) return null;
  if (!clip(dz, w.maxZ - z0)) return null;
  if (t0 > 0 && t0 < 1) return t0;
  return null;
}
