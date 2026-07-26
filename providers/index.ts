import fs from "fs";
import path from "path";
import crypto from "crypto";
import { TTSProvider } from "./base";
import { GoogleTTSProvider } from "./google";
import { GeminiTTSProvider } from "./gemini";
import { OpenAITTSProvider } from "./openai";
import { ElevenLabsTTSProvider } from "./elevenlabs";
import { AzureTTSProvider } from "./azure";
import { CartesiaTTSProvider } from "./cartesia";
import { LocalTTSProvider } from "./local";

// Define directories for caching and settings
const DATA_DIR = path.join(process.cwd(), "data");
const CACHE_DIR = path.join(DATA_DIR, "cache");
const SETTINGS_FILE = path.join(DATA_DIR, "provider-settings.json");

// Ensure persistent storage directories exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}

// Map of physical provider instances
export const providersMap: Record<string, TTSProvider> = {
  gemini: new GeminiTTSProvider(),
  google: new GoogleTTSProvider(),
  openai: new OpenAITTSProvider(),
  elevenlabs: new ElevenLabsTTSProvider(),
  azure: new AzureTTSProvider(),
  cartesia: new CartesiaTTSProvider(),
  local: new LocalTTSProvider(),
};

// Shape of the provider config saved to disk
export interface ProviderConfig {
  id: string;
  name: string;
  enabled: boolean;
  priority: number; // lower is higher priority (1 is first)
  status: "active" | "error" | "unconfigured";
  lastError: string;
  isDefault: boolean;
}

// Standard default configuration
const DEFAULT_CONFIGS: ProviderConfig[] = [
  { id: "gemini", name: "Google Gemini TTS", enabled: true, priority: 1, status: "active", lastError: "", isDefault: true },
  { id: "google", name: "Google Text-to-Speech", enabled: true, priority: 2, status: "active", lastError: "", isDefault: false },
  { id: "openai", name: "OpenAI Text-to-Speech", enabled: true, priority: 3, status: "active", lastError: "", isDefault: false },
  { id: "elevenlabs", name: "ElevenLabs", enabled: true, priority: 4, status: "active", lastError: "", isDefault: false },
  { id: "azure", name: "Microsoft Azure Speech", enabled: true, priority: 5, status: "active", lastError: "", isDefault: false },
  { id: "cartesia", name: "Cartesia", enabled: true, priority: 6, status: "active", lastError: "", isDefault: false },
  { id: "local", name: "Open Source Local TTS", enabled: true, priority: 7, status: "active", lastError: "", isDefault: false },
];

/**
 * Loads provider settings from file or creates the default file if not found.
 */
export function getProviderConfigs(): ProviderConfig[] {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const data = fs.readFileSync(SETTINGS_FILE, "utf-8");
      const savedConfigs: ProviderConfig[] = JSON.parse(data);
      
      // Merge with default schema in case new providers were added
      const merged = DEFAULT_CONFIGS.map(def => {
        const found = savedConfigs.find(s => s.id === def.id);
        return found ? { ...def, ...found } : def;
      });
      return merged;
    }
  } catch (err) {
    console.error("Failed to parse provider settings, using defaults:", err);
  }

  // Save default configuration if none exists
  saveProviderConfigs(DEFAULT_CONFIGS);
  return DEFAULT_CONFIGS;
}

/**
 * Saves provider configs back to disk.
 */
export function saveProviderConfigs(configs: ProviderConfig[]): void {
  try {
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(configs, null, 2), "utf-8");
  } catch (err) {
    console.error("Failed to save provider settings:", err);
  }
}

/**
 * Helper to update a provider's error logs or online status on the fly.
 */
export function updateProviderStatus(
  id: string,
  status: "active" | "error" | "unconfigured",
  errorMsg: string = ""
): void {
  const configs = getProviderConfigs();
  const index = configs.findIndex(c => c.id === id);
  if (index !== -1) {
    configs[index].status = status;
    configs[index].lastError = errorMsg;
    saveProviderConfigs(configs);
  }
}

/**
 * Generates SHA-256 key for cache signatures.
 */
function getCacheKey(text: string, voice: string, emotion: string, speed?: number, pitch?: number): string {
  const payload = `${text.trim()}|${voice}|${emotion}|${speed || 1.0}|${pitch || 1.0}`;
  return crypto.createHash("sha256").update(payload).digest("hex");
}

/**
 * Gets cached TTS generation if present.
 */
export function getCachedAudio(
  text: string,
  voice: string,
  emotion: string,
  speed?: number,
  pitch?: number
): { audioBuffer: Buffer; sampleRate: number; mimeType: string } | null {
  const hash = getCacheKey(text, voice, emotion, speed, pitch);
  const audioPath = path.join(CACHE_DIR, `${hash}.bin`);
  const metaPath = path.join(CACHE_DIR, `${hash}.json`);

  if (fs.existsSync(audioPath) && fs.existsSync(metaPath)) {
    try {
      const audioBuffer = fs.readFileSync(audioPath);
      const meta = JSON.parse(fs.readFileSync(metaPath, "utf-8"));
      console.log(`[Cache Hit] Reusing generated audio for hash: ${hash.substring(0, 8)}`);
      return {
        audioBuffer,
        sampleRate: meta.sampleRate || 24000,
        mimeType: meta.mimeType || "audio/mpeg",
      };
    } catch (err) {
      console.warn("Failed to read cached audio:", err);
    }
  }
  return null;
}

/**
 * Saves raw audio to the local persistent cache folder.
 */
