// Pure, deterministic tree animation math.
// Computes per-species botanical bending curves, willow curtain waves,
// spatial wind gusts, interactive brush/chop spring motion, and smooth
// transitions when changing animation types.

export const TREE_ANIMATION_TYPES = [
  'species',
  'breeze',
  'gust',
  'storm',
  'ripple',
  'classic',
  'still',
];

/** Botanical motion profiles tailored to each species' geometry. */
export const SPECIES_ANIMATION_PROFILES = {
  oak: {
    stiffBase: 0.28,
    power: 1.75,
    freq: 0.95,
    amp: 2.8,
    tipWhip: 0.35,
    flutter: 0.35,
    waveK: 0.55,
    squash: 0.012,
    splitCurtain: false,
    frondSnap: false,
  },
  maple: {
    stiffBase: 0.26,
    power: 1.85,
    freq: 1.12,
    amp: 3.1,
    tipWhip: 0.55,
    flutter: 0.5,
    waveK: 0.75,
    squash: 0.014,
    splitCurtain: false,
    frondSnap: false,
  },
  birch: {
    stiffBase: 0.14,
    power: 1.55,
    freq: 1.65,
    amp: 3.9,
    tipWhip: 0.65,
    flutter: 1.15,
    waveK: 1.15,
    squash: 0.012,
    splitCurtain: false,
    frondSnap: false,
  },
  cherry: {
    stiffBase: 0.22,
    power: 1.65,
    freq: 1.08,
    amp: 3.3,
    tipWhip: 0.48,
    flutter: 0.75,
    waveK: 0.95,
    squash: 0.016,
    splitCurtain: false,
    frondSnap: false,
  },
  apple: {
    stiffBase: 0.28,
    power: 1.7,
    freq: 1.02,
    amp: 2.5,
    tipWhip: 0.3,
    flutter: 0.4,
    waveK: 0.6,
    squash: 0.018,
    splitCurtain: false,
    frondSnap: false,
  },
  pine: {
    stiffBase: 0.2,
    power: 2.1,
    freq: 1.32,
    amp: 3.0,
    tipWhip: 0.85,
    flutter: 0.7,
    waveK: 1.1,
    squash: 0.008,
    splitCurtain: false,
    frondSnap: false,
  },
  palm: {
    stiffBase: 0.09,
    power: 1.6,
    freq: 1.25,
    amp: 5.1,
    tipWhip: 0.95,
    flutter: 1.35,
    waveK: 1.85,
    squash: 0.024,
    splitCurtain: false,
    frondSnap: true,
  },
  willow: {
    stiffBase: 0.3,
    power: 1.5,
    freq: 1.18,
    amp: 3.4,
    tipWhip: 0.45,
    flutter: 0.65,
    waveK: 2.35,
    squash: 0.014,
    splitCurtain: true,
    frondSnap: false,
  },
};

export const SIZE_MOTION_SCALE = {
  sapling: { freq: 1.38, amp: 0.62 },
  small: { freq: 1.16, amp: 0.84 },
  medium: { freq: 1.0, amp: 1.0 },
  large: { freq: 0.84, amp: 1.24 },
};

const ANIMATION_PRESETS = {
  species: { ampMul: 1.0, freqMul: 1.0, gustMix: 0.45, waveMul: 1.0, flutterMul: 1.0, squashMul: 1.0, classicMix: 0 },
  breeze: { ampMul: 0.72, freqMul: 0.85, gustMix: 0.15, waveMul: 0.7, flutterMul: 0.45, squashMul: 0.5, classicMix: 0 },
  gust: { ampMul: 1.38, freqMul: 1.18, gustMix: 0.95, waveMul: 1.2, flutterMul: 1.15, squashMul: 1.45, classicMix: 0 },
  storm: { ampMul: 1.85, freqMul: 1.65, gustMix: 1.0, waveMul: 1.6, flutterMul: 1.85, squashMul: 1.85, classicMix: 0 },
  ripple: { ampMul: 1.18, freqMul: 1.3, gustMix: 0.25, waveMul: 2.5, flutterMul: 0.9, squashMul: 0.8, classicMix: 0 },
  classic: { ampMul: 0, freqMul: 1.0, gustMix: 0, waveMul: 0, flutterMul: 0, squashMul: 0, classicMix: 1 },
  still: { ampMul: 0, freqMul: 0, gustMix: 0, waveMul: 0, flutterMul: 0, squashMul: 0, classicMix: 0 },
};

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (t) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

function resolvePreset(type) {
  return Object.hasOwn(ANIMATION_PRESETS, type) ? ANIMATION_PRESETS[type] : ANIMATION_PRESETS.species;
}

