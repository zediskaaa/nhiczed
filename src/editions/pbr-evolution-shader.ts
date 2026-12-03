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
  uBreakdown: { value: number };
  uMorphIntensity: { value: number };
  uImpactPulse: { value: number };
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
  uNextInlayWidth: { value: number };
  uNextInlayRoughness: { value: number };
}

export interface EvolvablePBRMaterialHandle {
  material: THREE.MeshPhysicalMaterial;
  uniforms: EvolutionShaderUniforms;
  setTransitionPair: (
    prev: RingMaterialSpec,
    next: RingMaterialSpec,
    edgeHex: string,
    impactHex: string,
    styleIndex: number
  ) => void;
  setInstantSpec: (spec: RingMaterialSpec) => void;
}

/**
 * Custom Shader-Enhanced PBR MeshPhysicalMaterial
 * ----------------------------------------------------------------------------
 * Supports:
 * - 8 Procedural Craftsmanship Micro-Surface Finishes (anisotropic brushed,
 *   machined grooves, folded Damascus, engraved fluting, crystalline facets,
 *   aerospace carbon weave, Widmanstätten meteorite, liquid mirror).
 * - Recessed center metallic inlays upgraded per edition.
 * - 15 distinct 3D geometry-following 6-phase evolution propagation shaders.
 */
