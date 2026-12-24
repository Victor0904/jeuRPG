import * as THREE from 'three';
export default function (root: HTMLElement) {
  const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(innerWidth, innerHeight); root.append(r.domElement);
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 100); c.position.set(0, 1, 4);
  const m = new THREE.Mesh(new THREE.TorusKnotGeometry(0.8, 0.3, 256, 32), new THREE.MeshStandardMaterial({ color: 0xc9963f, metalness: 0.8, roughness: 0.4 }));
  s.add(m, new THREE.HemisphereLight(0xffffff, 0x3a2e22, 3));
  r.setAnimationLoop((t) => { m.rotation.y = t / 1000; r.render(s, c); (window as any).__ready = true; });
}
