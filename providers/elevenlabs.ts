import { TTSProvider } from "./base";

export class ElevenLabsTTSProvider implements TTSProvider {
  name = "ElevenLabs";

  private voiceMap: Record<string, string> = {
    Mino: "AZnzlk1XvdvUeBnXmlld",   // Domi (Sweet & Child-like)
    Banu: "pNInz6obpgfr76v5YAn2",   // Antoni (Energetic)
    Pino: "ODq5zmih86W8mZf68Xde",   // Nicole (Whispery/Mischievous)
    Berry: "EXAVITQu4vr4xnSDxMaL",  // Bella (Polite & Gentle)
    Grapo: "D38z5qCq9qOqQ7sD4gO6",  // Clyde (Cheerful & Warm)
    Orangy: "21m00Tcm4TlvDq8ikWAM", // Rachel (Active & Bright)
    Appo: "IKne3meq5aSn9XLyUdCD",   // Charlie (Polite & Intelligent)
  };

  async generate(
    text: string,
    voice: string,
    emotion: string,
    speed?: number,
    pitch?: number
  ): Promise<{ audioBuffer: Buffer; sampleRate: number; mimeType: string }> {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      throw new Error(
        "ELEVENLABS_API_KEY environment variable is not configured. Please add your ElevenLabs API Key in Settings > Secrets."
      );
    }

    const voiceId = this.voiceMap[voice] || "AZnzlk1XvdvUeBnXmlld";

    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          "accept": "audio/mpeg",
        },
        body: JSON.stringify({
          text: text,
          model_id: "eleven_multilingual_v2", // Multilingual model for native Urdu pronunciation
          voice_settings: {
            stability: emotion === "Excited" || emotion === "Angry" ? 0.35 : 0.55,
            similarity_boost: 0.75,
            style: 0.1,
            use_speaker_boost: true,
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`ElevenLabs API request failed: ${response.statusText}. Details: ${errorText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    return {
      audioBuffer: Buffer.from(arrayBuffer),
      sampleRate: 44100,
      mimeType: "audio/mpeg",
    };
  }
}
