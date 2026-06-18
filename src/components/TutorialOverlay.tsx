/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { detectChord } from "../utils/chordDetector";
import { TUTORIAL_SONGS, TutorialSong } from "../utils/tutorialData";
import { Sparkles, Play, Square, Award, Music, Compass } from "lucide-react";

interface TutorialOverlayProps {
  activeMidiNotes: Set<number>; // merged colliding + physical notes
  onLoadTutorialDemo: (song: TutorialSong) => void;
  onStopTutorialDemo: () => void;
  activeDemoId: string | null;
  isPlaying: boolean;
  playbackTime: number;
}

export default function TutorialOverlay({
  activeMidiNotes,
  onLoadTutorialDemo,
  onStopTutorialDemo,
  activeDemoId,
  isPlaying,
  playbackTime,
}: TutorialOverlayProps) {
  const [selectedSongId, setSelectedSongId] = useState<string>("thaensudare");
  const [detectedChord, setDetectedChord] = useState<any>(null);

  const selectedSong = TUTORIAL_SONGS.find((s) => s.id === selectedSongId) || TUTORIAL_SONGS[0];

  // Run Chord Detection on active midi keys
  useEffect(() => {
    const list = Array.from(activeMidiNotes);
    const chord = detectChord(list);
    if (chord) {
      setDetectedChord(chord);
    } else {
      // Clear chord after a tiny delay so it doesn't flicker instantly on note transition
      const timer = setTimeout(() => {
        if (activeMidiNotes.size === 0) {
          setDetectedChord(null);
        }
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [activeMidiNotes]);

  // Determine current active melody phrase based on playback time
  // Each phrase represents roughly a 4 seconds step in the 16 seconds loop
  const totalDuration = 16; 
  const phraseIndex = Math.min(
    selectedSong.melodyPhrases.length - 1,
    Math.max(0, Math.floor((playbackTime % totalDuration) / 4))
  );
  const activePhrase = selectedSong.melodyPhrases[phraseIndex] || selectedSong.melodyPhrases[0];

  const handleSelectSong = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextId = e.target.value;
    setSelectedSongId(nextId);
    onStopTutorialDemo();
  };

  const isCurrentDemoPlaying = activeDemoId === selectedSongId && isPlaying;

  return (
    <>
      {/* 1. TOP-LEFT CONTROL PANE & SONG CHORD ROADMAP */}
      <div
        className="absolute top-4 left-4 z-30 flex flex-col gap-2 max-w-[280px]"
        id="tutorial-selector-pane"
      >
        <div className="bg-zinc-950/80 border border-zinc-800/80 backdrop-blur rounded-xl p-3 flex flex-col gap-2.5 shadow-2xl">
          {/* Header Title selection */}
          <div className="flex items-center gap-1.5 border-b border-zinc-900 pb-2">
            <Compass className="w-4 h-4 text-fuchsia-400 animate-pulse" />
            <span className="text-2xs font-mono font-bold uppercase tracking-wider text-fuchsia-300">
              Interactive Tutorial
            </span>
          </div>

          {/* Song selector dropdown */}
          <div className="flex flex-col gap-1">
            <label className="text-[10px] text-zinc-500 font-mono uppercase font-bold">Select Guide</label>
            <select
              value={selectedSongId}
              onChange={handleSelectSong}
              className="bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-xs text-white focus:outline-none focus:border-fuchsia-600 font-sans cursor-pointer"
            >
              {TUTORIAL_SONGS.map((song) => (
                <option key={song.id} value={song.id}>
                  {song.title} ({song.artist})
                </option>
              ))}
            </select>
          </div>

          {/* Song Metadata */}
          <div className="flex flex-wrap gap-1.5 text-3xs font-mono text-zinc-400 uppercase mt-0.5">
            <span className="bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800/60">
              Tempo: {selectedSong.bpm} BPM
            </span>
            <span className="bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800/60">
              Key: {selectedSong.keySignature}
            </span>
          </div>

          {/* Load / Play Tutorial Demo Button */}
          {isCurrentDemoPlaying ? (
            <button
              onClick={onStopTutorialDemo}
              className="w-full flex items-center justify-center gap-2 bg-red-950/45 text-red-400 hover:bg-red-900/30 border border-red-500/30 font-sans font-bold text-xs py-2 rounded-lg transition-all active:scale-95"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Stop Practice Demo</span>
            </button>
          ) : (
            <button
              onClick={() => onLoadTutorialDemo(selectedSong)}
              className="w-full flex items-center justify-center gap-2 bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-sans font-semibold text-xs py-2 rounded-lg transition-all active:scale-95 shadow-md shadow-fuchsia-950/40"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play Practice Demo</span>
            </button>
          )}
        </div>

        {/* 2. CHORD ROADMAP INDEX PILLS */}
        <div className="bg-zinc-950/60 border border-zinc-900 backdrop-blur rounded-lg p-2.5 flex flex-col gap-1 shadow-xl">
          <span className="text-[9px] text-zinc-500 font-mono uppercase font-bold tracking-wider">
            Chord Progression Sequence:
          </span>
          <div className="flex flex-wrap gap-1 mt-1">
            {selectedSong.chordProgression.map((chord, index) => {
              const isActive = detectedChord && detectedChord.name.toLowerCase() === chord.toLowerCase();
              return (
                <span
                  key={`${chord}-${index}`}
                  className={`text-2xs font-semibold px-2 py-0.5 rounded-full border transition-all ${
                    isActive
                      ? "bg-fuchsia-950/80 text-fuchsia-300 border-fuchsia-500 shadow-md shadow-fuchsia-500/20 scale-105"
                      : "bg-zinc-900/80 text-zinc-400 border-zinc-900"
                  }`}
                >
                  {chord}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. DYNAMIC CHORD DETECTOR HUD (Middle Upper Right) */}
      <div
        className="absolute top-4 right-16 md:right-24 z-30 flex flex-col items-center text-center animate-fade-in"
        id="chord-detector-hud"
      >
        <div className="bg-zinc-950/85 border border-zinc-800/80 backdrop-blur rounded-2xl min-w-[130px] px-4 py-3 flex flex-col items-center justify-center gap-1 shadow-2xl">
          <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider font-bold">
            Chord
          </span>
          <div className="text-xl md:text-3xl font-light text-white tracking-wide flex items-center gap-1 min-h-[36px]">
            {detectedChord ? (
              <span className="text-fuchsia-400 font-medium font-sans filter drop-shadow-[0_0_6px_rgba(217,70,239,0.3)] animate-pulse">
                {detectedChord.name}
              </span>
            ) : (
              <span className="text-zinc-600 font-mono text-sm leading-none">-</span>
            )}
          </div>
          
          {/* Chord Spill notes */}
          {detectedChord && detectedChord.notes.length > 0 && (
            <div className="flex items-center gap-1 mt-1 animate-bounce">
              {detectedChord.notes.map((noteName: string) => (
                <span
                  key={noteName}
                  className="bg-zinc-900 border border-zinc-800/60 rounded text-[9px] font-mono font-medium px-1 text-zinc-400"
                >
                  {noteName}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 4. ROLLING MELODY CHEAT SHEET CARDS (Bottom Right Overlay) */}
      <div
        className="absolute bottom-4 right-4 z-30 max-w-[280px] md:max-w-[340px]"
        id="melody-scrolling-overlay"
      >
        <div className="bg-black/90 border border-zinc-800/80 backdrop-blur rounded-xl p-3 flex flex-col gap-1.5 shadow-2xl">
          <div className="flex items-center justify-between">
            <span className="bg-zinc-900 text-fuchsia-400 font-mono px-2 py-0.5 rounded text-[9px] uppercase tracking-wider font-semibold border border-fuchsia-500/10">
              {activePhrase.label}
            </span>
            <span className="text-[9px] text-zinc-500 font-mono uppercase">
              Melody Guide
            </span>
          </div>

          <p className="text-fuchsia-100 text-sm md:text-base font-mono font-bold bg-zinc-950 px-3 py-2 rounded-lg border border-zinc-900 tracking-wide text-center uppercase min-h-[40px] flex justify-center items-center">
            {activePhrase.notation}
          </p>

          <span className="text-[9px] text-zinc-650 font-sans text-center block mt-0.5 text-zinc-500">
            Play along on your keys or press Demo to listen
          </span>
        </div>
      </div>
    </>
  );
}
