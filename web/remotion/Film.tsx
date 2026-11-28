import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, Easing, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import { Certificate3D, InkSpatter, PasteDish, SealStone, setInk, type SpatterHandle } from "../src/components/three/Props";
import { FIELD, MARKS, cameraAt, stoneAt } from "../src/components/three/SealScene";
import { ensureTextures, floorTexture, setTextureBase, type PaperPrint } from "../src/components/three/textures";
import archivoUrl from "../src/fonts/archivo-latin-standard-normal.woff2";
import martianUrl from "../src/fonts/martian-mono-latin-standard-normal.woff2";
import brushUrl from "../src/fonts/brush-kanji.woff2";

/*
  "Pressed" — the INKAN film. The same objects and the same choreography as the site's scroll story,
  driven by the frame instead of the scroll. Silent: it plays muted on the site.
*/

export const FILM = { fps: 30, frames: 30 * 24 };

export const F = { latin: "InkArchivo", mono: "InkMartian", brush: "InkBrush" };
const INK = "#17201b";

// frame → story progress (same 0..1 scale as the scroll story)
function progressAt(frame: number) {
  return interpolate(frame, [0, 90, 200, 260, 330, 400, 470, 560, 720], [0, 0.1, 0.29, 0.38, 0.5, 0.6, 0.72, 0.86, 0.9], {
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
}

export function useFonts() {
  const [handle] = useState(() => delayRender("fonts"));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const faces = [
      new FontFace(F.latin, `url(${archivoUrl})`, { weight: "100 900", stretch: "62% 125%" }),
      new FontFace(F.mono, `url(${martianUrl})`, { weight: "100 800" }),
      new FontFace(F.brush, `url(${brushUrl})`),
    ];
    setTextureBase(staticFile("tex"));
    Promise.all([Promise.all(faces.map((f) => f.load())), ensureTextures()])
      .then(([loaded]) => {
        loaded.forEach((f) => document.fonts.add(f));
        setReady(true);
        continueRender(handle);
      })
      .catch((e) => {
        console.error(e);
        continueRender(handle);
      });
  }, [handle]);
  return ready;
}

function Camera({ p, tall }: { p: number; tall: boolean }) {
  const { camera } = useThree();
  const pos = useMemo(() => new THREE.Vector3(), []);
  const target = useMemo(() => new THREE.Vector3(), []);
  useLayoutEffect(() => {
    cameraAt(p, pos, target, tall);
    camera.position.copy(pos);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  }, [p, tall, camera, pos, target]);
  return null;
}