export function saveAudioToCache(
  text: string,
  voice: string,
  emotion: string,
  speed: number | undefined,
  pitch: number | undefined,
  audioBuffer: Buffer,
  sampleRate: number,
  mimeType: string
): void {
  try {
    const hash = getCacheKey(text, voice, emotion, speed, pitch);
    const audioPath = path.join(CACHE_DIR, `${hash}.bin`);
    const metaPath = path.join(CACHE_DIR, `${hash}.json`);

    fs.writeFileSync(audioPath, audioBuffer);
    fs.writeFileSync(
      metaPath,
      JSON.stringify({ text, voice, emotion, speed, pitch, sampleRate, mimeType, timestamp: Date.now() }, null, 2)
    );
    console.log(`[Cache Stored] Audio successfully saved with hash: ${hash.substring(0, 8)}`);
  } catch (err) {
    console.warn("Failed to write audio to cache:", err);
  }
}

/**
 * Exponential Backoff execution wrapper.
 */
async function withRetry<T>(
  fn: () => Promise<T>,
  retries = 2,
  delay = 500
): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (retries <= 0) throw err;
    console.warn(`Request failed. Retrying in ${delay}ms... Details:`, err);
    await new Promise(resolve => setTimeout(resolve, delay));
    return withRetry(fn, retries - 1, delay * 2);
  }
}

// Global queue to limit concurrent TTS syntheses across external engines (reduces duplicate rate-limit spikes)
let activeGenerationPromise: Promise<any> = Promise.resolve();

/**
 * Main Orchestrated Speech Synthesis function.
 * Coordinates caches, prioritize pipelines, cascades to fallbacks, and logs errors safely.
 */
export async function generateSpeechWithFallback(
  text: string,
  voice: string,
  emotion: string,
  speed?: number,
  pitch?: number
): Promise<{
  audioBase64: string;
  sampleRate: number;
  mimeType: string;
  activeProvider: string;
  fallbackUsed: boolean;
  warning?: string;
}> {
  // 1. Check local cache first
  const cacheHit = getCachedAudio(text, voice, emotion, speed, pitch);
  if (cacheHit) {
    return {
      audioBase64: cacheHit.audioBuffer.toString("base64"),
      sampleRate: cacheHit.sampleRate,
      mimeType: cacheHit.mimeType,
      activeProvider: "Local Cache",
      fallbackUsed: false,
    };
  }

  // Queue synthesis to run sequentially, safeguarding against rate limit spikes
  return new Promise((resolve, reject) => {
    activeGenerationPromise = activeGenerationPromise
      .then(async () => {
        // Fetch ordered active provider settings
        const configs = getProviderConfigs();
        
        // Filter and sort enabled providers based on their priorities
        const enabledProviders = configs
          .filter(c => c.enabled)
          .sort((a, b) => a.priority - b.priority);

        if (enabledProviders.length === 0) {
          throw new Error("No text-to-speech providers are currently enabled. Please turn at least one provider on.");
        }

        const errorsAccumulated: string[] = [];
        let successResult: any = null;
        let warningMessage: string | undefined = undefined;

        // Try providers in priority sequence until success
        for (let i = 0; i < enabledProviders.length; i++) {
          const config = enabledProviders[i];
          const providerInstance = providersMap[config.id];

          if (!providerInstance) continue;

          try {
            // Run generation with 2-step exponential backoff
            const result = await withRetry(async () => {
              return await providerInstance.generate(text, voice, emotion, speed, pitch);
            }, 2, 400);

            // Successfully generated speech!
            successResult = {
              audioBuffer: result.audioBuffer,
              sampleRate: result.sampleRate,
              mimeType: result.mimeType,
              activeProvider: providerInstance.name,
              fallbackUsed: i > 0, // Fallback used if we didn't succeed with the first priority provider
            };

            // Update status as active on success
            updateProviderStatus(config.id, "active", "");
            break;
          } catch (err: any) {
            const errorMsg = err.message || "Unknown synthesis failure.";
            console.error(`[Provider Fail] ${providerInstance.name} failed:`, errorMsg);
            
            // Log status of current failed provider
            updateProviderStatus(config.id, "error", errorMsg);
            errorsAccumulated.push(`${providerInstance.name}: ${errorMsg}`);

            // Set warning notice if falling back to subsequent providers
            if (i < enabledProviders.length - 1) {
              warningMessage = `پرائمری آواز کا انجن خراب ہے۔ دوسرا بیک اپ پرووائیڈر لوڈ کیا جا رہا ہے...`;
            }
          }
        }

        if (successResult) {
          // Store generated audio in cache
          saveAudioToCache(
            text,
            voice,
            emotion,
            speed,
            pitch,
            successResult.audioBuffer,
            successResult.sampleRate,
            successResult.mimeType
          );

          resolve({
            audioBase64: successResult.audioBuffer.toString("base64"),
            sampleRate: successResult.sampleRate,
            mimeType: successResult.mimeType,
            activeProvider: successResult.activeProvider,
            fallbackUsed: successResult.fallbackUsed,
            warning: warningMessage,
          });
        } else {
          // All providers failed
          reject(
            new Error(
              `تمام دستیاب آڈیو پرووائیڈرز فیل ہو گئے۔ چابی یا کوٹہ کا مسئلہ ہو سکتا ہے۔ تفصیلات:\n${errorsAccumulated.join("\n")}`
            )
          );
        }
      })
      .catch((err) => {
        reject(err);
      });
  });
}

/**
 * Gets the current active provider based on priority list.
 */
export function getActiveProvider(): { provider: TTSProvider } {
  try {
    const configs = getProviderConfigs();
    const activeConfig = configs
      .filter(c => c.enabled)
      .sort((a, b) => a.priority - b.priority)[0] || configs[0];

    const provider = providersMap[activeConfig.id] || providersMap.gemini;
    return { provider };
  } catch (err) {
    return { provider: providersMap.gemini };
  }
}