export function createEvolvablePBRMaterial(
  initialSpec: RingMaterialSpec,
  bumpTexture: THREE.Texture
): EvolvablePBRMaterialHandle {
  const uniforms: EvolutionShaderUniforms = {
    uWaveProgress: { value: 1.0 },
    uAwakening: { value: 0.0 },
    uAccumulation: { value: 0.0 },
    uBreakdown: { value: 0.0 },
    uMorphIntensity: { value: 0.0 },
    uImpactPulse: { value: 0.0 },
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
    uNextInlayWidth: { value: initialSpec.inlay.width },
    uNextInlayRoughness: { value: initialSpec.inlay.roughness },
  };

  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0xffffff),
    roughness: 1.0,
    metalness: 1.0,
    bumpMap: bumpTexture,
    bumpScale: initialSpec.bumpScale,
    clearcoat: initialSpec.clearcoat,
    clearcoatRoughness: initialSpec.clearcoatRoughness,
    iridescence: initialSpec.iridescence,
    iridescenceIOR: initialSpec.iridescenceIOR,
    envMapIntensity: initialSpec.envMapIntensity,
  });

  material.customProgramCacheKey = () => "nhiczed-evolvable-craft-pbr-v2";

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
        varying vec2 vSculptUv;
        `
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vSculptLocalPos = position;
        vSculptUv = uv;

        if (uMorphIntensity > 0.001) {
          float spineAngle = uv.x * 1.04719755;
          float frontDist = abs(fract(uv.x / 6.0) - uWaveProgress);
          float crest = exp(-frontDist * frontDist * 24.0);
          float ripple = sin(spineAngle * 6.0 - uTime * 3.4) * 0.016;
          if (uStyleIndex > 0.5 && uStyleIndex < 2.5) {
            ripple = sign(sin(spineAngle * 12.0)) * 0.014;
          } else if (uStyleIndex > 9.5 && uStyleIndex < 11.5) {
            ripple = cos(spineAngle * 8.0) * 0.018;
          } else if (uStyleIndex > 13.5) {
            ripple = sin(spineAngle * 4.0 + uv.y * 6.283) * 0.022;
          }
          // Bounded strictly <= 0.022 units so surface morph NEVER violates solid collision margin
          transformed += objectNormal * (ripple * uMorphIntensity * (0.3 + 0.7 * crest));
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
        uniform float uBreakdown;
        uniform float uMorphIntensity;
        uniform float uImpactPulse;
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
        uniform float uNextInlayWidth;
        uniform float uNextInlayRoughness;

        varying vec3 vSculptLocalPos;
        varying vec2 vSculptUv;

        float sculptGyroid(vec3 p) {
          return dot(sin(p), cos(p.yzx));
        }

        vec3 thermalThinFilmTint(float x) {
          vec3 straw = vec3(0.92, 0.78, 0.58);
          vec3 violet = vec3(0.74, 0.60, 0.88);
          vec3 steelBlue = vec3(0.58, 0.78, 0.96);
          if (x < 0.5) return mix(straw, violet, x * 2.0);
          return mix(violet, steelBlue, (x - 0.5) * 2.0);
        }

        // Returns vec2(albedoMultiplier [0.85..1.12], roughnessDelta [-0.08..+0.12])
        vec2 evalCraftSurface(vec3 p, vec2 rUv, float craftIdx) {
          if (craftIdx < 0.5) {
            // 0: Brushed Anisotropic
            float grain = sin(rUv.y * 190.0 + sin(rUv.x * 12.0) * 1.5) * 0.5 + 0.5;
            return vec2(0.97 + grain * 0.06, (grain - 0.5) * 0.04);
          } else if (craftIdx < 1.5) {
            // 1: Precision Machined Grooves
            float groove = smoothstep(0.65, 0.92, abs(sin(rUv.y * 75.398)));
            return vec2(0.93 + groove * 0.11, (1.0 - groove) * 0.09);
          } else if (craftIdx < 2.5) {
            // 2: Folded Damascus Steel
            float fold = sin(p.x * 11.0 + sin(p.y * 9.0 + p.z * 7.0) * 2.2) * 0.5 + 0.5;
            float bands = smoothstep(0.28, 0.72, fold);
            return vec2(0.86 + bands * 0.22, (1.0 - bands) * 0.11);
          } else if (craftIdx < 3.5) {
            // 3: Engraved Architectural Fluting
            float flute = sin((rUv.x * 24.0 + rUv.y * 12.0) * 3.14159) * 0.5 + 0.5;
            return vec2(0.92 + flute * 0.13, (0.5 - flute) * 0.08);
          } else if (craftIdx < 4.5) {
            // 4: Crystalline Facets
            vec3 fp = floor(p * 8.5);
            float fHash = fract(sin(dot(fp, vec3(12.9898, 78.233, 45.164))) * 43758.5453);
            return vec2(0.91 + fHash * 0.18, (fHash - 0.5) * 0.07 - 0.03);
          } else if (craftIdx < 5.5) {
            // 5: Aerospace Forged Carbon Weave
            float tx = sin(rUv.x * 48.0 + rUv.y * 48.0);
            float ty = sin(rUv.x * 48.0 - rUv.y * 48.0);
            float twill = smoothstep(-0.2, 0.6, tx * ty);
            return vec2(0.84 + twill * 0.24, (1.0 - twill) * 0.13);
          } else if (craftIdx < 6.5) {
            // 6: Widmanstatten Meteorite Alloy
            float w1 = sin(p.x * 14.0 + p.y * 8.0);
            float w2 = sin(p.x * 9.0 - p.y * 15.0);
            float lamella = smoothstep(0.1, 0.85, abs(w1 * w2));
            return vec2(0.88 + lamella * 0.19, (1.0 - lamella) * 0.1);
          }
          // 7: Mirror Liquid
          return vec2(1.02, -0.02);
        }

        // Returns vec3(materialMask [0..1], seamIntensity [0..1], fractureDarken [0..1])
        vec3 evaluateSixPhaseField(vec3 p, vec2 rUv, float prog, float styleIdx) {
          if (prog >= 0.999) return vec3(1.0, 0.0, 0.0);
          if (prog <= 0.001) return vec3(0.0, 0.0, 0.0);

          float uLoop = fract(rUv.x / 6.0);
          float apexDist = abs(uLoop - 0.5) * 2.0;
          float spatialCoord = apexDist;
          float feather = 0.055;
          float fractureBoost = 0.0;

          int st = int(floor(styleIdx + 0.5));
          if (st == 0 || st == 12) {
            // Liquid Metal Reconstruction / Metallic Fluid Solidification
            float flow = sin(rUv.y * 12.566 + uTime * 2.8) * 0.05 + sin(p.x * 3.8 + p.y * 2.6) * 0.035;
            spatialCoord = clamp(apexDist + flow, 0.0, 1.0);
            feather = 0.042;
          } else if (st == 1 || st == 4) {
            // Crystal Formation / Diamond Crystallization
            vec3 cellP = floor(p * (st == 4 ? 9.0 : 7.0));
            float h = fract(sin(dot(cellP, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
            float poles = st == 4 ? abs(sin(uLoop * 6.28318)) : apexDist;
            spatialCoord = clamp(poles * 0.8 + h * 0.24, 0.0, 1.0);
            feather = 0.024;
            fractureBoost = 0.55;
          } else if (st == 2) {
            // Obsidian Fracture — angular cracking network
            float crack = abs(sculptGyroid(p * 6.8));
            spatialCoord = clamp(apexDist * 0.72 + crack * 0.34, 0.0, 1.0);
            feather = 0.028;
            fractureBoost = 1.0;
          } else if (st == 3 || st == 6) {
            // Metallic Forging / Thermal Oxidation — isothermal heat wave
            float vertical = 1.0 - clamp((p.y + 3.2) / 6.4, 0.0, 1.0);
            spatialCoord = clamp(vertical + sin(p.x * 2.6) * 0.045, 0.0, 1.0);
            feather = 0.088;
          } else if (st == 5 || st == 9) {
            // Molecular Reassembly / Magnetic Fragment Reconstruction
            float g = sculptGyroid(p * 5.8 + vec3(0.0, 0.0, uTime * 0.6)) * 0.5 + 0.5;
            spatialCoord = clamp(apexDist * 0.68 + g * 0.36, 0.0, 1.0);
            feather = 0.036;
            fractureBoost = 0.7;
          } else if (st == 7 || st == 11 || st == 13) {
            // Energy Infusion / Iridescent Phase / Light-Driven
            float diag = clamp((p.x * 0.55 + p.y * 0.85 + 3.2) / 6.4, 0.0, 1.0);
            spatialCoord = clamp(diag + sin(rUv.y * 6.283) * 0.05, 0.0, 1.0);
            feather = 0.075;
          } else if (st == 8) {
            // Surface Material Shedding — inner bevel peeling outward
            float prof = abs(fract(rUv.y) - 0.5) * 2.0;
            spatialCoord = clamp(prof * 0.7 + apexDist * 0.34, 0.0, 1.0);
            feather = 0.045;
            fractureBoost = 0.6;
          } else if (st == 10) {
            // Precision Mechanical Assembly — stepped architectural segments
            float sector = floor(uLoop * 16.0) / 16.0;
            spatialCoord = clamp(abs(sector - 0.5) * 1.92 + fract(rUv.y) * 0.06, 0.0, 1.0);
            feather = 0.025;
          } else {
            // 14: Controlled Geometric Morphing
            float wave = 0.5 + 0.5 * sin(uLoop * 12.566 + p.y * 1.4);
            spatialCoord = clamp(apexDist * 0.74 + wave * 0.28, 0.0, 1.0);
            feather = 0.05;
          }

          float threshold = prog * (1.0 + feather * 2.2) - feather;
          float mask = 1.0 - smoothstep(threshold - feather, threshold + feather, spatialCoord);
          float seam = exp(-pow((spatialCoord - threshold) / max(0.018, feather * 0.75), 2.0));
          float fractureDark = seam * fractureBoost;
          return vec3(mask, seam, fractureDark);
        }
        `
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 evoState = evaluateSixPhaseField(vSculptLocalPos, vSculptUv, uWaveProgress, uStyleIndex);
        float evoMask = evoState.x;
        float evoSeam = evoState.y;
        float evoFracture = evoState.z;

        vec2 prevCraft = evalCraftSurface(vSculptLocalPos, vSculptUv, uPrevCraftIdx);
        vec2 nextCraft = evalCraftSurface(vSculptLocalPos, vSculptUv, uNextCraftIdx);
        float craftAlbedo = mix(prevCraft.x, nextCraft.x, evoMask);
        float craftRoughDelta = mix(prevCraft.y, nextCraft.y, evoMask);

        vec3 baseCol = mix(uPrevColor, uNextColor, evoMask) * craftAlbedo;

        // Subtle recessed metallic center inlay channel
        float profCenter = abs(fract(vSculptUv.y + 0.25) - 0.5) * 2.0;
        float inlayMask = 1.0 - smoothstep(uNextInlayWidth * 0.7, uNextInlayWidth, profCenter);
        float inlayBlend = mix(uPrevInlayEnabled, uNextInlayEnabled, evoMask) * inlayMask;
        vec3 inlayCol = mix(uPrevInlayColor, uNextInlayColor, evoMask);
        baseCol = mix(baseCol, inlayCol, inlayBlend * 0.72);

        // Phase 3 controlled thermal or fracture treatment along wavefront
        if (uWaveProgress > 0.001 && uWaveProgress < 0.999) {
          if (uStyleIndex > 2.5 && uStyleIndex < 6.5 && (abs(uStyleIndex - 3.0) < 0.5 || abs(uStyleIndex - 6.0) < 0.5)) {
            baseCol = mix(baseCol, thermalThinFilmTint(evoMask), evoSeam * 0.48);
          }
          baseCol *= (1.0 - evoFracture * uBreakdown * 0.35);
        }

        diffuseColor.rgb *= baseCol;
        `
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float blendedRough = mix(uPrevRoughness, uNextRoughness, evoMask) + craftRoughDelta;
        blendedRough = mix(blendedRough, uNextInlayRoughness, inlayBlend * 0.8);
        blendedRough = mix(blendedRough, 0.04, evoSeam * 0.55);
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
        // Phase 1 subsurface awakening threads
        if (uAwakening > 0.001) {
          float thread = smoothstep(0.65, 1.0, sin(vSculptUv.x * 12.566 - uTime * 2.6));
          totalEmissiveRadiance += uEdgeColor * (uAwakening * thread * 0.11);
        }
        // Phase 2 energy accumulation traveling cleanly along the curved ribbon ridge
        if (uAccumulation > 0.001) {
          float ridge = 1.0 - smoothstep(0.06, 0.24, abs(fract(vSculptUv.y + 0.25) - 0.5) * 2.0);
          float pulse = 0.5 + 0.5 * sin(vSculptUv.x * 18.849 - uTime * 5.2);
          totalEmissiveRadiance += uEdgeColor * (uAccumulation * ridge * pulse * 0.26);
        }
        // Phase 3-4 incandescent transformation wavefront
        if (evoSeam > 0.002 && uWaveProgress > 0.001 && uWaveProgress < 0.999) {
          totalEmissiveRadiance += uEdgeColor * (evoSeam * (0.28 + uBreakdown * 0.22));
        }
        // Phase 5 brief controlled impact illumination surge
        if (uImpactPulse > 0.001) {
          totalEmissiveRadiance += uImpactColor * (uImpactPulse * 0.22);
        }
        // Phase 6 final craftsmanship specular sweep
        if (uRevealSweep > -0.95 && uRevealSweep < 1.55) {
          float projSweep = (vSculptLocalPos.x * 0.14 + vSculptLocalPos.y * 0.14) + 0.5;
          float sweepBand = exp(-pow((projSweep - uRevealSweep) / 0.12, 2.0));
          totalEmissiveRadiance += uImpactColor * (sweepBand * 0.2);
        }
        `
      );
  };

  const applyScalarMaterialProps = (spec: RingMaterialSpec) => {
    material.bumpScale = spec.bumpScale;
    material.clearcoat = spec.clearcoat;
    material.clearcoatRoughness = spec.clearcoatRoughness;
    material.iridescence = spec.iridescence;
    material.iridescenceIOR = spec.iridescenceIOR;
    material.envMapIntensity = spec.envMapIntensity;
  };

  return {
    material,
    uniforms,
    setTransitionPair(prev, next, edgeHex, impactHex, styleIndex) {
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
      uniforms.uNextInlayWidth.value = next.inlay.width;
      uniforms.uNextInlayRoughness.value = next.inlay.roughness;
      uniforms.uStyleIndex.value = styleIndex;
      uniforms.uWaveProgress.value = 0.0;
      applyScalarMaterialProps(next);
    },
    setInstantSpec(spec) {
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
      uniforms.uNextInlayWidth.value = spec.inlay.width;
      uniforms.uNextInlayRoughness.value = spec.inlay.roughness;
      uniforms.uWaveProgress.value = 1.0;
      uniforms.uAwakening.value = 0.0;
      uniforms.uAccumulation.value = 0.0;
      uniforms.uBreakdown.value = 0.0;
      uniforms.uMorphIntensity.value = 0.0;
      uniforms.uImpactPulse.value = 0.0;
      uniforms.uRevealSweep.value = -1.0;
      applyScalarMaterialProps(spec);
    },
  };
}
