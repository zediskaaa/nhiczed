import * as THREE from "three";
import type { RingMaterialSpec } from "@/editions/types";

export interface EvolutionShaderUniforms {
  uWaveProgress: { value: number };
  uAwakening: { value: number };
  uMorphIntensity: { value: number };
  uRevealSweep: { value: number };
  uStyleIndex: { value: number };
  uTime: { value: number };
  uPrevColor: { value: THREE.Color };
  uNextColor: { value: THREE.Color };
  uEdgeColor: { value: THREE.Color };
  uPrevRoughness: { value: number };
  uNextRoughness: { value: number };
  uPrevMetalness: { value: number };
  uNextMetalness: { value: number };
}

export interface EvolvablePBRMaterialHandle {
  material: THREE.MeshPhysicalMaterial;
  uniforms: EvolutionShaderUniforms;
  setTransitionPair: (
    prev: RingMaterialSpec,
    next: RingMaterialSpec,
    edgeHex: string,
    styleIndex: number
  ) => void;
  setInstantSpec: (spec: RingMaterialSpec) => void;
}

/**
 * Creates a Three.js MeshPhysicalMaterial enhanced with a custom 3D spatial
 * evolution shader via `onBeforeCompile`. Preserves full Three.js IBL/PMREM
 * reflections, shadows, clearcoat, iridescence, and ACES tone mapping while
 * enabling 8 distinct geometry-following material propagation styles.
 */
