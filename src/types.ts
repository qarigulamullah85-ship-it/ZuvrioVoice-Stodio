export interface ZuvrioCharacter {
  id: string;
  name: string;
  age: number;
  gender: 'Boy' | 'Girl';
  personality: string;
  voiceDescription: string;
  avatarIcon: string; // Name of Lucide icon
  colorClass: string; // Tailwind color class for borders/text
  gradientClass: string; // Tailwind gradient for backgrounds
  borderClass: string;
}

export interface TTSEntry {
  id: string;
  text: string;
  voice: string;
  emotion: string;
  speed: number;
  pitch: number;
  audioBase64: string;
  timestamp: number;
  provider?: string;
  fallbackUsed?: boolean;
  warning?: string;
}

export interface DialogueLine {
  id: string;
  characterName: string; // e.g. "Mino", "Berry", etc.
  text: string; // Urdu line
  emotion: string; // e.g. "Happy", "Sad", etc.
  speed: number;
  pitch: number;
  audioBase64?: string;
  provider?: string;
  fallbackUsed?: boolean;
  warning?: string;
  status: 'pending' | 'generating' | 'success' | 'error';
  errorMsg?: string;
}

export interface Project {
  id: string;
  name: string;
  episodeNum: string;
  sceneNum: string;
  rawScriptText: string;
  dialogues: DialogueLine[];
  date: number;
}
