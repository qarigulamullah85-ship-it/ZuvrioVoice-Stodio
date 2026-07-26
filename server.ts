import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { 
  generateSpeechWithFallback, 
  getActiveProvider, 
  getProviderConfigs, 
  saveProviderConfigs, 
  providersMap, 
  updateProviderStatus 
} from "./providers/index";

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

// Enable JSON parsing with a generous body limit
app.use(express.json({ limit: "15mb" }));

// API Health Check
app.get("/api/health", (req, res) => {
  const { provider } = getActiveProvider();
  res.json({ 
    status: "healthy", 
    timestamp: new Date().toISOString(),
    activeProvider: provider.name
  });
});

// GET list of provider configurations
app.get("/api/providers", (req, res) => {
  try {
    const configs = getProviderConfigs();
    res.json({ success: true, providers: configs });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST to update list of provider configurations
app.post("/api/providers", (req, res) => {
  try {
    const { providers } = req.body;
    if (!Array.isArray(providers)) {
      res.status(400).json({ success: false, error: "Invalid providers format. Must be an array." });
      return;
    }
    saveProviderConfigs(providers);
    res.json({ success: true, message: "ترتیبات کامیابی سے محفوظ کر لی گئیں۔" });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST to test provider connection end-to-end
app.post("/api/providers/test", async (req, res) => {
  const { id } = req.body;
  try {
    if (!id) {
      res.status(400).json({ success: false, error: "آئی ڈی لازمی ہے۔" });
      return;
    }
    const providerInstance = providersMap[id];
    if (!providerInstance) {
      res.status(400).json({ success: false, error: "فراہم کنندہ موجود نہیں ہے۔" });
      return;
    }

    const start = Date.now();
    // Use a very basic Urdu test word "ٹیسٹ"
    await providerInstance.generate("ٹیسٹ", "Mino", "Happy");
    const latency = Date.now() - start;

    updateProviderStatus(id, "active", "");

    res.json({
      success: true,
      latency,
      message: `کنکشن کامیاب رہا! رسپانس ٹائم: ${latency}ms`
    });
  } catch (error: any) {
    const errorMsg = error.message || "نا معلوم خرابی۔";
    if (id) {
      updateProviderStatus(id, "error", errorMsg);
    }
    res.json({
      success: false,
      error: errorMsg,
      message: `کنکشن فیل ہو گیا: ${errorMsg}`
    });
  }
});

// API Text-to-Speech Endpoint
app.post("/api/tts", async (req, res) => {
  try {
    const { text, voice, emotion, speed, pitch } = req.body;

    if (!text || typeof text !== "string" || text.trim() === "") {
      res.status(400).json({ error: "Text is required for TTS generation." });
      return;
    }

    const { 
      audioBase64, 
      sampleRate, 
      activeProvider, 
      fallbackUsed, 
      warning 
    } = await generateSpeechWithFallback(
      text, 
      voice, 
      emotion, 
      speed ? parseFloat(speed) : undefined, 
      pitch ? parseFloat(pitch) : undefined
    );

    res.json({
      success: true,
      audio: audioBase64,
      sampleRate: sampleRate,
      character: voice,
      emotion: emotion,
      activeProvider: activeProvider,
      fallbackUsed: fallbackUsed,
      warning: warning, // Friendly warnings/notices can be logged
    });
  } catch (error: any) {
    console.error("TTS generation failed:", error);
    res.status(500).json({
      error: error.message || "An unexpected error occurred during TTS voice generation.",
    });
  }
});

// Real-time audio streaming endpoint (production-ready)
app.get("/api/tts/stream", async (req, res) => {
  try {
    const { text, voice, emotion } = req.query;

    if (!text || typeof text !== "string" || text.trim() === "") {
      res.status(400).send("Text parameter is required for TTS streaming.");
      return;
    }

    const selectedVoice = typeof voice === "string" ? voice : "Mino";
    const selectedEmotion = typeof emotion === "string" ? emotion : "Happy";

    const { audioBase64, mimeType } = await generateSpeechWithFallback(
      text,
      selectedVoice,
      selectedEmotion
    );

    const buffer = Buffer.from(audioBase64, "base64");

    // Stream binary PCM 24kHz directly to client
    res.writeHead(200, {
      "Content-Type": mimeType,
      "Content-Length": buffer.length,
      "Cache-Control": "no-cache",
    });

    res.write(buffer);
    res.end();
  } catch (error: any) {
    console.error("TTS streaming failed:", error);
    res.status(500).send(error.message || "An error occurred during voice streaming.");
  }
});

// Setup Vite Dev server or production static serving
async function setupServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development server middleware mounted.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Static production files serving from /dist");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Zuvrio Voice Studio server is listening on http://0.0.0.0:${PORT}`);
  });
}

setupServer();
