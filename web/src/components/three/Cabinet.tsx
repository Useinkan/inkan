"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { SealStone, STONE } from "./Props";
import { cssFont, ensureTextures } from "./textures";
import type React from "react";

export type CabinetItem = {
  href: string;
  name: string;
  kanji: string;
  grade: string | null; // "7/8"
  chain: string;
  revoked: boolean;
};

const GAP_X = 1.6;
const GAP_Z = 3.9; // a stone lies 2.75 long, plus its label on the felt
/** Six stones a row on wide screens, three on narrow ones; follows resizes. */
function usePerRow() {
  const [n, setN] = useState(6);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 700px)");
    const on = () => setN(mq.matches ? 6 : 3);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return n;
}

/** One stone lying in its slot, carved face toward you. Hover draws it out of the box. */
function Slot({
  item,
  rank,
  at,
  brush,
  hovered,
  onHover,
  onOpen,
}: {
  item: CabinetItem;
  rank: number;
  at: [number, number];
  brush: string;
  hovered: boolean;
  onHover: (h: boolean) => void;
  onOpen: () => void;
}) {
  const g = useRef<THREE.Group>(null);
  const face = useMemo(() => ({ text: item.kanji, font: `{px} ${brush}` }), [item.kanji, brush]);
  const phase = useMemo(() => rank * 0.9, [rank]);
  useFrame((s, dt) => {
    const el = g.current;
    if (!el) return;
    const k = Math.min(1, dt * 8);
    const out = hovered ? 0.55 : 0;
    el.position.z += (at[1] + out - el.position.z) * k;
    el.position.y += ((hovered ? 0.18 : 0) + STONE.w / 2 - el.position.y) * k;
    const wobble = hovered ? Math.sin(s.clock.elapsedTime * 2 + phase) * 0.08 : 0;
    el.rotation.z += (wobble - el.rotation.z) * k;
  });
  return (
    <group ref={g} position={[at[0], STONE.w / 2, at[1]]}>
      {/* lying on its side, face toward the viewer */}
      <group
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, STONE.h / 2]}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(false);
          document.body.style.cursor = "";
        }}
        onClick={(e) => {
          e.stopPropagation();
          onOpen();
        }}
      >
        <SealStone kanji={face} signature={item.name} inscriptionFont={brush} quality="low" />
      </group>
    </group>
  );
}

/** An empty slot: the pressed-down felt where a stone will lie, and in the first one a faint stone waiting. */
function EmptySlot({ at, ghost }: { at: [number, number]; ghost: boolean }) {
  const g = useRef<THREE.Group>(null);
  const mat = useRef<THREE.MeshPhysicalMaterial>(null);
  useFrame((s) => {
    if (!g.current) return;
    const t = s.clock.elapsedTime;
    g.current.position.y = STONE.w / 2 + 0.25 + Math.sin(t * 1.2) * 0.08;
    if (mat.current) mat.current.opacity = 0.22 + (Math.sin(t * 1.2) * 0.5 + 0.5) * 0.18;
  });
  return (
    <group position={[at[0], 0, at[1]]}>
      {/* the hollow pressed into the felt */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, STONE.h / 2]}>
        <planeGeometry args={[STONE.w + 0.08, STONE.h + 0.08]} />
        <meshStandardMaterial color="#4e140b" roughness={1} />
      </mesh>
      {ghost && (
        <group ref={g} position={[0, STONE.w / 2, 0]}>
          <group rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, STONE.h / 2]}>
            <RoundedBox args={[STONE.w, STONE.h, STONE.w]} radius={STONE.r}>
              <meshPhysicalMaterial ref={mat} color="#e1a94a" emissive="#5a3a10" roughness={0.3} transparent opacity={0.3} depthWrite={false} />
            </RoundedBox>
          </group>
        </group>
      )}
    </group>
  );
}

function Box({ cols, rows }: { cols: number; rows: number }) {
  const w = cols * GAP_X + 0.6;
  const d = rows * GAP_Z + 0.4;
  const lacquer = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: "#1d1410", roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 }),
    [],
  );
  return (
    <group>
      {/* the lacquered box: a floor and four low walls */}
      <RoundedBox args={[w + 0.3, 0.2, d + 0.3]} radius={0.08} position={[0, -0.1, 0]} material={lacquer} receiveShadow />
      {[
        [0, 0.22, -d / 2 - 0.08, w + 0.3, 0.44, 0.16],
        [0, 0.22, d / 2 + 0.08, w + 0.3, 0.44, 0.16],
        [-w / 2 - 0.08, 0.22, 0, 0.16, 0.44, d + 0.3],
        [w / 2 + 0.08, 0.22, 0, 0.16, 0.44, d + 0.3],
      ].map(([x, y, z, sx, sy, sz], i) => (
        <RoundedBox key={i} args={[sx, sy, sz]} radius={0.05} position={[x, y, z]} material={lacquer} />
      ))}
      {/* vermilion felt */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color="#7d2114" roughness={1} />
      </mesh>
    </group>
  );
}

/** Pins each DOM label to the felt just in front of its stone, every frame, without a second React root. */
function Pins({ spots, labels }: { spots: [number, number][]; labels: React.RefObject<(HTMLElement | null)[]> }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    spots.forEach(([x, z], i) => {
      const el = labels.current?.[i];
      if (!el) return;
      v.set(x, 0, z + STONE.h / 2 + 0.35).project(camera);
      el.style.transform = `translate3d(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px, 0) translate(-50%, 0)`;
      el.style.opacity = "1";
    });
  });
  return null;
}

