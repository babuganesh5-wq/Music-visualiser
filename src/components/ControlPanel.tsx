/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import {
  Settings,
  Piano,
  Music,
  FolderOpen,
  Volume2,
  ListRestart,
  Disc,
  X,
  Gauge,
  Sparkles,
  MousePointer,
  CircleDot,
  Sliders,
  Loader2,
  Radio
} from "lucide-react";
import { ColorTheme, InputMode, SheetMusicMode } from "../types";
import { InstrumentType } from "../hooks/useAudioEngine";
import MidiFileUploader from "./MidiFileUploader";

interface ControlPanelProps {
  inputMode: InputMode;
  setInputMode: (mode: InputMode) => void;
  bpm: number;
  setBpm: (bpm: number) => void;
  metronomeEnabled: boolean;
  setMetronomeEnabled: (enabled: boolean) => void;
  showNoteLabels: boolean;
  setShowNoteLabels: (show: boolean) => void;
  showSargamLabels: boolean;
  setShowSargamLabels: (show: boolean) => void;
  rootNoteMidi: number;
  setRootNoteMidi: (root: number) => void;
  theme: ColorTheme;
  setTheme: (theme: ColorTheme) => void;
  sheetMusicMode: SheetMusicMode;
  setSheetMusicMode: (mode: SheetMusicMode) => void;
  volume: number;
  setVolume: (vol: number) => void;
  sustainActive: boolean;
  toggleSustain: () => void;
  midiDeviceName: string | null;
  midiToast: string | null;
  // File Uploader Props
  onMidiFileLoaded: (arrayBuffer: ArrayBuffer, name: string) => void;
  isMidiParsing: boolean;
  // Playback Control Props
  isPlaying: boolean;
  togglePlay: () => void;
  stopPlayback: () => void;
  playbackTime: number;
  fileDuration: number;
  playbackSpeed: number;
  setPlaybackSpeed: (speed: number) => void;
  seekToTime: (time: number) => void;
  // Record Trigger Props
  isRecording: boolean;
  toggleRecording: () => void;
  exportRecording: () => void;
  hasRecordings: boolean;

  // New High-Fidelity Audio Controls
  instrument: InstrumentType;
  setInstrument: (inst: InstrumentType) => void;
  instrumentLoading: boolean;

  reverbEnabled: boolean;
  setReverbEnabled: (b: boolean) => void;
  reverbDecay: number;
  setReverbDecay: (n: number) => void;
  reverbWet: number;
  setReverbWet: (n: number) => void;

  tremoloEnabled: boolean;
  setTremoloEnabled: (b: boolean) => void;
  tremoloFreq: number;
  setTremoloFreq: (n: number) => void;
  tremoloDepth: number;
  setTremoloDepth: (n: number) => void;
}

const ROOT_NOTES = [
  { label: "C", val: 60 },
  { label: "C# / Db", val: 61 },
  { label: "D", val: 62 },
  { label: "D# / Eb", val: 63 },
  { label: "E", val: 64 },
  { label: "F", val: 65 },
  { label: "F# / Gb", val: 66 },
  { label: "G", val: 67 },
  { label: "G# / Ab", val: 68 },
  { label: "A", val: 69 },
  { label: "A# / Bb", val: 70 },
  { label: "B", val: 71 },
];

