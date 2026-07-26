import { TTSProvider } from "./base";

export class GoogleTTSProvider implements TTSProvider {
  name = "Google Text-to-Speech";

  // Map characters to standard/wavenet ur-PK voices
  private voiceMap: Record<string, string> = {
    Mino: "ur-PK-Wavenet-A",  // Male style
    Banu: "ur-PK-Standard-A", // Male style
    Pino: "ur-PK-Wavenet-A",
    Berry: "ur-PK-Wavenet-C", // Female style
    Grapo: "ur-PK-Standard-A",
    Orangy: "ur-PK-Wavenet-C",
    Appo: "ur-PK-Wavenet-A",
  };

  async generate(
    text: string,
    voice: string,
    emotion: string,
    speed?: number,
    pitch?: number
  ): Promise<{ audioBuffer: Buffer; sampleRate: number; mimeType: string }> {
    const apiKey = process.env.GOOGLE_TTS_API_KEY || process.env.GEMINI_API_KEY;
    const googleVoice = this.voiceMap[voice] || "ur-PK-Wavenet-A";

    if (apiKey && apiKey !== "MY_GEMINI_API_KEY" && apiKey !== "") {
      try {
        // Adjust speaking rate and pitch for Google Cloud TTS API
        const speakingRate = speed || 1.0;
        // Pitch can be between -20.0 and 20.0 semitones
        const googlePitch = pitch ? (pitch - 1.0) * 10 : 0.0;

        const response = await fetch(
          `https://texttospeech.googleapis.com/v1/text:synthesize?key=${apiKey}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              input: { text },
              voice: {
                languageCode: "ur-PK",
                name: googleVoice,
              },
              audioConfig: {
                audioEncoding: "LINEAR16", // 16-bit PCM Linear
                speakingRate,
                pitch: googlePitch,
              },
            }),
          }
        );

        if (response.ok) {
          const data: any = await response.json();
          if (data.audioContent) {
            const audioBuffer = Buffer.from(data.audioContent, "base64");
            return {
              audioBuffer,
              sampleRate: 24000,
              mimeType: "audio/pcm",
            };
          }
        }
        console.warn(`Google Cloud TTS API failed with status ${response.status}. Using Translate TTS fallback.`);
      } catch (err) {
        console.warn("Google Cloud TTS error, falling back to Google Translate TTS:", err);
      }
    }

    // Fallback: Free Translate TTS API (returns high-quality MP3, works without API keys)
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=ur&client=tw-ob&q=${encodeURIComponent(
      text.substring(0, 200) // Keep it short to meet Translate TTS query bounds
    )}`;

    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      },
    });

    if (!response.ok) {
      throw new Error(`Google Translate TTS failed with status ${response.statusText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    return {
      audioBuffer: Buffer.from(arrayBuffer),
      sampleRate: 24000,
      mimeType: "audio/mpeg",
    };
  }
}
