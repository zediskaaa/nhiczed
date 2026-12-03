import * as THREE from "three";
import type { RingMaterialSpec, SurfaceCraftsmanship } from "@/editions/types";

const CRAFTSMANSHIP_INDEX: Record<SurfaceCraftsmanship, number> = {
  "brushed-anisotropic": 0,
  "machined-grooves": 1,
  "damascus-folded": 2,
  "engraved-fluting": 3,
  "crystalline-facet": 4,
  "carbon-weave": 5,
  "hammered-meteorite": 6,
  "mirror-liquid": 7,
};

export interface EvolutionShaderUniforms {
  uWaveProgress: { value: number };
  uAwakening: { value: number };
  uAccumulation: { value: number };
  uImpactPulse: { value: number };
  uMorphIntensity: { value: number };
  uRevealSweep: { value: number };
  uStyleIndex: { value: number };
  uTime: { value: number };
  uPrevColor: { value: THREE.Color };
  uNextColor: { value: THREE.Color };
  uEdgeColor: { value: THREE.Color };
  uImpactColor: { value: THREE.Color };
  uPrevRoughness: { value: number };
  uNextRoughness: { value: number };
  uPrevMetalness: { value: number };
  uNextMetalness: { value: number };
  uPrevCraftIdx: { value: number };
  uNextCraftIdx: { value: number };
  uPrevInlayEnabled: { value: number };
  uNextInlayEnabled: { value: number };
  uPrevInlayColor: { value: THREE.Color };
  uNextInlayColor: { value: THREE.Color };
  uPrevInlayWidth: { value: number };
  uNextInlayWidth: { value: number };
  uPrevInlayRoughness: { value: number };
  uNextInlayRoughness: { value: number };
  /** Personal ring touch glow intensity [0..1] (restrained Fresnel + sheen). */
  uHighlightGlow: { value: number };
  /** Traveling orbital sheen angle (radians) gliding smoothly around the ring. */
  uHighlightSweep: { value: number };
  /** Edition-harmonized highlight tint color. */
  uHighlightColor: { value: THREE.Color };
}

export interface EvolvablePBRMaterialHandle {
  material: THREE.MeshPhysicalMaterial;
  uniforms: EvolutionShaderUniforms;
  setTransitionPair: (
    prev: RingMaterialSpec,
    next: RingMaterialSpec,
    edgeHex: string,
    impactHex: string,
    styleIndex: number,
    initialWave?: number
  ) => void;
  /** Continuously interpolates non-shader physical scalar properties (clearcoat, iridescence, envMapIntensity, bumpScale). */
  syncScalarBlend: (blendFactor: number) => void;
  setInstantSpec: (spec: RingMaterialSpec) => void;
}

/**
 * Seamless Continuous 3D Spatial Evolution PBR Shader
 * ----------------------------------------------------------------------------
 * Zero `floor()` quantization blocks, zero UV-seam discontinuities, and continuous
 * frame-by-frame interpolation of ALL physical material properties (color in linear
 * light space, metalness, roughness, clearcoat, iridescence, envMapIntensity, bumpScale,
 * micro-surface craftsmanship, and metallic center inlays).
 */
export interface EvolvablePBRMaterialOptions {
  /** Disables iridescence LUT lookups only on genuinely limited compatibility-tier GPUs. */
  enableIridescence?: boolean;
  /** Disables clearcoat dual-lobe BRDF only when explicitly needed on compatibility-tier GPUs. */
  enableClearcoat?: boolean;
}

