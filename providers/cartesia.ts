import { TTSProvider } from "./base";

export class CartesiaTTSProvider implements TTSProvider {
  name = "Cartesia";

  private voiceMap: Record<string, string> = {
    Mino: "6bda45ef-ef26-4d2d-be55-8ec66fa3b5df",
    Banu: "a0e28cd6-bce4-4e9a-a43e-ae0c3a273180",
    Pino: "6bda45ef-ef26-4d2d-be55-8ec66fa3b5df",
    Berry: "e22858b9-4e0d-4504-8b6b-3135aa297fa1",
    Grapo: "534a6c84-0579-4a49-a0ca-be73e3d773d4",
    Orangy: "e22858b9-4e0d-4504-8b6b-3135aa297fa1",
    Appo: "6bda45ef-ef26-4d2d-be55-8ec66fa3b5df",
  };

  async generate(
    text: string,
    voice: string,
    emotion: string,
    speed?: number,
    pitch?: number
  ): Promise<{ audioBuffer: Buffer; sampleRate: number; mimeType: string }> {
    const apiKey = process.env.CARTESIA_API_KEY;
    if (!apiKey) {
      throw new Error(
        "CARTESIA_API_KEY environment variable is not configured. Please add your Cartesia API Key in Settings > Secrets."
      );
    }

    const voiceId = this.voiceMap[voice] || "6bda45ef-ef26-4d2d-be55-8ec66fa3b5df";

    const response = await fetch("https://api.cartesia.ai/tts/bytes", {
      method: "POST",
      headers: {
        "X-API-Key": apiKey,
        "cartesia-version": "2024-06-10",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model_id: "sonic-multilingual",
        transcript: text,
        voice: {
          mode: "id",
          id: voiceId,
        },
        output_format: {
          container: "raw",
          encoding: "pcm_s16le",
          sample_rate: 24000,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Cartesia API failed: ${response.statusText}. Details: ${errorText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    return {
      audioBuffer: Buffer.from(arrayBuffer),
      sampleRate: 24000,
      mimeType: "audio/pcm",
    };
  }
}
