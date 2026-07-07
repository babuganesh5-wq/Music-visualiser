/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState, useEffect } from "react";
import { midiToName, midiToHz } from "../utils/noteUtils";
import { getSargamLabel } from "../utils/sargamUtils";

interface ActiveNoteHUDProps {
  activeKeys: Set<number>;
  physicalActiveKeys: Set<number>;
  physicalActiveSources?: Record<number, "mouse" | "computer" | "midi" | "file">;
  rootNoteMidi?: number;
  deviceName?: string | null;
}

const CHORD_TEMPLATES = [
  { name: "Major", intervals: [0, 4, 7] },
  { name: "Minor", intervals: [0, 3, 7] },
  { name: "Dominant 7th", intervals: [0, 4, 7, 10] },
  { name: "Major 7th", intervals: [0, 4, 7, 11] },
  { name: "Minor 7th", intervals: [0, 3, 7, 10] },
  { name: "Suspended 4th", intervals: [0, 5, 7] },
  { name: "Suspended 2nd", intervals: [0, 2, 7] },
  { name: "Diminished", intervals: [0, 3, 6] },
  { name: "Diminished 7th", intervals: [0, 3, 6, 9] },
  { name: "Augmented", intervals: [0, 4, 8] },
  { name: "Major 6th", intervals: [0, 4, 7, 9] },
  { name: "Minor 6th", intervals: [0, 3, 7, 9] },
];

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

const SCALES: Record<string, number[]> = {
  "C Major": [0, 2, 4, 5, 7, 9, 11],
  "C# / Db Major": [1, 3, 5, 6, 8, 10, 0],
  "D Major": [2, 4, 6, 7, 9, 11, 1],
  "Eb Major": [3, 5, 7, 8, 10, 0, 2],
  "E Major": [4, 6, 8, 9, 11, 1, 3],
  "F Major": [5, 7, 9, 10, 0, 2, 4],
  "F# / Gb Major": [6, 8, 10, 11, 1, 3, 5],
  "G Major": [7, 9, 11, 0, 2, 4, 6],
  "Ab Major": [8, 10, 0, 1, 3, 5, 7],
  "A Major": [9, 11, 1, 2, 4, 6, 8],
  "Bb Major": [10, 0, 2, 3, 5, 7, 9],
  "B Major": [11, 1, 3, 4, 6, 8, 10],

  "C Minor": [0, 2, 3, 5, 7, 8, 10],
  "C# Minor": [1, 3, 4, 6, 8, 9, 11],
  "D Minor": [2, 4, 5, 7, 9, 10, 0],
  "Eb / D# Minor": [3, 5, 6, 8, 10, 11, 1],
  "E Minor": [4, 6, 7, 9, 11, 0, 2],
  "F Minor": [5, 7, 8, 10, 0, 1, 3],
  "F# Minor": [6, 8, 9, 11, 1, 2, 4],
  "G Minor": [7, 9, 10, 0, 2, 3, 5],
  "Ab / G# Minor": [8, 10, 11, 1, 3, 4, 6],
  "A Minor": [9, 11, 0, 2, 4, 5, 7],
  "Bb Minor": [10, 0, 1, 3, 5, 6, 8],
  "B Minor": [11, 1, 2, 4, 6, 7, 9],
};

function detectChordFromPitches(pitchClasses: number[]): string | null {
  if (pitchClasses.length < 2) return null;

  for (const rootCandidate of pitchClasses) {
    const relativeOffsets = pitchClasses.map((pc) => (pc - rootCandidate + 12) % 12);
    const offsetSet = new Set(relativeOffsets);

    for (const template of CHORD_TEMPLATES) {
      if (template.intervals.every((interval) => offsetSet.has(interval))) {
        return `${NOTE_NAMES[rootCandidate]} ${template.name}`;
      }
    }
  }

  // Check for power chords
  if (pitchClasses.length === 2) {
    const root = pitchClasses[0];
    const offset = (pitchClasses[1] - root + 12) % 12;
    if (offset === 7) {
      return `${NOTE_NAMES[root]} Power Chord (5)`;
    }
  }

  return null;
}

