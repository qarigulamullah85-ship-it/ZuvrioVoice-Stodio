export interface TTSProvider {
  name: string;
  generate(
    text: string,
    voice: string,
    emotion: string,
    speed?: number,
    pitch?: number
  ): Promise<{
    audioBuffer: Buffer;
    sampleRate: number;
    mimeType: string;
  }>;
}
