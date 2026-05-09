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
/**
 * 眼球混合配置（方案 B）：
 *   底层贴 Sclera（眼白+血丝），虹膜用 shader 根据 UV 中心距离混合进去。
 *   字段：irisD=虹膜 BC 贴图；irisCenter=虹膜中心 UV；irisRadius=虹膜半径；irisSoft=边缘羽化宽度。
 */
const HEAD_TEXTURE_GROUPS = {
  skin:  { d: "T_Head_BC",  n: "T_Head_N",  metalness: 0, roughness: 0.7 },
  teeth: { d: "T_Teeth_BC",                 metalness: 0, roughness: 0.4 },
  eyel: {
    d: "T_EyeScleraL_BC", n: "T_EyeScleraL_N",
    irisD: "T_EyeIrisL_BC",
    irisCenter: [0.5, 0.5], irisRadius: 0.12, irisSoft: 0.015,
    irisColor: [0.35, 0.55, 0.75],
    pupilSize: 0.035,
    limbalSize: 0.105, limbalDarkness: 0.5,
    metalness: 0, roughness: 0.2,
  },
  eyer: {
    d: "T_EyeScleraR_BC", n: "T_EyeScleraR_N",
    irisD: "T_EyeIrisR_BC",
    irisCenter: [0.5, 0.5], irisRadius: 0.12, irisSoft: 0.015,
    irisColor: [0.35, 0.55, 0.75],
    pupilSize: 0.035,
    limbalSize: 0.105, limbalDarkness: 0.5,
    metalness: 0, roughness: 0.2,
  },
  eyeshell:  { color: 0xffffff, transparent: true, opacity: 0.08, metalness: 0, roughness: 0.05 },
  lacrimal:  { color: 0xffe4cc, transparent: true, opacity: 0.3,  metalness: 0, roughness: 0.2 },
  // 睫毛暂作黑色半透明，先看形态是否合理（方案 3 调试）
  eyelashes: { color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false, metalness: 0, roughness: 1 },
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
  if (group.depthWrite === false) params.depthWrite = false;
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
  const mat = new MeshStandardMaterial(params);

  // 方案 B 增强版：Sclera 作底，shader 在虹膜区域叠加：
  //   1) 虹膜底色 × Iris detail 贴图亮度   2) 外缘 limbal ring 暗化   3) 中心瞳孔纯黑
  if (group.irisD) {
    const irisMap = loadTexture(`${baseUrl}/${group.irisD}.PNG`, { srgb: true });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uIrisMap = { value: irisMap };
      shader.uniforms.uIrisCenter = { value: group.irisCenter ?? [0.5, 0.5] };
      shader.uniforms.uIrisRadius = { value: group.irisRadius ?? 0.12 };
      shader.uniforms.uIrisSoft = { value: group.irisSoft ?? 0.015 };
      shader.uniforms.uIrisColor = { value: group.irisColor ?? [0.35, 0.55, 0.75] };
      shader.uniforms.uPupilSize = { value: group.pupilSize ?? 0.035 };
      shader.uniforms.uLimbalSize = { value: group.limbalSize ?? 0.105 };
      shader.uniforms.uLimbalDarkness = { value: group.limbalDarkness ?? 0.5 };

      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
           uniform sampler2D uIrisMap;
           uniform vec2 uIrisCenter;
           uniform float uIrisRadius;
           uniform float uIrisSoft;
           uniform vec3 uIrisColor;
           uniform float uPupilSize;
           uniform float uLimbalSize;
           uniform float uLimbalDarkness;`
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
           {
             float d = distance(vMapUv, uIrisCenter);
             // 虹膜区域 mask（圆盘，边缘羽化）
             float irisMask = 1.0 - smoothstep(uIrisRadius - uIrisSoft, uIrisRadius, d);
             // 采样 iris detail 贴图并提亮作为"纹理 tint"
             vec3 irisDetail = texture2D(uIrisMap, vMapUv).rgb;
             float detail = clamp(max(max(irisDetail.r, irisDetail.g), irisDetail.b) * 6.0, 0.2, 1.0);
             // 径向渐变：中心略深，外缘略亮，接近真实虹膜
             float radial = smoothstep(uPupilSize, uIrisRadius, d);
             vec3 irisCol = uIrisColor * mix(0.6, 1.15, radial) * detail;
             diffuseColor.rgb = mix(diffuseColor.rgb, irisCol, irisMask);
             // limbal ring：虹膜外缘的暗环（真人眼典型特征）
             float limbal = smoothstep(uIrisRadius, uLimbalSize, d) * smoothstep(uIrisRadius + uIrisSoft, uIrisRadius, d);
             diffuseColor.rgb *= mix(1.0, 1.0 - uLimbalDarkness, limbal);
             // 瞳孔：纯黑
             float pupil = 1.0 - smoothstep(uPupilSize - 0.005, uPupilSize, d);
             diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0), pupil);
           }`
        );
    };
  }

  return mat;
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
