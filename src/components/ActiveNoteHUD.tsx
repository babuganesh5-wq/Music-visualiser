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
  rootNoteMidi?: number;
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
  rootNoteMidi = 60,
}: ActiveNoteHUDProps) {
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

  // Compute key details
  const notesDetails = useMemo(() => {
    return activeList.map((midi) => {
      const name = midiToName(midi);
      const hz = midiToHz(midi).toFixed(1);
      const sargam = getSargamLabel(midi, rootNoteMidi);
      return { midi, name, hz, sargam };
    });
  }, [activeList, rootNoteMidi]);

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

  return (
    <div
      className="bg-black border-2 border-white text-white rounded-lg p-3 font-mono shadow-[0_0_15px_rgba(255,255,255,0.12)] flex flex-col gap-2 w-[240px] md:w-[280px] select-none transition-all duration-200 text-xs"
      id="exact-notes-display-box"
    >
      {/* HUD Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 pb-1.5">
        <div className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${activeList.length > 0 ? "bg-emerald-400 animate-pulse" : "bg-zinc-600"}`} />
          <span className="text-white text-[9px] font-bold tracking-wider uppercase">
            NOTE ANALYZER
          </span>
        </div>
        <span className="text-zinc-[500] text-[8px] uppercase tracking-widest font-semibold">
          LIVE
        </span>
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
          {notesDetails.map(({ name, midi, hz }) => (
            <div
              key={`detail-${midi}`}
              className="flex items-center justify-between border-b border-zinc-900/40 last:border-0 pb-0.5 last:pb-0"
            >
              <span className="text-white font-bold">{name}</span>
              <span className="text-zinc-500">MIDI: <span className="text-zinc-300">{midi}</span></span>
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
