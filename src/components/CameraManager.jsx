import { CameraControls } from "@react-three/drei";
import { useEffect, useRef } from "react";

export const DEFAULT_CAMERA_POSITION = [-1, 1, 5];
export const DEFAULT_CAMERA_TARGET = [0, 0, 0];

export const CameraManager = () => {
  const controls = useRef();

  useEffect(() => {
    controls.current.setLookAt(
      ...DEFAULT_CAMERA_POSITION,
      ...DEFAULT_CAMERA_TARGET,
      false
    );
  }, []);

  return (
    <CameraControls
      ref={controls}
      minPolarAngle={Math.PI / 4}
      maxPolarAngle={Math.PI / 2}
      minDistance={2}
      maxDistance={8}
    />
  );
};
