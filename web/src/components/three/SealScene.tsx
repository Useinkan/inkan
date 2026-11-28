"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Certificate3D, InkSpatter, PasteDish, SealStone, setInk, type SpatterHandle } from "./Props";
import { blobTexture, floorTexture, type PaperPrint } from "./textures";
import { FIELD as FIELDS, useTheme } from "../../lib/theme";

export const FIELD = "#bac6b5";

// ---------------------------------------------------------------- timeline

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const ease = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// the table, seen from above: dish behind on the left, the sheet in front on the right.
// Everything sits right of centre so the hero type on the left stays clear.
export const MARKS = { dish: v3(0.25, 0, -2.1), paper: v3(1.05, 0, 1.05), press: [0.55, 0.1] as [number, number] };

// stone keyframes: hero → over the dish → dipped → over the paper → pressed → set aside
const K = {
  hero: v3(1.55, 1.15, -0.2),
  overDish: v3(MARKS.dish.x, 1.15, MARKS.dish.z),
  dipped: v3(MARKS.dish.x, 0.36, MARKS.dish.z),
  overPaper: v3(MARKS.paper.x + MARKS.press[0], 0.95, MARKS.paper.z + MARKS.press[1]),
  pressed: v3(MARKS.paper.x + MARKS.press[0], 0.024, MARKS.paper.z + MARKS.press[1]),
  // laid on its side behind the sheet, face toward the right, body reaching left
  aside: v3(3.35, 0.525, -0.95),
};

/** Where the stone is at scroll progress p (0..1). */
export function stoneAt(p: number, out = new THREE.Vector3()) {
  if (p < 0.12) return out.copy(K.hero);
  if (p < 0.3) return out.lerpVectors(K.hero, K.overDish, ease(seg(p, 0.12, 0.3)));
  if (p < 0.34) return out.lerpVectors(K.overDish, K.dipped, easeOut(seg(p, 0.3, 0.34)));
  if (p < 0.38) return out.lerpVectors(K.dipped, K.overDish, ease(seg(p, 0.34, 0.38)));
  if (p < 0.52) {
    const t = ease(seg(p, 0.38, 0.52));
    out.lerpVectors(K.overDish, K.overPaper, t);
    out.y += Math.sin(t * Math.PI) * 0.45; // an arc, not a slide
    return out;
  }
  if (p < 0.58) return out.lerpVectors(K.overPaper, K.pressed, easeOut(seg(p, 0.52, 0.58)));
  if (p < 0.62) return out.copy(K.pressed); // hold the press
  const t = ease(seg(p, 0.62, 0.74));
  out.lerpVectors(K.pressed, K.aside, t);
  out.y += Math.sin(t * Math.PI) * 1.2;
  return out;
}

// camera keyframes: [position, target]
const CAM = {
  hero: [v3(-2.0, 2.65, 12.2), v3(-0.75, 1.4, 0)],
  table: [v3(0.2, 4.6, 9.2), v3(0.75, 0.3, -0.1)],
  paper: [v3(1.45, 6.6, 3.9), v3(1.4, 0, 0.95)],
} as const;

// tall screens: the objects sit centred in the upper half, the type below them
const CAM_TALL = {
  hero: [v3(1.1, 3.2, 27.5), v3(1.1, -2.35, 0)], // objects ride high so the headline below them stays clear
  table: [v3(0.9, 7.0, 16.0), v3(0.85, -1.7, -0.3)],
  paper: [v3(1.1, 11.8, 7.6), v3(1.05, 0, 2.9)],
} as const;

export function cameraAt(p: number, pos: THREE.Vector3, target: THREE.Vector3, tall = false) {
  const c = tall ? CAM_TALL : CAM;
  const a = ease(seg(p, 0.1, 0.32));
  const b = ease(seg(p, 0.6, 0.82));
  pos.lerpVectors(c.hero[0], c.table[0], a).lerp(c.paper[0], b);
  target.lerpVectors(c.hero[1], c.table[1], a).lerp(c.paper[1], b);
}

// ---------------------------------------------------------------- warm-up