export function createEvolvablePBRMaterial(
  initialSpec: RingMaterialSpec,
  bumpTexture: THREE.Texture,
  options: EvolvablePBRMaterialOptions = {}
): EvolvablePBRMaterialHandle {
  const enableIridescence = options.enableIridescence ?? true;
  const enableClearcoat = options.enableClearcoat ?? true;
  let prevSpecRef: RingMaterialSpec = initialSpec;
  let nextSpecRef: RingMaterialSpec = initialSpec;

  const uniforms: EvolutionShaderUniforms = {
    uWaveProgress: { value: 1.0 },
    uAwakening: { value: 0.0 },
    uAccumulation: { value: 0.0 },
    uImpactPulse: { value: 0.0 },
    uMorphIntensity: { value: 0.0 },
    uRevealSweep: { value: -1.0 },
    uStyleIndex: { value: 0.0 },
    uTime: { value: 0.0 },
    uPrevColor: new THREE.Uniform(new THREE.Color(initialSpec.color)),
    uNextColor: new THREE.Uniform(new THREE.Color(initialSpec.color)),
    uEdgeColor: new THREE.Uniform(new THREE.Color("#F0F2F4")),
    uImpactColor: new THREE.Uniform(new THREE.Color("#FFFFFF")),
    uPrevRoughness: { value: initialSpec.roughness },
    uNextRoughness: { value: initialSpec.roughness },
    uPrevMetalness: { value: initialSpec.metalness },
    uNextMetalness: { value: initialSpec.metalness },
    uPrevCraftIdx: { value: CRAFTSMANSHIP_INDEX[initialSpec.craftsmanship] },
    uNextCraftIdx: { value: CRAFTSMANSHIP_INDEX[initialSpec.craftsmanship] },
    uPrevInlayEnabled: { value: initialSpec.inlay.enabled ? 1.0 : 0.0 },
    uNextInlayEnabled: { value: initialSpec.inlay.enabled ? 1.0 : 0.0 },
    uPrevInlayColor: new THREE.Uniform(new THREE.Color(initialSpec.inlay.color)),
    uNextInlayColor: new THREE.Uniform(new THREE.Color(initialSpec.inlay.color)),
    uPrevInlayWidth: { value: initialSpec.inlay.width },
    uNextInlayWidth: { value: initialSpec.inlay.width },
    uPrevInlayRoughness: { value: initialSpec.inlay.roughness },
    uNextInlayRoughness: { value: initialSpec.inlay.roughness },
    uHighlightGlow: { value: 0.0 },
    uHighlightSweep: { value: 0.0 },
    uHighlightColor: new THREE.Uniform(
      new THREE.Color(initialSpec.attenuationOrSheenColor)
    ),
  };

  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xffffff),
    roughness: 1.0,
    metalness: 1.0,
    bumpMap: bumpTexture,
    bumpScale: initialSpec.bumpScale,
    clearcoat: enableClearcoat ? initialSpec.clearcoat : 0,
    clearcoatRoughness: initialSpec.clearcoatRoughness,
    iridescence: enableIridescence ? initialSpec.iridescence : 0,
    iridescenceIOR: initialSpec.iridescenceIOR,
    envMapIntensity: initialSpec.envMapIntensity,
  });

  material.customProgramCacheKey = () =>
    `nhiczed-seamless-continuous-pbr-v5-${enableClearcoat ? "cc" : "nocc"}-${enableIridescence ? "ir" : "noir"}`;

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uWaveProgress;
        uniform float uMorphIntensity;
        uniform float uStyleIndex;
        uniform float uTime;
        varying vec3 vSculptLocalPos;
        varying vec3 vSculptWorldPos;
        varying vec2 vSculptUv;
        `
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vSculptLocalPos = position;
        vSculptUv = uv;
        vec4 worldPosTmp = modelMatrix * vec4(position, 1.0);
        vSculptWorldPos = worldPosTmp.xyz;

        // Smooth C-infinity normal breathing localized gently along the continuous wavefront (strictly <= 0.016 units)
        if (uMorphIntensity > 0.001) {
          float phase = atan(position.y, position.x);
          float sweep = sin(phase * 3.0 - uTime * 2.8) * cos(position.z * 2.2 + uTime * 1.9);
          transformed += objectNormal * (sweep * 0.014 * uMorphIntensity);
        }
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uWaveProgress;
        uniform float uAwakening;
        uniform float uAccumulation;
        uniform float uImpactPulse;
        uniform float uMorphIntensity;
        uniform float uRevealSweep;
        uniform float uStyleIndex;
        uniform float uTime;
        uniform vec3 uPrevColor;
        uniform vec3 uNextColor;
        uniform vec3 uEdgeColor;
        uniform vec3 uImpactColor;
        uniform float uPrevRoughness;
        uniform float uNextRoughness;
        uniform float uPrevMetalness;
        uniform float uNextMetalness;
        uniform float uPrevCraftIdx;
        uniform float uNextCraftIdx;
        uniform float uPrevInlayEnabled;
        uniform float uNextInlayEnabled;
        uniform vec3 uPrevInlayColor;
        uniform vec3 uNextInlayColor;
        uniform float uPrevInlayWidth;
        uniform float uNextInlayWidth;
        uniform float uPrevInlayRoughness;
        uniform float uNextInlayRoughness;
        uniform float uHighlightGlow;
        uniform float uHighlightSweep;
        uniform vec3 uHighlightColor;

        varying vec3 vSculptLocalPos;
        varying vec3 vSculptWorldPos;
        varying vec2 vSculptUv;

        // Smooth C-infinity 3D organic flow field (zero blocks, zero grid artifacts)
        float smoothGyroid(vec3 p) {
          return dot(sin(p), cos(p.yzx));
        }

        float continuousFlowNoise(vec3 p) {
          float g1 = smoothGyroid(p * 1.45);
          float g2 = smoothGyroid(p * 2.95 + vec3(1.7, -2.3, 0.9)) * 0.42;
          return (g1 + g2) * 0.36; // Smoothly normalized roughly in [-0.7, +0.7]
        }

        float quinticStep(float edge0, float edge1, float x) {
          float t = clamp((x - edge0) / max(0.0001, edge1 - edge0), 0.0, 1.0);
          return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
        }

        // Perceptually clean color blending avoiding muddy gray midpoints
        vec3 mixCleanMetallic(vec3 a, vec3 b, float t) {
          vec3 linA = pow(max(a, vec3(0.0001)), vec3(1.4));
          vec3 linB = pow(max(b, vec3(0.0001)), vec3(1.4));
          return pow(mix(linA, linB, t), vec3(1.0 / 1.4));
        }

        vec3 thermalThinFilmTint(float x) {
          vec3 straw = vec3(0.94, 0.82, 0.62);
          vec3 violet = vec3(0.76, 0.66, 0.90);
          vec3 steelBlue = vec3(0.62, 0.80, 0.97);
          if (x < 0.5) return mix(straw, violet, x * 2.0);
          return mix(violet, steelBlue, (x - 0.5) * 2.0);
        }

        // Smooth procedural craftsmanship micro-surfaces (ZERO floor() blocks anywhere)
        vec2 evalSmoothCraftSurface(vec3 p, vec2 rUv, float craftIdx) {
          float profAngle = rUv.y * 6.2831853;
          float loopAngle = atan(p.y, p.x);

          if (craftIdx < 0.5) {
            // 0: Brushed Anisotropic
            float grain = sin(profAngle * 34.0 + sin(loopAngle * 4.0) * 1.6) * 0.5 + 0.5;
            return vec2(0.97 + grain * 0.06, (grain - 0.5) * 0.038);
          } else if (craftIdx < 1.5) {
            // 1: Precision Machined Grooves
            float groove = smoothstep(0.58, 0.94, abs(sin(profAngle * 14.0)));
            return vec2(0.94 + groove * 0.09, (1.0 - groove) * 0.08);
          } else if (craftIdx < 2.5) {
            // 2: Folded Damascus Steel
            float fold = sin(p.x * 8.5 + smoothGyroid(p * 3.8) * 1.9) * 0.5 + 0.5;
            float bands = quinticStep(0.24, 0.76, fold);
            return vec2(0.87 + bands * 0.21, (1.0 - bands) * 0.1);
          } else if (craftIdx < 3.5) {
            // 3: Engraved Architectural Fluting
            float flute = sin(loopAngle * 18.0 + profAngle * 4.0) * 0.5 + 0.5;
            return vec2(0.93 + flute * 0.11, (0.5 - flute) * 0.075);
          } else if (craftIdx < 4.5) {
            // 4: Smooth Prismatic Crystal Facet Sheen (interference ripples, zero voxel blocks)
            float f1 = sin(p.x * 7.2 + p.y * 5.4 - p.z * 6.1);
            float f2 = sin(p.x * -5.8 + p.y * 7.9 + p.z * 4.7);
            float shimmer = quinticStep(-0.3, 0.85, abs(f1 * f2));
            return vec2(0.93 + shimmer * 0.15, (0.45 - shimmer) * 0.06 - 0.02);
          } else if (craftIdx < 5.5) {
            // 5: Smooth Aerospace Carbon Weave
            float w1 = sin(loopAngle * 28.0 + profAngle * 8.0);
            float w2 = sin(loopAngle * 28.0 - profAngle * 8.0);
            float twill = quinticStep(-0.25, 0.65, w1 * w2);
            return vec2(0.86 + twill * 0.2, (1.0 - twill) * 0.11);
          } else if (craftIdx < 6.5) {
            // 6: Widmanstatten Meteorite Sheen
            float m1 = sin(p.x * 11.0 + p.y * 6.5 + p.z * 4.0);
            float m2 = sin(p.x * 7.0 - p.y * 12.0 + p.z * 5.0);
            float lamella = quinticStep(0.08, 0.88, abs(m1 * m2));
            return vec2(0.89 + lamella * 0.17, (1.0 - lamella) * 0.09);
          }
          // 7: Liquid Mirror
          return vec2(1.02, -0.02);
        }

        // Returns vec3(continuousMask [0..1], luminousWaveCrest [0..1], thermalBand [0..1])
        // Guaranteed 100% continuous in 3D world & object space across BOTH rings with zero seams or blocks.
        vec3 evaluateContinuousWave(vec3 localP, vec3 worldP, vec2 rUv, float prog, float styleIdx) {
          if (prog >= 0.999) return vec3(1.0, 0.0, 0.0);
          if (prog <= 0.001) return vec3(0.0, 0.0, 0.0);

          float flow = continuousFlowNoise(worldP * 0.95 + vec3(0.0, 0.0, uTime * 0.22));
          float fineFlow = smoothGyroid(localP * 2.2 - vec3(uTime * 0.35)) * 0.065;
          float loopAngle = atan(localP.y, localP.x);
          // Smooth periodic [0..1] coordinate from upper apex to lower apex along curve
          float apexCoord = 0.5 - 0.5 * sin(loopAngle);
          // Smooth world-space left-to-right and top-to-bottom coordinates synchronized across both rings
          float worldTopDown = clamp(1.0 - (worldP.y + 3.2) / 6.4, 0.0, 1.0);
          float worldDiag = clamp((worldP.x * 0.58 + worldP.y * 0.72 + 3.3) / 6.6, 0.0, 1.0);
          float worldRadial = clamp(length(worldP.xy) / 3.45, 0.0, 1.0);
          float profileSmooth = 0.5 - 0.5 * cos(rUv.y * 6.2831853);

          float spatialField = apexCoord;
          float feather = 0.17; // Generous liquid-smooth feathering for zero harsh edges

          int st = int(floor(styleIdx + 0.5));
          if (st == 0 || st == 12) {
            // Liquid Metal Reconstruction / Fluid Solidification — organic flowing meniscus from top across both rings
            spatialField = clamp(worldTopDown * 0.84 + flow * 0.24 + fineFlow, 0.0, 1.0);
            feather = 0.16;
          } else if (st == 1 || st == 4) {
            // Crystal Formation / Diamond Crystallization — radiant dual-pole prismatic sweep
            float dualWave = 0.5 - 0.5 * cos(loopAngle * 2.0);
            spatialField = clamp(dualWave * 0.76 + worldRadial * 0.22 + flow * 0.16, 0.0, 1.0);
            feather = 0.15;
          } else if (st == 2 || st == 8) {
            // Obsidian Fracture / Surface Shedding — inner bevel flowing smoothly outward across curvature
            spatialField = clamp(profileSmooth * 0.45 + worldDiag * 0.5 + flow * 0.18, 0.0, 1.0);
            feather = 0.16;
          } else if (st == 3 || st == 6) {
            // Metallic Forging / Thermal Oxidation — continuous rising isothermal wave
            spatialField = clamp((1.0 - worldTopDown) * 0.88 + flow * 0.18, 0.0, 1.0);
            feather = 0.21;
          } else if (st == 5 || st == 9) {
            // Molecular Reassembly / Magnetic Reconstruction — smooth spiral wave converging across both rings
            float spiral = 0.5 + 0.5 * sin(loopAngle - worldP.z * 0.9);
            spatialField = clamp(worldDiag * 0.7 + spiral * 0.22 + flow * 0.16, 0.0, 1.0);
            feather = 0.18;
          } else if (st == 7 || st == 11 || st == 13) {
            // Energy Infusion / Iridescent Phase / Light-Driven — sweeping diagonal luminous wave
            spatialField = clamp(worldDiag * 0.86 + flow * 0.18 + fineFlow * 0.5, 0.0, 1.0);
            feather = 0.2;
          } else if (st == 10) {
            // Precision Mechanical Assembly — continuous curved sweep from apex around both flanks
            spatialField = clamp(apexCoord * 0.86 + profileSmooth * 0.12 + fineFlow * 0.4, 0.0, 1.0);
            feather = 0.16;
          } else {
            // 14: Controlled Geometric Morphing — smooth radial harmonic wave
            spatialField = clamp(worldRadial * 0.75 + apexCoord * 0.2 + flow * 0.15, 0.0, 1.0);
            feather = 0.18;
          }

          float sweepPos = prog * (1.0 + feather * 2.4) - feather * 1.2;
          float mask = 1.0 - quinticStep(sweepPos - feather, sweepPos + feather, spatialField);
          float crestDist = (spatialField - sweepPos) / (feather * 0.62);
          float thermalDist = (spatialField - sweepPos) / (feather * 1.15);
          float crest = exp(-(crestDist * crestDist));
          float thermal = exp(-(thermalDist * thermalDist));
          // Fade crest smoothly at start (0) and completion (1) so emission never pops
          float endFade = smoothstep(0.0, 0.08, prog) * smoothstep(1.0, 0.9, prog);
          return vec3(mask, crest * endFade, thermal * endFade);
        }
        `
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 evoField = evaluateContinuousWave(vSculptLocalPos, vSculptWorldPos, vSculptUv, uWaveProgress, uStyleIndex);
        float evoMask = evoField.x;
        float evoCrest = evoField.y;
        float evoThermal = evoField.z;

        vec2 prevCraft = evalSmoothCraftSurface(vSculptLocalPos, vSculptUv, uPrevCraftIdx);
        vec2 nextCraft = evalSmoothCraftSurface(vSculptLocalPos, vSculptUv, uNextCraftIdx);
        float craftAlbedo = mix(prevCraft.x, nextCraft.x, evoMask);
        float craftRoughDelta = mix(prevCraft.y, nextCraft.y, evoMask);

        vec3 baseCol = mixCleanMetallic(uPrevColor, uNextColor, evoMask) * craftAlbedo;

        // Smooth recessed metallic center inlay channel (continuous periodic cos profile, zero seam)
        float profRidge = 1.0 - abs(sin(vSculptUv.y * 6.2831853));
        float curInlayWidth = mix(uPrevInlayWidth, uNextInlayWidth, evoMask);
        float inlayMask = quinticStep(1.0 - curInlayWidth * 1.25, 1.0 - curInlayWidth * 0.4, profRidge);
        float inlayBlend = mix(uPrevInlayEnabled, uNextInlayEnabled, evoMask) * inlayMask;
        vec3 inlayCol = mixCleanMetallic(uPrevInlayColor, uNextInlayColor, evoMask);
        baseCol = mix(baseCol, inlayCol, inlayBlend * 0.72);

        // Subtle thin-film thermal tempering shimmer strictly on forging / oxidation styles
        if (evoThermal > 0.002 && (abs(uStyleIndex - 3.0) < 0.5 || abs(uStyleIndex - 6.0) < 0.5)) {
          baseCol = mix(baseCol, thermalThinFilmTint(evoMask), evoThermal * 0.36);
        }

        diffuseColor.rgb *= baseCol;
        `
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float blendedRough = mix(uPrevRoughness, uNextRoughness, evoMask) + craftRoughDelta;
        float blendedInlayRough = mix(uPrevInlayRoughness, uNextInlayRoughness, evoMask);
        blendedRough = mix(blendedRough, blendedInlayRough, inlayBlend * 0.8);
        blendedRough = mix(blendedRough, 0.04, evoCrest * 0.52);
        roughnessFactor = clamp(blendedRough, 0.03, 1.0);
        `
      )
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
        metalnessFactor = clamp(mix(uPrevMetalness, uNextMetalness, evoMask), 0.0, 1.0);
        `
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float loopAng = atan(vSculptLocalPos.y, vSculptLocalPos.x);

        // Strict anti-spoiler light lock: keep ALL buildup, impact flash, and early transformation crest
        // strictly in neutral titanium silver/white until the sculpture itself exposes its new material!
        float colorUnveil = smoothstep(0.32, 0.70, uWaveProgress);
        vec3 neutralSilver = vec3(0.84, 0.87, 0.91);
        vec3 buildupLightCol = mix(neutralSilver, uEdgeColor, colorUnveil);
        vec3 impactLightCol = mix(vec3(0.92, 0.94, 0.97), uImpactColor, colorUnveil);
        vec3 crestLightCol = mix(neutralSilver, uEdgeColor, smoothstep(0.42, 0.78, uWaveProgress));

        // Phase 1: Subtle neutral subsurface energy awakening beneath the metal
        if (uAwakening > 0.001) {
          float underglow = 0.5 + 0.5 * sin(loopAng * 2.0 - uTime * 2.4);
          totalEmissiveRadiance += buildupLightCol * (uAwakening * underglow * 0.09);
        }

        // Phase 2: Smooth neutral light wave accumulating along curved ribbon geometry
        if (uAccumulation > 0.001) {
          float smoothRidge = pow(max(0.0001, 1.0 - abs(sin(vSculptUv.y * 6.2831853))), 2.2);
          float travelingLight = 0.5 + 0.5 * sin(loopAng * 3.0 - uTime * 5.0);
          totalEmissiveRadiance += buildupLightCol * (uAccumulation * (0.28 + smoothRidge * 0.72) * travelingLight * 0.22);
        }

        // Phase 2 Ignition: Controlled neutral silver-white transformation surge (never exposes target color early!)
        if (uImpactPulse > 0.001) {
          totalEmissiveRadiance += impactLightCol * (uImpactPulse * 0.24);
        }

        // Phase 2-3: Soft continuous liquid-light boundary along the evolving wavefront
        if (evoCrest > 0.002) {
          totalEmissiveRadiance += crestLightCol * (evoCrest * 0.22);
        }

        // Phase 5 / Entrance: Refined directional grazing specular sweep
        if (uRevealSweep > -0.95 && uRevealSweep < 1.55) {
          float proj = (vSculptWorldPos.x * 0.14 + vSculptWorldPos.y * 0.14) + 0.5;
          float sweepDist = (proj - uRevealSweep) / 0.14;
          float band = exp(-(sweepDist * sweepDist));
          totalEmissiveRadiance += impactLightCol * (band * 0.22);
        }

        // Personal Signature Ring Glow (ZED = larger outer ring, NHIC = intertwined companion ring)
        // Restrained Fresnel rim luminescence + silky traveling 360° metallic light ribbon (never overdone)
        if (uHighlightGlow > 0.001) {
          vec3 hlViewDir = normalize(vViewPosition);
          float hlNdotV = clamp(abs(dot(normalize(normal), hlViewDir)), 0.0, 1.0);
          float hlFresnel = pow(max(0.0001, 1.0 - hlNdotV), 2.15);

          float angDiff = atan(sin(loopAng - uHighlightSweep), cos(loopAng - uHighlightSweep));
          float glintDist = angDiff / 0.72;
          float glintRibbon = exp(-(glintDist * glintDist));

          vec3 hlTint = mix(uNextColor, uHighlightColor, 0.74);
          float hlWeight = (0.075 + hlFresnel * 0.34 + glintRibbon * (0.14 + hlFresnel * 0.24)) * uHighlightGlow;
          totalEmissiveRadiance += hlTint * hlWeight;
        }
        `
      );
  };

  const applyScalarInterpolated = (
    a: RingMaterialSpec,
    b: RingMaterialSpec,
    t: number
  ) => {
    const k = Math.min(1, Math.max(0, t));
    material.bumpScale = THREE.MathUtils.lerp(a.bumpScale, b.bumpScale, k);
    material.clearcoat = enableClearcoat
      ? THREE.MathUtils.lerp(a.clearcoat, b.clearcoat, k)
      : 0;
    material.clearcoatRoughness = THREE.MathUtils.lerp(
      a.clearcoatRoughness,
      b.clearcoatRoughness,
      k
    );
    material.iridescence = enableIridescence
      ? THREE.MathUtils.lerp(a.iridescence, b.iridescence, k)
      : 0;
    material.iridescenceIOR = THREE.MathUtils.lerp(
      a.iridescenceIOR,
      b.iridescenceIOR,
      k
    );
    material.envMapIntensity = THREE.MathUtils.lerp(
      a.envMapIntensity,
      b.envMapIntensity,
      k
    );
  };

  return {
    material,
    uniforms,
    setTransitionPair(prev, next, edgeHex, impactHex, styleIndex, initialWave = 0) {
      prevSpecRef = prev;
      nextSpecRef = next;
      uniforms.uPrevColor.value.set(prev.color);
      uniforms.uNextColor.value.set(next.color);
      uniforms.uEdgeColor.value.set(edgeHex);
      uniforms.uImpactColor.value.set(impactHex);
      uniforms.uPrevRoughness.value = prev.roughness;
      uniforms.uNextRoughness.value = next.roughness;
      uniforms.uPrevMetalness.value = prev.metalness;
      uniforms.uNextMetalness.value = next.metalness;
      uniforms.uPrevCraftIdx.value = CRAFTSMANSHIP_INDEX[prev.craftsmanship];
      uniforms.uNextCraftIdx.value = CRAFTSMANSHIP_INDEX[next.craftsmanship];
      uniforms.uPrevInlayEnabled.value = prev.inlay.enabled ? 1.0 : 0.0;
      uniforms.uNextInlayEnabled.value = next.inlay.enabled ? 1.0 : 0.0;
      uniforms.uPrevInlayColor.value.set(prev.inlay.color);
      uniforms.uNextInlayColor.value.set(next.inlay.color);
      uniforms.uPrevInlayWidth.value = prev.inlay.width;
      uniforms.uNextInlayWidth.value = next.inlay.width;
      uniforms.uPrevInlayRoughness.value = prev.inlay.roughness;
      uniforms.uNextInlayRoughness.value = next.inlay.roughness;
      uniforms.uStyleIndex.value = styleIndex;
      uniforms.uWaveProgress.value = initialWave;
      applyScalarInterpolated(prev, next, initialWave);
    },
    syncScalarBlend(blendFactor: number) {
      applyScalarInterpolated(prevSpecRef, nextSpecRef, blendFactor);
    },
    setInstantSpec(spec) {
      prevSpecRef = spec;
      nextSpecRef = spec;
      uniforms.uPrevColor.value.set(spec.color);
      uniforms.uNextColor.value.set(spec.color);
      uniforms.uPrevRoughness.value = spec.roughness;
      uniforms.uNextRoughness.value = spec.roughness;
      uniforms.uPrevMetalness.value = spec.metalness;
      uniforms.uNextMetalness.value = spec.metalness;
      uniforms.uPrevCraftIdx.value = CRAFTSMANSHIP_INDEX[spec.craftsmanship];
      uniforms.uNextCraftIdx.value = CRAFTSMANSHIP_INDEX[spec.craftsmanship];
      uniforms.uPrevInlayEnabled.value = spec.inlay.enabled ? 1.0 : 0.0;
      uniforms.uNextInlayEnabled.value = spec.inlay.enabled ? 1.0 : 0.0;
      uniforms.uPrevInlayColor.value.set(spec.inlay.color);
      uniforms.uNextInlayColor.value.set(spec.inlay.color);
      uniforms.uPrevInlayWidth.value = spec.inlay.width;
      uniforms.uNextInlayWidth.value = spec.inlay.width;
      uniforms.uPrevInlayRoughness.value = spec.inlay.roughness;
      uniforms.uNextInlayRoughness.value = spec.inlay.roughness;
      uniforms.uWaveProgress.value = 1.0;
      uniforms.uAwakening.value = 0.0;
      uniforms.uAccumulation.value = 0.0;
      uniforms.uImpactPulse.value = 0.0;
      uniforms.uMorphIntensity.value = 0.0;
      uniforms.uRevealSweep.value = -1.0;
      uniforms.uHighlightColor.value.set(spec.attenuationOrSheenColor);
      applyScalarInterpolated(spec, spec, 1);
    },
  };
}
