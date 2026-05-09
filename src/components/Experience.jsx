import { Bounds, Environment, OrbitControls, SoftShadows } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { Suspense, useEffect } from "react";
import { useConfiguratorStore } from "../store";
import { Avatar } from "./Avatar";

export const Experience = () => {
  const setScreenshot = useConfiguratorStore((state) => state.setScreenshot);
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    const screenshot = () => {
      const link = document.createElement("a");
      const date = new Date();
      link.setAttribute(
        "download",
        `Avatar_${date.toISOString().split("T")[0]}_${date.toLocaleTimeString()}.png`
      );
      link.setAttribute(
        "href",
        gl.domElement
          .toDataURL("image/png")
          .replace("image/png", "image/octet-stream")
      );
      link.click();
    };
    setScreenshot(screenshot);
  }, [gl, setScreenshot]);

  return (
    <>
      <OrbitControls makeDefault />
      <Environment preset="sunset" environmentIntensity={0.3} />

      <mesh receiveShadow rotation-x={-Math.PI / 2} position-y={-0.31}>
        <planeGeometry args={[100, 100]} />
        <meshStandardMaterial color="#333" roughness={0.85} />
      </mesh>

      <SoftShadows size={52} samples={16} focus={0.5} />

      {/* Key Light */}
      <directionalLight
        position={[5, 5, 5]}
        intensity={2.2}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0001}
      />
      {/* Fill Light */}
      <directionalLight position={[-5, 5, 5]} intensity={0.7} />
      {/* Back Lights */}
      <directionalLight position={[3, 3, -5]} intensity={6} color={"#ff3b3b"} />
      <directionalLight
        position={[-3, 3, -5]}
        intensity={8}
        color={"#3cb1ff"}
      />

      <Suspense fallback={null}>
        {/* Bounds 会自动把内部模型缩放/移动到适合相机视野的位置 */}
        <Bounds fit clip observe margin={1.2}>
          <Avatar />
        </Bounds>
      </Suspense>
    </>
  );
};
