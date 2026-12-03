import * as THREE from "three";
import type { SculptureEdition } from "@/editions/types";

export interface RefractiveRippleHandle {
  group: THREE.Group;
  setEditionPalette: (edition: SculptureEdition) => void;
  update: (
    rippleProgress: number,
    impactPulse: number,
    timeSec: number,
    sculptureQuat: THREE.Quaternion
  ) => void;
  reset: () => void;
  dispose: () => void;
}

interface EditionEnergyPalette {
  primary: THREE.Color;
  deepBody: THREE.Color;
  accent: THREE.Color;
  bright: THREE.Color;
  prismWarm: THREE.Color;
  prismCool: THREE.Color;
}

/**
 * Derives a cohesive, hue-faithful luxury luminous palette strictly from the active
 * SculptureEdition so dark jewel tones (Emerald, Sapphire, Obsidian, Ruby) retain deep
 * saturation while titanium/gold/pearl editions shimmer in matching metallic light.
 */
function deriveEditionEnergyPalette(edition: SculptureEdition): EditionEnergyPalette {
  const hsl = { h: 0, s: 0, l: 0 };

  const primary = new THREE.Color(edition.primaryMaterial.color);
  primary.getHSL(hsl);
  const satBoost = hsl.s > 0.06 ? Math.min(1, hsl.s * 1.16) : hsl.s;
  primary.setHSL(hsl.h, satBoost, THREE.MathUtils.clamp(hsl.l, 0.38, 0.66));

  const deepBody = new THREE.Color(edition.primaryMaterial.color);
  deepBody.getHSL(hsl);
  deepBody.setHSL(
    hsl.h,
    hsl.s > 0.06 ? Math.min(1, hsl.s * 1.2) : hsl.s,
    THREE.MathUtils.clamp(hsl.l * 0.55, 0.14, 0.34)
  );

  const accent = new THREE.Color(edition.evolutionEdgeColor);
  accent.getHSL(hsl);
  accent.setHSL(
    hsl.h,
    hsl.s > 0.06 ? Math.min(1, hsl.s * 1.1) : hsl.s,
    THREE.MathUtils.clamp(hsl.l, 0.56, 0.78)
  );

  const bright = new THREE.Color(edition.impactColor);
  bright.lerp(accent, 0.26);
  bright.getHSL(hsl);
  bright.setHSL(hsl.h, hsl.s * 0.85, THREE.MathUtils.clamp(hsl.l, 0.76, 0.94));

  const isPrismatic =
    edition.hasInnerSovereignRing ||
    edition.primaryMaterial.iridescence > 0.32 ||
    edition.primaryMaterial.craftsmanship === "crystalline-facet";

  // Harmonious palette-locked prism edges (never garish neon on luxury metals)
  const hueShift = isPrismatic ? 0.095 : 0.045;
  accent.getHSL(hsl);
  const prismWarm = new THREE.Color().setHSL(
    (hsl.h + hueShift + 1) % 1,
    Math.min(1, Math.max(hsl.s, isPrismatic ? 0.48 : 0.22)),
    0.72
  );
  const prismCool = new THREE.Color().setHSL(
    (hsl.h - hueShift + 1) % 1,
    Math.min(1, Math.max(hsl.s, isPrismatic ? 0.48 : 0.22)),
    0.7
  );

  return {
    primary,
    deepBody,
    accent,
    bright,
    prismWarm,
    prismCool,
    dispersion: isPrismatic ? 0.52 : 0.26,
  };
}

/**
 * Generates an indexed parametric torus mesh whose UVs encode (uRatio, vRatio) in [0..1]
 * so the vertex shader can sculpt genuine 3D expanding wave-crest geometry with exact
 * analytic 3D normals and independent major radius vs volumetric thickness.
 */