export default function ControlPanel({
  inputMode,
  setInputMode,
  bpm,
  setBpm,
  metronomeEnabled,
  setMetronomeEnabled,
  showNoteLabels,
  setShowNoteLabels,
  showSargamLabels,
  setShowSargamLabels,
  rootNoteMidi,
  setRootNoteMidi,
  theme,
  setTheme,
  sheetMusicMode,
  setSheetMusicMode,
  volume,
  setVolume,
  sustainActive,
  toggleSustain,
  midiDeviceName,
  midiToast,
  onMidiFileLoaded,
  isMidiParsing,
  isPlaying,
  togglePlay,
  stopPlayback,
  playbackTime,
  fileDuration,
  playbackSpeed,
  setPlaybackSpeed,
  seekToTime,
  isRecording,
  toggleRecording,
  exportRecording,
  hasRecordings,

  instrument,
  setInstrument,
  instrumentLoading,
  reverbEnabled,
  setReverbEnabled,
  reverbDecay,
  setReverbDecay,
  reverbWet,
  setReverbWet,
  tremoloEnabled,
  setTremoloEnabled,
  tremoloFreq,
  setTremoloFreq,
  tremoloDepth,
  setTremoloDepth,
}: ControlPanelProps) {
  const [isOpen, setIsOpen] = useState(false);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  return (
    <div className="absolute top-4 right-4 z-50 flex flex-col items-end" id="control-panel-wrapper">
      {/* Settings toggle button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-10 h-10 flex items-center justify-center rounded-full bg-zinc-900 border border-zinc-800 text-white hover:bg-zinc-800 active:scale-95 transition-all shadow-lg"
        id="control-panel-toggle-btn"
        title="Open Configuration Panel"
      >
        {isOpen ? <X className="w-5 h-5 text-fuchsia-400" /> : <Settings className="w-5 h-5 text-fuchsia-400 rotate-0 hover:rotate-45 transition-transform duration-300" />}
      </button>

      {/* Floating Panel Box */}
      {isOpen && (
        <div
          className="mt-2 w-[340px] max-h-[82vh] overflow-y-auto bg-zinc-950/95 border border-zinc-800 rounded-xl p-4 md:p-5 flex flex-col gap-4 text-white shadow-2xl backdrop-blur-md"
          id="control-panel-container"
        >
          {/* Section: Input Mode selection */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider font-bold">Input Mode</span>
            <div className="grid grid-cols-3 gap-1 bg-zinc-900 p-0.5 rounded-lg border border-zinc-800">
              <button
                onClick={() => setInputMode("keys")}
                className={`flex items-center justify-center gap-1 py-1.5 text-xs font-medium rounded-md transition-all ${
                  inputMode === "keys"
                    ? "bg-fuchsia-600 text-white shadow-sm"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Piano className="w-3.5 h-3.5" />
                <span>Keys</span>
              </button>
              <button
                onClick={() => setInputMode("midi")}
                className={`flex items-center justify-center gap-1 py-1.5 text-xs font-medium rounded-md transition-all ${
                  inputMode === "midi"
                    ? "bg-fuchsia-600 text-white shadow-sm"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Music className="w-3.5 h-3.5" />
                <span>MIDI</span>
              </button>
              <button
                onClick={() => setInputMode("file")}
                className={`flex items-center justify-center gap-1 py-1.5 text-xs font-medium rounded-md transition-all ${
                  inputMode === "file"
                    ? "bg-fuchsia-600 text-white shadow-sm"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>File</span>
              </button>
            </div>
          </div>

          {/* Contextual controls based on input mode */}
          {inputMode === "file" && (
            <div className="flex flex-col gap-3 border-t border-b border-zinc-900 py-3">
              <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider font-bold">MIDI File Player</span>
              
              <MidiFileUploader onFileLoaded={onMidiFileLoaded} isLoading={isMidiParsing} />

              {fileDuration > 0 && (
                <div className="flex flex-col gap-2 mt-1 bg-zinc-900 p-3 rounded-lg border border-zinc-800/80">
                  {/* Play/Pause controls */}
                  <div className="flex items-center justify-between">
                    <button
                      onClick={togglePlay}
                      className="px-3 py-1 bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-bold rounded flex items-center gap-1 shadow"
                    >
                      {isPlaying ? "Pause" : "Play"}
                    </button>
                    <button
                      onClick={stopPlayback}
                      className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold rounded flex items-center gap-1 border border-zinc-700"
                    >
                      Stop
                    </button>
                    {/* Speed selection */}
                    <select
                      value={playbackSpeed}
                      onChange={(e) => setPlaybackSpeed(parseFloat(e.target.value))}
                      className="bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-[11px] font-mono text-zinc-300"
                    >
                      <option value="0.5">0.5x</option>
                      <option value="0.75">0.75x</option>
                      <option value="1.0">1.0x (Normal)</option>
                      <option value="1.25">1.25x</option>
                      <option value="1.5">1.5x</option>
                    </select>
                  </div>

                  {/* Progress bar and time */}
                  <div className="flex flex-col gap-1 mt-1">
                    <input
                      type="range"
                      min={0}
                      max={fileDuration}
                      step={0.1}
                      value={playbackTime}
                      onChange={(e) => seekToTime(parseFloat(e.target.value))}
                      className="w-full accent-fuchsia-500 cursor-pointer h-1"
                    />
                    <div className="flex items-center justify-between text-[10px] text-zinc-500 font-mono">
                      <span>{formatTime(playbackTime)}</span>
                      <span>{formatTime(fileDuration)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {inputMode === "midi" && (
            <div className="bg-zinc-900/60 p-3 rounded-lg border border-zinc-800 text-center text-xs">
              <span className="font-mono text-zinc-400 block mb-1">MIDI DEVICE STATE</span>
              {midiDeviceName ? (
                <span className="text-emerald-400 font-medium">● Connected: {midiDeviceName}</span>
              ) : (
                <span className="text-amber-505 text-zinc-500">No MIDI device detected</span>
              )}
            </div>
          )}

          {inputMode === "keys" && (
            <div className="flex flex-col gap-2 bg-zinc-900/60 p-3 rounded-lg border border-zinc-800" id="keyboard-shortcuts-help">
              <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider font-bold block mb-1">
                🎹 Computer Keyboard play keys
              </span>
              <div className="grid grid-cols-2 gap-y-1.5 text-[10.5px] font-mono text-zinc-350">
                <div className="flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 bg-zinc-950 border border-zinc-800 rounded text-fuchsia-400 font-bold shadow-sm">A</kbd>
                  <span className="text-zinc-400">→ C4 Note</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 bg-zinc-950 border border-zinc-800 rounded text-fuchsia-400 font-bold shadow-sm">S</kbd>
                  <span className="text-zinc-400">→ D4 Note</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 bg-zinc-950 border border-zinc-800 rounded text-fuchsia-400 font-bold shadow-sm">D</kbd>
                  <span className="text-zinc-400">→ E4 Note</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 bg-zinc-950 border border-zinc-800 rounded text-fuchsia-400 font-bold shadow-sm">F</kbd>
                  <span className="text-zinc-400">→ F4 Note</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 bg-zinc-950 border border-zinc-800 rounded text-fuchsia-400 font-bold shadow-sm">G</kbd>
                  <span className="text-zinc-400">→ G4 Note</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 bg-zinc-950 border border-zinc-800 rounded text-fuchsia-400 font-bold shadow-sm">H</kbd>
                  <span className="text-zinc-400">→ A4 Note</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 bg-zinc-950 border border-zinc-800 rounded text-fuchsia-400 font-bold shadow-sm">J</kbd>
                  <span className="text-zinc-400">→ B4 Note</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <kbd className="px-1.5 py-0.5 bg-zinc-950 border border-zinc-800 rounded text-fuchsia-400 font-bold shadow-sm">K</kbd>
                  <span className="text-zinc-400">→ C5 Note</span>
                </div>
                <div className="col-span-2 border-t border-zinc-800/60 my-1 pt-1.5 text-[9.5px] text-zinc-400">
                  <span className="text-fuchsia-400 font-bold">Black Keys:</span> Use row above (<span className="text-zinc-200 font-bold">W, E, T, Y, U, O, P</span>)
                </div>
                <div className="col-span-2 text-[9.5px] text-zinc-400">
                  <span className="text-amber-500 font-bold">Bass Row:</span> Play low octave C3-B3 with keys (<span className="text-zinc-200 font-bold">Z, X, C, V, B, N, M</span>)
                </div>
                <div className="col-span-2 text-[9.5px] text-zinc-400">
                  <span className="text-emerald-400 font-bold">Sustain:</span> Hold <kbd className="px-1.5 py-0.5 bg-zinc-950 border border-zinc-800 rounded font-sans text-[10px]">Spacebar</kbd> pedal
                </div>
              </div>
            </div>
          )}

          {/* Section: Instrument Preset Sound Studio */}
          <div className="flex flex-col gap-3.5 border-t border-b border-zinc-900 py-3.5" id="audio-studio-rack">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-fuchsia-400 font-mono uppercase tracking-widest font-extrabold flex items-center gap-1.5">
                <Sliders className="w-3 h-3" />
                <span>STUDIO INSTRUMENTS</span>
              </span>
              {instrumentLoading && (
                <span className="flex items-center gap-1 text-[9px] text-fuchsia-500 font-semibold animate-pulse font-mono">
                  <Loader2 className="w-2.5 h-2.5 animate-spin" />
                  LOADING SOUNDS
                </span>
              )}
            </div>

            {/* Instrument Select Buttons */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => setInstrument("piano")}
                className={`py-2 px-1.5 text-xxs font-bold rounded-md border flex flex-col items-center gap-1 transition-all ${
                  instrument === "piano"
                    ? "bg-fuchsia-950/40 border-fuchsia-500 text-fuchsia-300 shadow"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white"
                }`}
              >
                <span className="font-sans font-bold">Grand Piano</span>
                <span className="text-[8px] text-zinc-500 font-mono font-medium">Steinberg Acoustic</span>
              </button>

              <button
                onClick={() => setInstrument("clarinet")}
                className={`py-2 px-1.5 text-xxs font-bold rounded-md border flex flex-col items-center gap-1 transition-all ${
                  instrument === "clarinet"
                    ? "bg-fuchsia-950/40 border-fuchsia-500 text-fuchsia-300 shadow"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white"
                }`}
              >
                <span className="font-sans font-bold">Clarinet</span>
                <span className="text-[8px] text-zinc-500 font-mono font-medium">Reed Woodwind</span>
              </button>

              <button
                onClick={() => setInstrument("flute")}
                className={`py-2 px-1.5 text-xxs font-bold rounded-md border flex flex-col items-center gap-1 transition-all ${
                  instrument === "flute"
                    ? "bg-fuchsia-950/40 border-fuchsia-500 text-fuchsia-300 shadow"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white"
                }`}
              >
                <span className="font-sans font-bold">Flute</span>
                <span className="text-[8px] text-zinc-500 font-mono font-medium">Wind Breath</span>
              </button>

              <button
                onClick={() => setInstrument("violin")}
                className={`py-2 px-1.5 text-xxs font-bold rounded-md border flex flex-col items-center gap-1 transition-all ${
                  instrument === "violin"
                    ? "bg-fuchsia-950/40 border-fuchsia-500 text-fuchsia-300 shadow"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white"
                }`}
              >
                <span className="font-sans font-bold">Violin</span>
                <span className="text-[8px] text-zinc-500 font-mono font-medium">Expression Bow</span>
              </button>

              <button
                onClick={() => setInstrument("guitar")}
                className={`py-2 px-1.5 text-xxs font-bold rounded-md border flex-col items-center gap-1 transition-all col-span-2 flex ${
                  instrument === "guitar"
                    ? "bg-fuchsia-950/40 border-fuchsia-500 text-fuchsia-300 shadow"
                    : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white"
                }`}
              >
                <span className="font-sans font-bold">Nylon Guitar</span>
                <span className="text-[8px] text-zinc-500 font-mono font-medium">Plucked String Concert Acoustic</span>
              </button>
            </div>

            {/* HIGH END DSP FX RACK MOUNTED COVERS */}
            <div className="flex flex-col gap-2.5 bg-zinc-950 p-3 rounded-lg border border-zinc-900 text-xs">
              <span className="text-[9px] text-zinc-400 font-mono uppercase tracking-widest font-extrabold flex items-center justify-between">
                <span>STUDIO DSP FX MATRIX</span>
                <span className="text-emerald-400 animate-pulse text-[8px]">● ONLINE</span>
              </span>

              {/* Reverb Controller Zone */}
              <div className="flex flex-col gap-1.5 border-b border-zinc-900/50 pb-2">
                <div className="flex items-center justify-between">
                  <span className="text-xxs font-bold font-sans text-zinc-300">Spacey Reverb</span>
                  <input
                    type="checkbox"
                    checked={reverbEnabled}
                    onChange={(e) => setReverbEnabled(e.target.checked)}
                    className="w-3 h-3 rounded text-fuchsia-600 border-zinc-800 focus:ring-0 accent-fuchsia-500 cursor-pointer"
                  />
                </div>
                {reverbEnabled && (
                  <div className="flex flex-col gap-1 pl-1 bg-zinc-900/10 rounded">
                    {/* Reverb Decay */}
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-zinc-500">Decay Time</span>
                      <span className="font-mono text-fuchsia-400 font-bold">{reverbDecay.toFixed(1)}s</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={8.0}
                      step={0.1}
                      value={reverbDecay}
                      onChange={(e) => setReverbDecay(parseFloat(e.target.value))}
                      className="accent-fuchsia-500 h-1 cursor-pointer w-full"
                    />
                    {/* Reverb Mix / Wet */}
                    <div className="flex items-center justify-between text-[10px] mt-1">
                      <span className="text-zinc-500">Mix (Wet level)</span>
                      <span className="font-mono text-fuchsia-400 font-bold">{Math.round(reverbWet * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1.0}
                      step={0.05}
                      value={reverbWet}
                      onChange={(e) => setReverbWet(parseFloat(e.target.value))}
                      className="accent-fuchsia-500 h-1 cursor-pointer w-full"
                    />
                  </div>
                )}
              </div>

              {/* Tremolo LFO Controller Zone */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xxs font-bold font-sans text-zinc-300">Volume Tremolo</span>
                  <input
                    type="checkbox"
                    checked={tremoloEnabled}
                    onChange={(e) => setTremoloEnabled(e.target.checked)}
                    className="w-3 h-3 rounded text-fuchsia-600 border-zinc-800 focus:ring-0 accent-fuchsia-500 cursor-pointer"
                  />
                </div>
                {tremoloEnabled && (
                  <div className="flex flex-col gap-1 pl-1 bg-zinc-900/10 rounded">
                    {/* Tremolo speed / freq */}
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-zinc-500">LFO Rate</span>
                      <span className="font-mono text-fuchsia-400 font-bold">{tremoloFreq.toFixed(1)} Hz</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={15.0}
                      step={0.2}
                      value={tremoloFreq}
                      onChange={(e) => setTremoloFreq(parseFloat(e.target.value))}
                      className="accent-fuchsia-500 h-1 cursor-pointer w-full"
                    />
                    {/* Tremolo depth */}
                    <div className="flex items-center justify-between text-[10px] mt-1">
                      <span className="text-zinc-500">Modulation Depth</span>
                      <span className="font-mono text-fuchsia-400 font-bold">{Math.round(tremoloDepth * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1.0}
                      step={0.05}
                      value={tremoloDepth}
                      onChange={(e) => setTremoloDepth(parseFloat(e.target.value))}
                      className="accent-fuchsia-500 h-1 cursor-pointer w-full"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Section: Visual Style customization */}
          <div className="flex flex-col gap-2">
            <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider font-bold">Visual Themes</span>
            <div className="grid grid-cols-3 gap-1 bg-zinc-900 p-0.5 rounded-lg border border-zinc-800">
              <button
                onClick={() => setTheme("pink-green")}
                className={`py-1 text-2xs font-semibold rounded transition-all ${
                  theme === "pink-green" ? "bg-zinc-800 text-fuchsia-400 font-bold border border-fuchsia-500/20" : "text-zinc-400 hover:text-white"
                }`}
              >
                Pink/Green
              </button>
              <button
                onClick={() => setTheme("blue-orange")}
                className={`py-1 text-2xs font-semibold rounded transition-all ${
                  theme === "blue-orange" ? "bg-zinc-800 text-cyan-400 font-bold border border-cyan-500/20" : "text-zinc-400 hover:text-white"
                }`}
              >
                Blue/Orange
              </button>
              <button
                onClick={() => setTheme("gold-teal")}
                className={`py-1 text-2xs font-semibold rounded transition-all ${
                  theme === "gold-teal" ? "bg-zinc-800 text-amber-400 font-bold border border-amber-500/20" : "text-zinc-400 hover:text-white"
                }`}
              >
                Gold/Teal
              </button>
            </div>
          </div>

          {/* Section: Sheet Music controls */}
          <div className="flex flex-col gap-2">
            <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider font-bold">Sheet Music rendering</span>
            <div className="grid grid-cols-3 gap-1 bg-zinc-900 p-0.5 rounded-lg border border-zinc-800">
              <button
                onClick={() => setSheetMusicMode("static")}
                className={`py-1.5 text-2xs font-medium rounded transition-all ${
                   sheetMusicMode === "static" ? "bg-zinc-800 text-fuchsia-400 font-bold border border-fuchsia-500/30" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Static Staff
              </button>
              <button
                onClick={() => setSheetMusicMode("live")}
                className={`py-1.5 text-2xs font-medium rounded transition-all ${
                  sheetMusicMode === "live" ? "bg-zinc-800 text-fuchsia-400 font-bold border border-fuchsia-500/30" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Live Notes
              </button>
              <button
                onClick={() => setSheetMusicMode("preview")}
                className={`py-1.5 text-2xs font-medium rounded transition-all ${
                  sheetMusicMode === "preview" ? "bg-zinc-800 text-fuchsia-400 font-bold border border-fuchsia-500/30" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Note Preview
              </button>
            </div>
          </div>

          {/* BPM selector (only editable if live, displays loaded BPM if File mode) */}
          <div className="flex items-center justify-between bg-zinc-900/40 p-2.5 rounded-lg border border-zinc-800/80">
            <div className="flex items-center gap-1.5">
              <Gauge className="w-4 h-4 text-zinc-400" />
              <span className="text-xs text-zinc-300 font-medium font-sans">BPM / Tempo</span>
            </div>
            <div className="flex items-center gap-1">
              {inputMode !== "file" ? (
                <>
                  <button
                    onClick={() => setBpm(Math.max(40, bpm - 5))}
                    className="w-5 h-5 flex items-center justify-center bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 hover:text-fuchsia-400 font-bold rounded text-xs"
                  >
                    -
                  </button>
                  <span className="w-10 text-center font-mono text-xs font-bold text-fuchsia-400">{bpm}</span>
                  <button
                    onClick={() => setBpm(Math.min(240, bpm + 5))}
                    className="w-5 h-5 flex items-center justify-center bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 hover:text-fuchsia-400 font-bold rounded text-xs"
                  >
                    +
                  </button>
                </>
              ) : (
                <span className="font-mono text-xs font-bold text-fuchsia-400 mr-2">{bpm}</span>
              )}
            </div>
          </div>

          {/* General Playback Toggles */}
          <div className="flex flex-col gap-2 border-t border-zinc-900 pt-3">
            <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider font-bold">Preferences</span>
            
            {/* Volume slider */}
            <div className="flex items-center justify-between gap-3 bg-zinc-900/20 p-1">
              <div className="flex items-center gap-1.5 text-zinc-400">
                <Volume2 className="w-4 h-4 text-zinc-400" />
                <span className="text-2xs font-medium font-sans">Volume</span>
              </div>
              <input
                type="range"
                min={0}
                max={1.0}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="w-28 accent-fuchsia-500 cursor-pointer h-1"
              />
            </div>

            {/* Note toggle */}
            <label className="flex items-center justify-between py-1 cursor-pointer">
              <span className="text-2xs text-zinc-300">Show Note Letters (C4/D#5)</span>
              <input
                type="checkbox"
                checked={showNoteLabels}
                onChange={(e) => setShowNoteLabels(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-zinc-800 text-fuchsia-600 focus:ring-0 accent-fuchsia-500 cursor-pointer"
              />
            </label>

            {/* Sargam toggle */}
            <label className="flex items-center justify-between py-1 cursor-pointer">
              <span className="text-2xs text-zinc-300">Show Sargam (Sa Re Ga Ma)</span>
              <input
                type="checkbox"
                checked={showSargamLabels}
                onChange={(e) => setShowSargamLabels(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-zinc-800 text-fuchsia-600 focus:ring-0 accent-fuchsia-500 cursor-pointer"
              />
            </label>

            {/* Sargam Root Note custom config */}
            {showSargamLabels && (
              <div className="flex items-center justify-between bg-zinc-900/40 p-2 rounded border border-zinc-800/60 mt-0.5">
                <span className="text-2xs text-zinc-400 font-mono uppercase">Sargam Root Key</span>
                <select
                  value={rootNoteMidi}
                  onChange={(e) => setRootNoteMidi(parseInt(e.target.value))}
                  className="bg-zinc-950 text-white text-xxs font-semibold border border-zinc-800 rounded px-1.5 py-0.5 focus:border-fuchsia-600 font-mono"
                >
                  {ROOT_NOTES.map((r) => (
                    <option key={r.val} value={r.val}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Metronome check */}
            <label className="flex items-center justify-between py-1 cursor-pointer">
              <span className="text-2xs text-zinc-300 font-sans">Metronome Click (Beat 1)</span>
              <input
                type="checkbox"
                checked={metronomeEnabled}
                onChange={(e) => setMetronomeEnabled(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-zinc-800 text-fuchsia-600 focus:ring-0 accent-fuchsia-500 cursor-pointer"
              />
            </label>

            {/* Sustain pedal toggle */}
            <div className="flex items-center justify-between py-1.5 bg-zinc-900/10 border-t border-zinc-900">
              <span className="text-2xs text-zinc-300 uppercase font-mono">Sustain Pedal [Space]</span>
              <button
                onClick={toggleSustain}
                className={`px-2 py-0.5 rounded text-4xs font-mono font-bold uppercase transition-all border ${
                  sustainActive
                    ? "bg-fuchsia-950/40 text-fuchsia-400 border-fuchsia-500/40"
                    : "bg-zinc-900 text-zinc-500 border-zinc-800"
                }`}
              >
                {sustainActive ? "ACTIVE (ON)" : "OFF"}
              </button>
            </div>
          </div>

          {/* BONUS FEATURE - RECORD & EXPORT */}
          <div className="flex flex-col gap-2 border-t border-zinc-900 pt-3">
            <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider font-bold">RECORDING STUDIO</span>
            
            <div className="flex gap-2">
              <button
                onClick={toggleRecording}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded text-xs font-bold transition-all border ${
                  isRecording
                    ? "bg-red-950/40 text-red-500 border-red-500/50 hover:bg-red-900/20 active:scale-95 animate-pulse"
                    : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800 border-zinc-800 hover:text-white"
                }`}
              >
                <CircleDot className="w-3.5 h-3.5 text-red-500" />
                <span>{isRecording ? "Stop REC" : "Record Play"}</span>
              </button>

              <button
                onClick={exportRecording}
                disabled={!hasRecordings}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded text-xs font-bold transition-all border ${
                  hasRecordings
                    ? "bg-fuchsia-950/40 text-fuchsia-400 border-fuchsia-500/50 hover:bg-fuchsia-900/20 active:scale-95"
                    : "bg-zinc-950 text-zinc-700 border-zinc-900 cursor-not-allowed"
                }`}
              >
                <Disc className="w-3.5 h-3.5" />
                <span>Export JSON</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
