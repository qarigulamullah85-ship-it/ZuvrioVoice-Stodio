import React, { useState, useEffect, useRef } from 'react';
import { ZUVRIO_CHARACTERS } from './data/characters';
import { TTSEntry, ZuvrioCharacter } from './types';
import { CharacterCard } from './components/CharacterCard';
import { HistoryList } from './components/HistoryList';
import { ProviderSettingsModal } from './components/ProviderSettingsModal';
import { ProductionMode } from './components/ProductionMode';
import { 
  base64ToFloat32Array, 
  createAudioBuffer, 
  pcmToWavBlob, 
  pcmToMp3Blob 
} from './utils/audio';
import { 
  Sparkles, 
  Play, 
  Square, 
  Download, 
  Volume2, 
  Settings, 
  Sun, 
  Moon, 
  ChevronRight, 
  RotateCcw,
  Sliders,
  Type as FontIcon,
  Smile,
  AlertCircle,
  HelpCircle,
  CheckCircle,
  Mic,
  ArrowLeftRight
} from 'lucide-react';

const QUICK_PHRASES = [
  {
    id: 'p1',
    label: 'خوش آمدید',
    text: 'زووریو کی جادوئی دنیا میں خوش آمدید! چلو مل کر ایک بہت ہی مزیدار اور انوکھا کھیل کھیلتے ہیں!',
  },
  {
    id: 'p2',
    label: 'بھوک لگی ہے',
    text: 'مجھے بہت بھوک لگی ہے! کیا آپ کے پاس میرے لیے کوئی میٹھا سیب یا لذیذ پھل ہے؟',
  },
  {
    id: 'p3',
    label: 'پیارا موسم',
    text: 'آج موسم کتنا سہانا ہے! چلو باہر باغ میں چلتے ہیں اور تتلیاں پکڑتے ہیں!',
  },
  {
    id: 'p4',
    label: 'چمکتا جادوئی ستارہ',
    text: 'ارے دیکھو! وہ کتنا بڑا اور چمکتا ہوا جادوئی ستارہ ہے! کیا یہ ہم سے کچھ کہنا چاہتا ہے؟',
  }
];

const EMOTIONS = [
  { id: 'Happy', label: 'خوش (Happy)', color: 'bg-emerald-500' },
  { id: 'Sad', label: 'اداس (Sad)', color: 'bg-blue-500' },
  { id: 'Excited', label: 'پرجوش (Excited)', color: 'bg-amber-500' },
  { id: 'Angry', label: 'غصہ (Angry)', color: 'bg-rose-600' },
  { id: 'Scared', label: 'خوفزدہ (Scared)', color: 'bg-purple-600' },
  { id: 'Surprised', label: 'حیران (Surprised)', color: 'bg-cyan-500' },
  { id: 'Loving', label: 'پیار بھرا (Loving)', color: 'bg-pink-500' },
  { id: 'Whisper', label: 'سرگوشی (Whisper)', color: 'bg-slate-500' },
  { id: 'Laughing', label: 'ہنسی (Laughing)', color: 'bg-yellow-500' },
  { id: 'Crying', label: 'رونا (Crying)', color: 'bg-indigo-600 animate-pulse' },
];

