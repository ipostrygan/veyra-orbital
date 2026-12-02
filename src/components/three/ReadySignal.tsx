"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";

/**
 * Calls `onReady` once the scene's shaders are compiled and a frame has
 * been drawn, so a canvas can fade in without a hitch. Anything that
 * suspends (textures, fonts) holds the whole canvas back, so this covers
 * those as well. Mount it last inside a <Canvas>.
 */
export function ReadySignal({ onReady }: { readonly onReady: () => void }) {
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
