import * as THREE from "three";

/** เครื่องแก้ว ของเหลว และป้ายสเกล ที่กิจกรรมบทที่ 17 ใช้ร่วมกัน */
export const glassMaterial = () =>
  new THREE.MeshPhysicalMaterial({ color: "#eaf6f8", roughness: 0.04, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 0.8 });

export const liquidMaterial = (color: string, opacity: number) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.12, transparent: true, opacity, depthWrite: false, envMapIntensity: 0.4, specularIntensity: 0.4 });

/** ภาชนะแก้วทรงกระบอก จุดกำเนิดที่ก้นด้านนอก */
export function vessel(r: number, h: number, wall = 0.0015, floor = 0.002) {
  const p = [[0, 0], [r, 0], [r, h - 0.001], [r + 0.0012, h], [r - wall, h], [r - wall, floor], [0, floor]].map(([x, y]) => new THREE.Vector2(x, y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(p, 64), glassMaterial());
  m.renderOrder = 4;
  return m;
}

/** ของเหลวทรงกระบอกที่ปรับระดับได้ จุดกำเนิดที่ก้น */
export function column(r: number, color: string, opacity: number) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 48), liquidMaterial(color, opacity));
  m.geometry.translate(0, 0.5, 0);
  m.renderOrder = 2;
  return Object.assign(m, {
    level(h: number) {
      m.visible = h > 1e-5;
      m.scale.y = Math.max(h, 1e-5);
    },
    paint(c: string, o: number) {
      m.material.color.set(c);
      m.material.opacity = o;
    },
  });
}

/** แผ่นภาพที่วาดเอง เช่น สเกลและตัวเลข หันหน้าไปทาง +z */
export function decal(w: number, h: number, pxPerMetre: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void, clear = false) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * pxPerMetre);
  canvas.height = Math.round(h * pxPerMetre);
  const ink = canvas.getContext("2d")!;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const paint = (f: typeof draw) => {
    ink.clearRect(0, 0, canvas.width, canvas.height);
    f(ink, canvas.width, canvas.height);
    map.needsUpdate = true;
  };
  paint(draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.7, transparent: clear, depthWrite: !clear, polygonOffset: true, polygonOffsetFactor: -2 }));
  if (clear) m.renderOrder = 6;
  return Object.assign(m, { paint, map });
}

export const solid = (color: string, roughness = 0.5, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
