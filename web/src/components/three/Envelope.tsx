"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import { drawFibres } from "./proc";
import { cssFont } from "./textures";

/*
  The exam paper in its envelope: a long washi 封筒, flap down and pressed shut with a vermilion 封.
  Sealed until the paper opens; then the flap lifts and the sheet rises out.
*/

const W = 1.35;
const H = 2.7;
const T = 0.035;
const FLAP = 0.62; // flap depth

type Fonts = { brush: string; latin: string; mono: string };

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}
function tex(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const PAPER = "#efe8d8";

/** Front of the envelope: postal boxes in red, the exam written top to bottom. */
function frontTexture(f: Fonts, title: string, id: string) {
  const [c, x] = canvas(540, 1080);
  x.fillStyle = PAPER;
  x.fillRect(0, 0, 540, 1080);
  drawFibres(x as never, 540, 1080);
  // the seven red postal-code boxes every Japanese envelope carries
  x.strokeStyle = "#c8452f";
  x.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    const bx = 190 + i * 44 + (i > 2 ? 14 : 0);
    x.strokeRect(bx, 60, 36, 50);
  }
  x.fillStyle = "#c8452f";
  x.fillRect(190 + 3 * 44 - 9, 84, 12, 3);
  // vertical: 試験 + the paper's title
  x.fillStyle = "#24231e";
  x.font = `150px ${f.brush}`;
  x.textAlign = "center";
  x.fillText("試", 270, 330);
  x.fillText("験", 270, 490);
  x.save();
  x.translate(270, 540);
  x.rotate(Math.PI / 2);
  x.textAlign = "left";
  let size = 56;
  x.font = `800 ${size}px ${f.latin}`;
  while (x.measureText(title).width > 420 && size > 30) {
    size -= 2;
    x.font = `800 ${size}px ${f.latin}`;
  }
  x.fillText(title, 20, size * 0.36);
  x.restore();
  x.fillStyle = "#6c6758";
  x.font = `500 22px ${f.mono}`;
  x.fillText(id, 270, 1000);
  x.fillText("INKAN REGISTRY", 270, 1034);
  return tex(c);
}

/** Back of the envelope, under the flap: paper with the hash written along the seam. */
function backTexture(f: Fonts, hash: string) {
  const [c, x] = canvas(540, 1080);
  x.fillStyle = PAPER;
  x.fillRect(0, 0, 540, 1080);
  drawFibres(x as never, 540, 1080);
  // the two side seams of a 封筒
  x.strokeStyle = "rgba(60,50,30,0.16)";
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(270, 250);
  x.lineTo(270, 1080);
  x.stroke();
  x.fillStyle = "#6c6758";
  x.font = `500 17px ${f.mono}`;
  x.save();
  x.translate(304, 330);
  x.rotate(Math.PI / 2);
  x.fillText(`paper ${hash.slice(0, 26)}`, 0, 0);
  x.fillText(`      ${hash.slice(26)}`, 0, 24);
  x.restore();
  return tex(c);
}

/** The vermilion 封, pressed across the flap's edge. Speckled where the paste missed. */
function sealTexture(f: Fonts) {
  const [c, x] = canvas(256, 256);
  x.fillStyle = "#b8321f";
  x.beginPath();
  x.arc(128, 128, 116, 0, Math.PI * 2);
  x.fill();
  x.globalCompositeOperation = "destination-out";
  x.lineWidth = 7;
  x.beginPath();
  x.arc(128, 128, 100, 0, Math.PI * 2);
  x.stroke();
  x.font = `150px ${f.brush}`;
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText("封", 128, 136);
  for (let i = 0; i < 260; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 40 + Math.random() * 80;
    x.globalAlpha = Math.random() * 0.8;
    x.fillRect(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
  return tex(c);
}

/** The sheet inside: question lines, a corner hash. */
function sheetTexture(f: Fonts, title: string) {
  const [c, x] = canvas(500, 1000);
  x.fillStyle = "#f7f3ea";
  x.fillRect(0, 0, 500, 1000);
  drawFibres(x as never, 500, 1000);
  x.fillStyle = "#24231e";
  x.font = `800 34px ${f.latin}`;
  x.fillText(title, 40, 80);
  x.fillStyle = "rgba(36,35,30,0.22)";
  for (let i = 0; i < 16; i++) {
    const y = 140 + i * 46;
    x.font = `600 18px ${f.mono}`;
    x.fillStyle = "#b8321f";
    x.fillText(String(i + 1).padStart(2, "0"), 40, y + 6);
    x.fillStyle = "rgba(36,35,30,0.22)";
    x.fillRect(84, y, 300 + ((i * 53) % 90), 6);
  }
  return tex(c);
}

/** A triangle-tipped flap shape, hinged on its top edge (y = 0), hanging down. */
function flapGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-W / 2, 0);
  s.lineTo(W / 2, 0);
  s.lineTo(W / 2, -FLAP * 0.55);
  s.lineTo(0, -FLAP);
  s.lineTo(-W / 2, -FLAP * 0.55);
  s.closePath();
  const g = new THREE.ShapeGeometry(s);
  // map UVs to the flap's box so the paper fibres sit right
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) + W / 2) / W;
    uv[i * 2 + 1] = 1 + pos.getY(i) / FLAP;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

