import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { decal, solid } from "./glass";

/** เครื่องนับอนุภาคแบบตั้งโต๊ะ จุดกำเนิดที่กลางตัวเครื่อง หันหน้าไปทาง +z */
export function createCounter(name: string, digits: number) {
  const group = new THREE.Group();
  const add = <M extends THREE.Material>(geo: THREE.BufferGeometry, mat: M, x: number, y: number, z: number, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = shadow;
    group.add(m);
    return m;
  };
  add(new RoundedBoxGeometry(0.2, 0.1, 0.12, 3, 0.006), solid("#e3ddcd", 0.45), 0, 0, 0);
  add(new RoundedBoxGeometry(0.188, 0.088, 0.004, 3, 0.002), solid("#2a3038", 0.5), 0, 0, 0.0595);
  const face = decal(0.12, 0.04, 5000, () => {});
  face.material.dispose();
  add(face.geometry, new THREE.MeshBasicMaterial({ map: face.map, toneMapped: false }), -0.02, 0.014, 0.0622, false);
  const plate = decal(0.18, 0.016, 5000, (c, W, H) => {
    c.fillStyle = "#2a3038";
    c.fillRect(0, 0, W, H);
    c.fillStyle = "#e8e4d6";
    c.font = `600 ${H * 0.5}px sans-serif`;
    c.textBaseline = "middle";
    c.fillText(name, H * 0.4, H / 2);
  });
  plate.position.set(0, -0.03, 0.0622);
  group.add(plate);
  const bulb = add(new THREE.SphereGeometry(0.0055, 20, 14), new THREE.MeshBasicMaterial(), 0.066, 0.014, 0.063, false);
  const lamp = (on: boolean) => void (on ? bulb.material.color.set("#ff3a24").multiplyScalar(2) : bulb.material.color.set("#3a0d0a"));
  lamp(false);
  return {
    group,
    lamp,
    show: (n: number, note: string) =>
      face.paint((c, W, H) => {
        c.fillStyle = "#0b0405";
        c.fillRect(0, 0, W, H);
        c.fillStyle = "#ff4a3d";
        c.textBaseline = "middle";
        c.textAlign = "right";
        c.font = `700 ${H * Math.min(0.68, 3 / digits)}px ui-monospace, Consolas, monospace`;
        c.fillText(String(n).padStart(digits, "0"), W * (digits > 4 ? 0.66 : 0.58), H * 0.53);
        c.font = `600 ${H * 0.3}px ui-monospace, Consolas, monospace`;
        c.fillText(note, W * 0.97, H * (digits > 4 ? 0.8 : 0.68));
      }),
  };
}

/** ขบวนคลื่นสั้น ๆ แทนโฟตอน วางตัวตามแกน x */
export function wavePacket(length: number, height: number, cycles: number, thick: number) {
  const n = Math.max(40, cycles * 12);
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n - 0.5;
    return new THREE.Vector3(t * length, height * Math.cos(t * Math.PI) * Math.sin(t * cycles * Math.PI * 2), 0);
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, thick, 6);
}
