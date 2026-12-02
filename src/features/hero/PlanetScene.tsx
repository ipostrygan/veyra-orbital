"use client";

import { type RefObject, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending,
  BackSide,
  Color,
  type Group,
  type Mesh,
  ShaderMaterial,
  type SphereGeometry,
} from "three";

const ATMOSPHERE = new Color("#7FA8FF");
const GLOW = 0.55;
/**
 * Planet radius 3, camera at z=6: with the centre at y=-3 the tangent from
 * the camera to the limb is exactly horizontal, so the limb sits on the
 * canvas's vertical centre, where the horizon light is. START_Y hides the
 * planet and its glow below the frame before it rises.
 */
const REST_Y = -3;
const START_Y = -5.6;

/** Fresnel rim glow: bright at the limb, transparent face-on. */
function createAtmosphereMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { glowColor: { value: ATMOSPHERE }, strength: { value: GLOW } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 glowColor;
      uniform float strength;
      varying vec3 vNormal;
      void main() {
        float intensity = pow(0.72 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.0);
        gl_FragColor = vec4(glowColor, 1.0) * intensity * strength;
      }
    `,
    side: BackSide,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}

type PlanetProps = {
  readonly animate: boolean;
  /** 0 = below the frame, 1 = at rest on the horizon. */
  readonly rise: RefObject<number>;
};

function Planet({ animate, rise }: PlanetProps) {
  const group = useRef<Group>(null);
  const planet = useRef<Mesh>(null);
  const shell = useRef<Mesh<SphereGeometry, ShaderMaterial>>(null);
  const atmosphere = useMemo(() => createAtmosphereMaterial(), []);

  useFrame((_, delta) => {
    const progress = rise.current;
    if (group.current) group.current.position.y = START_Y + (REST_Y - START_Y) * progress;
    // The atmosphere catches the light as the limb reaches it.
    const strength = shell.current?.material.uniforms.strength;
    if (strength) strength.value = GLOW * progress * progress;
    if (animate && planet.current) planet.current.rotation.y += delta * 0.02;
  });

  return (
    <group ref={group} position={[0, REST_Y, 0]}>
      <mesh ref={planet}>
        <sphereGeometry args={[3, 96, 96]} />
        <meshStandardMaterial color="#0C0C10" roughness={0.9} metalness={0.05} />
      </mesh>
      <mesh ref={shell} scale={1.08} material={atmosphere}>
        <sphereGeometry args={[3, 64, 64]} />
      </mesh>
    </group>
  );
}

/**
 * Reports the scene ready once its shaders are compiled and a frame has
 * been drawn, so the intro only hands off to a planet that can move
 * without a hitch. Anything that suspends inside the Canvas (textures via
 * useLoader) delays this too, so it covers them as well.
 */
function ReadySignal({ onReady }: { readonly onReady: () => void }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);

  useEffect(() => {
    let cancelled = false;
    let frame = 0;
    const signal = () => {
      if (!cancelled) frame = requestAnimationFrame(onReady);
    };
    gl.compileAsync(scene, camera).then(signal, signal);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [gl, scene, camera, onReady]);

  return null;
}

type PlanetSceneProps = PlanetProps & { readonly onReady: () => void };

/** Earth's limb at dawn. Loaded lazily; never part of the critical path. */
export default function PlanetScene({ animate, rise, onReady }: PlanetSceneProps) {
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
      <Planet animate={animate} rise={rise} />
      <ReadySignal onReady={onReady} />
    </Canvas>
  );
}