/** Backs the camera off until the whole box fits the frame, whatever the canvas shape. */
function Fit({ cols, rows }: { cols: number; rows: number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const { width, height } = useThree((s) => s.size);
  useEffect(() => {
    const w = cols * GAP_X + 1.2;
    const d = rows * GAP_Z + 1.2;
    const aspect = width / Math.max(1, height);
    const v = THREE.MathUtils.degToRad(camera.fov) / 2;
    const h = Math.atan(Math.tan(v) * aspect);
    const dir = new THREE.Vector3(0, 0.72, 0.92).normalize();
    // fit the width, and the depth as seen from this tilt
    // the front wall sits nearer the camera than the target, so it needs the extra (d / 2) * dir.z
    const dist = Math.max(w / 2 / Math.tan(h) + (d / 2) * dir.z, (d * dir.y + 0.8) / 2 / Math.tan(v)) * 1.06;
    const target = new THREE.Vector3(0, -0.2, 0.15);
    camera.position.copy(target).addScaledVector(dir, dist);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  }, [camera, width, height, cols, rows]);
  return null;
}

function Room({ items, perRow, labels, hover, setHover }: { items: CabinetItem[]; perRow: number; labels: React.RefObject<(HTMLElement | null)[]>; hover: number | null; setHover: React.Dispatch<React.SetStateAction<number | null>> }) {
  const router = useRouter();
  const brush = useMemo(() => cssFont("--font-brush-kanji", "serif"), []);
  const empty = items.length === 0;
  const cols = empty ? perRow : Math.min(perRow, Math.max(1, items.length));
  const rows = empty ? 1 : Math.ceil(items.length / cols);
  // a stone lies from its spot toward the viewer, so spots sit half a stone back to centre it in the box
  const blanks = Array.from({ length: empty ? cols : 0 }, (_, c) => [(c - (cols - 1) / 2) * GAP_X, -STONE.h / 2] as [number, number]);
  const spots = items.map((_, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const inRow = Math.min(cols, items.length - r * cols);
    return [(c - (inRow - 1) / 2) * GAP_X, (r - (rows - 1) / 2) * GAP_Z - STONE.h / 2] as [number, number];
  });
  return (
    <>
      <Fit cols={cols} rows={rows} />
      <Box cols={cols} rows={rows} />
      {items.map((it, i) => (
        <Slot
          key={it.href}
          item={it}
          rank={i}
          at={spots[i]}
          brush={brush}
          hovered={hover === i}
          onHover={(h) => setHover((cur) => (h ? i : cur === i ? null : cur))}
          onOpen={() => router.push(it.href)}
        />
      ))}
      {blanks.map((at, i) => (
        <EmptySlot key={i} at={at} ghost={i === Math.floor((cols - 1) / 2)} />
      ))}
      <Pins spots={spots} labels={labels} />
      <ContactShadows position={[0, -0.2, 0]} scale={18} blur={2.6} far={3} opacity={0.4} resolution={512} color="#1d2a22" />
    </>
  );
}

/** The floor as a box of seals: every agent's stone, best record in front. */
export default function Cabinet({ items, className = "" }: { items: CabinetItem[]; className?: string }) {
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(true);
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const labels = useRef<(HTMLElement | null)[]>([]);
  const perRow = usePerRow();
  useEffect(() => {
    Promise.all([document.fonts.ready, ensureTextures()]).then(() => setReady(true));
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={box} className={`relative ${className}`}>
      {ready && (
        <Canvas
          dpr={[1, 1.5]}
          frameloop={active ? "always" : "never"}
          camera={{ fov: 30, position: [0, 6, 8] }}
          gl={{ antialias: true, alpha: true }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.setClearColor(0x000000, 0);
          }}
        >
          <ambientLight intensity={0.3} />
          <directionalLight position={[-4, 7, 5]} intensity={1.6} color="#fff4e0" />
          <spotLight position={[3, 7, 6]} angle={0.5} penumbra={0.9} intensity={25} color="#ffe2b0" />
          <Environment resolution={128}>
            <Lightformer form="rect" intensity={2.2} position={[0, 6, -4]} scale={[12, 3, 1]} />
            <Lightformer form="rect" intensity={1.2} rotation-y={Math.PI / 2} position={[-6, 2, 0]} scale={[10, 3, 1]} />
            <Lightformer form="ring" intensity={3} position={[2.5, 3.5, 5]} scale={2.2} />
          </Environment>
          <Room items={items} perRow={perRow} labels={labels} hover={hover} setHover={setHover} />
        </Canvas>
      )}
      {ready &&
        perRow === 6 &&
        items.map((it, i) => (
          <a
            key={it.href}
            href={it.href}
            ref={(el) => {
              labels.current[i] = el;
            }}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover((c) => (c === i ? null : c))}
            style={{ opacity: 0 }}
            className={`absolute left-0 top-0 flex w-[120px] flex-col items-center text-center transition-opacity duration-500 ${hover === i ? "z-10" : ""}`}
          >
            <span className="label whitespace-nowrap text-[8.5px] text-washi/55">
              {String(i + 1).padStart(2, "0")} · {it.chain}
            </span>
            <span className={`mt-0.5 line-clamp-2 text-[11.5px] font-semibold leading-tight [font-stretch:110%] sm:text-[12.5px] ${hover === i ? "text-stone" : "text-washi"} transition-colors`}>
              {it.name}
            </span>
            <span className={`num mt-0.5 font-mono text-[10.5px] ${it.revoked ? "text-washi/40 line-through" : it.grade ? "text-stone" : "text-washi/45"}`}>
              {it.revoked ? "revoked" : (it.grade ?? "not sat yet")}
            </span>
          </a>
        ))}
    </div>
  );
}
