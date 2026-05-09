// 查看 head GLB 里每个 primitive 的 mesh 名 + material 索引 + 顶点数
import { NodeIO } from "@gltf-transform/core";

const io = new NodeIO();
const document = await io.read(process.argv[2]);
const root = document.getRoot();

console.log("=== Nodes ===");
for (const node of root.listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  console.log(`Node: ${node.getName()}`);
  for (let i = 0; i < mesh.listPrimitives().length; i++) {
    const prim = mesh.listPrimitives()[i];
    const verts = prim.getAttribute("POSITION")?.getCount() || 0;
    const tris = (prim.getIndices()?.getCount() || 0) / 3;
    const mat = prim.getMaterial();
    console.log(`  [${i}] verts=${verts} tris=${tris} material=${mat?.getName() || "(none)"}`);
  }
}