export default function ActiveNoteHUD({
  activeKeys,
  physicalActiveKeys,
  physicalActiveSources = {},
  rootNoteMidi = 60,
  deviceName = null,
}: ActiveNoteHUDProps) {
  const [isMinimized, setIsMinimized] = useState(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth < 768;
    }
    return false;
  });

  // Merge and sort all currently active keys
  const activeList: number[] = useMemo(() => {
    const combined = new Set<number>([
      ...Array.from(activeKeys || []),
      ...Array.from(physicalActiveKeys || [])
    ]);
    return Array.from(combined).sort((a, b) => a - b);
  }, [activeKeys, physicalActiveKeys]);

  // Rolling notes history to detect keys dynamically
  const [history, setHistory] = useState<number[]>([]);

  useEffect(() => {
    if (activeList.length > 0) {
      setHistory((prev) => {
        const next = [...prev];
        activeList.forEach((midi) => {
          const pc = midi % 12;
          if (!next.includes(pc)) {
            next.push(pc);
          } else {
            // Recency bias: move to end
            const idx = next.indexOf(pc);
            next.splice(idx, 1);
            next.push(pc);
          }
        });
        if (next.length > 12) {
          next.splice(0, next.length - 12);
        }
        return next;
      });
    }
  }, [activeList]);

  // Compute key details and map their input source
  const notesDetails = useMemo(() => {
    return activeList.map((midi) => {
      const name = midiToName(midi);
      const hz = midiToHz(midi).toFixed(1);
      const sargam = getSargamLabel(midi, rootNoteMidi);
      const source = physicalActiveSources?.[midi] || "mouse";
      return { midi, name, hz, sargam, source };
    });
  }, [activeList, rootNoteMidi, physicalActiveSources]);

  // Chord Analysis
  const detectedChord = useMemo(() => {
    if (activeList.length === 0) return null;
    const pitchClasses = Array.from(new Set(activeList.map((m) => m % 12))).sort((a, b) => a - b);
    return detectChordFromPitches(pitchClasses);
  }, [activeList]);

  // Musical Scale/Key Signature Detection based on notes + history
  const detectedKeySignature = useMemo(() => {
    if (activeList.length === 0 && history.length === 0) {
      return "C Major";
    }

    let bestKey = "C Major";
    let maxScore = -1;

    const activePCs = activeList.map((m) => m % 12);
    const historyPCs = history;

    for (const [keyName, scaleNotes] of Object.entries(SCALES)) {
      let score = 0;
      // Active notes count heavily (4pts each)
      activePCs.forEach((pc) => {
        if (scaleNotes.includes(pc)) score += 4.0;
      });
      // History notes count mildly (1.2pts each) with recency bias
      historyPCs.forEach((pc, idx) => {
        if (scaleNotes.includes(pc)) {
          score += 1.2 + (idx / historyPCs.length) * 0.6;
        }
      });

      if (score > maxScore) {
        maxScore = score;
        bestKey = keyName;
      }
    }

    return bestKey;
  }, [activeList, history]);

  // Determine Polyphony Mode
  const polyphonyMode = useMemo(() => {
    if (activeList.length === 0) return "IDLE (NO INPUT)";
    if (activeList.length === 1) return "MONOPHONIC";
    if (activeList.length <= 2) return "DIAL / INTERVAL";
    return `POLYPHONIC (${activeList.length} NOTES)`;
  }, [activeList]);

  if (isMinimized) {
    return (
      <button
        onClick={() => setIsMinimized(false)}
        className="bg-black/95 hover:bg-zinc-950 border border-zinc-800 hover:border-zinc-500 text-zinc-300 hover:text-white rounded-lg px-2.5 py-1.5 font-mono shadow-md flex items-center gap-1.5 cursor-pointer transition-all duration-200 text-[10px] uppercase tracking-wider"
        id="exact-notes-display-box-minimized"
        title="Expand Note Analyzer"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-405 bg-emerald-400 animate-pulse" />
        <span className="font-semibold">Note Analyzer [🔎]</span>
      </button>
    );
  }

  return (
    <div
      className="bg-black border border-zinc-800 text-white rounded-lg p-3 font-mono shadow-[0_0_15px_rgba(0,0,0,0.8)] flex flex-col gap-2.5 w-[240px] md:w-[280px] select-none transition-all duration-200 text-xs"
      id="exact-notes-display-box"
    >
      {/* HUD Header */}
      <div className="flex items-center justify-between border-b border-zinc-900 pb-1.5">
        <div className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${activeList.length > 0 ? "bg-emerald-400 animate-pulse" : "bg-zinc-600"}`} />
          <span className="text-white text-[9px] font-bold tracking-wider uppercase">
            NOTE ANALYZER
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-zinc-[500] text-[8px] uppercase tracking-widest font-semibold text-zinc-500">
            LIVE
          </span>
          <button
            onClick={() => setIsMinimized(true)}
            className="text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900 rounded px-1.5 py-0.5 text-[8px] transition-all cursor-pointer font-extrabold leading-none border border-zinc-900 hover:border-zinc-800"
            title="Minimize Panel"
          >
            —
          </button>
        </div>
      </div>

      {/* Dual-Input Integration Monitor */}
      <div className="flex flex-col gap-1.5 p-2 bg-zinc-950 border border-zinc-900 rounded text-[9.5px]">
        <span className="text-[8px] text-zinc-500 uppercase tracking-widest font-extrabold block mb-0.5">
          Dual-Input Status Monitor
        </span>
        {/* Laptop Keyboard Indicator */}
        <div className="flex items-center justify-between border-b border-zinc-900/40 pb-1">
          <span className="text-zinc-400 flex items-center gap-1">💻 Laptop Keys</span>
          <div className="flex items-center gap-1">
            <span className={`w-1.5 h-1.5 rounded-full ${Object.values(physicalActiveSources).includes("computer") ? "bg-fuchsia-400 animate-pulse" : "bg-zinc-700"}`} />
            <span className={Object.values(physicalActiveSources).includes("computer") ? "text-fuchsia-400 font-bold" : "text-zinc-500"}>
              {Object.values(physicalActiveSources).includes("computer") ? "PLAYING" : "STANDBY"}
            </span>
          </div>
        </div>
        {/* MIDI Hardware Keyboard Indicator */}
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center justify-between">
            <span className="text-zinc-400 flex items-center gap-1">🎹 MIDI Keyboard</span>
            <div className="flex items-center gap-1">
              <span className={`w-1.5 h-1.5 rounded-full ${deviceName ? (Object.values(physicalActiveSources).includes("midi") ? "bg-emerald-400 animate-pulse" : "bg-emerald-500") : "bg-amber-500/65 animate-pulse"}`} />
              <span className={deviceName ? "text-emerald-400 font-bold" : "text-amber-500/70"}>
                {deviceName ? "CONNECTED" : "SCANNING..."}
              </span>
            </div>
          </div>
          {deviceName && (
            <span className="text-[8px] text-zinc-500 truncate max-w-full block pl-1 text-right font-sans">
              {deviceName}
            </span>
          )}
        </div>
      </div>

      {/* Main Large Notes display */}
      <div className="bg-zinc-950 p-2 rounded border border-zinc-850 min-h-[42px] flex items-center justify-center text-center">
        {activeList.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 justify-center">
            {notesDetails.map(({ name, midi }) => (
              <span
                key={`${midi}-${name}`}
                className="text-white text-lg font-bold tracking-wide transition-all"
              >
                {name}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-zinc-600 text-[10px] uppercase tracking-wider animate-pulse">
            Play keys / MIDI
          </span>
        )}
      </div>

      {/* High precision telemetry specs row */}
      {activeList.length > 0 && (
        <div className="flex flex-col gap-1 bg-zinc-950 p-2 rounded border border-zinc-900 text-[9px] text-zinc-300">
          <span className="text-[8px] text-zinc-500 uppercase tracking-widest font-bold mb-0.5">
            Exact Pitch Specs:
          </span>
          {notesDetails.map(({ name, midi, hz, source }) => (
            <div
              key={`detail-${midi}`}
              className="flex items-center justify-between border-b border-zinc-900/40 last:border-0 pb-0.5 last:pb-0 gap-1.5 font-mono"
            >
              <div className="flex items-center gap-1 text-white font-bold">
                <span>{name}</span>
                <span className={`text-[7px] px-1 rounded-sm uppercase tracking-wide scale-90 ${
                  source === "computer" ? "bg-fuchsia-950/80 border border-fuchsia-800 text-fuchsia-400 font-bold font-sans" :
                  source === "midi" ? "bg-emerald-950/80 border border-emerald-850 text-emerald-400 font-bold font-sans" :
                  source === "file" ? "bg-blue-950/80 border border-blue-800 text-blue-400 font-bold font-sans" :
                  "bg-zinc-900 border border-zinc-700 text-zinc-400 font-sans"
                }`}>
                  {source === "computer" ? "Laptop" :
                   source === "midi" ? "MIDI" :
                   source === "file" ? "File" : "Screen"}
                </span>
              </div>
              <span className="text-zinc-500">MIDI: <span className="text-zinc-350">{midi}</span></span>
              <span className="text-emerald-400">{hz}Hz</span>
            </div>
          ))}
        </div>
      )}

      {/* CHORD MATCH ROW BOX - Show prominently when a chord is matches */}
      {detectedChord && (
        <div className="bg-black border border-white text-white rounded p-2 flex flex-col gap-0.5 items-center justify-center text-center animate-pulse" id="chord-match-indicator-row">
          <span className="text-[8px] text-zinc-300 uppercase tracking-widest font-extrabold">
            ★ CHORD MATCHED ★
          </span>
          <span className="text-white font-extrabold text-xs uppercase tracking-wider">
            {detectedChord}
          </span>
        </div>
      )}

      {/* Key Signature Indicator Box */}
      <div className="flex flex-col gap-0.5 bg-zinc-950 p-2 rounded border border-zinc-900">
        <span className="text-zinc-500 text-[8px] uppercase tracking-widest font-bold">
          Detected Key Signature:
        </span>
        <div className="flex items-center justify-between mt-0.5">
          <span className="text-white font-bold text-xxs uppercase tracking-wider">
            {detectedKeySignature}
          </span>
          <span className="text-[8px] text-zinc-400 font-medium font-sans uppercase">
            {detectedKeySignature.includes("Minor") ? "Aeolian Mode" : "Ionian Mode"}
          </span>
        </div>
      </div>

      {/* Polyphonic Status Info bar */}
      <div className="flex items-center justify-between text-[8px] text-zinc-500 mt-0.5">
        <span>{polyphonyMode}</span>
        {activeList.length > 0 && (
          <span className="text-emerald-400 font-bold uppercase tracking-widest">ACTIVE</span>
        )}
      </div>
    </div>
  );
}