function resolveProfile(species, type) {
  const base = Object.hasOwn(SPECIES_ANIMATION_PROFILES, species)
    ? SPECIES_ANIMATION_PROFILES[species]
    : SPECIES_ANIMATION_PROFILES.oak;

  // Non-species presets keep trunk stability while unifying feel when requested.
  if (type === 'species') return base;
  if (type === 'ripple') {
    return {
      ...base,
      stiffBase: Math.min(base.stiffBase, 0.18),
      power: 1.35,
      waveK: Math.max(base.waveK, 2.2),
      splitCurtain: base.splitCurtain,
    };
  }
  return base;
}

function blendPresets(prevType, nextType, blend) {
  const b = smoothstep(blend);
  const p = resolvePreset(prevType);
  const n = resolvePreset(nextType);
  return {
    ampMul: lerp(p.ampMul, n.ampMul, b),
    freqMul: lerp(p.freqMul, n.freqMul, b),
    gustMix: lerp(p.gustMix, n.gustMix, b),
    waveMul: lerp(p.waveMul, n.waveMul, b),
    flutterMul: lerp(p.flutterMul, n.flutterMul, b),
    squashMul: lerp(p.squashMul, n.squashMul, b),
    classicMix: lerp(p.classicMix, n.classicMix, b),
  };
}

/**
 * Spatial traveling wind field across world coordinates (x, y).
 * Produces rolling diagonal wind fronts rather than uniform per-tree oscillation.
 */
export function sampleWindField(x, y, windTime, windStrength = 1, windAngle = 0.28) {
  const strength = clamp01(windStrength);
  if (strength <= 0) return { force: 0, gust: 0, dirX: 1, dirY: 0 };
  const dirX = Math.cos(windAngle);
  const dirY = Math.sin(windAngle);
  const proj = x * dirX + y * dirY;
  const cross = -x * dirY + y * dirX;

  const frontA = Math.sin(proj * 0.011 - windTime * 1.45 + Math.sin(cross * 0.008) * 1.2);
  const frontB = Math.sin(proj * 0.023 - windTime * 2.35 + cross * 0.006);
  const gustWave = Math.max(0, Math.sin(proj * 0.0045 - windTime * 0.62 + 0.7) * 0.65 + frontA * 0.35);
  const gust = Math.pow(clamp01(gustWave), 1.5);
  const force = (0.35 + 0.45 * frontA + 0.2 * frontB + gust * 0.85) * strength;
  return { force, gust, dirX, dirY };
}

/**
 * Compute deterministic, species-aware motion parameters for a tree at a given instant.
 * Returns both whole-sprite transforms (for classic/felling) and a band evaluator for
 * rooted botanical bending.
 */