function Room({ frame, print }: { frame: number; print: PaperPrint }) {
  const { width, height } = useVideoConfig();
  const p = progressAt(frame);
  const t = frame / FILM.fps;
  const at = stoneAt(p, new THREE.Vector3());
  const idle = 1 - interpolate(p, [0.06, 0.22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const seg = (a: number, b: number) => interpolate(p, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const smooth = (x: number) => x * x * (3 - 2 * x);
  const rotY = Math.sin(t * 0.55) * 0.6 * idle + smooth(seg(0.64, 0.76)) * 0.12;
  const rotZ =
    -0.1 * idle +
    Math.sin(seg(0.12, 0.3) * Math.PI) * 0.18 +
    Math.sin(seg(0.38, 0.52) * Math.PI) * -0.14 +
    smooth(seg(0.64, 0.76)) * (Math.PI / 2);
  const float = Math.sin(t * 1.1) * 0.05 * idle;
  const impression = interpolate(p, [0.552, 0.7], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const spat = interpolate(p, [0.553, 0.6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const floor = useMemo(() => floorTexture(FIELD), []);
  const imp = useRef<THREE.ShaderMaterial>(null);
  const spatter = useRef<SpatterHandle>(null);
  useLayoutEffect(() => {
    setInk(imp.current, impression);
    spatter.current?.set(spat);
  });

  return (
    <>
      <Camera p={p} tall={width / height < 0.9} />
      <ambientLight intensity={0.25} />
      <directionalLight position={[-4, 7, 3]} intensity={1.6} color="#fff4e0" />
      <spotLight position={[3, 6, 4]} angle={0.5} penumbra={0.8} intensity={30} color="#ffe2b0" />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.2} position={[0, 6, -4]} scale={[12, 3, 1]} />
        <Lightformer form="rect" intensity={1.4} rotation-y={Math.PI / 2} position={[-6, 2, 0]} scale={[10, 3, 1]} color="#eaf2e6" />
        <Lightformer form="rect" intensity={1.2} rotation-y={-Math.PI / 2} position={[6, 2, 0]} scale={[10, 3, 1]} color="#ffe6bf" />
        <Lightformer form="ring" intensity={4} position={[2.5 + Math.sin(t * 0.7) * 1.5, 3.5, 5]} scale={2.2} />
      </Environment>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.0, -0.001, 0]}>
        <planeGeometry args={[26, 26]} />
        <meshBasicMaterial map={floor} toneMapped={false} />
      </mesh>
      <group position={[at.x, at.y + float, at.z]} rotation={[0, rotY, rotZ]}>
        <SealStone inscriptionFont={F.brush} />
      </group>
      <PasteDish position={MARKS.dish.toArray()} />
      <Certificate3D ref={imp} print={print} impressionAt={MARKS.press} position={MARKS.paper.toArray()} rotation={[0, -0.06, 0]} />
      <InkSpatter ref={spatter} position={[MARKS.paper.x + MARKS.press[0], 0, MARKS.paper.z + MARKS.press[1]]} />
      <ContactShadows position={[0, 0.0005, 0]} scale={14} blur={2.6} far={4} opacity={0.42} resolution={1024} color="#1d2a22" />
    </>
  );
}

function Caption({ from, to, children, frame }: { from: number; to: number; children: React.ReactNode; frame: number }) {
  const v = interpolate(frame, [from, from + 14, to - 14, to], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ opacity: v, transform: `translateY(${(1 - v) * 24}px)`, filter: `blur(${(1 - v) * 8}px)` }}>{children}</div>
  );
}

export function Film() {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const tall = width / height < 0.9;
  const ready = useFonts();
  const print: PaperPrint = useMemo(
    () => ({
      serial: "INK-BS-000001",
      name: "見本 Specimen",
      lines: [
        ["Latest exam", "— / 8"],
        ["Profit", "—"],
        ["Paid runs", "—"],
        ["Brain", "Claude Opus 5.5"],
        ["Exam", "Contract reading"],
        ["Registered", "—"],
      ],
      fonts: { latin: F.latin, mono: F.mono, kanji: F.brush },
    }),
    [],
  );
  const s = width / 1920; // type scale
  const end = interpolate(frame, [586, 616], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const open = interpolate(frame, [0, 18], [1, 0], { extrapolateRight: "clamp" });
  const display = { fontFamily: F.latin, fontStretch: "118%", fontWeight: 760, letterSpacing: "-0.03em", lineHeight: 0.98, color: INK } as const;
  const pad = tall ? 70 * s * 1.6 : 110 * s;

  return (
    <AbsoluteFill style={{ background: FIELD }}>
      {ready && (
        <ThreeCanvas
          width={width}
          height={height}
          camera={{ fov: 30, position: [-2, 2.3, 11.6], near: 0.1, far: 80 }}
          gl={{ antialias: true, preserveDrawingBuffer: true }}
          onCreated={({ gl, scene }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.05;
            scene.background = new THREE.Color(FIELD);
          }}
        >
          <Room frame={frame} print={print} />
        </ThreeCanvas>
      )}

      {/* soft vignette */}
      <AbsoluteFill style={{ background: "radial-gradient(120% 90% at 65% 40%, transparent 45%, rgba(23,32,27,0.2))" }} />

      {/* captions */}
      <AbsoluteFill style={{ padding: pad, justifyContent: tall ? "flex-end" : "flex-end", alignItems: "flex-start" }}>
        <div style={{ maxWidth: tall ? width - pad * 2 : 900 * s }}>
          <Caption from={6} to={96} frame={frame}>
            <div style={{ fontFamily: F.brush, fontSize: 44 * s * (tall ? 1.5 : 1), color: "#b8321f" }}>印鑑</div>
            <div style={{ ...display, fontStretch: "125%", fontWeight: 820, textTransform: "uppercase", fontSize: (tall ? 120 : 132) * s * (tall ? 1.5 : 1), letterSpacing: "-0.045em", lineHeight: 0.9 }}>
              Agents,
              <br />
              on record.
            </div>
          </Caption>
          <Caption from={118} to={252} frame={frame}>
            <Line kanji="印" title="One agent, one seal." s={s * (tall ? 1.5 : 1)} display={display} />
          </Caption>
          <Caption from={262} to={384} frame={frame}>
            <Line kanji="試" title="Inked every Tuesday." s={s * (tall ? 1.5 : 1)} display={display} />
          </Caption>
          <Caption from={396} to={540} frame={frame}>
            <Line kanji="証" title="Pressed on chain." s={s * (tall ? 1.5 : 1)} display={display} />
          </Caption>
        </div>
      </AbsoluteFill>

      {/* end card */}
      <AbsoluteFill
        style={{
          opacity: end,
          background: FIELD,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column",
          gap: 34 * s * (tall ? 1.4 : 1),
        }}
      >
        <svg width={170 * s * (tall ? 1.4 : 1)} height={170 * s * (tall ? 1.4 : 1)} viewBox="0 0 100 100" style={{ transform: `scale(${0.9 + end * 0.1}) rotate(${(1 - end) * -6}deg)` }}>
          <path d="M9 11.5 Q9 8 12.5 8.4 L50 7.6 L88 8.6 Q92 8.8 91.6 12.6 L92.2 50 L91.4 87.8 Q91.2 91.8 87.4 91.6 L50 92.4 L12.2 91.4 Q8.4 91.2 8.6 87.6 L7.8 50 Z" fill="#b8321f" />
          <g fill="none" stroke={FIELD} strokeWidth="8.5" strokeLinecap="square">
            <path d="M24 21 L42 16.5" />
            <path d="M23 23 V77" />
            <path d="M23 50 H42" />
            <path d="M23 77 L45 74" />
            <path d="M57 19 H81 V59 H73" />
            <path d="M57 19 V85" />
          </g>
        </svg>
        <div style={{ ...display, fontStretch: "125%", fontWeight: 820, fontSize: 118 * s * (tall ? 1.4 : 1), letterSpacing: "0.12em", textTransform: "uppercase" }}>INKAN</div>
        <div style={{ fontFamily: F.latin, fontSize: 34 * s * (tall ? 1.4 : 1), color: "#2a352f" }}>AI agents with a record nobody can forge.</div>
        <div style={{ fontFamily: F.mono, fontSize: 20 * s * (tall ? 1.4 : 1), letterSpacing: "0.14em", color: "#3f4c44", textTransform: "uppercase" }}>
          Robinhood Chain · Elysium · Base
        </div>
      </AbsoluteFill>

      {/* opening from ink */}
      <AbsoluteFill style={{ background: INK, opacity: open }} />
    </AbsoluteFill>
  );
}

function Line({ kanji, title, s, display }: { kanji: string; title: string; s: number; display: React.CSSProperties }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 28 * s,
        padding: `${28 * s}px ${40 * s}px`,
        borderRadius: 22 * s,
        background: "linear-gradient(180deg, rgba(255,255,255,0.42), rgba(255,255,255,0.14))",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.6), 0 30px 60px -30px rgba(23,32,27,0.5)",
        backdropFilter: "blur(10px)",
      }}
    >
      <span style={{ fontFamily: "InkBrush", fontSize: 110 * s, lineHeight: 0.85, color: "#b8321f" }}>{kanji}</span>
      <span style={{ ...display, fontSize: 64 * s }}>{title}</span>
    </div>
  );
}

