import { NodeIO } from "@gltf-transform/core";

const io = new NodeIO();
const document = await io.read(process.argv[2]);
const root = document.getRoot();

console.log("=== Meshes ===");
let totalVertices = 0;
let totalTriangles = 0;
let totalMorphTargets = 0;
for (const mesh of root.listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    const v = prim.getAttribute("POSITION")?.getCount() || 0;
    const t = (prim.getIndices()?.getCount() || v) / 3;
    const morphs = prim.listTargets().length;
    totalVertices += v;
    totalTriangles += t;
    totalMorphTargets += morphs;
    console.log(
      `  mesh=${mesh.getName()} prim verts=${v} tris=${t} morphTargets=${morphs}`
    );
  }
}
console.log(`Total verts=${totalVertices} tris=${totalTriangles} morphs=${totalMorphTargets}`);

console.log("\n=== Textures ===");
for (const tex of root.listTextures()) {
  console.log(
    `  ${tex.getName() || "(unnamed)"} ${tex.getMimeType()} size=${
      tex.getImage()?.byteLength || 0
    }B`
  );
}

console.log("\n=== Materials ===");
for (const mat of root.listMaterials()) {
  console.log(`  ${mat.getName()}`);
}
