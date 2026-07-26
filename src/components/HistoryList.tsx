import React from 'react';
import { TTSEntry } from '../types';
import { Play, Square, Download, Trash2, Clock, Volume2, Sparkles } from 'lucide-react';
import { getCharacterIcon } from './CharacterCard';
import { ZUVRIO_CHARACTERS } from '../data/characters';

interface HistoryListProps {
  entries: TTSEntry[];
  onPlay: (entry: TTSEntry) => void;
  onStop: () => void;
  currentlyPlayingId: string | null;
  onDownload: (entry: TTSEntry, format: 'wav' | 'mp3') => void;
  onDelete: (id: string) => void;
  onClear: () => void;
}

export function HistoryList({
  entries,
  onPlay,
  onStop,
  currentlyPlayingId,
  onDownload,
  onDelete,
  onClear,
}: HistoryListProps) {
  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center bg-white/10 dark:bg-slate-900/20 rounded-3xl border border-white/10 backdrop-blur-md">
        <div className="p-4 rounded-2xl bg-white/20 dark:bg-amber-950/40 text-yellow-300 mb-4 animate-bounce">
          <Volume2 className="w-8 h-8" />
        </div>
        <h4 className="font-bold text-white dark:text-slate-200">کوئی آواز ریکارڈ نہیں ہے</h4>
        <p className="text-xs text-white/70 dark:text-slate-400 mt-2 max-w-xs">
          اردو تحریر درج کریں اور اپنے من پسند زووریو کردار کی آواز میں سننے کے لیے بٹن دبائیں۔
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-lg text-white dark:text-slate-100 tracking-tight flex items-center gap-2">
          <Clock className="w-5 h-5 text-yellow-300" />
          <span>حالیہ آڈیو ہسٹری ({entries.length})</span>
        </h3>
        <button
          onClick={onClear}
          className="text-xs font-semibold text-rose-300 hover:text-rose-100 hover:bg-white/10 dark:hover:bg-rose-950/20 px-3 py-1.5 rounded-full transition-colors cursor-pointer"
        >
          تمام حذف کریں
        </button>
      </div>

      <div className="space-y-3 max-h-[480px] overflow-y-auto pr-2 custom-scrollbar">
        {entries.map((entry) => {
          const character = ZUVRIO_CHARACTERS.find((c) => c.name === entry.voice);
          const CharacterIcon = character ? getCharacterIcon(character.avatarIcon) : Clock;
          const isPlaying = currentlyPlayingId === entry.id;
          const timeString = new Date(entry.timestamp).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          });

          return (
            <div
              key={entry.id}
              className={`p-4 rounded-2xl border transition-all duration-300 backdrop-blur-md flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                isPlaying
                  ? 'bg-white/40 dark:bg-amber-950/20 border-yellow-400'
                  : 'bg-white/10 dark:bg-slate-900/50 border-white/10 dark:border-slate-800/50 hover:bg-white/20 dark:hover:bg-slate-900/75'
              }`}
            >
              <div className="flex items-start gap-3 flex-1 min-w-0">
                {/* Character Thumbnail */}
                <div
                  className={`flex-shrink-0 p-2.5 rounded-xl bg-gradient-to-br ${
                    character?.gradientClass || 'from-amber-400 to-orange-500'
                  } shadow-md`}
                >
                  <CharacterIcon className="w-5 h-5 text-white" />
                </div>

                {/* Entry Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-white dark:text-slate-100">
                      {entry.voice}
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/25 dark:bg-slate-800 text-white dark:text-slate-300">
                      {entry.emotion}
                    </span>
                    {entry.provider && (
                      <span className="text-[9px] font-bold px-2.5 py-0.5 rounded-full bg-yellow-400 text-slate-900 flex items-center gap-1 shadow-sm">
                        <Sparkles className="w-2.5 h-2.5" />
                        {entry.provider}
                      </span>
                    )}
                    {entry.fallbackUsed && (
                      <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500 text-white animate-pulse" title="Primary engine failed, successfully fell back to a secondary engine.">
                        بیک اپ فال بیک (Backup)
                      </span>
                    )}
                    <span className="text-[10px] text-white/60 dark:text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {timeString}
                    </span>
                  </div>

                  {/* Urdu Text */}
                  <p
                    dir="rtl"
                    className="text-right font-medium text-white dark:text-slate-200 text-base leading-relaxed mt-2"
                  >
                    {entry.text}
                  </p>
                  
                  {/* Speed/Pitch metadata indicators */}
                  <div className="flex gap-3 mt-1.5 text-[10px] text-white/60 dark:text-slate-500">
                    <span>اسپیڈ: {entry.speed}x</span>
                    <span>پچ: {entry.pitch}</span>
                    {entry.warning && (
                      <span className="text-amber-300 font-bold ml-auto">{entry.warning}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 border-t border-white/10 dark:border-slate-800 md:border-t-0 pt-3 md:pt-0">
                {/* Play/Stop */}
                {isPlaying ? (
                  <button
                    onClick={onStop}
                    className="p-2.5 rounded-full bg-rose-500 hover:bg-rose-600 text-white shadow-md transition-colors cursor-pointer"
                    title="Stop Audio"
                  >
                    <Square className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    onClick={() => onPlay(entry)}
                    className="p-2.5 rounded-full bg-yellow-400 hover:bg-yellow-500 text-slate-900 shadow-md transition-colors cursor-pointer"
                    title="Play Audio"
                  >
                    <Play className="w-4 h-4 fill-slate-900" />
                  </button>
                )}

                {/* Download WAV */}
                <button
                  onClick={() => onDownload(entry, 'wav')}
                  className="px-3 py-2 rounded-xl text-xs font-semibold bg-white/20 dark:bg-slate-800 text-white dark:text-slate-200 border border-white/20 dark:border-slate-700/60 hover:bg-white/30 dark:hover:bg-slate-700 transition-colors flex items-center gap-1 cursor-pointer"
                  title="Download studio WAV format"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>WAV</span>
                </button>

                {/* Download MP3 */}
                <button
                  onClick={() => onDownload(entry, 'mp3')}
                  className="px-3 py-2 rounded-xl text-xs font-semibold bg-white/20 dark:bg-slate-800 text-white dark:text-slate-200 border border-white/20 dark:border-slate-700/60 hover:bg-white/30 dark:hover:bg-slate-700 transition-colors flex items-center gap-1 cursor-pointer"
                  title="Download compressed MP3 format"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>MP3</span>
                </button>

                {/* Delete Entry */}
                <button
                  onClick={() => onDelete(entry.id)}
                  className="p-2.5 rounded-xl hover:bg-rose-500/10 text-rose-300 hover:text-rose-100 transition-colors cursor-pointer"
                  title="Delete Recording"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
