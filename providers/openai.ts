import { TTSProvider } from "./base";

export class OpenAITTSProvider implements TTSProvider {
  name = "OpenAI Text-to-Speech";

  private voiceMap: Record<string, string> = {
    Mino: "alloy",
    Banu: "echo",
    Pino: "onyx",
    Berry: "nova",
    Grapo: "fable",
    Orangy: "shimmer",
    Appo: "alloy",
  };

  async generate(
    text: string,
    voice: string,
    emotion: string,
    speed?: number,
    pitch?: number
  ): Promise<{ audioBuffer: Buffer; sampleRate: number; mimeType: string }> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error(
        "OPENAI_API_KEY environment variable is not configured. Please add your OpenAI API Key in Settings > Secrets."
      );
    }

    const openaiVoice = this.voiceMap[voice] || "alloy";

    const response = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "tts-1",
        input: text,
        voice: openaiVoice,
        response_format: "mp3", // Use robust mp3 format
        speed: speed || 1.0,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`OpenAI TTS API request failed: ${response.statusText}. Details: ${errorText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    return {
      audioBuffer: Buffer.from(arrayBuffer),
      sampleRate: 24000,
      mimeType: "audio/mpeg",
    };
  }
}
