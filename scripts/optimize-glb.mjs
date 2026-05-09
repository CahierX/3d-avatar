// 剥离 morph targets + 优化 head.glb
import { NodeIO } from "@gltf-transform/core";
import { dedup, prune, quantize, weld } from "@gltf-transform/functions";

const io = new NodeIO();

const inputPath = process.argv[2];
const outputPath = process.argv[3];

console.log(`Reading ${inputPath}...`);
const document = await io.read(inputPath);
const root = document.getRoot();

console.log("Removing morph targets...");
let removedTargets = 0;
let removedNames = 0;
for (const mesh of root.listMeshes()) {
  // 清空 mesh 上的 weights & target_names
  mesh.setWeights([]);
  for (const prim of mesh.listPrimitives()) {
    const targets = prim.listTargets();
    removedTargets += targets.length;
    for (const t of targets) {
      prim.removeTarget(t);
      t.dispose();
    }
  }
}
// extras 里可能有 targetNames
for (const mesh of root.listMeshes()) {
  const extras = mesh.getExtras();
  if (extras?.targetNames) {
    removedNames += extras.targetNames.length;
    delete extras.targetNames;
    mesh.setExtras(extras);
  }
}
console.log(`  removed ${removedTargets} morph targets, ${removedNames} target names`);

console.log("Pruning unused data...");
await document.transform(
  // 仅清理无用的 accessor / node / skin / texture，绝对不能动 material
  prune({
    keepLeaves: false,
    keepAttributes: false,
    propertyTypes: ["accessor", "node", "skin", "texture"],
  }),
  weld({ tolerance: 0.0001 }),
  quantize({ quantizePosition: 14, quantizeTexcoord: 12, quantizeNormal: 10 })
);

console.log(`Writing ${outputPath}...`);
await io.write(outputPath, document);
console.log("Done.");