export function computeTreeMotion(tree, {
  windTime = 0,
  windStrength = 0,
  animationType = 'species',
  previousAnimationType = animationType,
  animationBlend = 1,
  windAngle = 0.28,
  interaction = null,
} = {}) {
  const strength = clamp01(windStrength);
  const preset = animationBlend >= 1 || previousAnimationType === animationType
    ? resolvePreset(animationType)
    : blendPresets(previousAnimationType, animationType, animationBlend);

  const profile = resolveProfile(tree.species, animationType);
  const sizeScale = Object.hasOwn(SIZE_MOTION_SCALE, tree.size)
    ? SIZE_MOTION_SCALE[tree.size]
    : SIZE_MOTION_SCALE.medium;

  const phase = ((tree.x * 0.017 + tree.y * 0.011 + (Number(tree.seed) || 0) * 0.13) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  const field = sampleWindField(tree.x, tree.y, windTime, strength, windAngle);

  const shakeX = interaction?.shakeX ?? 0;
  const shakeY = interaction?.shakeY ?? 0;
  const fallAngle = interaction?.fallAngle ?? 0;
  const fallAlpha = interaction?.alpha ?? 1;
  const hasInteraction = Math.abs(shakeX) > 0.02 || Math.abs(shakeY) > 0.02 || Math.abs(fallAngle) > 0.001;

  // Pure still fast-path when no motion & no active interaction.
  if ((strength <= 0 || (preset.ampMul === 0 && preset.classicMix === 0)) && !hasInteraction) {
    return {
      mode: 'still',
      bands: 1,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      alpha: fallAlpha,
      shadowShiftX: 0,
      shadowShiftY: 0,
      curtainSplit: false,
      trunkHalfRatio: 0.09,
      curtainTopH: 0.58,
      evalBandOffset: () => 0,
      evalCurtainOffset: () => 0,
    };
  }

  const freq = profile.freq * sizeScale.freq * preset.freqMul;
  const baseOsc = Math.sin(windTime * freq + phase);
  const harmonic = Math.sin(windTime * freq * 2.13 + phase * 1.7) * 0.35;
  const gustSurge = field.gust * preset.gustMix;
  const directionalBias = (0.35 + 0.65 * gustSurge) * field.dirX * strength;

  const classicSway = Math.sin(windTime * 1.15 + phase) * 0.022 * strength * preset.classicMix;
  const amp = profile.amp * sizeScale.amp * preset.ampMul * strength;
  const primarySwing = (baseOsc * 0.68 + harmonic * 0.32) * amp + directionalBias * amp * 0.72 + shakeX;

  // Classic-only fast path (when classicMix is 1 and no band motion / interaction)
  if (preset.classicMix >= 0.999 && preset.ampMul <= 0.001 && !hasInteraction) {
    return {
      mode: 'classic',
      bands: 1,
      scaleX: 1,
      scaleY: 1,
      rotation: classicSway,
      alpha: fallAlpha,
      shadowShiftX: classicSway * 16,
      shadowShiftY: 0,
      curtainSplit: false,
      trunkHalfRatio: 0.09,
      curtainTopH: 0.58,
      evalBandOffset: () => 0,
      evalCurtainOffset: () => 0,
    };
  }

  const waveScale = profile.waveK * preset.waveMul;
  const flutterAmp = profile.flutter * preset.flutterMul * strength * 0.55;
  const squashMag = Math.min(0.055, (Math.abs(primarySwing) * 0.0028 + gustSurge * 0.012) * profile.squash * 55 * preset.squashMul)
    + Math.abs(shakeY) * 0.012;
  const scaleY = 1 - squashMag;
  const scaleX = 1 + squashMag * 0.45;

  const heightBands = tree.size === 'large' ? 12 : tree.size === 'medium' ? 10 : tree.size === 'small' ? 8 : 6;
  const bands = profile.splitCurtain ? Math.max(heightBands, 10) : heightBands;

  const stiffBase = profile.stiffBase;
  const power = profile.power;
  const tipWhip = profile.tipWhip;
  const frondSnap = profile.frondSnap;

  const evalBandOffset = (h) => {
    // Keep roots & lower trunk planted firmly on the ground tile.
    if (h <= stiffBase) return 0;
    const u = clamp01((h - stiffBase) / (1 - stiffBase));
    const bend = Math.pow(u, power);
    const whip = tipWhip * Math.pow(u, 3.1) * Math.sin(windTime * (freq * 1.85) - u * 1.4 + phase);
    const wave = waveScale > 0
      ? Math.sin(windTime * (freq * 1.4) - h * waveScale * Math.PI + phase) * u * amp * 0.24
      : 0;
    const flutter = flutterAmp > 0
      ? Math.sin(windTime * (4.8 + freq * 2.1) + h * 11.3 + phase * 2.3) * u * flutterAmp
      : 0;
    const frondBoost = frondSnap && h > 0.62
      ? Math.sin(windTime * 3.1 + phase + h * 5.2) * ((h - 0.62) / 0.38) * amp * 0.28
      : 0;
    return primarySwing * bend + whip * amp * 0.32 + wave + flutter + frondBoost;
  };

  // Willow curtain strips drape freely down to the lower crown floor while center trunk stays fixed.
  const evalCurtainOffset = (h, side) => {
    const hangDepth = clamp01((0.64 - h) / 0.64);
    const topAnchor = evalBandOffset(Math.max(h, 0.48));
    const pendulum = Math.sin(windTime * (freq * 1.25) - h * 4.2 + phase + side * 0.65)
      * (0.65 + hangDepth * 1.25) * (amp * 0.45 + Math.abs(shakeX) * 0.35);
    const breezePush = directionalBias * amp * 0.35 * (0.4 + hangDepth * 0.6);
    return topAnchor * 0.72 + pendulum + breezePush;
  };

  return {
    mode: 'bands',
    bands,
    scaleX,
    scaleY,
    rotation: classicSway + fallAngle,
    alpha: fallAlpha,
    shadowShiftX: primarySwing * 0.55 + Math.sin(fallAngle) * 18,
    shadowShiftY: Math.abs(primarySwing) * 0.08,
    curtainSplit: profile.splitCurtain && (1 - preset.classicMix) > 0.25,
    trunkHalfRatio: 0.09,
    curtainTopH: 0.58,
    evalBandOffset,
    evalCurtainOffset,
  };
}
