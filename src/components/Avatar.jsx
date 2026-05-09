import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import {
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
} from "three";

const BODY_BASE = "/models/body";
const HEAD_BASE = "/models/head";

/**
 * 身体材质映射：key 用作匹配 material 名的关键词（不区分大小写）
 * 字段：d=BaseColor / n=Normal / orm=AO+Roughness+Metallic / e=Emissive / op=Opacity
 */
const BODY_TEXTURE_GROUPS = {
  shangyi:  { d: "MI_shangyi_D",  n: "MI_shangyi_N",  orm: "MI_shangyi_ORM",  e: "MI_shangyi_E" },
  kuzi:     { d: "MI_kuzi_D",     n: "MI_kuzi_N",     orm: "MI_kuzi_ORM",     e: "MI_kuzi_E" },
  shoubi:   { d: "MI_shoubi_D",   n: "MI_shoubi_N",   orm: "MI_shoubi_ORM",   e: "MI_shoubi_E" },
  shou:     { d: "MI_shou_D",     n: "MI_shou_N",     orm: "MI_shou_ORM",     e: "MI_shou_E" },
  xiezi:    { d: "MI_xiezi_D",    n: "MI_xiezi_N",    orm: "MI_xiezi_ORM",    e: "MI_xiezi_E" },
  yanjing:  { d: "MI_yanjing_D",  n: "MI_yanjing_N",  orm: "MI_yanjing_ORM",  op: "MI_yanjing_OP" },
  yaodai02: { d: "MI_yaodai02_D", n: "MI_yaodai02_N", orm: "MI_yaodai02_ORM" },
  yaodai:   { d: "MI_yaodai_D",   n: "MI_yaodai_N",   orm: "MI_yaodai_ORM",   e: "MI_yaodai_E" },
  zhuabei:  { d: "MI_zhuabei_D",  n: "MI_zhuabei_N",  orm: "MI_zhuabei_ORM",  e: "MI_zhuabei_E" },
  tui:      { d: "M_tui_D",       n: "M_tui_N",       orm: "M_tui_ORM",       e: "M_tui_E" },
  cloth:    { d: "MI_cloth_A_D",  n: "MI_cloth_A_N",  orm: "MI_cloth_A_ORM" },
};

/**
 * 头部材质映射（Head GLB 共 9 个 material）：
 *   skin     - MI_Face_Skin_Baked_LOD0 脸/头皮
 *   teeth    - MI_Teeth_Baked          牙齿
 *   eyel/eyer- MI_EyeL/R_Baked         左右眼球（直接贴 EyeIris BC+N）
 *   eyeshell - MI_Face_EyeShell        眼前透明角膜罩
 *   eyelashes- MI_Face_Eyelashes       睫毛（无 alpha 贴图 → 隐藏）
 *   lacrimal - MI_Face_LacrimalFluid   泪腺/湿润层
 *   hide     - M_Hide / M_Hide_8       隐藏
 *
 * 关键词按长度优先匹配（irisl > eyel）。
 */
const HEAD_TEXTURE_GROUPS = {
  skin:      { d: "T_Head_BC",     n: "T_Head_N",     metalness: 0, roughness: 0.7 },
  teeth:     { d: "T_Teeth_BC",                       metalness: 0, roughness: 0.4 },
  eyel:      { d: "T_EyeIrisL_BC", n: "T_EyeIrisL_N", metalness: 0, roughness: 0.2 },
  eyer:      { d: "T_EyeIrisR_BC", n: "T_EyeIrisR_N", metalness: 0, roughness: 0.2 },
  eyeshell:  { color: 0xffffff, transparent: true, opacity: 0.05, metalness: 0, roughness: 0.1 },
  lacrimal:  { color: 0xffe4cc, transparent: true, opacity: 0.3,  metalness: 0, roughness: 0.2 },
  eyelashes: { hide: true },
  hide:      { hide: true },
};

const textureLoader = new TextureLoader();
const textureCache = new Map();

const loadTexture = (path, { srgb = false } = {}) => {
  if (!path) return null;
  const cacheKey = `${path}|${srgb}`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey);
  const tex = textureLoader.load(path);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.flipY = false;
  if (srgb) tex.colorSpace = SRGBColorSpace;
  textureCache.set(cacheKey, tex);
  return tex;
};

const buildMaterial = (baseUrl, group) => {
  const params = {
    metalness: group.metalness ?? 1,
    roughness: group.roughness ?? 1,
  };
  if (group.color !== undefined) params.color = group.color;
  if (group.transparent) {
    params.transparent = true;
    if (group.opacity !== undefined) params.opacity = group.opacity;
  }
  if (group.d) params.map = loadTexture(`${baseUrl}/${group.d}.PNG`, { srgb: true });
  if (group.n) params.normalMap = loadTexture(`${baseUrl}/${group.n}.PNG`);
  if (group.orm) {
    const orm = loadTexture(`${baseUrl}/${group.orm}.PNG`);
    params.aoMap = orm;
    params.roughnessMap = orm;
    params.metalnessMap = orm;
  }
  if (group.e) {
    params.emissiveMap = loadTexture(`${baseUrl}/${group.e}.PNG`, { srgb: true });
    params.emissive = 0xffffff;
    params.emissiveIntensity = 1;
  }
  if (group.op) {
    params.alphaMap = loadTexture(`${baseUrl}/${group.op}.PNG`);
    params.transparent = true;
  }
  return new MeshStandardMaterial(params);
};

/** 关键词匹配（按 key 长度从长到短，避免 yaodai 误匹配 yaodai02） */
const matchGroup = (name, groupsMap) => {
  if (!name) return null;
  const lower = name.toLowerCase();
  const keys = Object.keys(groupsMap).sort((a, b) => b.length - a.length);
  return keys.find((k) => lower.includes(k.toLowerCase())) ?? null;
};

const useApplyTextures = (scene, baseUrl, groupsMap) => {
  useEffect(() => {
    if (!scene) return;
    const matCache = new Map();
    scene.traverse((child) => {
      if (!child.isMesh) return;
      const matchedKey = matchGroup(child.material?.name, groupsMap);
      if (matchedKey) {
        const groupCfg = groupsMap[matchedKey];
        if (groupCfg.hide) {
          child.visible = false;
          return;
        }
        if (!matCache.has(matchedKey)) {
          matCache.set(matchedKey, buildMaterial(baseUrl, groupCfg));
        }
        child.material = matCache.get(matchedKey);
      }
      child.castShadow = true;
      child.receiveShadow = true;
    });
  }, [scene, baseUrl, groupsMap]);
};

export const Avatar = (props) => {
  const { scene: bodyScene } = useGLTF(`${BODY_BASE}.glb`);
  const { scene: headScene } = useGLTF(`${HEAD_BASE}.glb`);

  const body = useMemo(() => bodyScene, [bodyScene]);
  const head = useMemo(() => headScene, [headScene]);

  useApplyTextures(body, BODY_BASE, BODY_TEXTURE_GROUPS);
  useApplyTextures(head, HEAD_BASE, HEAD_TEXTURE_GROUPS);

  return (
    <group {...props} dispose={null}>
      <primitive object={body} />
      <primitive object={head} />
    </group>
  );
};

useGLTF.preload(`${BODY_BASE}.glb`);
useGLTF.preload(`${HEAD_BASE}.glb`);
