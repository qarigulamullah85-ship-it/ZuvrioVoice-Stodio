import React, { useState, useEffect } from 'react';
import { Project, DialogueLine, ZuvrioCharacter } from '../types';
import { ZUVRIO_CHARACTERS } from '../data/characters';
import { 
  FolderPlus, 
  Trash2, 
  Copy, 
  Download, 
  Sparkles, 
  Play, 
  Square, 
  Search, 
  Plus, 
  FileText, 
  ChevronRight, 
  CheckCircle, 
  AlertCircle, 
  Loader2, 
  Scissors, 
  VolumeX, 
  SlidersHorizontal, 
  TrendingUp, 
  Save, 
  RefreshCw, 
  FileArchive, 
  Mic, 
  Smile,
  Volume2
} from 'lucide-react';
import { 
  base64ToFloat32Array, 
  pcmToWavBlob, 
  createAudioBuffer 
} from '../utils/audio';
import { 
  normalizeVolume, 
  trimSilence, 
  noiseReduction, 
  fadeIn, 
  fadeOut, 
  float32ToBase64PCM 
} from '../utils/dsp';
import JSZip from 'jszip';

interface ProductionModeProps {
  darkMode: boolean;
  triggerToast: (msg: string) => void;
  playAudio: (base64: string, id: string) => void;
  stopAudio: () => void;
  currentlyPlayingId: string | null;
}

const EMOTIONS_LIST = [
  { id: 'Happy', label: 'خوش (Happy)' },
  { id: 'Sad', label: 'اداس (Sad)' },
  { id: 'Excited', label: 'پرجوش (Excited)' },
  { id: 'Angry', label: 'غصہ (Angry)' },
  { id: 'Scared', label: 'خوفزدہ (Scared)' },
  { id: 'Surprised', label: 'حیران (Surprised)' },
  { id: 'Loving', label: 'پیار بھرا (Loving)' },
  { id: 'Whisper', label: 'سرگوشی (Whisper)' },
  { id: 'Laughing', label: 'ہنسی (Laughing)' },
  { id: 'Crying', label: 'رونا (Crying)' }
];

