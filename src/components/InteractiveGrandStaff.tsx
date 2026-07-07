/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from "react";

interface InteractiveGrandStaffProps {
  activeKeys: Set<number>;
  physicalActiveKeys: Set<number>;
  physicalActiveSources?: Record<number, "mouse" | "computer" | "midi" | "file">;
  onNoteOn?: (midi: number) => void;
  onNoteOff?: (midi: number) => void;
  keySignature?: string;
  theme: "pink-green" | "blue-orange" | "gold-teal";
  isMobilePortrait?: boolean;
  isShortScreen?: boolean;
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

  if (pitchClasses.length === 2) {
    const root = pitchClasses[0];
    const offset = (pitchClasses[1] - root + 12) % 12;
    if (offset === 7) {
      return `${NOTE_NAMES[root]} 5th (Power)`;
    }
  }

  // Fallback to list of note names
  return null;
}

function getMidiStepAndAccidentals(midi: number, useFlats: boolean = false): { step: number; accidental: "" | "♯" | "♭" } {
  const octave = Math.floor((midi - 60) / 12);
  const pc = ((midi - 60) % 12 + 12) % 12;

  if (useFlats) {
    const pcMapFlats: { step: number; accidental: "" | "♭" }[] = [
      { step: 0, accidental: "" },   // C
      { step: 1, accidental: "♭" },  // Db
      { step: 1, accidental: "" },   // D
      { step: 2, accidental: "♭" },  // Eb
      { step: 2, accidental: "" },   // E
      { step: 3, accidental: "" },   // F
      { step: 4, accidental: "♭" },  // Gb
      { step: 4, accidental: "" },   // G
      { step: 5, accidental: "♭" },  // Ab
      { step: 5, accidental: "" },   // A
      { step: 6, accidental: "♭" },  // Bb
      { step: 6, accidental: "" },   // B
    ];
    return {
      step: octave * 7 + pcMapFlats[pc].step,
      accidental: pcMapFlats[pc].accidental,
    };
  } else {
    const pcMapSharps: { step: number; accidental: "" | "♯" }[] = [
      { step: 0, accidental: "" },   // C
      { step: 0, accidental: "♯" },  // C#
      { step: 1, accidental: "" },   // D
      { step: 1, accidental: "♯" },  // D#
      { step: 2, accidental: "" },   // E
      { step: 3, accidental: "" },   // F
      { step: 3, accidental: "♯" },  // F#
      { step: 4, accidental: "" },   // G
      { step: 4, accidental: "♯" },  // G#
      { step: 5, accidental: "" },   // A
      { step: 5, accidental: "♯" },  // A#
      { step: 6, accidental: "" },   // B
    ];
    return {
      step: octave * 7 + pcMapSharps[pc].step,
      accidental: pcMapSharps[pc].accidental,
    };
  }
}