function createParametricWaveGeometry(
  radialSegments = 128,
  tubularSegments = 36
): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const cols = radialSegments + 1;
  const rows = tubularSegments + 1;
  const vertexCount = cols * rows;

  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];

  for (let i = 0; i <= radialSegments; i++) {
    const uRatio = i / radialSegments;
    const u = uRatio * Math.PI * 2;
    const cu = Math.cos(u);
    const su = Math.sin(u);

    for (let j = 0; j <= tubularSegments; j++) {
      const vRatio = j / tubularSegments;
      const v = vRatio * Math.PI * 2;
      const cv = Math.cos(v);
      const sv = Math.sin(v);

      const idx = i * rows + j;
      const pIdx = idx * 3;
      const uvIdx = idx * 2;

      const r = 1.0 + 0.28 * cv;
      positions[pIdx] = cu * r;
      positions[pIdx + 1] = su * r;
      positions[pIdx + 2] = 0.28 * sv;

      uvs[uvIdx] = uRatio;
      uvs[uvIdx + 1] = vRatio;
    }
  }

  for (let i = 0; i < radialSegments; i++) {
    for (let j = 0; j < tubularSegments; j++) {
      const a = i * rows + j;
      const b = (i + 1) * rows + j;
      const c = (i + 1) * rows + (j + 1);
      const d = i * rows + (j + 1);

      // Right-handed CCW outward winding matching cross(pu, pv)
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  geometry.setIndex(indices);
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  return geometry;
}

// ---------------------------------------------------------------------------
// SHADER 1: Sculpted 3D Liquid-Glass Toroidal Energy Wave (True 3D Volume)
// ---------------------------------------------------------------------------
const SCULPTED_WAVE_VERTEX_SHADER = /* glsl */ `
  uniform float uProgress;
  uniform float uTime;
  uniform float uMajorRadius;
  uniform float uTubeWidth;
  uniform float uTubeDepth;
  uniform float uPhaseOffset;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vCrestFactor;

  const float TWO_PI = 6.28318530718;

  vec3 evalWaveSurface(float u, float v) {
    // Organic multi-harmonic fluid undulation around the 3D wave loop
    float radialRipple =
      sin(u * 5.0 + uTime * 2.5 + uPhaseOffset) * 0.045 +
      cos(u * 8.0 - uTime * 2.0 - uPhaseOffset * 1.4) * 0.026 +
      sin(u * 3.0 - uTime * 1.25) * 0.032;

    float majorR = uMajorRadius * (1.0 + radialRipple * (0.45 + 0.55 * uProgress));

    float cv = cos(v);
    float sv = sin(v);

    // Subtle helical liquid-crystal cross-section breathing around the ring
    float twist = u * 2.0 + uTime * 0.9 + uPhaseOffset;
    float ct = cos(twist);
    float st = sin(twist);

    // Sculpted aerodynamic 3D fluid crest: plump rounded brow on outer lip,
    // silky sweeping volumetric wake on inner curve, deep sculpted Z thickness
    float localR = cv * uTubeWidth * (cv < 0.0 ? 1.45 : 0.94);
    float localZ = sv * uTubeDepth * (1.0 + 0.22 * cv);

    // Fine organic ridge ripples flowing across the 3D glass skin
    float microRidge =
      sin(u * 12.0 + v * 2.0 - uTime * 3.8 + uPhaseOffset) * 0.055 +
      cos(u * 7.0 - v * 3.0 + uTime * 2.7) * 0.038;
    localR *= (1.0 + microRidge);
    localZ *= (1.0 + microRidge);

    float rotR = localR * (0.93 + 0.07 * ct) - localZ * (0.16 * st);
    float rotZ = localR * (0.16 * st) + localZ * (0.93 + 0.07 * ct);

    // Subtle 3D saddle wave so the ring curves organically through depth
    float zWave =
      sin(u * 3.0 + uTime * 1.85 + uPhaseOffset) * uTubeDepth * 0.58 +
      cos(u * 5.0 - uTime * 2.15) * uTubeDepth * 0.24;

    float rFinal = max(0.08, majorR + rotR);
    return vec3(cos(u) * rFinal, sin(u) * rFinal, rotZ + zWave);
  }

  void main() {
    vUv = uv;
    float u = uv.x * TWO_PI;
    float v = uv.y * TWO_PI;

    vec3 localPos = evalWaveSurface(u, v);

    // Exact analytic 3D normal via centered finite differences
    float eps = 0.008;
    vec3 pu = evalWaveSurface(u + eps, v) - evalWaveSurface(u - eps, v);
    vec3 pv = evalWaveSurface(u, v + eps) - evalWaveSurface(u, v - eps);
    vec3 localNormal = normalize(cross(pu, pv));

    // Leading outer brow factor [0..1] for concentrated specular/refraction brilliance
    vCrestFactor = smoothstep(-0.35, 0.85, cos(v));

    vec4 worldPos = modelMatrix * vec4(localPos, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * localNormal);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SCULPTED_WAVE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uProgress;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uDispersion;
  uniform float uPassSign;
  uniform vec3 uPrimaryColor;
  uniform vec3 uDeepBodyColor;
  uniform vec3 uAccentColor;
  uniform vec3 uBrightColor;
  uniform vec3 uPrismWarm;
  uniform vec3 uPrismCool;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vCrestFactor;

  const float TWO_PI = 6.28318530718;

  void main() {
    if (uOpacity <= 0.002) discard;

    vec3 N = normalize(vWorldNormal) * uPassSign;
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);

    // Physically inspired 3D glass Fresnel & thick volumetric body curves
    float fresnel = pow(max(0.0, 1.0 - ndotv), 2.15);
    float rimSharp = pow(max(0.0, 1.0 - ndotv), 4.2);
    float coreVolume = pow(ndotv, 0.85);

    // Helical flowing liquid-crystal caustics wrapping seamlessly around the 3D tube
    float uAngle = vUv.x * TWO_PI;
    float vAngle = vUv.y * TWO_PI;
    float caustic1 = 0.5 + 0.5 * sin(uAngle * 9.0 + vAngle * 2.0 - uTime * 3.6);
    float caustic2 = 0.5 + 0.5 * cos(uAngle * 14.0 - vAngle * 3.0 + uTime * 2.8);
    float filament = pow(max(0.0, caustic1 * 0.6 + caustic2 * 0.4), 2.4);

    // Virtual studio dual-light specular reflection (gives unmistakable 3D curvature & weight!)
    vec3 L1 = normalize(vec3(-0.55, 0.72, 0.85));
    vec3 H1 = normalize(L1 + V);
    float specKey = pow(max(0.0, dot(N, H1)), 38.0);
    float sheenKey = pow(max(0.0, dot(N, H1)), 7.0);

    vec3 L2 = normalize(vec3(0.75, -0.35, 0.55));
    vec3 H2 = normalize(L2 + V);
    float specRim = pow(max(0.0, dot(N, H2)), 24.0);

    // Palette-locked refractive chromatic dispersion along the curved 3D glass bevel
    float prismMix = 0.5 + 0.5 * sin(uAngle * 3.0 + vAngle * 1.5 - uTime * 1.9);
    vec3 prismTint = mix(uPrismCool, uPrismWarm, prismMix);

    // Compose thick translucent glass body -> luminous refractive core -> blazing Fresnel rim -> studio specular
    vec3 bodyCol = mix(uDeepBodyColor, uPrimaryColor, 0.42 + 0.48 * vCrestFactor);
    bodyCol += uPrimaryColor * (sheenKey * 0.42 + filament * 0.32);

    vec3 rimCol = mix(uAccentColor, uBrightColor, 0.55) * fresnel * (0.95 + 0.45 * vCrestFactor);
    rimCol += prismTint * rimSharp * (0.75 + uDispersion * 1.15);

    vec3 specCol = uBrightColor * (specKey * 1.15 + specRim * 0.58) * (0.65 + 0.35 * vCrestFactor);

    // Inner-wall BackSide pass emphasizes lush tinted volumetric depth; FrontSide carries crisp crystal speculars
    float isFront = step(0.0, uPassSign);
    vec3 finalCol = mix(
      bodyCol * 0.82 + uAccentColor * (fresnel * 0.52 + filament * 0.24),
      bodyCol * 0.76 + rimCol + specCol + uAccentColor * filament * 0.28,
      isFront
    );

    // Genuine solid-glass alpha: thick readable core + luminous opaque-feeling Fresnel edges
    float alpha = mix(
      (0.24 * coreVolume + 0.34 * fresnel + 0.14 * filament) * 0.78,
      0.26 * coreVolume + 0.66 * fresnel + 0.28 * specKey + 0.18 * filament,
      isFront
    );
    alpha = clamp(alpha * uOpacity * (0.76 + 0.24 * vCrestFactor), 0.0, 0.92);

    if (alpha < 0.003) discard;
    gl_FragColor = vec4(finalCol, alpha);
  }
`;

// ---------------------------------------------------------------------------
// SHADER 2: 3D Volumetric Refractive Shock Shell (True Spherical 3D Lensing)
// ---------------------------------------------------------------------------
const SHOCK_SHELL_VERTEX_SHADER = /* glsl */ `
  uniform float uProgress;
  uniform float uTime;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalDir;

  vec3 displaceDir(vec3 dir) {
    float ripple =
      sin(dir.x * 5.0 + uTime * 2.4) * cos(dir.y * 4.5 - uTime * 1.9) * 0.055 +
      sin(dir.z * 6.0 - uTime * 2.8) * 0.035;
    return dir * (1.0 + ripple * (0.4 + 0.6 * uProgress));
  }

  void main() {
    vec3 dir = normalize(position);
    vLocalDir = dir;

    vec3 displaced = displaceDir(dir);

    // Perturbed 3D normal for organic fluid-glass light refraction across the sphere
    vec3 upRef = abs(dir.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 t1 = normalize(cross(upRef, dir));
    vec3 t2 = normalize(cross(dir, t1));
    float eps = 0.02;
    vec3 p1 = displaceDir(normalize(dir + t1 * eps)) - displaceDir(normalize(dir - t1 * eps));
    vec3 p2 = displaceDir(normalize(dir + t2 * eps)) - displaceDir(normalize(dir - t2 * eps));
    vec3 localNormal = normalize(cross(p1, p2));
    if (dot(localNormal, dir) < 0.0) localNormal = -localNormal;

    vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * localNormal);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SHOCK_SHELL_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uOpacity;
  uniform float uTime;
  uniform float uDispersion;
  uniform float uPassSign;
  uniform vec3 uPrimaryColor;
  uniform vec3 uAccentColor;
  uniform vec3 uBrightColor;
  uniform vec3 uPrismWarm;
  uniform vec3 uPrismCool;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalDir;

  void main() {
    if (uOpacity <= 0.002) discard;

    vec3 N = normalize(vWorldNormal) * uPassSign;
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);

    // Crystal-clear center so the rings stay razor sharp; thick, glowing 3D curved Fresnel shell edge!
    float fresnelSoft = pow(max(0.0, 1.0 - ndotv), 2.35);
    float fresnelRim = pow(max(0.0, 1.0 - ndotv), 4.6);

    // Organic 3D spherical caustic interference
    float c1 = 0.5 + 0.5 * sin(vLocalDir.x * 9.0 + vLocalDir.y * 7.0 + uTime * 2.5);
    float c2 = 0.5 + 0.5 * cos(vLocalDir.y * 11.0 - vLocalDir.z * 8.0 - uTime * 2.1);
    float caustic = pow(max(0.0, c1 * 0.55 + c2 * 0.45), 2.0);

    // Studio specular highlight across the expanding 3D glass sphere
    vec3 L = normalize(vec3(-0.5, 0.75, 0.8));
    vec3 H = normalize(L + V);
    float spec = pow(max(0.0, dot(N, H)), 32.0);

    // Subtle harmonic prism separation along the curved horizon
    float prismWave = 0.5 + 0.5 * sin(atan(vLocalDir.y, vLocalDir.x) * 4.0 - uTime * 2.2);
    vec3 prismCol = mix(uPrismCool, uPrismWarm, prismWave);

    float isFront = step(0.0, uPassSign);
    vec3 shellCol =
      uPrimaryColor * (fresnelSoft * 0.62 * (0.7 + 0.3 * caustic)) +
      mix(uAccentColor, uBrightColor, 0.45) * (fresnelRim * 0.95) +
      prismCol * (fresnelRim * (0.45 + uDispersion * 0.95)) +
      uBrightColor * (spec * 0.75 * isFront);

    float strength = mix(0.42, 0.78, isFront) * uOpacity;
    vec3 outCol = shellCol * strength;
    float alpha = clamp(max(max(outCol.r, outCol.g), outCol.b), 0.0, 0.85);
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(outCol, alpha);
  }
`;

// ---------------------------------------------------------------------------
// SHADER 3: 3D Volumetric Impact Core Orb (Centered Inside the Rings)
// ---------------------------------------------------------------------------
const CORE_ORB_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalDir;

  void main() {
    vLocalDir = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const CORE_ORB_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uIntensity;
  uniform float uTime;
  uniform vec3 uPrimaryColor;
  uniform vec3 uAccentColor;
  uniform vec3 uBrightColor;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalDir;

  void main() {
    if (uIntensity <= 0.002) discard;

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = clamp(dot(N, V), 0.0, 1.0);

    // Inverted Fresnel creates a seamless 3D volumetric glow orb with zero hard edges from any angle
    float softVolume = pow(ndotv, 2.4);
    float hotCore = pow(ndotv, 6.0);
    float shimmer = 0.86 + 0.14 * sin(vLocalDir.x * 8.0 + vLocalDir.y * 8.0 - uTime * 4.5);

    vec3 col =
      mix(uPrimaryColor, uAccentColor, 0.55) * (softVolume * 0.65) +
      uBrightColor * (hotCore * 0.78);
    col *= uIntensity * shimmer;

    float alpha = clamp(max(max(col.r, col.g), col.b), 0.0, 0.85);
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Creates a true multi-layered 3D volumetric refractive energy ripple system anchored
 * directly inside the intertwined sculpture — ZERO flat planes.
 *
 * Layers:
 *  1. Expanding 3D Spherical Refractive Shock Shell (dual BackSide + FrontSide Fresnel passes)
 *  2. Primary Sculpted 3D Liquid-Glass Toroidal Wave (dual BackSide + FrontSide solid glass passes)
 *  3. Counter-Tilted Secondary Sculpted 3D Harmonic Toroidal Echo (echoing the two-ring dihedral)
 *  4. 3D Volumetric Impact Core Orb inside the hollow center of the sculpture
 */
export function createRefractiveRippleSystem(
  initialEdition: SculptureEdition
): RefractiveRippleHandle {
  const group = new THREE.Group();
  group.visible = false;

  const palette = deriveEditionEnergyPalette(initialEdition);

  // Shared reactive palette uniforms (updated once per edition change, zero per-frame allocations)
  const sharedPalette = {
    uPrimaryColor: { value: palette.primary.clone() },
    uDeepBodyColor: { value: palette.deepBody.clone() },
    uAccentColor: { value: palette.accent.clone() },
    uBrightColor: { value: palette.bright.clone() },
    uPrismWarm: { value: palette.prismWarm.clone() },
    uPrismCool: { value: palette.prismCool.clone() },
    uDispersion: { value: palette.dispersion },
    uTime: { value: 0 },
  };

  // --- Geometry Assets ---
  const waveGeometry = createParametricWaveGeometry(128, 36);
  const shellGeometry = new THREE.SphereGeometry(1, 56, 36);
  const coreGeometry = new THREE.SphereGeometry(1, 32, 22);

  // --- Layer 1: Primary Sculpted 3D Glass Wave (BackSide inner volume + FrontSide specular outer skin) ---
  const primaryWaveShared = {
    uProgress: { value: 0 },
    uOpacity: { value: 0 },
    uMajorRadius: { value: 1.15 },
    uTubeWidth: { value: 0.34 },
    uTubeDepth: { value: 0.28 },
    uPhaseOffset: { value: 0.0 },
  };

  const primaryBackMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedPalette,
      ...primaryWaveShared,
      uPassSign: { value: -1.0 },
    },
    vertexShader: SCULPTED_WAVE_VERTEX_SHADER,
    fragmentShader: SCULPTED_WAVE_FRAGMENT_SHADER,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.BackSide,
  });

  const primaryFrontMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedPalette,
      ...primaryWaveShared,
      uPassSign: { value: 1.0 },
    },
    vertexShader: SCULPTED_WAVE_VERTEX_SHADER,
    fragmentShader: SCULPTED_WAVE_FRAGMENT_SHADER,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.FrontSide,
  });

  const primaryPivot = new THREE.Group();
  primaryPivot.rotation.set(
    THREE.MathUtils.degToRad(24),
    THREE.MathUtils.degToRad(-20),
    THREE.MathUtils.degToRad(-12)
  );
  const primaryBackMesh = new THREE.Mesh(waveGeometry, primaryBackMat);
  const primaryFrontMesh = new THREE.Mesh(waveGeometry, primaryFrontMat);
  primaryBackMesh.frustumCulled = false;
  primaryFrontMesh.frustumCulled = false;
  primaryBackMesh.renderOrder = 3;
  primaryFrontMesh.renderOrder = 4;
  primaryPivot.add(primaryBackMesh, primaryFrontMesh);

  // --- Layer 2: Secondary Counter-Tilted Sculpted 3D Harmonic Wave (Intertwined 3D Wake) ---
  const secondaryWaveShared = {
    uProgress: { value: 0 },
    uOpacity: { value: 0 },
    uMajorRadius: { value: 0.95 },
    uTubeWidth: { value: 0.28 },
    uTubeDepth: { value: 0.24 },
    uPhaseOffset: { value: 2.1 },
  };

  const secondaryBackMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedPalette,
      ...secondaryWaveShared,
      uPassSign: { value: -1.0 },
    },
    vertexShader: SCULPTED_WAVE_VERTEX_SHADER,
    fragmentShader: SCULPTED_WAVE_FRAGMENT_SHADER,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.BackSide,
  });

  const secondaryFrontMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedPalette,
      ...secondaryWaveShared,
      uPassSign: { value: 1.0 },
    },
    vertexShader: SCULPTED_WAVE_VERTEX_SHADER,
    fragmentShader: SCULPTED_WAVE_FRAGMENT_SHADER,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.FrontSide,
  });

  const secondaryPivot = new THREE.Group();
  secondaryPivot.rotation.set(
    THREE.MathUtils.degToRad(-26),
    THREE.MathUtils.degToRad(22),
    THREE.MathUtils.degToRad(14)
  );
  const secondaryBackMesh = new THREE.Mesh(waveGeometry, secondaryBackMat);
  const secondaryFrontMesh = new THREE.Mesh(waveGeometry, secondaryFrontMat);
  secondaryBackMesh.frustumCulled = false;
  secondaryFrontMesh.frustumCulled = false;
  secondaryBackMesh.renderOrder = 2;
  secondaryFrontMesh.renderOrder = 3;
  secondaryPivot.add(secondaryBackMesh, secondaryFrontMesh);

  // --- Layer 3: Expanding 3D Spherical Refractive Shock Shell (BackSide + FrontSide) ---
  const shellShared = {
    uProgress: { value: 0 },
    uOpacity: { value: 0 },
  };

  const shellBackMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedPalette,
      ...shellShared,
      uPassSign: { value: -1.0 },
    },
    vertexShader: SHOCK_SHELL_VERTEX_SHADER,
    fragmentShader: SHOCK_SHELL_FRAGMENT_SHADER,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.BackSide,
  });

  const shellFrontMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedPalette,
      ...shellShared,
      uPassSign: { value: 1.0 },
    },
    vertexShader: SHOCK_SHELL_VERTEX_SHADER,
    fragmentShader: SHOCK_SHELL_FRAGMENT_SHADER,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.FrontSide,
  });

  const shellBackMesh = new THREE.Mesh(shellGeometry, shellBackMat);
  const shellFrontMesh = new THREE.Mesh(shellGeometry, shellFrontMat);
  shellBackMesh.renderOrder = 1;
  shellFrontMesh.renderOrder = 5;

  // --- Layer 4: 3D Volumetric Impact Core Orb ---
  const coreUniforms = {
    ...sharedPalette,
    uIntensity: { value: 0 },
  };
  const coreMat = new THREE.ShaderMaterial({
    uniforms: coreUniforms,
    vertexShader: CORE_ORB_VERTEX_SHADER,
    fragmentShader: CORE_ORB_FRAGMENT_SHADER,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: THREE.FrontSide,
  });
  const coreMesh = new THREE.Mesh(coreGeometry, coreMat);
  coreMesh.renderOrder = 2;

  group.add(shellBackMesh, coreMesh, secondaryPivot, primaryPivot, shellFrontMesh);

  const smoothstep = (e0: number, e1: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - e0) / Math.max(1e-5, e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  const setEditionPalette = (edition: SculptureEdition) => {
    const next = deriveEditionEnergyPalette(edition);
    sharedPalette.uPrimaryColor.value.copy(next.primary);
    sharedPalette.uDeepBodyColor.value.copy(next.deepBody);
    sharedPalette.uAccentColor.value.copy(next.accent);
    sharedPalette.uBrightColor.value.copy(next.bright);
    sharedPalette.uPrismWarm.value.copy(next.prismWarm);
    sharedPalette.uPrismCool.value.copy(next.prismCool);
    sharedPalette.uDispersion.value = next.dispersion;
  };

  const update = (
    rippleProgress: number,
    impactPulse: number,
    timeSec: number,
    sculptureQuat: THREE.Quaternion
  ) => {
    const active = rippleProgress >= 0 || impactPulse > 0.002;
    const wasVisible = group.visible;
    group.visible = active;
    if (!active) return;

    const p = Math.max(0, Math.min(1, rippleProgress));
    const pulse = Math.max(0, impactPulse);
    sharedPalette.uTime.value = timeSec;

    // Decelerated organic expansion curves (punchy volumetric birth, graceful drift outward)
    const exp1 = 1 - Math.pow(1 - p, 2.3);
    const p2 = Math.max(0, Math.min(1, (p - 0.085) / 0.915));
    const exp2 = 1 - Math.pow(1 - p2, 2.05);
    const expShell = 1 - Math.pow(1 - p, 2.15);

    // 1. Primary 3D Sculpted Liquid-Glass Toroidal Wave
    const env1 = smoothstep(0.0, 0.09, p) * (1 - smoothstep(0.56, 0.98, p));
    const swell1 = Math.sin(p * Math.PI);
    primaryWaveShared.uProgress.value = p;
    primaryWaveShared.uOpacity.value = env1 * 0.96;
    primaryWaveShared.uMajorRadius.value = 1.18 + exp1 * 3.85;
    // Genuine sculpted 3D volume (thick & plush, never paper-thin)
    primaryWaveShared.uTubeWidth.value = 0.28 + swell1 * 0.26;
    primaryWaveShared.uTubeDepth.value = 0.24 + swell1 * 0.22;
    primaryPivot.rotation.z = THREE.MathUtils.degToRad(-12) + exp1 * 0.42;

    // 2. Secondary Counter-Tilted 3D Sculpted Harmonic Wave
    const env2 = smoothstep(0.0, 0.11, p2) * (1 - smoothstep(0.54, 0.98, p2));
    const swell2 = Math.sin(p2 * Math.PI);
    secondaryWaveShared.uProgress.value = p2;
    secondaryWaveShared.uOpacity.value = env2 * 0.82;
    secondaryWaveShared.uMajorRadius.value = 0.98 + exp2 * 3.35;
    secondaryWaveShared.uTubeWidth.value = 0.22 + swell2 * 0.2;
    secondaryWaveShared.uTubeDepth.value = 0.19 + swell2 * 0.17;
    secondaryPivot.rotation.z = THREE.MathUtils.degToRad(14) - exp2 * 0.36;

    // 3. Spherical 3D Volumetric Refractive Shock Shell (uniform scale preserves exact world normals)
    const shellEnv = smoothstep(0.0, 0.08, p) * (1 - smoothstep(0.48, 0.94, p));
    shellShared.uProgress.value = p;
    shellShared.uOpacity.value = shellEnv * 0.88;
    const shellRadius = 1.05 + expShell * 3.65;
    shellBackMesh.scale.setScalar(shellRadius);
    shellFrontMesh.scale.setScalar(shellRadius);

    // 4. 3D Volumetric Core Orb pulsing inside the hollow heart of the rings at impact
    const coreRadius = 0.92 + pulse * 0.95 + exp1 * 0.55;
    coreMesh.scale.setScalar(coreRadius);
    coreUniforms.uIntensity.value = pulse * 0.62 + env1 * (1 - smoothstep(0.0, 0.38, p)) * 0.24;

    // Align cleanly to the rings on birth, then couple smoothly in 3D space
    if (!wasVisible) {
      group.quaternion.copy(sculptureQuat);
    } else {
      group.quaternion.slerp(sculptureQuat, 0.12);
    }
  };

  const reset = () => {
    primaryWaveShared.uProgress.value = 0;
    primaryWaveShared.uOpacity.value = 0;
    secondaryWaveShared.uProgress.value = 0;
    secondaryWaveShared.uOpacity.value = 0;
    shellShared.uProgress.value = 0;
    shellShared.uOpacity.value = 0;
    coreUniforms.uIntensity.value = 0;
    group.visible = false;
  };

  const dispose = () => {
    waveGeometry.dispose();
    shellGeometry.dispose();
    coreGeometry.dispose();
    primaryBackMat.dispose();
    primaryFrontMat.dispose();
    secondaryBackMat.dispose();
    secondaryFrontMat.dispose();
    shellBackMat.dispose();
    shellFrontMat.dispose();
    coreMat.dispose();
  };

  return {
    group,
    setEditionPalette,
    update,
    reset,
    dispose,
  };
}