function Envelope({ open, title, id, hash }: { open: boolean; title: string; id: string; hash: string }) {
  const root = useRef<THREE.Group>(null);
  const flap = useRef<THREE.Group>(null);
  const sheet = useRef<THREE.Mesh>(null);
  const seal = useRef<THREE.Mesh>(null);
  const fonts = useMemo<Fonts>(
    () => ({
      brush: cssFont("--font-brush-kanji", "serif"),
      latin: cssFont("--font-archivo", "sans-serif"),
      mono: cssFont("--font-martian", "monospace"),
    }),
    [],
  );
  const mats = useMemo(() => {
    const paper = (map?: THREE.Texture) => new THREE.MeshStandardMaterial({ color: "#ffffff", map, roughness: 0.92 });
    const edge = new THREE.MeshStandardMaterial({ color: "#e2d9c4", roughness: 0.95 });
    const fibres = (() => {
      const [c, x] = canvas(256, 128);
      x.fillStyle = PAPER;
      x.fillRect(0, 0, 256, 128);
      drawFibres(x as never, 256, 128);
      return tex(c);
    })();
    return {
      // box faces: +x, -x, +y, -y, +z (back, toward camera), -z (front)
      body: [edge, edge, edge, edge, paper(backTexture(fonts, hash)), paper(frontTexture(fonts, title, id))],
      flap: new THREE.MeshStandardMaterial({ color: "#ffffff", map: fibres, roughness: 0.92, side: THREE.DoubleSide }),
      seal: new THREE.MeshStandardMaterial({ map: sealTexture(fonts), transparent: true, roughness: 0.55, depthWrite: false }),
      sheet: paper(sheetTexture(fonts, title)),
    };
  }, [fonts, hash, title, id]);
  const flapGeo = useMemo(() => flapGeometry(), []);
  const k = useRef(open ? 1 : 0);
  const pointer = useRef(new THREE.Vector2());

  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    k.current += ((open ? 1 : 0) - k.current) * Math.min(1, dt * 2.2);
    const o = k.current;
    pointer.current.lerp(s.pointer, Math.min(1, dt * 3));
    if (root.current) {
      root.current.position.y = Math.sin(t * 0.9) * 0.05;
      // a slow half turn shows the front, then the sealed back, unless the pointer steers it
      // sealed: a slow full turn (front, then the pressed flap); open: faces you so the sheet reads
      const spin = t * 0.38 + Math.PI * 0.85;
      root.current.rotation.y = THREE.MathUtils.lerp(spin, Math.sin(t * 0.4) * 0.25, o) + pointer.current.x * 0.4;
      root.current.rotation.x = -0.08 - pointer.current.y * 0.18;
      root.current.rotation.z = Math.sin(t * 0.5) * 0.03;
    }
    if (flap.current) flap.current.rotation.x = -o * 2.95; // lifts up, standing just past upright
    if (seal.current) {
      seal.current.visible = o < 0.35;
      (seal.current.material as THREE.MeshStandardMaterial).opacity = 1 - o * 2.8;
    }
    if (sheet.current) sheet.current.position.y = -0.2 + o * 1.95;
  });

  return (
    <group ref={root}>
      {/* the sheet, rising out when open (drawn first, sits between back and front) */}
      <mesh ref={sheet} position={[0, -0.2, 0]}>
        <planeGeometry args={[W * 0.88, H * 0.9]} />
        <primitive object={mats.sheet} attach="material" />
      </mesh>
      <mesh material={mats.body} castShadow>
        <boxGeometry args={[W, H, T]} />
      </mesh>
      {/* flap, hinged on the top edge of the back */}
      <group ref={flap} position={[0, H / 2, T / 2 + 0.002]}>
        <mesh geometry={flapGeo} material={mats.flap} />
        <mesh ref={seal} position={[0, -FLAP * 0.9, 0.004]} material={mats.seal}>
          <circleGeometry args={[0.24, 48]} />
        </mesh>
      </group>
    </group>
  );
}

/** Canvas wrapper: waits for fonts, pauses offscreen. */
export default function ExamEnvelope({
  open = false,
  title,
  id,
  hash,
  className = "",
}: {
  open?: boolean;
  title: string;
  id: string;
  hash: string;
  className?: string;
}) {
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    document.fonts.ready.then(() => setReady(true));
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={box} className={className}>
      {ready && (
        <Canvas
          dpr={[1, 1.5]}
          frameloop={active ? "always" : "never"}
          camera={{ fov: 28, position: open ? [0, 1.2, 11.2] : [0, 0.35, 7.0] }}
          gl={{ antialias: true, alpha: true }}
          onCreated={({ gl, camera }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.setClearColor(0x000000, 0);
            camera.lookAt(0, open ? 0.85 : 0, 0);
          }}
        >
          <ambientLight intensity={0.45} />
          <directionalLight position={[-3, 4, 5]} intensity={1.4} color="#fff4e0" />
          <Environment resolution={64}>
            <Lightformer form="rect" intensity={2} position={[0, 4, 4]} scale={[8, 3, 1]} />
            <Lightformer form="rect" intensity={1} rotation-y={Math.PI / 2} position={[-5, 1, 0]} scale={[6, 3, 1]} />
          </Environment>
          <Envelope open={open} title={title} id={id} hash={hash} />
          <ContactShadows position={[0, -1.75, 0]} scale={5} blur={2.8} far={2.5} opacity={0.35} resolution={256} color="#1d2a22" />
        </Canvas>
      )}
    </div>
  );
}