export default function InteractiveGrandStaff({
  activeKeys,
  physicalActiveKeys,
  physicalActiveSources = {},
  onNoteOn,
  onNoteOff,
  keySignature = "C Major",
  theme,
  isMobilePortrait = false,
  isShortScreen = false,
}: InteractiveGrandStaffProps) {
  const [hoveredMidi, setHoveredMidi] = useState<number | null>(null);
  const [hoveredX, setHoveredX] = useState<number>(440);

  // Combine live active keys
  const combinedKeys = useMemo<Set<number>>(() => {
    return new Set<number>([
      ...Array.from(activeKeys || []),
      ...Array.from(physicalActiveKeys || []),
    ]);
  }, [activeKeys, physicalActiveKeys]);

  const activePianoNotesList = useMemo<number[]>(() => {
    return Array.from(combinedKeys).sort((a: number, b: number) => a - b);
  }, [combinedKeys]);

  // Detected Chord Name
  const detectedChord = useMemo(() => {
    if (activePianoNotesList.length === 0) return null;
    const pitchClasses: number[] = Array.from(new Set<number>(activePianoNotesList.map((m: number) => m % 12))).sort((a: number, b: number) => a - b);
    const analyzed = detectChordFromPitches(pitchClasses);
    if (analyzed) return `${analyzed}`;
    // If no complex chord, join individual note names
    return activePianoNotesList.map((m: number) => NOTE_NAMES[m % 12]).join(" + ");
  }, [activePianoNotesList]);

  // Determine flat signature based on key
  const useFlats = useMemo(() => {
    const flatKeys = ["F", "Bb", "Eb", "Ab", "Db", "Gb", "Fm", "Bbm", "Ebm", "Abm", "Dbm", "Gbm", "d minor", "g minor", "c minor", "f minor"];
    return flatKeys.some(fk => keySignature.toLowerCase().includes(fk.toLowerCase()));
  }, [keySignature]);

  // Theme Colors mapping
  const themeAccentColor = useMemo(() => {
    if (theme === "blue-orange") return "#38bdf8"; // Sky Blue
    if (theme === "gold-teal") return "#fbbf24"; // Amber Gold
    return "#f472b6"; // Pink-Green fuchsia/pink
  }, [theme]);

  // Handle playing click note
  const handleSVGClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = 880 / rect.width;
    const scaleY = 180 / rect.height;
    const clickX = (e.clientX - rect.left) * scaleX;
    const clickY = (e.clientY - rect.top) * scaleY;

    // Do not trigger if click is on borders/sidebars
    if (clickX < 60 || clickX > 830) return;

    // Map Y position back to step
    let step = 0;
    if (clickY < 90) {
      // Treble Clef centered at Y = 50 -> step = 6 (B4)
      // Y = 80 - step * 5 => step = (80 - Y) / 5
      step = Math.round((80 - clickY) / 5);
    } else {
      // Bass Clef centered at Y = 130 -> step = -6 (D3)
      // Y = 100 - step * 5 => step = (100 - Y) / 5
      step = Math.round((100 - clickY) / 5);
    }

    // Convert step to close MIDI white key
    const stepToMidiOffset = [0, 2, 4, 5, 7, 9, 11];
    const octave = Math.floor(step / 7);
    const stepInOctave = ((step % 7) + 7) % 7;
    const midi = 60 + octave * 12 + stepToMidiOffset[stepInOctave];

    if (midi >= 48 && midi <= 95) {
      onNoteOn?.(midi);
      setTimeout(() => {
        onNoteOff?.(midi);
      }, 500);
    }
  };

  const handleSVGMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = 880 / rect.width;
    const scaleY = 180 / rect.height;
    const hoverX = (e.clientX - rect.left) * scaleX;
    const hoverY = (e.clientY - rect.top) * scaleY;

    if (hoverX < 60 || hoverX > 830) {
      setHoveredMidi(null);
      return;
    }

    let step = 0;
    if (hoverY < 95) {
      step = Math.round((80 - hoverY) / 5);
    } else {
      step = Math.round((100 - hoverY) / 5);
    }

    const stepToMidiOffset = [0, 2, 4, 5, 7, 9, 11];
    const octave = Math.floor(step / 7);
    const stepInOctave = ((step % 7) + 7) % 7;
    const midi = 60 + octave * 12 + stepToMidiOffset[stepInOctave];

    if (midi >= 48 && midi <= 95) {
      setHoveredMidi(midi);
      setHoveredX(hoverX);
    } else {
      setHoveredMidi(null);
    }
  };

  const handleSVGMouseLeave = () => {
    setHoveredMidi(null);
  };

  // Build rendered notes
  const renderedNotes = useMemo(() => {
    // If no real-time keys, display a clean state!
    if (activePianoNotesList.length === 0) return [];

    // Map each active note to coordinates
    return activePianoNotesList.map((midi) => {
      const { step, accidental } = getMidiStepAndAccidentals(midi, useFlats);
      
      const isTreble = midi >= 60;
      const cy = isTreble ? 80 - step * 5 : 100 - step * 5;
      
      return {
        midi,
        step,
        accidental,
        isTreble,
        cy,
        name: `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`
      };
    });
  }, [activePianoNotesList, useFlats]);

  // Note positions horizontal stack distribution
  // If notes are too close together in pitch, spread them horizontally to look clean
  const distributedNotes = useMemo(() => {
    if (renderedNotes.length === 0) return [];

    let lastTrebleY = -999;
    let lastBassY = -999;
    let trebleXOffset = 0;
    let bassXOffset = 0;

    return renderedNotes.map((note) => {
      let cx = 440; // baseline center point of the 880 width grand staff

      if (note.isTreble) {
        if (Math.abs(note.cy - lastTrebleY) <= 6) {
          trebleXOffset += 24;
        } else {
          trebleXOffset = 0;
        }
        cx += trebleXOffset;
        lastTrebleY = note.cy;
      } else {
        if (Math.abs(note.cy - lastBassY) <= 6) {
          bassXOffset += 24;
        } else {
          bassXOffset = 0;
        }
        cx += bassXOffset;
        lastBassY = note.cy;
      }

      return {
        ...note,
        cx,
      };
    });
  }, [renderedNotes]);

  // Standard line Y values
  const trebleLines = [30, 40, 50, 60, 70];
  const bassLines = [110, 120, 130, 140, 150];

  return (
    <div className="w-full h-full flex flex-col items-center bg-zinc-950 p-1 md:p-2 border-b border-zinc-800" id="interactive-grand-staff-module">
      {/* Dynamic Subheader Banner */}
      <div className="w-full flex justify-between items-center px-2 sm:px-4 py-0.5 font-mono text-[8px] xs:text-[10px] md:text-xs text-zinc-400 select-none border-b border-zinc-900/50 flex-none">
        <span className="text-[8px] xs:text-[10px] md:text-xs flex items-center gap-1">
          🎹 <span className="font-semibold text-zinc-300">Western Grand Staff</span>
          {hoveredMidi !== null && !isMobilePortrait && !isShortScreen && (
            <span className="ml-2 text-emerald-400 font-bold transition-all animate-pulse">
              [ Hovered: {NOTE_NAMES[hoveredMidi % 12]}${Math.floor(hoveredMidi / 12) - 1} ]
            </span>
          )}
        </span>
        <span className="text-zinc-500 hidden md:inline">CLICK STAFF TO PLAY NOTES</span>
        <span className="text-[8px] xs:text-[10px] md:text-xs font-bold text-fuchsia-400 drop-shadow flex-shrink-0">
          Key Signature: {keySignature}
        </span>
      </div>

      <div className="w-full relative flex-1 flex justify-center items-center overflow-hidden">
        {/* Chord Title HUD overlay */}
        <div className="absolute top-1 inset-x-0 mx-auto text-center pointer-events-none z-10 transition-all">
          <span 
            className="px-2 py-0.5 sm:px-4 sm:py-1 rounded bg-black/75 backdrop-blur-md border border-zinc-800/80 font-mono text-[8px] xs:text-[9px] sm:text-xs uppercase tracking-wider sm:tracking-widest font-semibold transition-all shadow-inner"
            style={{ color: detectedChord ? themeAccentColor : "#71717a" }}
          >
            {detectedChord 
              ? `Chord: ${detectedChord}` 
              : (isMobilePortrait || isShortScreen)
                ? "Ready — Play keys"
                : "Ready — Play keys to map notation"}
          </span>
        </div>

        {/* Scalable SVG Frame */}
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 880 180"
          preserveAspectRatio="xMidYMid meet"
          className="cursor-pointer select-none touch-none filter drop-shadow-md"
          onClick={handleSVGClick}
          onMouseMove={handleSVGMouseMove}
          onMouseLeave={handleSVGMouseLeave}
          id="music-score-svg-panel"
        >
          {/* Staff brace connector left line */}
          <line x1="45" y1="30" x2="45" y2="150" stroke="#a1a1aa" strokeWidth="2.5" />
          
          {/* Classic Grand Staff Bracket Curl */}
          <path d="M 45 30 C 35 30, 35 90, 45 90 C 35 90, 35 150, 45 150" fill="none" stroke="#a1a1aa" strokeWidth="2" />

          {/* Treble Staff Lines */}
          {trebleLines.map((y, idx) => (
            <line
              key={`treble-l-${idx}`}
              x1="45"
              y1={y}
              x2="840"
              y2={y}
              stroke="#27272a"
              strokeWidth="1.5"
            />
          ))}

          {/* Bass Staff Lines */}
          {bassLines.map((y, idx) => (
            <line
              key={`bass-l-${idx}`}
              x1="45"
              y1={y}
              x2="840"
              y2={y}
              stroke="#27272a"
              strokeWidth="1.5"
            />
          ))}

          {/* Right end System Line */}
          <line x1="840" y1="30" x2="840" y2="150" stroke="#3f3f46" strokeWidth="1" />

          {/* Treble Clef Symbol */}
          <text
            x="48"
            y="76"
            className="text-[52px] select-none fill-zinc-300 font-serif"
            style={{ fontFamily: "'Noto Music', 'Georgia', 'serif'", pointerEvents: "none" }}
          >
            𝄞
          </text>

          {/* Bass Clef Symbol */}
          <text
            x="48"
            y="136"
            className="text-[40px] select-none fill-zinc-300 font-serif"
            style={{ fontFamily: "'Noto Music', 'Georgia', 'serif'", pointerEvents: "none" }}
          >
            𝄢
          </text>

          {/* Reference Lines (Treble Bottom Line E4 reference label) */}
          <text x="845" y="73" className="fill-zinc-650 font-mono text-[8px]" pointerEvents="none">E4</text>
          {/* Treble Top Line F5 reference label */}
          <text x="845" y="33" className="fill-zinc-650 font-mono text-[8px]" pointerEvents="none">F5</text>
          {/* Bass Bottom Line G2 reference label */}
          <text x="845" y="153" className="fill-zinc-650 font-mono text-[8px]" pointerEvents="none">G2</text>
          {/* Bass Top Line A3 reference label */}
          <text x="845" y="113" className="fill-zinc-650 font-mono text-[8px]" pointerEvents="none">A3</text>

          {/* Ledger Lines for Hover Target */}
          {hoveredMidi !== null && (
            (() => {
              const { step } = getMidiStepAndAccidentals(hoveredMidi, useFlats);
              const isTreble = hoveredMidi >= 60;
              const cy = isTreble ? 80 - step * 5 : 100 - step * 5;
              const linesToDraw: number[] = [];

              if (isTreble && cy >= 80) {
                // Middle C (Y=80) or lower
                for (let y = 80; y <= cy; y += 10) linesToDraw.push(y);
              } else if (isTreble && cy <= 20) {
                // Upper ledger lines (A5 at step 12, Y=20)
                for (let y = 20; y >= cy; y -= 10) linesToDraw.push(y);
              } else if (!isTreble && cy <= 100) {
                // Bass upper ledger lines (Middle C / step 0 is Y=100 on bass stave, or step -1, Y=105)
                for (let y = 100; y >= cy; y -= 10) linesToDraw.push(y);
              } else if (!isTreble && cy >= 160) {
                // Bass lower ledger lines (E2 at Y=160)
                for (let y = 160; y <= cy; y += 10) linesToDraw.push(y);
              }

              return linesToDraw.map((y, idx) => (
                <line
                  key={`hover-ledger-${idx}`}
                  x1={hoveredX - 18}
                  y1={y}
                  x2={hoveredX + 18}
                  y2={y}
                  stroke="#10b981"
                  strokeWidth="1.2"
                  strokeDasharray="2 1"
                  opacity="0.8"
                  pointerEvents="none"
                />
              ));
            })()
          )}

          {/* Render Active Notes Ledger Lines */}
          {distributedNotes.map((note, idx) => {
            const linesToDraw: number[] = [];

            if (note.isTreble && note.cy >= 80) {
              // Middle C (Y=80) and below
              for (let y = 80; y <= note.cy; y += 10) {
                linesToDraw.push(y);
              }
            } else if (note.isTreble && note.cy <= 20) {
              // Upper Ledger lines (Y <= 20)
              for (let y = 20; y >= note.cy; y -= 10) {
                linesToDraw.push(y);
              }
            } else if (!note.isTreble && note.cy <= 100) {
              // Bass upper ledger lines (Y <= 100)
              for (let y = 100; y >= note.cy; y -= 10) {
                linesToDraw.push(y);
              }
            } else if (!note.isTreble && note.cy >= 160) {
              // Bass lower ledger lines (Y >= 160)
              for (let y = 160; y <= note.cy; y += 10) {
                linesToDraw.push(y);
              }
            }

            return linesToDraw.map((y, lIdx) => (
              <line
                key={`ledger-note-${idx}-${lIdx}`}
                x1={note.cx - 15}
                y1={y}
                x2={note.cx + 15}
                y2={y}
                stroke="#d4d4d8"
                strokeWidth="1.5"
                pointerEvents="none"
              />
            ));
          })}

          {/* Render Note Symbol graphics */}
          {distributedNotes.map((note, idx) => {
            const isAccidental = note.accidental !== "";
            const activeSource = physicalActiveSources?.[note.midi] || "mouse";
            
            // Dynamic colorful rendering matching visual piano sources
            let noteColor = themeAccentColor;
            if (activeSource === "midi") noteColor = "#10b981"; // Vibrant Emerald
            else if (activeSource === "computer") noteColor = "#ec4899"; // Fuchsia
            else if (activeSource === "file") noteColor = "#3b82f6"; // Blue

            // Notes stems point up if low pitch, down if high pitch
            const stemUp = note.cy > 50;

            return (
              <g key={`note-score-${idx}`} className="transition-all duration-100" pointerEvents="none">
                {/* Note Glow Aura */}
                <ellipse
                  cx={note.cx}
                  cy={note.cy}
                  rx="10"
                  ry="7"
                  transform={`rotate(-20, ${note.cx}, ${note.cy})`}
                  fill={noteColor}
                  opacity="0.3"
                  className="animate-pulse"
                />

                {/* Left accidental symbol (♯ or ♭) if present */}
                {isAccidental && (
                  <text
                    x={note.cx - 16}
                    y={note.cy + 5}
                    className="font-semibold text-xs text-center drop-shadow-sm select-none"
                    style={{ fill: noteColor, fontSize: "12px", fontFamily: "sans-serif" }}
                  >
                    {note.accidental}
                  </text>
                )}

                {/* Classic Rotated Notehead Oval */}
                <ellipse
                  cx={note.cx}
                  cy={note.cy}
                  rx="6.5"
                  ry="4.5"
                  transform={`rotate(-20, ${note.cx}, ${note.cy})`}
                  fill={noteColor}
                  stroke="#ffffff"
                  strokeWidth="1"
                />

                {/* Note Text name helper above the notehead */}
                <text
                  x={note.cx}
                  y={note.cy - 8}
                  textAnchor="middle"
                  className="text-[7px] font-bold fill-zinc-100 uppercase"
                >
                  {note.name}
                </text>

                {/* Note stem drawing */}
                <line
                  x1={stemUp ? note.cx + 6 : note.cx - 6}
                  y1={note.cy}
                  x2={stemUp ? note.cx + 6 : note.cx - 6}
                  y2={stemUp ? note.cy - 24 : note.cy + 24}
                  stroke="#e4e4e7"
                  strokeWidth="1.2"
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
