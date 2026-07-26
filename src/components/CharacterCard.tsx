import React from 'react';
import { ZuvrioCharacter } from '../types';
import { Smile, Sparkles, Wand2, Heart, Laugh, Trophy, Shield, HelpCircle, User } from 'lucide-react';

interface CharacterCardProps {
  key?: string;
  character: ZuvrioCharacter;
  isSelected: boolean;
  onSelect: () => void;
}

export function getCharacterIcon(iconName: string) {
  switch (iconName) {
    case 'Smile': return Smile;
    case 'Sparkles': return Sparkles;
    case 'Wand2': return Wand2;
    case 'Heart': return Heart;
    case 'Laugh': return Laugh;
    case 'Trophy': return Trophy;
    case 'Shield': return Shield;
    default: return HelpCircle;
  }
}

export function CharacterCard({ character, isSelected, onSelect }: CharacterCardProps) {
  const IconComponent = getCharacterIcon(character.avatarIcon);

  return (
    <button
      onClick={onSelect}
      className={`relative w-full text-left p-5 rounded-3xl transition-all duration-300 transform outline-none border ${
        isSelected
          ? 'bg-white/40 dark:bg-slate-800/85 shadow-2xl scale-[1.02] border-yellow-400 dark:border-amber-500 ring-2 ring-yellow-400/50'
          : 'bg-white/10 dark:bg-slate-900/40 hover:bg-white/20 dark:hover:bg-slate-900/60 shadow-md border-white/20 dark:border-slate-800/50'
      } backdrop-blur-md group cursor-pointer`}
    >
      {/* Decorative accent background matching character color */}
      <div
        className={`absolute top-0 right-0 w-24 h-24 rounded-bl-full opacity-10 transition-all duration-300 group-hover:scale-110 bg-gradient-to-tr ${character.gradientClass}`}
      />

      <div className="flex items-start gap-4">
        {/* Character Icon Avatar */}
        <div
          className={`flex items-center justify-center p-3.5 rounded-2xl bg-gradient-to-br ${character.gradientClass} shadow-lg transition-transform duration-300 group-hover:rotate-6`}
        >
          <IconComponent className="w-6 h-6" />
        </div>

        {/* Profile Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-lg text-white dark:text-slate-100 tracking-tight flex items-center gap-1.5">
              {character.name}
              <span className={`text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full ${
                character.gender === 'Boy' 
                  ? 'bg-blue-100 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400' 
                  : 'bg-pink-100 text-pink-600 dark:bg-pink-950/40 dark:text-pink-400'
              }`}>
                {character.gender}
              </span>
            </h3>
            <span className="text-xs font-semibold text-white/80 dark:text-slate-400">
              عمر: {character.age} سال
            </span>
          </div>

          <p className="text-xs font-semibold text-white/95 dark:text-slate-300 mt-1 line-clamp-1">
            {character.personality}
          </p>

          <p className="text-[11px] text-white/75 dark:text-slate-400 mt-2 italic leading-relaxed">
            {character.voiceDescription}
          </p>
        </div>
      </div>
    </button>
  );
}