export function createEvolvablePBRMaterial(
  initialSpec: RingMaterialSpec,
  bumpTexture: THREE.Texture
): EvolvablePBRMaterialHandle {
  const uniforms: EvolutionShaderUniforms = {
    uWaveProgress: { value: 1.0 },
    uAwakening: { value: 0.0 },
    uMorphIntensity: { value: 0.0 },
    uRevealSweep: { value: -1.0 },
    uStyleIndex: { value: 0.0 },
    uTime: { value: 0.0 },
    uPrevColor: new THREE.Uniform(new THREE.Color(initialSpec.color)),
    uNextColor: new THREE.Uniform(new THREE.Color(initialSpec.color)),
    uEdgeColor: new THREE.Uniform(new THREE.Color("#F0F2F4")),
    uPrevRoughness: { value: initialSpec.roughness },
    uNextRoughness: { value: initialSpec.roughness },
    uPrevMetalness: { value: initialSpec.metalness },
    uNextMetalness: { value: initialSpec.metalness },
  };

  const material = new THREE.MeshPhysicalMaterial({
    // Base scalar factors set to neutral 1.0 / white so shader uniforms blend exact PBR values cleanly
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

  material.customProgramCacheKey = () => "nhiczed-evolvable-physical-v1";

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    // --- Vertex Shader: Pass 3D ribbon coordinates & apply Phase 3 physical wave morph ---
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
          float spineAngle = uv.x * 1.04719755; // maps 0..6 repeat -> 0..2π
          float frontDist = abs((uv.x / 6.0) - uWaveProgress);
          float localizedCrest = exp(-frontDist * frontDist * 28.0);
          float harmonicRipple = sin(spineAngle * 6.0 - uTime * 3.2) * 0.018;
          if (uStyleIndex > 0.5 && uStyleIndex < 1.5) {
            // Crystalline faceted geometric stepping
            harmonicRipple = sign(sin(spineAngle * 10.0)) * 0.015;
          } else if (uStyleIndex > 3.5 && uStyleIndex < 4.5) {
            // Precision assembly clean radial breathing
            harmonicRipple = cos(spineAngle * 4.0) * 0.022;
          }
          transformed += objectNormal * (harmonicRipple * uMorphIntensity * (0.35 + 0.65 * localizedCrest));
        }
        `
      );

    // --- Fragment Shader: 8 Geometry-Aware Material Propagation Modes ---
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uWaveProgress;
        uniform float uAwakening;
        uniform float uMorphIntensity;
        uniform float uRevealSweep;
        uniform float uStyleIndex;
        uniform float uTime;
        uniform vec3 uPrevColor;
        uniform vec3 uNextColor;
        uniform vec3 uEdgeColor;
        uniform float uPrevRoughness;
        uniform float uNextRoughness;
        uniform float uPrevMetalness;
        uniform float uNextMetalness;

        varying vec3 vSculptLocalPos;
        varying vec2 vSculptUv;

        float sculptGyroid(vec3 p) {
          return dot(sin(p), cos(p.yzx));
        }

        vec3 thermalThinFilmTint(float x) {
          // Restrained titanium heat-tempering interference (straw -> rose-violet -> sapphire)
          vec3 straw = vec3(0.92, 0.80, 0.62);
          vec3 violet = vec3(0.76, 0.64, 0.88);
          vec3 steelBlue = vec3(0.62, 0.78, 0.95);
          if (x < 0.5) return mix(straw, violet, x * 2.0);
          return mix(violet, steelBlue, (x - 0.5) * 2.0);
        }

        // Returns vec3(materialMask [0..1], seamIntensity [0..1], thermalBand [0..1])
        vec3 evaluateEvolutionField(vec3 p, vec2 rUv, float prog, float styleIdx) {
          if (prog >= 0.999) return vec3(1.0, 0.0, 0.0);
          if (prog <= 0.001) return vec3(0.0, 0.0, 0.0);

          // Normalized coordinate along the closed ring curvature [0..1] symmetric from top apex
          float uLoop = fract(rUv.x / 6.0);
          float apexDist = abs(uLoop - 0.5) * 2.0; // 0 at one pole, 1 at opposite pole
          float spatialCoord = apexDist;
          float feather = 0.065;

          if (styleIdx < 0.5) {
            // 0: Liquid Mercury — helical fluid meniscus flowing along ribbon curves
            float meniscus = sin(rUv.y * 12.566 + uTime * 2.4) * 0.045 + sin(p.x * 3.5 + p.y * 2.5) * 0.035;
            spatialCoord = clamp(apexDist + meniscus, 0.0, 1.0);
            feather = 0.045;
          } else if (styleIdx < 1.5) {
            // 1: Crystalline Growth — faceted geometric cell accretion
            vec3 cellP = floor(p * 7.5);
            float cellHash = fract(sin(dot(cellP, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
            spatialCoord = clamp(apexDist * 0.82 + cellHash * 0.22, 0.0, 1.0);
            feather = 0.025;
          } else if (styleIdx < 2.5) {
            // 2: Thermal Oxidation — smooth isothermal wave with broad tempering band
            float wave = (p.y + 3.2) / 6.4;
            spatialCoord = clamp(1.0 - wave + sin(p.x * 2.2) * 0.04, 0.0, 1.0);
            feather = 0.095;
          } else if (styleIdx < 3.5) {
            // 3: Dissolve & Reconstruct — 3D gyroid lattice cellular reformation
            float g = sculptGyroid(p * 5.2 + vec3(0.0, 0.0, uTime * 0.5)) * 0.5 + 0.5;
            spatialCoord = clamp(apexDist * 0.72 + g * 0.32, 0.0, 1.0);
            feather = 0.04;
          } else if (styleIdx < 4.5) {
            // 4: Precision Assembly — clean architectural sector sweep
            float sector = floor(uLoop * 12.0) / 12.0;
            spatialCoord = clamp(abs(sector - 0.5) * 1.9 + fract(rUv.y) * 0.08, 0.0, 1.0);
            feather = 0.03;
          } else if (styleIdx < 5.5) {
            // 5: Iridescent Wave — diagonal harmonic light wave
            float diag = (p.x * 0.6 + p.y * 0.8 + 3.2) / 6.4;
            spatialCoord = clamp(diag + sin(rUv.y * 6.283) * 0.05, 0.0, 1.0);
            feather = 0.08;
          } else if (styleIdx < 6.5) {
            // 6: Obsidian Core Reveal — inner bevel parting outward across the ribbon profile
            float profileDist = abs(fract(rUv.y) - 0.5) * 2.0;
            spatialCoord = clamp(profileDist * 0.68 + apexDist * 0.36, 0.0, 1.0);
            feather = 0.055;
          } else {
            // 7: Sovereign Anniversary — twin counter-propagating diamond harmonic fronts from both crossings
            float dualPoles = abs(sin(uLoop * 3.14159265 * 2.0));
            float fineFiligree = sculptGyroid(p * 8.0) * 0.04;
            spatialCoord = clamp(dualPoles * 0.88 + fineFiligree, 0.0, 1.0);
            feather = 0.05;
          }

          float threshold = prog * (1.0 + feather * 2.2) - feather;
          float mask = 1.0 - smoothstep(threshold - feather, threshold + feather, spatialCoord);
          float seam = exp(-pow((spatialCoord - threshold) / max(0.018, feather * 0.75), 2.0));
          float thermalBand = exp(-pow((spatialCoord - threshold) / 0.14, 2.0));
          return vec3(mask, seam, thermalBand);
        }
        `
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 evoState = evaluateEvolutionField(vSculptLocalPos, vSculptUv, uWaveProgress, uStyleIndex);
        float evoMask = evoState.x;
        float evoSeam = evoState.y;
        float evoThermal = evoState.z;

        vec3 blendedAlbedo = mix(uPrevColor, uNextColor, evoMask);
        if (uStyleIndex > 1.5 && uStyleIndex < 2.5 && uWaveProgress > 0.001 && uWaveProgress < 0.999) {
          blendedAlbedo = mix(blendedAlbedo, thermalThinFilmTint(evoMask), evoThermal * 0.42);
        }
        diffuseColor.rgb *= blendedAlbedo;
        `
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float blendedRough = mix(uPrevRoughness, uNextRoughness, evoMask);
        // Polished molten/crystalline sheen right along the active wavefront
        blendedRough = mix(blendedRough, 0.05, evoSeam * 0.55);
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
        // Phase 1 subtle subsurface awakening shimmer
        if (uAwakening > 0.001) {
          float pulse = 0.5 + 0.5 * sin(vSculptUv.x * 6.28318 - uTime * 3.0);
          totalEmissiveRadiance += uEdgeColor * (uAwakening * pulse * 0.075);
        }
        // Phase 2-4 restrained incandescent propagation seam
        if (evoSeam > 0.002 && uWaveProgress > 0.001 && uWaveProgress < 0.999) {
          totalEmissiveRadiance += uEdgeColor * (evoSeam * 0.26);
        }
        // Phase 5 final craftsmanship specular sweep across sculpture
        if (uRevealSweep > -0.95 && uRevealSweep < 1.55) {
          float projSweep = (vSculptLocalPos.x * 0.14 + vSculptLocalPos.y * 0.14) + 0.5;
          float sweepBand = exp(-pow((projSweep - uRevealSweep) / 0.13, 2.0));
          totalEmissiveRadiance += uEdgeColor * (sweepBand * 0.16);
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
    setTransitionPair(prev, next, edgeHex, styleIndex) {
      uniforms.uPrevColor.value.set(prev.color);
      uniforms.uNextColor.value.set(next.color);
      uniforms.uEdgeColor.value.set(edgeHex);
      uniforms.uPrevRoughness.value = prev.roughness;
      uniforms.uNextRoughness.value = next.roughness;
      uniforms.uPrevMetalness.value = prev.metalness;
      uniforms.uNextMetalness.value = next.metalness;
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
      uniforms.uWaveProgress.value = 1.0;
      uniforms.uAwakening.value = 0.0;
      uniforms.uMorphIntensity.value = 0.0;
      uniforms.uRevealSweep.value = -1.0;
      applyScalarMaterialProps(spec);
    },
  };
}
