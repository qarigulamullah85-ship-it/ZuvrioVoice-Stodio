/**
 * Client-Side Audio Digital Signal Processing (DSP) Tools for Zuvrio Voice Studio.
 * Operates on Float32 arrays representing raw mono channel audio.
 */

/**
 * Normalizes the audio volume to a target peak amplitude (default: 0.95).
 */
export function normalizeVolume(samples: Float32Array, targetPeak: number = 0.95): Float32Array {
  let maxVal = 0;
  for (let i = 0; i < samples.length; i++) {
    const abs = Math.abs(samples[i]);
    if (abs > maxVal) {
      maxVal = abs;
    }
  }

  if (maxVal === 0) return samples;

  const gain = targetPeak / maxVal;
  const result = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    result[i] = samples[i] * gain;
  }
  return result;
}

/**
 * Trims silence from the start and end of the audio using an energy threshold.
 */
export function trimSilence(samples: Float32Array, threshold: number = 0.015): Float32Array {
  let startIdx = 0;
  let endIdx = samples.length - 1;

  // Find start of active audio
  for (let i = 0; i < samples.length; i++) {
    if (Math.abs(samples[i]) > threshold) {
      startIdx = Math.max(0, i - 1000); // Keep a tiny cushion (approx 40ms at 24kHz)
      break;
    }
  }

  // Find end of active audio
  for (let i = samples.length - 1; i >= startIdx; i--) {
    if (Math.abs(samples[i]) > threshold) {
      endIdx = Math.min(samples.length - 1, i + 1000); // Keep a tiny cushion
      break;
    }
  }

  if (startIdx >= endIdx) {
    return new Float32Array([0]);
  }

  return samples.slice(startIdx, endIdx + 1);
}

/**
 * Simple noise gate filter to reduce low-level background hiss.
 */
export function noiseReduction(samples: Float32Array, gateThreshold: number = 0.005): Float32Array {
  const result = new Float32Array(samples.length);
  
  // Apply a soft noise gate (smoothly attenuate signals below the threshold)
  for (let i = 0; i < samples.length; i++) {
    const absVal = Math.abs(samples[i]);
    if (absVal < gateThreshold) {
      // Attenuate heavily
      result[i] = samples[i] * 0.1;
    } else if (absVal < gateThreshold * 2) {
      // Soft transition range
      const ratio = (absVal - gateThreshold) / gateThreshold; // 0 to 1
      result[i] = samples[i] * (0.1 + 0.9 * ratio);
    } else {
      result[i] = samples[i];
    }
  }

  // Soft lowpass filter to smooth high-frequency jitter/hiss
  for (let i = 1; i < result.length - 1; i++) {
    result[i] = 0.15 * result[i - 1] + 0.7 * result[i] + 0.15 * result[i + 1];
  }

  return result;
}

/**
 * Applies a linear fade-in over a specified duration in milliseconds.
 */
export function fadeIn(samples: Float32Array, sampleRate: number, durationMs: number = 100): Float32Array {
  const result = new Float32Array(samples);
  const fadeLength = Math.min(Math.floor((durationMs / 1000) * sampleRate), samples.length);

  for (let i = 0; i < fadeLength; i++) {
    const gain = i / fadeLength;
    result[i] = samples[i] * gain;
  }
  return result;
}

/**
 * Applies a linear fade-out over a specified duration in milliseconds.
 */
export function fadeOut(samples: Float32Array, sampleRate: number, durationMs: number = 100): Float32Array {
  const result = new Float32Array(samples);
  const fadeLength = Math.min(Math.floor((durationMs / 1000) * sampleRate), samples.length);
  const startIdx = samples.length - fadeLength;

  for (let i = 0; i < fadeLength; i++) {
    const gain = 1.0 - (i / fadeLength);
    result[startIdx + i] = samples[startIdx + i] * gain;
  }
  return result;
}

/**
 * Converts a Float32Array back to 16-bit PCM integer samples encoded as base64.
 */
export function float32ToBase64PCM(float32Array: Float32Array): string {
  const buffer = new ArrayBuffer(float32Array.length * 2);
  const view = new DataView(buffer);
  
  for (let i = 0; i < float32Array.length; i++) {
    // Clamp sample between -1.0 and 1.0
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    // Map to 16-bit signed integer range
    const intSample = s < 0 ? s * 32768 : s * 32767;
    view.setInt16(i * 2, intSample, true); // Little endian
  }

  const uint8 = new Uint8Array(buffer);
  let binaryString = "";
  // Process in chunks to prevent stack size exceeded
  const chunkSize = 0xffff;
  for (let i = 0; i < uint8.length; i += chunkSize) {
    const subArray = uint8.subarray(i, i + chunkSize);
    binaryString += String.fromCharCode.apply(null, Array.from(subArray));
  }
  
  return btoa(binaryString);
}
