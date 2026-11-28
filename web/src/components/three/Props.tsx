"use client";

import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBox } from "@react-three/drei";
import type { ThreeElements } from "@react-three/fiber";
import { baked, cssFont, inscriptionTexture, kanjiFaceTexture, paperTexture, type PaperPrint } from "./textures";

/*
  The three objects of the seal room. Units: 1 = about 2 cm. The table is y = 0.
  The stone's origin is the centre of its face, so placing it at y = 0 means "pressed".
*/

export const STONE = { w: 1.05, h: 2.75, r: 0.12 };

export const SealStone = forwardRef<
  THREE.Group,
  {
    kanji?: { text: string; font: string };
    quality?: "high" | "low";
    inscriptionFont?: string;
    /** a name in gold leaf under the side inscription (the agent's), instead of INKAN */
    signature?: string;
  }
>(function SealStone({ kanji, quality = "high", inscriptionFont, signature }, ref) {
  // surfaces are baked at build time (scripts/bake-textures.mts); call ensureTextures() before mounting
  const face = useMemo(() => (kanji ? kanjiFaceTexture(kanji) : baked("face-seal")), [kanji]);
  const inscription = useMemo(
    () => inscriptionTexture(inscriptionFont ?? cssFont("--font-brush-kanji", "serif"), "印鑑", signature),
    [inscriptionFont, signature],
  );
  const material = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: baked("stone"),
        roughnessMap: baked("stone-rough"),
        roughness: 0.42,
        // no transmission: it costs a second full render of the scene every frame
        clearcoat: quality === "high" ? 0.75 : 0.5,
        clearcoatRoughness: 0.22,
        sheen: quality === "high" ? 0.4 : 0,
        sheenColor: new THREE.Color("#ffe1a8"),
        sheenRoughness: 0.5,
      }),
    [quality],
  );
  return (
    <group ref={ref}>
      <RoundedBox
        args={[STONE.w, STONE.h, STONE.w]}
        radius={STONE.r}
        smoothness={6}
        position={[0, STONE.h / 2, 0]}
        material={material}
        castShadow
      />
      {/* gold-leaf side inscription */}
      <mesh position={[0, STONE.h * 0.58, STONE.w / 2 + 0.002]}>
        <planeGeometry args={[0.26, 1.04]} />
        <meshStandardMaterial
          map={inscription}
          emissiveMap={inscription}
          emissive="#b8892a"
          emissiveIntensity={0.55}
          transparent
          metalness={0.45}
          roughness={0.32}
          depthWrite={false}
        />
      </mesh>
      {/* the inked face */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.003, 0]}>
        <planeGeometry args={[STONE.w - STONE.r * 1.6, STONE.w - STONE.r * 1.6]} />
        <meshStandardMaterial map={face} roughness={0.85} />
      </mesh>
    </group>
  );
});

