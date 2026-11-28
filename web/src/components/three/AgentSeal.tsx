"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, PresentationControls } from "@react-three/drei";
import { SealStone } from "./Props";
import { cssFont, ensureTextures } from "./textures";

/** The agent's own stone, its face carved with the agent's exam kanji. Drag to turn it. */
function Stone({ kanji }: { kanji: string }) {
  const g = useRef<THREE.Group>(null);
  const face = useMemo(() => ({ text: kanji, font: `{px} ${cssFont("--font-brush-kanji", "serif")}` }), [kanji]);
  // swings gently about its own long axis, so the carved face keeps looking at you
  useFrame((s) => {
    if (g.current) g.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.45) * 0.55;
  });
  return (
    <group rotation={[-1.72, 0, 0.22]} position={[0, -0.1, 0]} scale={1.25}>
      <group ref={g}>
        <group position={[0, 0.15, 0]}>
          <SealStone kanji={face} />
        </group>
      </group>
    </group>
  );
}

export default function AgentSeal({ kanji, className = "" }: { kanji: string; className?: string }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    Promise.all([document.fonts.ready, ensureTextures()]).then(() => setReady(true));
  }, []);
  return (
    <div className={className}>
      {ready && (
        <Canvas
          dpr={[1, 1.5]}
          camera={{ fov: 30, position: [0, 0.4, 5.4] }}
          gl={{ antialias: true, alpha: true }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.setClearColor(0x000000, 0);
          }}
        >
          <ambientLight intensity={0.3} />
          <directionalLight position={[-3, 5, 4]} intensity={1.5} color="#fff4e0" />
          <Environment resolution={128}>
            <Lightformer form="rect" intensity={2} position={[0, 5, -3]} scale={[10, 3, 1]} />
            <Lightformer form="rect" intensity={1.2} rotation-y={Math.PI / 2} position={[-5, 1, 0]} scale={[8, 3, 1]} />
            <Lightformer form="ring" intensity={3} position={[2, 2, 5]} scale={2} />
          </Environment>
          <PresentationControls global={false} cursor snap speed={1.4} polar={[-0.4, 0.4]} azimuth={[-1, 1]}>
            <Stone kanji={kanji} />
          </PresentationControls>
          <ContactShadows position={[0, -1.9, 0]} scale={8} blur={2.8} far={4} opacity={0.35} color="#1d2a22" />
        </Canvas>
      )}
    </div>
  );
}
