import { TTSProvider } from "./base";

export class AzureTTSProvider implements TTSProvider {
  name = "Microsoft Azure Speech";

  private voiceMap: Record<string, string> = {
    Mino: "ur-PK-AsadNeural",
    Banu: "ur-PK-AsadNeural",
    Pino: "ur-PK-AsadNeural",
    Berry: "ur-PK-UzmaNeural",
    Grapo: "ur-PK-AsadNeural",
    Orangy: "ur-PK-UzmaNeural",
    Appo: "ur-PK-AsadNeural",
  };

  async generate(
    text: string,
    voice: string,
    emotion: string,
    speed?: number,
    pitch?: number
  ): Promise<{ audioBuffer: Buffer; sampleRate: number; mimeType: string }> {
    const apiKey = process.env.AZURE_SPEECH_KEY;
    const region = process.env.AZURE_SPEECH_REGION || "eastus";

    if (!apiKey) {
      throw new Error(
        "AZURE_SPEECH_KEY environment variable is not configured. Please add your Azure Speech Key in Settings > Secrets."
      );
    }

    const azureVoice = this.voiceMap[voice] || "ur-PK-UzmaNeural";
    const ratePercentage = speed ? Math.round((speed - 1) * 100) : 0;
    const sign = ratePercentage >= 0 ? "+" : "";

    const styleMap: Record<string, string> = {
      Happy: "cheerful",
      Sad: "sad",
      Excited: "excited",
      Angry: "angry",
      Scared: "fearful",
      Whisper: "whisper",
    };
    const style = styleMap[emotion] || "general";

    const ssml = `
      <speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xmlns:mstts='https://www.w3.org/2001/mstts' xml:lang='ur-PK'>
        <voice name='${azureVoice}'>
          <mstts:express-as style='${style}'>
            <prosody rate='${sign}${ratePercentage}%'>
              ${text}
            </prosody>
          </mstts:express-as>
        </voice>
      </speak>
    `.trim();

    const response = await fetch(
      `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,
      {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": apiKey,
          "Content-Type": "application/ssml+xml",
          "X-Microsoft-OutputFormat": "audio-24khz-160kbitrate-mono-mp3", // High quality MP3 format
          "User-Agent": "ZuvrioVoiceStudio",
        },
        body: ssml,
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Azure TTS API failed: ${response.statusText}. Details: ${errorText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    return {
      audioBuffer: Buffer.from(arrayBuffer),
      sampleRate: 24000,
      mimeType: "audio/mpeg",
    };
  }
}
