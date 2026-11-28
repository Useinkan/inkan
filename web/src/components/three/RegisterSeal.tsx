"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import { Certificate3D, InkSpatter, SealStone, setInk, STONE, type SpatterHandle } from "./Props";
import { cssFont, ensureTextures, type PaperPrint } from "./textures";

export type PressPhase = "idle" | "pressing" | "done";

type Props = {
  name: string;
  kanji: string;
  lines: [string, string][];
  serial: string;
  phase: PressPhase;
  onPressed?: () => void;
};

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const ease = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const PRESS = [0.62, 0.08] as [number, number]; // where the print lands, on the sheet
const PRESS_SECONDS = 2.6;

function Rig({ name, kanji, lines, serial, phase, onPressed }: Props) {
  const stone = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const ink = useRef<THREE.ShaderMaterial>(null);
  const spatter = useRef<SpatterHandle>(null);
  const brush = useMemo(() => cssFont("--font-brush-kanji", "serif"), []);
  const fonts = useMemo(
    () => ({ latin: cssFont("--font-archivo", "sans-serif"), mono: cssFont("--font-martian", "monospace"), kanji: brush }),
    [brush],
  );
  const face = useMemo(() => ({ text: kanji, font: `{px} ${brush}` }), [kanji, brush]);

  // the sheet is redrawn only when typing pauses
  const [printName, setPrintName] = useState(name);
  useEffect(() => {
    const t = setTimeout(() => setPrintName(name), 220);
    return () => clearTimeout(t);
  }, [name]);
  const print: PaperPrint = useMemo(
    () => ({ serial, name: printName || "Your agent", lines, fonts }),
    [serial, printName, lines, fonts],
  );

  // a turn of the stone whenever its kanji is recut
  const turnAt = useRef(-10);
  const lastKanji = useRef(kanji);
  const pressStart = useRef<number | null>(null);
  const reported = useRef(false);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (kanji !== lastKanji.current) {
      lastKanji.current = kanji;
      turnAt.current = t;
    }
    if (phase === "pressing" && pressStart.current == null) pressStart.current = t;
    if (phase === "idle") {
      pressStart.current = null;
      reported.current = false;
    }
    const k = phase === "done" ? 1 : pressStart.current == null ? 0 : clamp((t - pressStart.current) / PRESS_SECONDS);
    if (k >= 1 && phase === "pressing" && !reported.current) {
      reported.current = true;
      onPressed?.();
    }

    // stone: hovering, face toward you → upright over the sheet → down → up and aside
    const g = stone.current;
    if (g) {
      const upright = ease(seg(k, 0, 0.3));
      const down = easeOut(seg(k, 0.3, 0.42));
      const lift = ease(seg(k, 0.6, 0.85));
      const idleBob = (1 - upright) * Math.sin(t * 1.1) * 0.06;
      const x = THREE.MathUtils.lerp(0.25, PRESS[0], upright) + lift * 1.6;
      const z = THREE.MathUtils.lerp(0.2, PRESS[1], upright) - lift * 0.4;
      const y = THREE.MathUtils.lerp(1.0, 0.95, upright) * (1 - down) + 0.024 * down + lift * 1.1 + idleBob;
      g.position.set(x, y, z);
      // tipped so the carved face looks at you, then square to the paper
      g.rotation.x = THREE.MathUtils.lerp(-1.75, 0, upright);
      g.rotation.z = THREE.MathUtils.lerp(0.18, 0, upright) + lift * 0.35;
    }
    if (spin.current) {
      const turn = seg(t, turnAt.current, turnAt.current + 0.9);
      const sway = Math.sin(t * 0.5) * 0.35 * (1 - (k > 0 ? 1 : 0));
      spin.current.rotation.y = easeOut(turn) * Math.PI * 2 + sway;
    }
    setInk(ink.current, easeOut(seg(k, 0.41, 0.95)));
    spatter.current?.set(seg(k, 0.41, 0.6));
  });

  return (
    <>
      <group ref={stone}>
        <group ref={spin}>
          <SealStone kanji={face} signature={name || undefined} inscriptionFont={brush} />
        </group>
      </group>
      <Certificate3D ref={ink} print={print} impressionAt={PRESS} position={[0, 0, 0]} size={[3.2, 2.17]} />
      <InkSpatter ref={spatter} position={[PRESS[0], 0, PRESS[1]]} />
      <ContactShadows position={[0, 0.001, 0]} scale={8} blur={2.4} far={3} opacity={0.4} resolution={512} color="#1d2a22" />
    </>
  );
}

/** The register form's live seal: recut as you choose, pressed when the transaction lands. */
export default function RegisterSeal(p: Props & { className?: string }) {
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    Promise.all([document.fonts.ready, ensureTextures()]).then(() => setReady(true));
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={box} className={p.className}>
      {ready && (
        <Canvas
          dpr={[1, 1.5]}
          frameloop={active ? "always" : "never"}
          camera={{ fov: 32, position: [0.35, 3.5, 4.6] }}
          gl={{ antialias: true, alpha: true }}
          onCreated={({ gl, camera }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.setClearColor(0x000000, 0);
            camera.lookAt(0.32, 0.72, 0.05);
          }}
        >
          <ambientLight intensity={0.3} />
          <directionalLight position={[-3, 6, 3]} intensity={1.5} color="#fff4e0" />
          <Environment resolution={128}>
            <Lightformer form="rect" intensity={2} position={[0, 5, -3]} scale={[10, 3, 1]} />
            <Lightformer form="rect" intensity={1.2} rotation-y={Math.PI / 2} position={[-5, 1, 0]} scale={[8, 3, 1]} />
            <Lightformer form="ring" intensity={3} position={[2, 3, 4]} scale={2} />
          </Environment>
          <Rig {...p} />
        </Canvas>
      )}
    </div>
  );
}

export { STONE };
