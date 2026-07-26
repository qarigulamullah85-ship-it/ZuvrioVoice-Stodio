import { GoogleGenAI } from "@google/genai";
import { TTSProvider } from "./base";

const characterPersonas: Record<string, { voiceName: string; prompt: string }> = {
  Mino: {
    voiceName: "Kore",
    prompt: "You are Mino, an 8-year-old boy. Your personality is sweet, innocent, cheerful, emotional, curious, and brave. Speak in a soft, gentle, warm child-style Urdu voice with a natural Pakistani child accent.",
  },
  Banu: {
    voiceName: "Puck",
    prompt: "You are Banu, an 8-year-old boy. Your personality is extremely funny, highly energetic, playful, and lively. Speak in a happy, fast-paced, humorous child-style Urdu voice with an enthusiastic Pakistani accent.",
  },
  Pino: {
    voiceName: "Fenrir",
    prompt: "You are Pino, an 8-year-old boy. Your personality is naughty, clever, and confident. Speak in a slightly mischievous, confident, but lovable child-style Urdu voice with a playful Pakistani accent.",
  },
  Berry: {
    voiceName: "Zephyr",
    prompt: "You are Berry, an 8-year-old girl. Your personality is calm, highly intelligent, polite, and deeply kind. Speak in a sweet, gentle, soft, and polite little girl Urdu voice with a perfect warm Pakistani accent.",
  },
  Grapo: {
    voiceName: "Charon",
    prompt: "You are Grapo, an 8-year-old boy. Your personality is funny, a passionate food lover, and always laughing. Speak in a cute, energetic, jolly, and highly expressive child-style Urdu voice with a rich Pakistani accent.",
  },
  Orangy: {
    voiceName: "Puck",
    prompt: "You are Orangy, an 8-year-old girl. Your personality is sporty, confident, and adventurous. Speak in a highly energetic, confident, adventurous, and active little girl Urdu voice with a lively Pakistani accent.",
  },
  Appo: {
    voiceName: "Kore",
    prompt: "You are Appo, an 8-year-old boy. Your personality is responsible, polite, highly intelligent, and respectful. Speak in a calm, respectful, mature, and polite child-style Urdu voice with an articulate Pakistani accent.",
  },
};

const emotionPrompts: Record<string, string> = {
  Happy: "Speak with immense joy, a bright cheerful tone, and a big smile in the voice.",
  Sad: "Speak in a sad, emotional, and sorrowful tone, with a soft, gentle, trembling child voice.",
  Excited: "Speak with extremely high energy, enthusiasm, and excited wonder in the voice!",
  Angry: "Speak in a frustrated, slightly annoyed, and firm child tone.",
  Scared: "Speak in a fearful, nervous, and trembling voice, breathing slightly faster.",
  Surprised: "Speak with shock, amazement, and a surprised, wide-eyed, gasping tone.",
  Loving: "Speak with deep warmth, affection, kindness, and a loving, caring tone.",
  Whisper: "Speak in a soft, quiet, whispering child voice, as if sharing a magical secret.",
  Laughing: "Speak while laughing happily, giggling, and sounding full of playful amusement.",
  Crying: "Speak in a weeping, crying, extremely sad, and sobbing child-style voice with trembling breaths and emotional tears.",
};

export class GeminiTTSProvider implements TTSProvider {
  name = "Google Gemini TTS";
  private aiClient: GoogleGenAI | null = null;

  private getClient(): GoogleGenAI {
    if (this.aiClient) return this.aiClient;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      throw new Error(
        "GEMINI_API_KEY environment variable is not configured. Please add your Gemini API Key in Settings > Secrets."
      );
    }

    this.aiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    return this.aiClient;
  }

  async generate(
    text: string,
    voice: string,
    emotion: string,
    speed?: number,
    pitch?: number
  ): Promise<{ audioBuffer: Buffer; sampleRate: number; mimeType: string }> {
    const charConfig = characterPersonas[voice] || characterPersonas.Mino;
    const emotionConfig = emotionPrompts[emotion] || emotionPrompts.Happy;

    const ttsPrompt = `TTS the following Urdu text exactly. Do not add any text before or after, just translate the text directly into the specified character's voice.

Character Identity: ${charConfig.prompt}
Emotion & Expression: ${emotionConfig}
Accent: Pure, natural Pakistani Urdu accent with realistic child-like breathing and perfect Urdu pronunciation.

Urdu Text to speak:
"${text}"`;

    const ai = this.getClient();

    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-tts-preview",
      contents: [{ parts: [{ text: ttsPrompt }] }],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: charConfig.voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!base64Audio) {
      throw new Error("Gemini TTS API did not return any audio data.");
    }

    const audioBuffer = Buffer.from(base64Audio, "base64");

    return {
      audioBuffer,
      sampleRate: 24000,
      mimeType: "audio/pcm",
    };
  }
}
