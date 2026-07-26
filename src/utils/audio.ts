// @ts-ignore
import lamejs from 'lamejs';

/**
 * Decodes a Base64-encoded 16-bit PCM string into a Float32Array suitable for Web Audio API.
 */
export function base64ToFloat32Array(base64: string): Float32Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  
  // Each 16-bit sample is 2 bytes
  const samplesCount = len / 2;
  const float32Samples = new Float32Array(samplesCount);
  const view = new DataView(bytes.buffer);
  
  for (let i = 0; i < samplesCount; i++) {
    // Read 16-bit signed integer (little-endian)
    if (i * 2 + 1 < len) {
      const int16Sample = view.getInt16(i * 2, true);
      // Convert to float sample in range [-1.0, 1.0]
      float32Samples[i] = int16Sample / 32768.0;
    }
  }
  
  return float32Samples;
}

/**
 * Converts a Base64-encoded 16-bit PCM string into an Int16Array.
 */
export function base64ToInt16Array(base64: string): Int16Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  // Ensure the byte buffer length is even for 16-bit values
  const bufferLength = len - (len % 2);
  return new Int16Array(bytes.buffer.slice(0, bufferLength));
}

/**
 * Wraps Base64 PCM 16-bit audio into a standard playable WAV Blob with 44-byte header.
 */
export function pcmToWavBlob(base64: string, sampleRate: number = 24000): Blob {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  const wavHeader = new ArrayBuffer(44);
  const view = new DataView(wavHeader);

  /* RIFF identifier */
  writeString(view, 0, 'RIFF');
  /* file length */
  view.setUint32(4, 36 + len, true);
  /* RIFF type */
  writeString(view, 8, 'WAVE');
  /* format chunk identifier */
  writeString(view, 12, 'fmt ');
  /* format chunk length */
  view.setUint32(16, 16, true);
  /* sample format (raw PCM) */
  view.setUint16(20, 1, true);
  /* channel count */
  view.setUint16(22, 1, true); // Mono
  /* sample rate */
  view.setUint32(24, sampleRate, true);
  /* byte rate (sample rate * block align) */
  view.setUint32(28, sampleRate * 2, true);
  /* block align (channel count * bytes per sample) */
  view.setUint16(32, 2, true);
  /* bits per sample */
  view.setUint16(34, 16, true);
  /* data chunk identifier */
  writeString(view, 36, 'data');
  /* data chunk length */
  view.setUint32(40, len, true);

  // Combine WAV header and raw PCM bytes
  const wavBlob = new Blob([wavHeader, bytes], { type: 'audio/wav' });
  return wavBlob;
}

function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

/**
 * Encodes Base64 16-bit PCM audio to standard MP3 format using lamejs.
 */
export function pcmToMp3Blob(base64: string, sampleRate: number = 24000): Blob {
  try {
    const samples = base64ToInt16Array(base64);
    const buffer: any[] = [];
    
    // Mp3Encoder(channels, sampleRate, bitrate)
    // channels = 1 (Mono), encoding at standard high-quality 128kbps
    const mp3encoder = new lamejs.Mp3Encoder(1, sampleRate, 128);
    
    // Encode the entire buffer at once
    const mp3Data = mp3encoder.encodeBuffer(samples);
    if (mp3Data.length > 0) {
      buffer.push(mp3Data);
    }
    
    // Flush remaining buffer
    const mp3Flush = mp3encoder.flush();
    if (mp3Flush.length > 0) {
      buffer.push(mp3Flush);
    }
    
    return new Blob(buffer, { type: 'audio/mp3' });
  } catch (error) {
    console.error('Failed to encode MP3 with lamejs, falling back to WAV format packaging:', error);
    // Secure fallback: return WAV if MP3 encoder throws unexpectedly
    return pcmToWavBlob(base64, sampleRate);
  }
}

/**
 * Creates an AudioBuffer on the given AudioContext for direct playback.
 */
export function createAudioBuffer(audioCtx: AudioContext, float32Data: Float32Array, sampleRate: number = 24000): AudioBuffer {
  const buffer = audioCtx.createBuffer(1, float32Data.length, sampleRate);
  buffer.copyToChannel(float32Data, 0);
  return buffer;
}