/** A celadon porcelain dish of vermilion seal paste. */
export function PasteDish(props: ThreeElements["group"]) {
  const paste = baked("paste");
  const glaze = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#c9d6c4",
        roughness: 0.18,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        sheen: 0.3,
      }),
    [],
  );
  return (
    <group {...props}>
      <mesh position={[0, 0.2, 0]} material={glaze} castShadow>
        <cylinderGeometry args={[0.98, 0.9, 0.4, 96, 1, false]} />
      </mesh>
      <mesh position={[0, 0.4, 0]} rotation={[Math.PI / 2, 0, 0]} material={glaze}>
        <torusGeometry args={[0.93, 0.045, 16, 96]} />
      </mesh>
      {/* the paste, slightly domed */}
      <mesh position={[0, 0.33, 0]} scale={[1, 0.1, 1]}>
        <sphereGeometry args={[0.86, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial map={paste} roughness={0.92} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------- the print: ink that soaks in

const INK_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const INK_FRAG = /* glsl */ `
  uniform sampler2D map;
  uniform float uProgress;
  varying vec2 vUv;
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1.0, 0.0)), u.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  void main() {
    vec4 c = texture2D(map, vUv);
    // the paste reaches the paper from the centre out, along the fibres, never in a clean circle
    float d = length(vUv - 0.5) * 1.42;
    float edge = n(vUv * 9.0) * 0.22 + n(vUv * 31.0) * 0.08;
    float front = uProgress * 1.4;
    float m = smoothstep(front, front - 0.12, d + edge);
    // fresh paste is darker and wet for a moment, then dries to vermilion
    float wet = smoothstep(0.0, 0.25, uProgress) * (1.0 - smoothstep(0.55, 1.0, uProgress));
    vec3 col = mix(c.rgb, c.rgb * 0.72, wet * 0.65);
    gl_FragColor = vec4(col, c.a * m);
    #include <colorspace_fragment>
  }
`;

export function inkMaterial(map: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uProgress: { value: 0 } },
    vertexShader: INK_VERT,
    fragmentShader: INK_FRAG,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}

/** Set how far the paste has soaked in (0 nothing, 1 dry print). */
export function setInk(m: THREE.ShaderMaterial | null | undefined, v: number) {
  if (m) m.uniforms.uProgress.value = v;
}

// ---------------------------------------------------------------- spatter: drops that fly when the stone lands

const DROPS = 14;

export type SpatterHandle = { set: (t: number) => void };

/** The same drops every time for a given seed (Park-Miller). */
function spatterDrops(seed: number) {
  const out: { a: number; dist: number; lift: number; size: number; delay: number }[] = [];
  let s = seed;
  for (let i = 0; i < DROPS; i++) {
    const v: number[] = [];
    for (let j = 0; j < 5; j++) {
      s = (s * 16807) % 2147483647;
      v.push(s / 2147483647);
    }
    out.push({ a: v[0] * Math.PI * 2, dist: 0.56 + v[1] * 0.3, lift: 0.04 + v[2] * 0.12, size: 0.004 + v[3] * 0.009, delay: v[4] * 0.25 });
  }
  return out;
}

/** Drops of paste thrown out when the stone lands; they fall and stay as specks on the paper. */
export const InkSpatter = forwardRef<SpatterHandle, ThreeElements["group"] & { seed?: number }>(function InkSpatter(
  { seed = 5, ...group },
  ref,
) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const drops = useMemo(() => spatterDrops(seed), [seed]);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const scl = useMemo(() => new THREE.Vector3(), []);

  useImperativeHandle(
    ref,
    () => ({
      set(t: number) {
        const im = mesh.current;
        if (!im) return;
        drops.forEach((d, i) => {
          const k = Math.min(1, Math.max(0, (t - d.delay) / (1 - d.delay)));
          const out = 1 - Math.pow(1 - k, 3);
          const r = d.dist * out;
          // a short arc, then flat on the paper
          const y = 0.024 + Math.sin(Math.min(1, k * 1.3) * Math.PI) * d.lift;
          pos.set(Math.cos(d.a) * r, y, Math.sin(d.a) * r);
          const landed = k >= 1 ? 1 : 0;
          const sz = k <= 0 ? 0 : d.size * (landed ? 1.3 : 1);
          scl.set(sz, landed ? sz * 0.12 : sz, sz);
          m4.compose(pos, q, scl);
          im.setMatrixAt(i, m4);
        });
        im.instanceMatrix.needsUpdate = true;
      },
    }),
    [drops, m4, q, pos, scl],
  );

  return (
    <group {...group}>
      <instancedMesh ref={mesh} args={[undefined, undefined, DROPS]} frustumCulled={false}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color="#a8301b" roughness={0.6} />
      </instancedMesh>
    </group>
  );
});

/** The certificate sheet, and the impression that soaks in when the seal is pressed. */
export const Certificate3D = forwardRef<
  THREE.ShaderMaterial,
  { print: PaperPrint; impressionAt: [number, number]; size?: [number, number] } & ThreeElements["group"]
>(function Certificate3D({ print, impressionAt, size = [3.6, 2.44], ...group }, impressionRef) {
  const tex = useMemo(() => paperTexture(print), [print]);
  const ink = useMemo(() => inkMaterial(baked("impression")), []);
  useImperativeHandle(impressionRef, () => ink, [ink]);
  return (
    <group {...group}>
      {/* a sheet with a little body, lifted off the glaze so it casts a soft shadow */}
      <mesh position={[0, 0.012, 0]} receiveShadow castShadow>
        <boxGeometry args={[size[0], 0.012, size[1]]} />
        <meshStandardMaterial color="#efe9dc" roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0185, 0]}>
        <planeGeometry args={size} />
        <meshStandardMaterial map={tex} roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[impressionAt[0], 0.021, impressionAt[1]]} material={ink}>
        <planeGeometry args={[STONE.w - 0.1, STONE.w - 0.1]} />
      </mesh>
    </group>
  );
});