export default function App() {
  // Theme state
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('zuvrio_dark_mode');
    return saved ? saved === 'true' : true; // Default dark mode for futuristic vibe
  });

  // App core state
  const [selectedChar, setSelectedChar] = useState<ZuvrioCharacter>(ZUVRIO_CHARACTERS[0]);
  const [inputText, setInputText] = useState<string>(QUICK_PHRASES[0].text);
  const [selectedEmotion, setSelectedEmotion] = useState<string>('Happy');
  const [speed, setSpeed] = useState<number>(1.0);
  const [pitch, setPitch] = useState<number>(0); // detuning cents (-600 to +600)
  const [history, setHistory] = useState<TTSEntry[]>(() => {
    const saved = localStorage.getItem('zuvrio_history');
    return saved ? JSON.parse(saved) : [];
  });

  // Tab state
  const [activeTab, setActiveTab] = useState<'single' | 'production'>('single');

  // UI state
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Audio Context Ref & Source Nodes for browser playback
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const [currentlyPlayingId, setCurrentlyPlayingId] = useState<string | null>(null);

  // Animation states for audio waves
  const [audioWaves, setAudioWaves] = useState<number[]>([15, 30, 45, 30, 15, 30, 60, 45, 15, 30, 45, 15]);

  // Sync theme
  useEffect(() => {
    localStorage.setItem('zuvrio_dark_mode', String(darkMode));
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Sync history to localStorage
  useEffect(() => {
    localStorage.setItem('zuvrio_history', JSON.stringify(history));
  }, [history]);

  // Handle visualizer animation during playback
  useEffect(() => {
    let interval: any;
    if (currentlyPlayingId) {
      interval = setInterval(() => {
        setAudioWaves(prev => prev.map(() => Math.floor(Math.random() * 85) + 15));
      }, 100);
    } else {
      setAudioWaves([15, 20, 15, 25, 15, 30, 20, 15, 25, 15, 20, 15]);
    }
    return () => clearInterval(interval);
  }, [currentlyPlayingId]);

  // Show auto-dismiss toast helper
  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  // Safe Web Audio Context instantiator
  const getAudioContext = (): AudioContext => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return audioCtxRef.current;
  };

  // Stop currently playing audio node
  const stopAudio = () => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch (err) {
        // Suppress node already stopped errors
      }
      sourceNodeRef.current = null;
    }
    setCurrentlyPlayingId(null);
  };

  // Play an entry's PCM buffer with custom pitch and speed settings
  const playEntry = async (entry: TTSEntry) => {
    stopAudio();

    try {
      const audioCtx = getAudioContext();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      // Convert raw PCM Base64 to Float32Array suitable for Web Audio
      const float32Data = base64ToFloat32Array(entry.audioBase64);
      const audioBuffer = createAudioBuffer(audioCtx, float32Data, 24000);

      const sourceNode = audioCtx.createBufferSource();
      sourceNode.buffer = audioBuffer;

      // Apply pitch shift (detuning) and playback speed dynamically
      sourceNode.playbackRate.value = entry.speed;
      sourceNode.detune.value = entry.pitch;

      sourceNode.connect(audioCtx.destination);
      
      sourceNode.onended = () => {
        if (currentlyPlayingId === entry.id) {
          setCurrentlyPlayingId(null);
        }
      };

      sourceNodeRef.current = sourceNode;
      setCurrentlyPlayingId(entry.id);
      sourceNode.start(0);
    } catch (error) {
      console.error('Audio playback failed:', error);
      triggerToast('آڈیو چلانے میں مسئلہ پیش آیا۔');
    }
  };

  // Play a raw base64 audio string with customizable speed and pitch settings
  const playRawAudio = async (base64: string, id: string, speed: number = 1.0, pitch: number = 0) => {
    stopAudio();

    try {
      const audioCtx = getAudioContext();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      // Convert raw PCM Base64 to Float32Array suitable for Web Audio
      const float32Data = base64ToFloat32Array(base64);
      const audioBuffer = createAudioBuffer(audioCtx, float32Data, 24000);

      const sourceNode = audioCtx.createBufferSource();
      sourceNode.buffer = audioBuffer;

      // Apply speed and pitch shift dynamically
      sourceNode.playbackRate.value = speed;
      sourceNode.detune.value = pitch;

      sourceNode.connect(audioCtx.destination);
      
      sourceNode.onended = () => {
        setCurrentlyPlayingId(null);
      };

      sourceNodeRef.current = sourceNode;
      setCurrentlyPlayingId(id);
      sourceNode.start(0);
    } catch (error) {
      console.error('Audio playback failed:', error);
      triggerToast('آڈیو چلانے میں مسئلہ پیش آیا۔');
    }
  };

  // Generate TTS Audio via Server API
  const generateVoice = async () => {
    if (!inputText.trim()) {
      setGenerationError('براہ کرم آواز بنانے کے لیے کچھ اردو تحریر لکھیں۔');
      return;
    }

    setIsGenerating(true);
    setGenerationError(null);
    stopAudio();

    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: inputText,
          voice: selectedChar.name,
          emotion: selectedEmotion,
          speed: speed,
          pitch: pitch,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'سرور سے آڈیو حاصل کرنے میں ناکامی۔');
      }

      // Create a new history entry with full provider and latency telemetry
      const newEntry: TTSEntry = {
        id: Math.random().toString(36).substring(7),
        text: inputText,
        voice: selectedChar.name,
        emotion: selectedEmotion,
        speed: speed,
        pitch: pitch,
        audioBase64: data.audio,
        timestamp: Date.now(),
        provider: data.activeProvider,
        fallbackUsed: data.fallbackUsed,
        warning: data.warning,
      };

      setHistory(prev => [newEntry, ...prev]);

      if (data.fallbackUsed) {
        triggerToast('پرائمری آواز غیر دستیاب تھی! سیکنڈری انجن کامیابی سے فال بیک ہو گیا۔');
      } else {
        triggerToast(`آواز کامیابی سے تیار کر لی گئی ہے (${data.activeProvider})`);
      }

      // Autoplay the newly generated voice instantly
      setTimeout(() => {
        playEntry(newEntry);
      }, 100);

    } catch (error: any) {
      console.error('Voice generation failed:', error);
      setGenerationError(error.message || 'کنکشن فیل ہو گیا۔ براہ کرم دوبارہ کوشش کریں۔');
    } finally {
      setIsGenerating(false);
    }
  };

  // Trigger file download (either WAV or MP3 format)
  const handleDownload = (entry: TTSEntry, format: 'wav' | 'mp3') => {
    try {
      const blob = format === 'wav'
        ? pcmToWavBlob(entry.audioBase64, 24000)
        : pcmToMp3Blob(entry.audioBase64, 24000);

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      
      const fileNameText = entry.text.slice(0, 10).replace(/[^a-zA-Z0-9\u0600-\u06FF]/g, '_');
      link.download = `zuvrio_${entry.voice.toLowerCase()}_${entry.emotion.toLowerCase()}_${fileNameText}.${format}`;
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      triggerToast(`${format.toUpperCase()} آڈیو ڈاؤن لوڈ مکمل!`);
    } catch (err) {
      console.error('Download failed:', err);
      triggerToast('ڈاؤن لوڈ میں ناکامی۔');
    }
  };

  // Delete specific history item
  const handleDelete = (id: string) => {
    if (currentlyPlayingId === id) {
      stopAudio();
    }
    setHistory(prev => prev.filter(entry => entry.id !== id));
    triggerToast('ریکارڈنگ ہسٹری سے حذف کر دی گئی۔');
  };

  // Clear all history entries
  const handleClearHistory = () => {
    stopAudio();
    setHistory([]);
    triggerToast('تمام ہسٹری کامیابی سے حذف کر دی گئی۔');
  };

  // Reset Voice speed & pitch controls
  const handleResetControls = () => {
    setSpeed(1.0);
    setPitch(0);
    triggerToast('کنٹرولز دوبارہ ترتیب دے دیے گئے ہیں!');
  };

  return (
    <div className={`min-h-screen transition-colors duration-500 pb-16 font-sans relative overflow-hidden text-slate-900 dark:text-slate-100 ${
      darkMode 
        ? 'bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950/40' 
        : 'bg-gradient-to-br from-amber-400 via-orange-500 to-yellow-600'
    }`}>
      {/* Frosted Glass Floating Background Blobs */}
      <div className="absolute top-[-100px] left-[-100px] w-96 h-96 bg-white/20 dark:bg-amber-500/10 rounded-full blur-[120px] pointer-events-none animate-pulse" />
      <div className="absolute bottom-[-50px] right-[-50px] w-[500px] h-[500px] bg-orange-300/30 dark:bg-orange-500/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute top-1/3 right-10 w-80 h-80 bg-yellow-300/20 dark:bg-yellow-500/5 rounded-full blur-[100px] pointer-events-none" />

      {/* Global Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 left-6 z-50 flex items-center gap-2 bg-slate-900/90 text-slate-100 dark:bg-white dark:text-slate-900 px-5 py-3 rounded-2xl shadow-2xl border border-white/20 dark:border-slate-200/20 backdrop-blur-md animate-slide-in font-medium text-sm">
          <CheckCircle className="w-5 h-5 text-yellow-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Professional Navigation Bar */}
      <header className="border-b border-white/20 dark:border-white/10 backdrop-blur-md sticky top-0 z-40 bg-white/10 dark:bg-slate-950/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Zuvrio Studio Rounded Avatar Brand */}
            <div className="w-12 h-12 bg-gradient-to-br from-yellow-400 via-orange-500 to-amber-500 rounded-2xl flex items-center justify-center shadow-lg border border-white/40">
              <span className="text-2xl font-black text-white italic drop-shadow-md">Z</span>
            </div>
            <div>
              <h1 className="font-extrabold text-2xl tracking-tight text-white drop-shadow-sm flex items-center gap-2">
                ZUVRIO <span className="font-light text-white/85">VOICE STUDIO</span>
              </h1>
              <p className="text-[10px] sm:text-xs font-semibold tracking-wider text-white/70 dark:text-slate-400">
                زووریو آفیشل آڈیو انجن • اردو جادوئی آوازیں
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="p-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 transition-all cursor-pointer shadow-md text-white backdrop-blur-md flex items-center gap-2"
              title="آواز کے انجن کی ترتیبات"
            >
              <Settings className="w-5 h-5 animate-spin-slow" />
              <span className="hidden sm:inline text-xs font-semibold">آواز کے انجن (Providers)</span>
            </button>
            {/* Theme Toggle Button */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 transition-all cursor-pointer shadow-md text-white backdrop-blur-md"
              title="Toggle Dark/Light Glass Theme"
            >
              {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Tab Switcher Navigation */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 relative z-10">
        <div className="flex bg-white/10 dark:bg-slate-950/45 p-1.5 rounded-2xl border border-white/20 dark:border-slate-800/40 backdrop-blur-md max-w-lg shadow-xl">
          <button
            onClick={() => {
              setActiveTab('single');
              stopAudio();
            }}
            className={`flex-1 py-3 px-4 rounded-xl text-xs font-black transition-all cursor-pointer text-center ${
              activeTab === 'single'
                ? 'bg-gradient-to-r from-yellow-400 to-orange-500 text-slate-950 shadow-md'
                : 'text-white hover:bg-white/5'
            }`}
          >
            سنگل آواز لیب (Single Mode)
          </button>
          <button
            onClick={() => {
              setActiveTab('production');
              stopAudio();
            }}
            className={`flex-1 py-3 px-4 rounded-xl text-xs font-black transition-all cursor-pointer text-center flex items-center justify-center gap-1.5 ${
              activeTab === 'production'
                ? 'bg-gradient-to-r from-yellow-400 to-orange-500 text-slate-950 shadow-md'
                : 'text-white hover:bg-white/5'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-slate-950 fill-current" />
            ڈرامہ پروڈکشن اسٹوڈیو (Production Mode)
          </button>
        </div>
      </div>

      {activeTab === 'single' ? (
        /* Main Workspace Layout */
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 relative z-10">
        
        {/* LEFT COLUMN: CHARACTER SELECTOR (5 cols on lg) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white/15 dark:bg-slate-900/35 p-6 rounded-3xl border border-white/25 dark:border-slate-800/30 backdrop-blur-xl shadow-2xl">
            <div className="mb-4 flex justify-between items-center">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-white dark:text-amber-400 font-black">زووریو آفیشل</span>
                <h2 className="font-extrabold text-xl text-white dark:text-slate-100">بچوں کے کردار (7 آوازیں)</h2>
              </div>
              <span className="text-[9px] bg-yellow-400 text-orange-950 px-2.5 py-1 rounded-full font-bold shadow-md">7 VOICES</span>
            </div>

            {/* Character Cards Scrolling Area */}
            <div className="space-y-3 max-h-[580px] overflow-y-auto pr-2 custom-scrollbar">
              {ZUVRIO_CHARACTERS.map((char) => (
                <CharacterCard
                  key={char.id}
                  character={char}
                  isSelected={selectedChar.id === char.id}
                  onSelect={() => {
                    setSelectedChar(char);
                    triggerToast(`${char.name} منتخب کر لیا گیا ہے`);
                  }}
                />
              ))}
            </div>
          </div>

          {/* Focused Character Persona Detail Board */}
          <div className="p-6 rounded-3xl border bg-white/10 dark:bg-slate-900/20 border-white/20 dark:border-slate-800/30 backdrop-blur-xl relative overflow-hidden shadow-xl">
            <div className="absolute -top-12 -left-12 w-32 h-32 bg-yellow-400/10 rounded-full blur-2xl pointer-events-none" />
            
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl bg-gradient-to-br ${selectedChar.gradientClass} text-slate-900`}>
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <h4 className="font-extrabold text-white dark:text-slate-100">
                  {selectedChar.name} کا مستقل انداز آواز
                </h4>
                <p className="text-[10px] text-white/70 dark:text-slate-400">
                  انفرادی خصوصیات اور مزاج
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2.5 text-xs text-white/90 dark:text-slate-300">
              <div className="flex items-center justify-between py-1.5 border-b border-white/10">
                <span className="font-semibold text-white/75 dark:text-slate-400">کردار کی عمر:</span>
                <span className="font-extrabold text-yellow-300">{selectedChar.age} سال</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-white/10">
                <span className="font-semibold text-white/75 dark:text-slate-400">جنس:</span>
                <span className="font-extrabold text-yellow-300">{selectedChar.gender === 'Boy' ? 'لڑکا (Boy)' : 'لڑکی (Girl)'}</span>
              </div>
              <div className="py-1.5">
                <span className="font-semibold text-white/75 dark:text-slate-400 block mb-1">مزاج اور شخصیت:</span>
                <p className="font-medium bg-black/10 dark:bg-slate-950/30 p-2.5 rounded-xl border border-white/10">
                  {selectedChar.personality}
                </p>
              </div>
              <div className="text-[11px] text-white/80 dark:text-slate-400 leading-relaxed pt-1 bg-white/5 p-3 rounded-2xl italic border border-white/5">
                یہ آواز زووریو اینیمیٹڈ سیریز کی آفیشل گائیڈلائنز کے عین مطابق ہے اور مصنوعی ذہانت کے ذریعے اس کی پہچان ہمیشہ مستقل رکھی جاتی ہے۔
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: TEXT STUDIO & CONTROLS (7 cols on lg) */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Main TTS Generation Studio */}
          <div className="bg-white/20 dark:bg-slate-900/35 p-6 rounded-3xl border border-white/30 dark:border-slate-800/30 backdrop-blur-2xl shadow-2xl space-y-6">
            
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-white dark:text-orange-400 font-extrabold">وائس ریکارڈنگ لیب</span>
                <h2 className="font-extrabold text-xl text-white dark:text-slate-100 flex items-center gap-1.5">
                  <FontIcon className="w-5 h-5 text-white/90" />
                  اردو ٹیکسٹ ٹو اسپیچ
                </h2>
              </div>

              {/* Selected character indicator badge */}
              <div className={`px-4 py-2 rounded-2xl font-bold text-xs flex items-center gap-2 bg-white/20 border border-white/30 text-white shadow-inner`}>
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 animate-ping" />
                <span>کردار: {selectedChar.name}</span>
              </div>
            </div>

            {/* Quick-select phrase tags */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-white/90 dark:text-slate-400 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                <span>ٹیسٹ کے لیے منتخب فقرے:</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {QUICK_PHRASES.map(phrase => (
                  <button
                    key={phrase.id}
                    onClick={() => {
                      setInputText(phrase.text);
                      triggerToast('فقرہ لوڈ کر دیا گیا ہے');
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      inputText === phrase.text
                        ? 'bg-white/40 border-white/60 text-white font-extrabold shadow-sm'
                        : 'bg-white/10 dark:bg-slate-800/40 border-white/10 hover:border-white/20 text-white/90 dark:text-slate-300'
                    }`}
                  >
                    {phrase.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Urdu Text Input Box */}
            <div className="relative">
              <textarea
                dir="rtl"
                rows={4}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="یہاں اپنی پسندیدہ اردو تحریر لکھیں تاکہ کارٹون کردار اس کو بول سکیں..."
                className="w-full text-right p-5 rounded-3xl border border-white/20 dark:border-slate-800/80 bg-white/10 dark:bg-slate-950/50 text-white dark:text-slate-100 font-medium text-lg leading-relaxed focus:ring-2 focus:ring-yellow-400/50 focus:border-yellow-400 outline-none transition-all resize-none shadow-inner placeholder-white/50 dark:placeholder-slate-500 custom-scrollbar"
              />
              <div className="absolute bottom-4 left-4 text-[10px] font-bold text-white/60">
                Urdu Studio
              </div>
            </div>

            {/* Emotion Selector Section */}
            <div className="space-y-3">
              <label className="text-xs font-bold text-white/90 dark:text-slate-400 flex items-center gap-1">
                <Smile className="w-3.5 h-3.5 text-yellow-300" />
                <span>احساس اور انداز آواز (Emotion Selector):</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {EMOTIONS.map(emo => {
                  const isSelected = selectedEmotion === emo.id;
                  return (
                    <button
                      key={emo.id}
                      onClick={() => {
                        setSelectedEmotion(emo.id);
                        triggerToast(`انداز: ${emo.label}`);
                      }}
                      className={`py-2.5 px-3 rounded-2xl text-xs font-semibold border transition-all flex items-center justify-between cursor-pointer ${
                        isSelected
                          ? 'bg-white/40 dark:bg-slate-800 text-white dark:text-slate-100 shadow-lg border-white/50 ring-1 ring-white/30'
                          : 'bg-white/10 dark:bg-slate-900/30 border-white/10 hover:border-white/25 text-white/90 dark:text-slate-300'
                      }`}
                    >
                      <span>{emo.label}</span>
                      <span className={`w-2.5 h-2.5 rounded-full ${emo.color}`} />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pitch & Speed Control Center */}
            <div className="p-5 rounded-3xl border border-white/20 dark:border-slate-800/50 bg-white/10 dark:bg-slate-950/20 backdrop-blur-md space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-extrabold text-xs text-white/90 dark:text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
                  <Sliders className="w-3.5 h-3.5 text-yellow-300" />
                  آواز کی اسپیڈ اور پچ کی ترتیب (Voice Settings)
                </h4>
                <button
                  onClick={handleResetControls}
                  className="text-[10px] font-bold text-yellow-300 hover:text-white flex items-center gap-0.5 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  دوبارہ سیٹ کریں
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {/* Voice Speed Control Slider */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-white/80 dark:text-slate-300">بولنے کی رفتار (Speed)</span>
                    <span className="font-extrabold text-yellow-300 font-mono">{speed.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.8"
                    max="1.2"
                    step="0.05"
                    value={speed}
                    onChange={(e) => setSpeed(parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-white/20 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-yellow-400 focus:outline-none"
                  />
                  <div className="flex justify-between text-[9px] text-white/60 font-bold">
                    <span>دھیمی (0.8x)</span>
                    <span>نارمل (1.0x)</span>
                    <span>تیز (1.2x)</span>
                  </div>
                </div>

                {/* Voice Pitch Control Slider */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-white/80 dark:text-slate-300">آواز کی پچ (Pitch Detune)</span>
                    <span className="font-extrabold text-yellow-300 font-mono">{pitch > 0 ? `+${pitch}` : pitch === 0 ? 'Default' : pitch}</span>
                  </div>
                  <input
                    type="range"
                    min="-400"
                    max="400"
                    step="50"
                    value={pitch}
                    onChange={(e) => setPitch(parseInt(e.target.value))}
                    className="w-full h-1.5 bg-white/20 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-yellow-400 focus:outline-none"
                  />
                  <div className="flex justify-between text-[9px] text-white/60 font-bold">
                    <span>موٹی آواز (-400)</span>
                    <span>نارمل پچ (0)</span>
                    <span>باریک آواز (+400)</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Error Message Display block */}
            {generationError && (
              <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 flex items-start gap-2.5 text-xs font-semibold">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{generationError}</span>
              </div>
            )}

            {/* Action Buttons Hub */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <button
                onClick={generateVoice}
                disabled={isGenerating}
                className="w-full sm:flex-1 py-4 px-6 rounded-2xl font-black text-lg text-orange-950 bg-gradient-to-r from-yellow-400 to-orange-500 hover:brightness-110 active:scale-[0.98] transition-all shadow-xl shadow-orange-500/20 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <div className="w-5 h-5 border-2 border-orange-950/30 border-t-orange-950 rounded-full animate-spin" />
                    <span>آواز تیار ہو رہی ہے...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5 fill-orange-950 text-orange-950" />
                    <span>GENERATE SPEECH</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Interactive Playback Monitor (Real-time wave Visualizer UI) */}
          <div className="bg-white/10 dark:bg-slate-900/35 p-6 rounded-3xl border border-white/20 dark:border-slate-800/50 backdrop-blur-xl shadow-xl">
            <h4 className="font-extrabold text-xs text-white/90 dark:text-slate-400 uppercase tracking-wider mb-4">
              وائس مانیٹر اور اسٹوڈیو لائیو ویو
            </h4>

            <div className="p-4 rounded-2xl bg-black/30 text-white flex flex-col md:flex-row items-center justify-between gap-4 border border-white/10 shadow-xl relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-r from-yellow-500/5 to-orange-500/5 opacity-50" />

              <div className="flex items-center gap-3.5 z-10 w-full md:w-auto">
                {/* Visualizer audio waves graph */}
                <div className="flex items-end gap-1 h-12 w-32 justify-center bg-black/40 p-2.5 rounded-xl border border-white/10">
                  {audioWaves.map((wave, index) => (
                    <div
                      key={index}
                      style={{ height: `${wave}%` }}
                      className="w-1.5 rounded-full bg-gradient-to-t from-orange-500 to-yellow-400 transition-all duration-100"
                    />
                  ))}
                </div>

                <div className="min-w-0">
                  <div className="text-xs font-bold text-white/60">اسٹوڈیو مانیٹر</div>
                  <div className="font-bold text-white truncate mt-0.5 text-sm">
                    {currentlyPlayingId ? 'زووریو آواز چل رہی ہے...' : 'اسٹوڈیو اسٹینڈ بائی پر ہے'}
                  </div>
                </div>
              </div>

              {currentlyPlayingId && (
                <div className="flex items-center gap-2 z-10 w-full md:w-auto justify-end">
                  <span className="text-[10px] font-bold tracking-widest text-emerald-400 animate-pulse bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                    LIVE PLAYBACK
                  </span>
                  <button
                    onClick={stopAudio}
                    className="p-3 rounded-xl bg-rose-500 hover:bg-rose-600 transition-colors shadow-lg cursor-pointer"
                    title="Stop Playback"
                  >
                    <Square className="w-4 h-4 fill-white" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Persistent History Panel */}
          <div className="bg-white/10 dark:bg-slate-900/35 p-6 rounded-3xl border border-white/20 dark:border-slate-800/50 backdrop-blur-xl shadow-xl">
            <HistoryList
              entries={history}
              onPlay={playEntry}
              onStop={stopAudio}
              currentlyPlayingId={currentlyPlayingId}
              onDownload={handleDownload}
              onDelete={handleDelete}
              onClear={handleClearHistory}
            />
          </div>
        </div>
      </main>
      ) : (
        /* PRODUCTION MODE SCENE STUDIO */
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 relative z-10">
          <ProductionMode
            darkMode={darkMode}
            triggerToast={triggerToast}
            playAudio={playRawAudio}
            stopAudio={stopAudio}
            currentlyPlayingId={currentlyPlayingId}
          />
        </main>
      )}

      {/* Footer Bar */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12 pt-6 border-t border-white/15 dark:border-slate-800/50 flex flex-col sm:flex-row justify-between items-center gap-4 text-white/70 dark:text-slate-400">
        <div className="flex items-center gap-4 flex-wrap justify-center">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 bg-emerald-400 rounded-full animate-pulse" />
            <span className="text-[10px] uppercase tracking-widest font-black">AI Server: Pakistan-South-1</span>
          </div>
          <span className="text-[10px] font-mono">LATENCY: 142ms</span>
        </div>
        <p className="text-[10px] tracking-tight text-center sm:text-right">
          &copy; 2026 ZUVRIO VOICE STUDIO • OFFICIAL ANIMATION ASSET ENGINE • URDU NATURAL ACCENT ENABLED
        </p>
      </footer>

      <ProviderSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        triggerToast={triggerToast}
      />
    </div>
  );
}