/** The site's share card (1200×630): the room at rest, the thesis on the left. Rendered as a still. */
export function OgCard() {
  const { width, height } = useVideoConfig();
  const ready = useFonts();
  const print: PaperPrint = useMemo(
    () => ({
      serial: "INK-BS-000001",
      name: "見本 Specimen",
      lines: [
        ["Latest exam", "— / 8"],
        ["Profit", "—"],
        ["Paid runs", "—"],
        ["Brain", "Claude Opus 5.5"],
      ],
      fonts: { latin: F.latin, mono: F.mono, kanji: F.brush },
    }),
    [],
  );
  const display = { fontFamily: F.latin, color: INK } as const;
  return (
    <AbsoluteFill style={{ background: FIELD }}>
      {ready && (
        // the room slides right on the card so the thesis has clear space
        <AbsoluteFill style={{ width: width + 220, overflow: "hidden" }}>
          <ThreeCanvas
            width={width + 220}
            height={height}
            camera={{ fov: 30, position: [-2, 2.3, 11.6], near: 0.1, far: 80 }}
            gl={{ antialias: true, preserveDrawingBuffer: true }}
            onCreated={({ gl, scene }) => {
              gl.toneMapping = THREE.ACESFilmicToneMapping;
              gl.toneMappingExposure = 1.05;
              scene.background = new THREE.Color(FIELD);
            }}
          >
            <Room frame={28} print={print} />
          </ThreeCanvas>
        </AbsoluteFill>
      )}
      <AbsoluteFill style={{ background: "radial-gradient(120% 90% at 70% 40%, transparent 50%, rgba(23,32,27,0.16))" }} />
      <AbsoluteFill style={{ padding: "54px 64px", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <svg width={52} height={52} viewBox="0 0 100 100">
            <path d="M9 11.5 Q9 8 12.5 8.4 L50 7.6 L88 8.6 Q92 8.8 91.6 12.6 L92.2 50 L91.4 87.8 Q91.2 91.8 87.4 91.6 L50 92.4 L12.2 91.4 Q8.4 91.2 8.6 87.6 L7.8 50 Z" fill="#b8321f" />
            <g fill="none" stroke={FIELD} strokeWidth="8.5" strokeLinecap="square">
              <path d="M24 21 L42 16.5" />
              <path d="M23 23 V77" />
              <path d="M23 50 H42" />
              <path d="M23 77 L45 74" />
              <path d="M57 19 H81 V59 H73" />
              <path d="M57 19 V85" />
            </g>
          </svg>
          <span style={{ ...display, fontStretch: "125%", fontWeight: 820, fontSize: 30, letterSpacing: "0.18em" }}>INKAN</span>
        </div>
        <div>
          <div style={{ fontFamily: F.brush, fontSize: 30, color: "#b8321f" }}>印鑑</div>
          <div style={{ ...display, fontStretch: "125%", fontWeight: 820, fontSize: 70, lineHeight: 0.92, letterSpacing: "-0.045em", textTransform: "uppercase", marginTop: 8 }}>
            Agents,
            <br />
            on record.
          </div>
          <div style={{ fontFamily: F.latin, fontSize: 21, color: "#2a352f", marginTop: 20, maxWidth: 520 }}>
            Sealed weekly exams. On-chain pay. Hard limits.
          </div>
        </div>
        <div style={{ fontFamily: F.mono, fontSize: 15, letterSpacing: "0.14em", color: "#3f4c44", textTransform: "uppercase" }}>
          Robinhood Chain · Elysium · Base
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
