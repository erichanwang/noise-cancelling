/**
 * Compute an energy spectrum (FFT-like visualization) from a time-domain buffer.
 * Uses per-bin RMS averaging as an approximation of frequency content.
 * Bins are indexed linearly (not mapped to specific frequencies), so this is
 * a spectral shape visualization rather than a true FFT.
 */
export function computeEnergySpectrum(buffer, numBins) {
  if (!buffer || buffer.length < 2) return null;
  const bins = numBins || 128;
  const result = new Uint8Array(bins);
  const len = Math.min(buffer.length, bins * 2);
  for (let i = 0; i < bins; i++) {
    let sumSq = 0;
    let count = 0;
    const start = Math.floor((i / bins) * len);
    const end = Math.floor(((i + 1) / bins) * len);
    for (let j = start; j < end && j < buffer.length; j++) {
      const v = buffer[j] || 0;
      sumSq += v * v;
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    result[i] = Math.min(255, Math.floor(rms * 255));
  }
  return result;
}