/** Compiles every shader in parallel (KHR_parallel_shader_compile) before the first frame, so the page never freezes on it. */
function Warmup({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        onReady();
      }
    };
    // give the reconciler one tick to mount the room, then compile it off the main thread
    const id = setTimeout(() => {
      gl.compileAsync(scene, camera).then(finish, finish);
    }, 0);
    const fallback = setTimeout(finish, 4000);
    return () => {
      clearTimeout(id);
      clearTimeout(fallback);
    };
  }, [gl, scene, camera, onReady]);
  return null;
}

// ---------------------------------------------------------------- rig

function Rig({
  progress,
  print,
  reduced,
  quality,
}: {
  progress: MutableRefObject<number>;
  print: PaperPrint;
  reduced: boolean;
  quality: "high" | "low";
}) {
  const stone = useRef<THREE.Group>(null);
  const impression = useRef<THREE.ShaderMaterial>(null);
  const spatter = useRef<SpatterHandle>(null);
  const smooth = useRef(0);
  // scratch vectors, only touched inside the frame loop
  const scratch = useRef({ camPos: new THREE.Vector3(), camTarget: new THREE.Vector3(), at: new THREE.Vector3() });
  const blob = useRef<THREE.Mesh>(null);
  useFrame((state, dt) => {
    const { camera, pointer, size } = state;
    const { camPos, camTarget, at } = scratch.current;
    // follow the scroll with a little inertia
    smooth.current += (progress.current - smooth.current) * Math.min(1, dt * 6);
    const p = smooth.current;
    const t = state.clock.elapsedTime;

    // stone
    const g = stone.current;
    if (g) {
      stoneAt(p, at);
      const idle = 1 - ease(seg(p, 0.06, 0.22));
      const float = reduced ? 0 : Math.sin(t * 0.9) * 0.05 * idle;
      g.position.set(at.x, at.y + float, at.z);
      const sway = reduced ? 0 : Math.sin(t * 0.32) * 0.55;
      g.rotation.y = (sway + pointer.x * 0.35) * idle;
      g.rotation.z = (-0.1 + pointer.y * 0.06) * idle;
      g.rotation.x = (pointer.y * -0.05) * idle;
      // tilt in flight, square when it lands
      const flight = Math.sin(seg(p, 0.12, 0.3) * Math.PI) * 0.18 + Math.sin(seg(p, 0.38, 0.52) * Math.PI) * -0.14;
      g.rotation.z += flight;
      // after the press it is laid down on its side
      g.rotation.z += ease(seg(p, 0.64, 0.76)) * (Math.PI / 2);
      g.rotation.y += ease(seg(p, 0.64, 0.76)) * 0.12;
    }
    // cheap shadow under the stone (used when contact shadows are off): darker and tighter as it nears the table
    if (blob.current && g) {
      const h = Math.max(0, g.position.y);
      blob.current.position.set(g.position.x, 0.03, g.position.z);
      const k = Math.max(0, 1 - h / 3);
      blob.current.scale.setScalar(1.6 + h * 0.6);
      (blob.current.material as THREE.MeshBasicMaterial).opacity = 0.25 + k * 0.55;
    }
    // the paste soaks into the paper from the moment of contact, and the drops that fly settle as specks
    setInk(impression.current, easeOut(seg(p, 0.552, 0.7)));
    spatter.current?.set(seg(p, 0.553, 0.6));

    // camera; pull back on tall screens so the whole table fits
    const aspect = size.width / size.height;
    cameraAt(p, camPos, camTarget, aspect < 0.9);
    // between square and tall, back off a little so nothing is clipped
    const pull = aspect < 1.2 && aspect >= 0.9 ? 1 + (1.2 - aspect) * 0.9 : 1;
    camPos.sub(camTarget).multiplyScalar(pull).add(camTarget);
    // the landing: a short, damped jolt
    const hit = seg(p, 0.548, 0.6);
    if (hit > 0 && hit < 1 && !reduced) {
      const k = (1 - hit) * 0.05;
      camPos.x += Math.sin(hit * 48) * k;
      camPos.y += Math.cos(hit * 41) * k * 0.6;
    }
    camera.position.lerp(camPos, Math.min(1, dt * 8));
    camera.lookAt(camTarget);
  });

  const theme = useTheme();
  const floor = useMemo(() => floorTexture(FIELDS[theme], theme === "night"), [theme]);
  const blobTex = useMemo(() => blobTexture(), []);
  return (
    <>
      <color attach="background" args={[FIELDS[theme]]} />
      {/* the stage: a pool of light on the glaze, fading into the page */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.0, -0.001, 0]}>
        <planeGeometry args={[26, 26]} />
        <meshBasicMaterial map={floor} toneMapped={false} />
      </mesh>
      <SealStone ref={stone} quality={quality} />
      <PasteDish position={MARKS.dish.toArray()} />
      <Certificate3D ref={impression} print={print} impressionAt={MARKS.press} position={MARKS.paper.toArray()} rotation={[0, -0.06, 0]} />
      <InkSpatter ref={spatter} position={[MARKS.paper.x + MARKS.press[0], 0, MARKS.paper.z + MARKS.press[1]]} />
      {quality === "high" ? (
        // soft contact shadows: re-rendered each frame, so only when the device keeps up
        <ContactShadows position={[0, 0.0005, 0]} scale={14} blur={2.6} far={4} opacity={0.42} resolution={512} color="#1d2a22" />
      ) : (
        <>
          <mesh ref={blob} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial map={blobTex} transparent depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[MARKS.dish.x, 0.002, MARKS.dish.z]} scale={2.7}>
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial map={blobTex} transparent opacity={0.7} depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[MARKS.paper.x + 0.06, 0.002, MARKS.paper.z + 0.08]} scale={[4.4, 3.2, 1]}>
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial map={blobTex} transparent opacity={0.35} depthWrite={false} toneMapped={false} />
          </mesh>
        </>
      )}
    </>
  );
}

