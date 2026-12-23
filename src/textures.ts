import * as THREE from "three";

function canvas(size: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  if (!g) throw new Error("canvas");
  return { c, g };
}

function noise(g: CanvasRenderingContext2D, size: number, alpha: number): void {
  const img = g.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 40;
    img.data[i] = Math.max(0, Math.min(255, img.data[i]! + n));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1]! + n));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2]! + n));
    img.data[i + 3] = Math.floor(255 * alpha + img.data[i + 3]! * (1 - alpha) * 0 + img.data[i + 3]!);
  }
  g.putImageData(img, 0, 0);
}

export function plasterTexture(): THREE.CanvasTexture {
  const { c, g } = canvas(256);
  g.fillStyle = "#6d6256";
  g.fillRect(0, 0, 256, 256);
  noise(g, 256, 1);
  g.strokeStyle = "rgba(40,32,26,0.45)";
  g.lineWidth = 1;
  for (let i = 0; i < 18; i++) {
    g.beginPath();
    g.moveTo(Math.random() * 256, Math.random() * 256);
    g.lineTo(Math.random() * 256, Math.random() * 256);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function brickTexture(): THREE.CanvasTexture {
  const { c, g } = canvas(256);
  g.fillStyle = "#4a3428";
  g.fillRect(0, 0, 256, 256);
  const bh = 28;
  const bw = 58;
  for (let y = 0, row = 0; y < 256; y += bh, row++) {
    const ox = row % 2 === 0 ? 0 : bw / 2;
    for (let x = -bw; x < 256; x += bw) {
      g.fillStyle = `rgb(${110 + Math.random() * 30},${62 + Math.random() * 18},${42})`;
      g.fillRect(x + ox + 2, y + 2, bw - 4, bh - 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function woodTexture(): THREE.CanvasTexture {
  const { c, g } = canvas(256);
  g.fillStyle = "#5a3b24";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(30,18,10,${0.15 + Math.random() * 0.25})`;
    g.beginPath();
    g.moveTo(0, i * 7);
    g.bezierCurveTo(80, i * 7 + 4, 160, i * 7 - 3, 256, i * 7);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function metalTexture(): THREE.CanvasTexture {
  const { c, g } = canvas(128);
  g.fillStyle = "#3c4248";
  g.fillRect(0, 0, 128, 128);
  noise(g, 128, 1);
  g.fillStyle = "rgba(180,190,200,0.12)";
  for (let i = 0; i < 8; i++) g.fillRect(0, i * 16, 128, 2);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function floorTexture(): THREE.CanvasTexture {
  const { c, g } = canvas(256);
  g.fillStyle = "#2c2824";
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(0,0,0,0.35)";
  for (let i = 0; i <= 256; i += 32) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 256);
    g.stroke();
    g.beginPath();
    g.moveTo(0, i);
    g.lineTo(256, i);
    g.stroke();
  }
  noise(g, 256, 1);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 18);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function marbleTexture(): THREE.CanvasTexture {
  const { c, g } = canvas(512);
  g.fillStyle = "#1a1c20";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(180,190,200,${0.05 + Math.random() * 0.12})`;
    g.lineWidth = 1 + Math.random() * 2;
    g.beginPath();
    g.moveTo(Math.random() * 512, Math.random() * 512);
    g.bezierCurveTo(
      Math.random() * 512,
      Math.random() * 512,
      Math.random() * 512,
      Math.random() * 512,
      Math.random() * 512,
      Math.random() * 512,
    );
    g.stroke();
  }
  g.strokeStyle = "rgba(0,0,0,0.45)";
  for (let i = 0; i < 12; i++) {
    g.beginPath();
    g.moveTo(Math.random() * 512, Math.random() * 512);
    g.lineTo(Math.random() * 512, Math.random() * 512);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function labelTexture(text: string, fg = "#e0a14a", bg = "#1a140f"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = fg;
  g.strokeRect(6, 6, 244, 116);
  g.fillStyle = fg;
  g.font = "bold 42px Vazirmatn, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.direction = "rtl";
  g.fillText(text, 128, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
