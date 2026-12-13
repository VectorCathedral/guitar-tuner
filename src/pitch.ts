export function detectPitch(
  samples: Float32Array,
  sampleRate: number,
): number | null {
  let energy = 0;
  for (let i = 0; i < samples.length; i++) {
    energy += samples[i] * samples[i];
  }
  const rms = Math.sqrt(energy / samples.length);
  if (rms < 0.01) return null;

  const minLag = Math.floor(sampleRate / 500);
  const maxLag = Math.floor(sampleRate / 50);
  let bestLag = -1;
  let bestScore = 0;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = 0; i < samples.length - lag; i++) {
      sum += samples[i] * samples[i + lag];
    }
    if (sum > bestScore) {
      bestScore = sum;
      bestLag = lag;
    }
  }
  if (bestLag === -1) return null;
  return sampleRate / bestLag;
}

export function foldToTarget(freq: number, target: number): number {
  let f = freq;
  while (f > target * Math.SQRT2) f /= 2;
  while (f < target / Math.SQRT2) f *= 2;
  return f;
}

export function centsFromTarget(freq: number, target: number): number {
  const f = foldToTarget(freq, target);
  return Math.round(1200 * Math.log2(f / target));
}