export function SealScene({
  progress,
  print,
  reduced = false,
  quality: start = "high",
  active = true,
  className,
}: {
  progress: MutableRefObject<number>;
  print: PaperPrint;
  reduced?: boolean;
  quality?: "high" | "low";
  /** false while the stage is off screen: nothing is rendered then */
  active?: boolean;
  className?: string;
}) {
  // starts at the device's guess, then follows the measured frame rate
  const [quality, setQuality] = useState(start);
  // never render more pixels than the screen has: on a 1x display 1.5 would only supersample
  const [maxDpr] = useState(() => (typeof window === "undefined" ? 1 : Math.min(1.5, Math.max(1, window.devicePixelRatio || 1))));
  const [dpr, setDpr] = useState(start === "high" ? maxDpr : 1);
  const [warm, setWarm] = useState(false);
  const onWarm = useCallback(() => setWarm(true), []);
  return (
    <Canvas
      className={className}
      style={{ opacity: warm ? 1 : 0, transition: "opacity 600ms ease" }}
      frameloop={active && warm ? "always" : "never"}
      dpr={dpr}
      camera={{ fov: 30, position: [-2.0, 2.3, 11.6], near: 0.1, far: 80 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
    >
      <ambientLight intensity={0.25} />
      <directionalLight position={[-4, 7, 3]} intensity={1.6} color="#fff4e0" />
      <spotLight position={[3, 6, 4]} angle={0.5} penumbra={0.8} intensity={30} color="#ffe2b0" />
      <PerformanceMonitor
        flipflops={3}
        onDecline={() => {
          setDpr(1);
          setQuality("low");
        }}
        onIncline={() => setDpr((d) => Math.min(maxDpr, d + 0.25))}
      />
      <Environment resolution={128}>
        <Lightformer form="rect" intensity={2.2} position={[0, 6, -4]} scale={[12, 3, 1]} />
        <Lightformer form="rect" intensity={1.4} rotation-y={Math.PI / 2} position={[-6, 2, 0]} scale={[10, 3, 1]} color="#eaf2e6" />
        <Lightformer form="rect" intensity={1.2} rotation-y={-Math.PI / 2} position={[6, 2, 0]} scale={[10, 3, 1]} color="#ffe6bf" />
        <Lightformer form="ring" intensity={4} position={[2.5, 3.5, 5]} scale={2.2} />
      </Environment>
      <Rig progress={progress} print={print} reduced={reduced} quality={quality} />
      <Warmup onReady={onWarm} />
    </Canvas>
  );
}
