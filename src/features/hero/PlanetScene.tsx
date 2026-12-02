"use client";

import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { AdditiveBlending, BackSide, Color, type Mesh, ShaderMaterial } from "three";

const ATMOSPHERE = new Color("#7FA8FF");

/** Fresnel rim glow: bright at the limb, transparent face-on. */
function createAtmosphereMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { glowColor: { value: ATMOSPHERE } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 glowColor;
      varying vec3 vNormal;
      void main() {
        float intensity = pow(0.72 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.0);
        gl_FragColor = vec4(glowColor, 1.0) * intensity * 0.55;
      }
    `,
    side: BackSide,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}

function Planet({ animate }: { readonly animate: boolean }) {
  const planet = useRef<Mesh>(null);
  const atmosphere = useMemo(() => createAtmosphereMaterial(), []);

  useFrame((_, delta) => {
    if (animate && planet.current) planet.current.rotation.y += delta * 0.02;
  });

  return (
    <group position={[0, -3.1, 0]}>
      <mesh ref={planet}>
        <sphereGeometry args={[3, 96, 96]} />
        <meshStandardMaterial color="#0C0C10" roughness={0.9} metalness={0.05} />
      </mesh>
      <mesh scale={1.08} material={atmosphere}>
        <sphereGeometry args={[3, 64, 64]} />
      </mesh>
    </group>
  );
}

/** Earth's limb at dawn. Loaded lazily; never part of the critical path. */
export default function PlanetScene({ animate }: { readonly animate: boolean }) {
  return (
    <Canvas
      aria-hidden
      dpr={[1, 1.75]}
      frameloop={animate ? "always" : "demand"}
      camera={{ position: [0, 0, 6], fov: 35 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
    >
      <ambientLight intensity={0.04} />
      <directionalLight position={[4, 2.5, -1.5]} intensity={2.4} color="#FFE7D6" />
      <Planet animate={animate} />
    </Canvas>
  );
}