export function ProductionMode({
  darkMode,
  triggerToast,
  playAudio,
  stopAudio,
  currentlyPlayingId
}: ProductionModeProps) {
  // Projects state
  const [projects, setProjects] = useState<Project[]>(() => {
    const saved = localStorage.getItem('zuvrio_projects');
    return saved ? JSON.parse(saved) : [];
  });
  
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // Active Project Form/Editor States
  const [projName, setProjName] = useState('');
  const [epNum, setEpNum] = useState('1');
  const [scNum, setScNum] = useState('1');
  const [scriptText, setScriptText] = useState('');
  const [dialogueLines, setDialogueLines] = useState<DialogueLine[]>([]);
  
  // Generation state
  const [isBatchGenerating, setIsBatchGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState({ current: 0, total: 0 });

  // Sync projects to localStorage
  useEffect(() => {
    localStorage.setItem('zuvrio_projects', JSON.stringify(projects));
  }, [projects]);

  // Load project details when selected
  useEffect(() => {
    if (selectedProjectId) {
      const proj = projects.find(p => p.id === selectedProjectId);
      if (proj) {
        setProjName(proj.name);
        setEpNum(proj.episodeNum);
        setScNum(proj.sceneNum);
        setScriptText(proj.rawScriptText);
        setDialogueLines(proj.dialogues);
      }
    } else {
      setProjName('');
      setEpNum('1');
      setScNum('1');
      setScriptText('');
      setDialogueLines([]);
    }
  }, [selectedProjectId, projects]);

  // Helper to trigger save
  const saveCurrentProject = () => {
    if (!selectedProjectId) return;
    
    setProjects(prev => prev.map(p => {
      if (p.id === selectedProjectId) {
        return {
          ...p,
          name: projName || 'بغیر نام کا پروجیکٹ',
          episodeNum: epNum,
          sceneNum: scNum,
          rawScriptText: scriptText,
          dialogues: dialogueLines,
          date: Date.now()
        };
      }
      return p;
    }));
    triggerToast('پروجیکٹ کامیابی سے محفوظ ہو گیا!');
  };

  // Create a brand new project
  const createNewProject = () => {
    const newProj: Project = {
      id: 'proj_' + Math.random().toString(36).substring(7),
      name: `پیسٹڈ اسکرپٹ پروجیکٹ #${projects.length + 1}`,
      episodeNum: '1',
      sceneNum: '1',
      rawScriptText: 'MINO: السلام علیکم پیارے دوستو!\n[Sad] BERRY: کیا آپ سب ٹھیک ہیں؟\n[Excited] BANU: چلو مل کر کھیلتے ہیں!',
      dialogues: [],
      date: Date.now()
    };
    
    setProjects(prev => [newProj, ...prev]);
    setSelectedProjectId(newProj.id);
    triggerToast('نیا پروڈکشن پروجیکٹ تیار کر لیا گیا!');
  };

  // Duplicate project
  const duplicateProject = (proj: Project, e: React.MouseEvent) => {
    e.stopPropagation();
    const dup: Project = {
      ...proj,
      id: 'proj_' + Math.random().toString(36).substring(7),
      name: `${proj.name} (نقل)`,
      date: Date.now()
    };
    setProjects(prev => [dup, ...prev]);
    triggerToast('پروجیکٹ کی نقل تیار ہو گئی!');
  };

  // Delete project
  const deleteProject = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('کیا آپ واقعی یہ پروجیکٹ حذف کرنا چاہتے ہیں؟')) {
      setProjects(prev => prev.filter(p => p.id !== id));
      if (selectedProjectId === id) {
        setSelectedProjectId(null);
      }
      triggerToast('پروجیکٹ کامیابی سے حذف کر دیا گیا۔');
    }
  };

  // Parse Raw Script Text into Structured Dialogue Lines (Automatic Character and Emotion Recognition)
  const handleParseScript = () => {
    if (!scriptText.trim()) {
      triggerToast('برائے مہربانی اسکرپٹ ٹیکسٹ درج کریں۔');
      return;
    }

    const lines = scriptText.split('\n');
    const parsedLines: DialogueLine[] = [];

    lines.forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) return;

      // Regular Expression to match: [Emotion] Character: Text
      // e.g. [Sad] BERRY: السلام علیکم یا MINO: ہیلو!
      const regex = /^(?:\[([a-zA-Z]+)\]\s*)?([a-zA-Z]+)\s*:\s*(.+)$/;
      const match = trimmed.match(regex);

      if (match) {
        const parsedEmotion = match[1] || 'Happy'; // Default to Happy
        const characterNameRaw = match[2];
        const dialogueText = match[3];

        // Find character case-insensitively
        const matchedChar = ZUVRIO_CHARACTERS.find(
          c => c.name.toLowerCase() === characterNameRaw.toLowerCase()
        );

        if (matchedChar) {
          // Emotion validity verification
          const finalEmotion = EMOTIONS_LIST.some(e => e.id.toLowerCase() === parsedEmotion.toLowerCase())
            ? parsedEmotion.charAt(0).toUpperCase() + parsedEmotion.slice(1).toLowerCase()
            : 'Happy';

          parsedLines.push({
            id: 'line_' + Math.random().toString(36).substring(7),
            characterName: matchedChar.name,
            text: dialogueText,
            emotion: finalEmotion,
            speed: 1.0,
            pitch: 0,
            status: 'pending'
          });
        }
      }
    });

    if (parsedLines.length === 0) {
      triggerToast('کوئی بھی جائز کردار (Mino, Banu, Pino, Berry...) نہیں پہچانا جا سکا۔ فارمیٹ چیک کریں۔');
    } else {
      setDialogueLines(parsedLines);
      triggerToast(`${parsedLines.length} ڈائیلاگ لائنیں کامیابی سے پہچانی گئیں!`);
    }
  };

  // Batch generate voices sequentially with backoff retry
  const handleBatchGenerate = async () => {
    if (dialogueLines.length === 0) {
      triggerToast('پہلے اسکرپٹ کو پارس کریں!');
      return;
    }

    setIsBatchGenerating(true);
    setGenerationProgress({ current: 0, total: dialogueLines.length });

    const updatedLines = [...dialogueLines];

    for (let i = 0; i < updatedLines.length; i++) {
      if (updatedLines[i].status === 'success' && updatedLines[i].audioBase64) {
        // Skip already successfully generated lines
        setGenerationProgress(p => ({ ...p, current: i + 1 }));
        continue;
      }

      updatedLines[i].status = 'generating';
      setDialogueLines([...updatedLines]);

      const line = updatedLines[i];
      let success = false;
      let attempt = 0;
      let audioData: any = null;

      // Linear/Exponential Backoff Retry logic up to 2 retries (3 attempts total)
      while (!success && attempt < 3) {
        try {
          if (attempt > 0) {
            // Wait with delay
            await new Promise(r => setTimeout(r, attempt * 800));
          }

          const res = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: line.text,
              voice: line.characterName,
              emotion: line.emotion,
              speed: line.speed,
              pitch: line.pitch
            })
          });

          const data = await res.json();
          if (data.success && data.audio) {
            audioData = data;
            success = true;
          } else {
            throw new Error(data.error || 'TTS error');
          }
        } catch (err: any) {
          attempt++;
          console.warn(`Line ${i + 1} generation attempt ${attempt} failed:`, err);
        }
      }

      if (success && audioData) {
        updatedLines[i].audioBase64 = audioData.audio;
        updatedLines[i].provider = audioData.activeProvider;
        updatedLines[i].fallbackUsed = audioData.fallbackUsed;
        updatedLines[i].warning = audioData.warning;
        updatedLines[i].status = 'success';
      } else {
        updatedLines[i].status = 'error';
        updatedLines[i].errorMsg = 'آواز بنانے کا انجن عارضی طور پر غیر دستیاب ہے۔';
      }

      setDialogueLines([...updatedLines]);
      setGenerationProgress({ current: i + 1, total: updatedLines.length });
    }

    setIsBatchGenerating(false);
    triggerToast('بیچ جنریشن مکمل ہو گئی!');
    
    // Auto save
    setProjects(prev => prev.map(p => {
      if (p.id === selectedProjectId) {
        return { ...p, dialogues: updatedLines, date: Date.now() };
      }
      return p;
    }));
  };

  // Audio DSP Post-Processing Action
  const applyAudioDSP = (lineId: string, dspType: 'trim' | 'normalize' | 'noise' | 'fade') => {
    const line = dialogueLines.find(l => l.id === lineId);
    if (!line || !line.audioBase64) {
      triggerToast('پہلے ڈائیلاگ آڈیو جنریٹ کریں۔');
      return;
    }

    try {
      // Decode base64 to float 32
      const originalSamples = base64ToFloat32Array(line.audioBase64);
      let processedSamples: Float32Array;

      if (dspType === 'normalize') {
        processedSamples = normalizeVolume(originalSamples, 0.96);
        triggerToast('آواز کا والیم کامیابی سے نارملائز ہو گیا!');
      } else if (dspType === 'trim') {
        processedSamples = trimSilence(originalSamples, 0.012);
        triggerToast('فالتو خاموشی کامیابی سے تراش دی گئی!');
      } else if (dspType === 'noise') {
        processedSamples = noiseReduction(originalSamples, 0.006);
        triggerToast('بیک گراؤنڈ شور اور فریکوئنسی ہس کامیابی سے صاف کر دیا گیا!');
      } else if (dspType === 'fade') {
        // Apply both soft Fade In (100ms) and Fade Out (120ms)
        const sampleRate = 24000; // Standard target
        const fadedIn = fadeIn(originalSamples, sampleRate, 100);
        processedSamples = fadeOut(fadedIn, sampleRate, 120);
        triggerToast('آڈیو میں فیڈ ان اور فیڈ آؤٹ لاگو کر دیا گیا!');
      } else {
        return;
      }

      // Convert back to base64 PCM
      const newBase64 = float32ToBase64PCM(processedSamples);

      // Update local array state
      setDialogueLines(prev => prev.map(l => {
        if (l.id === lineId) {
          return { ...l, audioBase64: newBase64 };
        }
        return l;
      }));

      // Trigger autosave in project list
      setProjects(prev => prev.map(p => {
        if (p.id === selectedProjectId) {
          const updatedDialogues = p.dialogues.map(d => {
            if (d.id === lineId) {
              return { ...d, audioBase64: newBase64 };
            }
            return d;
          });
          return { ...p, dialogues: updatedDialogues, date: Date.now() };
        }
        return p;
      }));

    } catch (err) {
      console.error('Audio DSP failed:', err);
      triggerToast('آڈیو پروسیسنگ کے دوران خرابی پیش آئی۔');
    }
  };

  // Export full project as ZIP archive containing all audio files
  const handleExportZip = async () => {
    const successLines = dialogueLines.filter(l => l.audioBase64);
    if (successLines.length === 0) {
      triggerToast('ڈاؤن لوڈ کے لیے کوئی آڈیو موجود نہیں ہے۔');
      return;
    }

    try {
      const zip = new JSZip();
      const folderName = `EP${epNum}_SC${scNum}_Voices`;
      const folder = zip.folder(folderName);

      if (!folder) throw new Error('ZIP folder creation failed');

      successLines.forEach((line, index) => {
        // Pack as WAV format for ultra high production quality
        const blob = pcmToWavBlob(line.audioBase64!, 24000);
        const fileName = `${String(index + 1).padStart(2, '0')}_${line.characterName}_${line.emotion}.wav`;
        folder.file(fileName, blob);
      });

      // Generate zip binary
      const content = await zip.generateAsync({ type: 'blob' });
      
      // Trigger download browser-side
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `zuvrio_${projName.replace(/\s+/g, '_')}_audio_v3.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      triggerToast('کامیابی سے تمام آڈیو فائلز زپ آرکائیو میں زپ ڈاؤن لوڈ ہو گئیں!');
    } catch (err) {
      console.error('ZIP compilation failed:', err);
      triggerToast('زپ آرکائیو بنانے میں ناکامی ہوئی۔');
    }
  };

  // Export full project structured JSON
  const handleExportJson = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(
      JSON.stringify({
        projectName: projName,
        episodeNumber: epNum,
        sceneNumber: scNum,
        rawScriptText: scriptText,
        dialogues: dialogueLines,
        exportedAt: new Date().toISOString()
      }, null, 2)
    );
    const a = document.createElement('a');
    a.setAttribute("href", dataStr);
    a.setAttribute("download", `zuvrio_project_${projName.replace(/\s+/g, '_')}.json`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    triggerToast('پروجیکٹ ڈیٹا فائل کامیابی سے ڈاؤن لوڈ ہو گئی۔');
  };

  // Filter projects by search
  const filteredProjects = projects.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.episodeNum.includes(searchQuery) ||
    p.sceneNum.includes(searchQuery)
  );

  return (
    <div className="bg-white/10 dark:bg-slate-900/35 p-6 rounded-3xl border border-white/25 dark:border-slate-800/30 backdrop-blur-2xl shadow-2xl space-y-6">
      
      {/* Upper header section */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <span className="text-[10px] uppercase tracking-widest text-yellow-400 font-black">ZUVRIO PRO STUDIO</span>
          <h2 className="font-extrabold text-xl text-white flex items-center gap-2">
            <Mic className="w-5 h-5 text-yellow-400 animate-pulse" />
            اردو ڈرامہ و اسکرپٹ پروڈکشن اسٹوڈیو
          </h2>
        </div>
        
        {/* Toggle script projects view */}
        <div className="flex gap-2">
          {selectedProjectId && (
            <button
              onClick={() => setSelectedProjectId(null)}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-slate-300 border border-white/15 transition-all cursor-pointer"
            >
              پروجیکٹ لسٹ کی طرف واپس جائیں
            </button>
          )}
          <button
            onClick={createNewProject}
            className="px-4 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-yellow-400 to-orange-500 text-slate-950 flex items-center gap-1.5 shadow-md shadow-orange-500/10 hover:brightness-110 active:scale-95 transition-all cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" />
            نیا پروجیکٹ بنائیں
          </button>
        </div>
      </div>

      {!selectedProjectId ? (
        /* PROJECTS LIST / SCRIPT LIBRARY DASHBOARD VIEW */
        <div className="space-y-4">
          <div className="flex items-center gap-3 bg-black/25 rounded-2xl border border-white/10 px-4 py-2.5">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="پروجیکٹ یا اسکرپٹ تلاش کریں..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent text-white border-none outline-none text-sm w-full"
            />
          </div>

          {filteredProjects.length === 0 ? (
            <div className="text-center py-16 border-2 border-dashed border-white/10 rounded-3xl">
              <FileText className="w-12 h-12 text-slate-500 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-400">کوئی پروجیکٹ نہیں ملا۔ چلو پہلا پروجیکٹ تیار کرتے ہیں!</p>
              <button
                onClick={createNewProject}
                className="mt-4 px-5 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/10 transition-colors cursor-pointer"
              >
                پہلا پروجیکٹ تخلیق کریں
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredProjects.map((proj) => (
                <div
                  key={proj.id}
                  onClick={() => setSelectedProjectId(proj.id)}
                  className="p-5 rounded-2xl bg-white/5 border border-white/10 hover:border-white/25 hover:bg-white/10 transition-all cursor-pointer group relative flex flex-col justify-between h-40"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-black text-yellow-400 bg-yellow-500/10 px-2 py-0.5 rounded-md">
                        ایپیسوڈ {proj.episodeNum} • سین {proj.sceneNum}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {new Date(proj.date).toLocaleDateString('ur-PK')}
                      </span>
                    </div>
                    <h3 className="font-extrabold text-sm text-white group-hover:text-yellow-400 transition-colors">
                      {proj.name}
                    </h3>
                    <p className="text-xs text-slate-400 line-clamp-2 mt-1 font-medium">
                      {proj.rawScriptText || 'خالی اسکرپٹ...'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/5 pt-2.5 mt-2.5">
                    <span className="text-[10px] text-slate-300 font-bold">
                      {proj.dialogues?.length || 0} آڈیو مکالمے
                    </span>
                    
                    <div className="flex items-center gap-1.5 opacity-90 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => duplicateProject(proj, e)}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 transition-colors"
                        title="ڈوپلی کیٹ کریں"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => deleteProject(proj.id, e)}
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 transition-colors"
                        title="حذف کریں"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* ACTIVE WORKSPACE EDITOR VIEW */
        <div className="space-y-6">
          {/* Metadata Inputs row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-white/5 p-4 rounded-2xl border border-white/10">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400 font-bold block">پروجیکٹ کا نام:</label>
              <input
                type="text"
                value={projName}
                onChange={(e) => setProjName(e.target.value)}
                className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-yellow-400"
                placeholder="مثال: کارٹون قسط نمبر 3"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400 font-bold block">قسط نمبر (Episode):</label>
              <input
                type="text"
                value={epNum}
                onChange={(e) => setEpNum(e.target.value)}
                className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-yellow-400 text-center"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-400 font-bold block">منظر نمبر (Scene):</label>
              <input
                type="text"
                value={scNum}
                onChange={(e) => setScNum(e.target.value)}
                className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-yellow-400 text-center"
              />
            </div>
          </div>

          {/* Script paste and parser area */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-3">
              <div className="flex justify-between items-center">
                <label className="text-xs font-black text-white flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-yellow-400" />
                  اسکرپٹ کا ڈرافٹ پیسٹ کریں:
                </label>
                <span className="text-[10px] text-slate-400">فارمیٹ: <code>[Emotion] CHARACTER: Text</code></span>
              </div>
              <textarea
                dir="rtl"
                rows={11}
                value={scriptText}
                onChange={(e) => setScriptText(e.target.value)}
                className="w-full text-right p-4 rounded-2xl bg-black/45 border border-white/10 text-white font-medium text-sm leading-relaxed focus:ring-1 focus:ring-yellow-400 outline-none resize-none custom-scrollbar"
                placeholder="مثال:\nMINO: السلام علیکم پیارے دوستو!\n[Sad] BERRY: کیا آپ سب خیریت سے ہیں؟\n[Excited] BANU: چلو مل کر کھیلتے ہیں!"
              />
              <div className="flex gap-2">
                <button
                  onClick={handleParseScript}
                  className="flex-1 py-2.5 px-4 rounded-xl text-xs font-extrabold bg-white/10 hover:bg-white/15 border border-white/15 text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4 text-yellow-300" />
                  اسکرپٹ پارس اور پہچان کریں
                </button>
                <button
                  onClick={saveCurrentProject}
                  className="px-4 py-2.5 rounded-xl text-xs font-black bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 hover:text-white flex items-center justify-center gap-1 transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4 text-emerald-400" />
                  محفوظ کریں
                </button>
              </div>
            </div>

            {/* Generated results and interactive audio table */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex justify-between items-center">
                <h3 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-1">
                  <Sparkles className="w-4 h-4 text-yellow-400" />
                  پارس شدہ لائنیں اور بیچ کنٹرولز
                </h3>

                <div className="flex gap-2">
                  <button
                    onClick={handleExportZip}
                    disabled={dialogueLines.filter(l => l.audioBase64).length === 0}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-30"
                    title="زپ آرکائیو آرڈر کریں"
                  >
                    <FileArchive className="w-4 h-4 text-amber-400" />
                    زپ ڈاؤن لوڈ (WAV)
                  </button>
                  <button
                    onClick={handleExportJson}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                    title="پروجیکٹ بیک اپ فائل"
                  >
                    <Download className="w-4 h-4 text-sky-400" />
                    ڈیٹا ایکسپورٹ
                  </button>
                </div>
              </div>

              {/* Live Progress Bar for Batch Operations */}
              {isBatchGenerating && (
                <div className="bg-white/5 border border-white/10 p-4 rounded-2xl space-y-2 animate-pulse">
                  <div className="flex justify-between items-center text-xs text-white">
                    <span className="font-bold flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-yellow-400" />
                      مکالمے ترتیب وار بن رہے ہیں...
                    </span>
                    <span className="font-bold font-mono">
                      {generationProgress.current} / {generationProgress.total} ({Math.round((generationProgress.current / generationProgress.total) * 100)}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div 
                      className="bg-gradient-to-r from-yellow-400 to-orange-500 h-full transition-all duration-300"
                      style={{ width: `${(generationProgress.current / generationProgress.total) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Interactive Lines List */}
              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1.5 custom-scrollbar">
                {dialogueLines.length === 0 ? (
                  <div className="text-center py-16 border border-dashed border-white/10 rounded-2xl bg-black/10">
                    <p className="text-xs text-slate-400">کوئی پارس شدہ لائنیں موجود نہیں ہیں۔ اسکرپٹ لکھ کر پارس کریں۔</p>
                  </div>
                ) : (
                  dialogueLines.map((line, idx) => {
                    const charObj = ZUVRIO_CHARACTERS.find(c => c.name === line.characterName);
                    const isSuccess = line.status === 'success';
                    const isGenerating = line.status === 'generating';
                    const isError = line.status === 'error';
                    
                    return (
                      <div 
                        key={line.id} 
                        className={`p-3.5 rounded-2xl border transition-all ${
                          isSuccess 
                            ? 'bg-emerald-950/20 border-emerald-500/20' 
                            : isError 
                            ? 'bg-rose-950/20 border-rose-500/20' 
                            : 'bg-white/5 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 flex-wrap">
                          {/* Character Indicator */}
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono text-slate-400">#{idx + 1}</span>
                            <span className={`px-2.5 py-0.5 rounded-lg text-xs font-black bg-gradient-to-br ${charObj?.gradientClass || 'from-slate-400 to-slate-500 text-white'}`}>
                              {line.characterName}
                            </span>
                            <span className="text-[10px] bg-white/10 text-slate-300 px-2 py-0.5 rounded font-bold flex items-center gap-1">
                              <Smile className="w-3 h-3 text-yellow-400" />
                              {line.emotion}
                            </span>
                          </div>

                          {/* Generation Status Indicators */}
                          <div className="flex items-center gap-2">
                            {isSuccess && (
                              <span className="text-[10px] text-emerald-400 font-extrabold flex items-center gap-1">
                                <CheckCircle className="w-3 h-3" />
                                تیار
                              </span>
                            )}
                            {isGenerating && (
                              <span className="text-[10px] text-yellow-400 font-extrabold flex items-center gap-1">
                                <Loader2 className="w-3 h-3 animate-spin" />
                                تیار ہو رہا ہے...
                              </span>
                            )}
                            {isError && (
                              <span className="text-[10px] text-rose-400 font-extrabold flex items-center gap-1" title={line.errorMsg}>
                                <AlertCircle className="w-3 h-3" />
                                فیل
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Speech Text Content */}
                        <p dir="rtl" className="text-right text-white font-medium text-sm my-2.5 leading-relaxed">
                          {line.text}
                        </p>

                        {/* Interactive audio actions & advanced DSP panel */}
                        {isSuccess && line.audioBase64 && (
                          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-2.5 mt-2 text-xs">
                            {/* Audio Playback control */}
                            <div className="flex items-center gap-2">
                              {currentlyPlayingId === line.id ? (
                                <button
                                  onClick={stopAudio}
                                  className="p-1.5 rounded-lg bg-rose-500 text-white hover:bg-rose-600 transition-colors"
                                >
                                  <Square className="w-3.5 h-3.5 fill-white" />
                                </button>
                              ) : (
                                <button
                                  onClick={() => playAudio(line.audioBase64!, line.id)}
                                  className="p-1.5 rounded-lg bg-emerald-500 text-white hover:bg-emerald-600 transition-colors flex items-center gap-1 font-bold text-[10px]"
                                >
                                  <Play className="w-3 h-3 fill-white" />
                                  سنیں
                                </button>
                              )}

                              {/* Telemetry metadata */}
                              {line.provider && (
                                <span className="text-[9px] bg-yellow-400 text-slate-900 font-bold px-2 py-0.5 rounded-md">
                                  {line.provider}
                                </span>
                              )}
                              {line.fallbackUsed && (
                                <span className="text-[9px] bg-amber-500 text-white font-bold px-2 py-0.5 rounded-md animate-pulse">
                                  بیک اپ انجن
                                </span>
                              )}
                            </div>

                            {/* Advanced audio processing DSP buttons */}
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[9px] text-slate-400 font-bold uppercase mr-1">آڈیو فلٹرز:</span>
                              <button
                                onClick={() => applyAudioDSP(line.id, 'trim')}
                                className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors flex items-center gap-1 text-[10px] border border-white/5"
                                title="خاموشی ختم کریں"
                              >
                                <Scissors className="w-3 h-3 text-amber-400" />
                                سائلنس کٹ
                              </button>
                              <button
                                onClick={() => applyAudioDSP(line.id, 'normalize')}
                                className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors flex items-center gap-1 text-[10px] border border-white/5"
                                title="آواز برابر کریں"
                              >
                                <TrendingUp className="w-3 h-3 text-sky-400" />
                                نارملائز
                              </button>
                              <button
                                onClick={() => applyAudioDSP(line.id, 'noise')}
                                className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors flex items-center gap-1 text-[10px] border border-white/5"
                                title="شور مٹائیں"
                              >
                                <VolumeX className="w-3.5 h-3.5 text-purple-400" />
                                نائس فلٹر
                              </button>
                              <button
                                onClick={() => applyAudioDSP(line.id, 'fade')}
                                className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors flex items-center gap-1 text-[10px] border border-white/5"
                                title="فیڈ ان / فیڈ آؤٹ لاگو کریں"
                              >
                                <SlidersHorizontal className="w-3 h-3 text-pink-400" />
                                فیڈ ان/آؤٹ
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Master trigger buttons */}
              {dialogueLines.length > 0 && (
                <div className="pt-2">
                  <button
                    disabled={isBatchGenerating}
                    onClick={handleBatchGenerate}
                    className="w-full py-3.5 px-6 rounded-2xl font-black text-sm text-slate-950 bg-gradient-to-r from-yellow-400 via-amber-400 to-orange-500 hover:brightness-110 active:scale-[0.99] transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isBatchGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>تمام لائنوں کی آڈیو لائیو تیار ہو رہی ہے...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 fill-slate-950" />
                        <span>بیچ آواز جنریشن شروع کریں (BATCH GENERATION)</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
