/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { NoteEvent } from "../types";

export interface TutorialSong {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  keySignature: string;
  timeSignature: string;
  chordProgression: string[]; // list of main chords
  melodyPhrases: {
    label: string;       // e.g., "Intro"
    notation: string;    // e.g., "C# F# (C# G#)x6 F# E"
  }[];
  demoNotes: NoteEvent[]; // synth note sequence for demo play
}

// Helper to generate a note event quickly
function n(midi: number, start: number, dur: number, hand: "left" | "right" = "right"): NoteEvent {
  return {
    id: `note-${midi}-${start}-${Math.random().toString(36).substr(2, 4)}`,
    noteNumber: midi,
    startTime: start,
    duration: dur,
    hand,
  };
}

export const TUTORIAL_SONGS: TutorialSong[] = [
  {
    id: "thaensudare",
    title: "Thaensudare",
    artist: "PianistRam",
    bpm: 110,
    keySignature: "C#m",
    timeSignature: "4/4",
    chordProgression: ["C# min", "A Major", "F# min", "G# Sus4", "G# 7"],
    melodyPhrases: [
      {
        label: "Intro Part 1",
        notation: "C# F# (C# G#)x6 F# E",
      },
      {
        label: "Intro Part 2",
        notation: "C# F# (C# G#)x3 (C G#)x4",
      },
      {
        label: "Chorus Phrase 1",
        notation: "G# F# E D# C# C# D# E F#",
      },
      {
        label: "Chorus Phrase 2",
        notation: "G# F# E E E F# D# C# C# D# D# E F#",
      }
    ],
    demoNotes: [
      // Left Hand Chords (C# min: C#3 G#3 C#4)
      n(49, 0.0, 3.8, "left"), // C#3
      n(56, 0.0, 3.8, "left"), // G#3
      n(61, 0.0, 3.8, "left"), // C#4
      
      // Right Hand melody pattern: C#5, F#5, (C#5, G#5) x 6, F#5, E5
      n(73, 0.0, 0.25), // C#5
      n(78, 0.25, 0.25), // F#5
      n(73, 0.5, 0.2), // C#5
      n(80, 0.7, 0.2), // G#5
      n(73, 0.9, 0.2), // C#5
      n(80, 1.1, 0.2), // G#5
      n(73, 1.3, 0.2), // C#5
      n(80, 1.5, 0.2), // G#5
      n(73, 1.7, 0.2), // C#5
      n(80, 1.9, 0.2), // G#5
      n(73, 2.1, 0.2), // C#5
      n(80, 2.3, 0.2), // G#5
      n(73, 2.5, 0.2), // C#5
      n(80, 2.7, 0.2), // G#5
      n(78, 3.0, 0.3), // F#5
      n(76, 3.3, 0.4), // E5

      // Left Hand A Major Chord (A2 E3 A3) at 4.0
      n(45, 4.0, 3.8, "left"), // A2
      n(52, 4.0, 3.8, "left"), // E3
      n(57, 4.0, 3.8, "left"), // A3

      // Right Hand melody part 2
      n(73, 4.0, 0.25), // C#5
      n(78, 4.25, 0.25), // F#5
      n(73, 4.5, 0.2),
      n(80, 4.7, 0.2),
      n(73, 4.9, 0.2),
      n(80, 5.1, 0.2),
      n(73, 5.3, 0.2),
      n(80, 5.5, 0.2),
      // transition notes
      n(76, 6.0, 0.3), // E5
      n(78, 6.3, 0.3), // F#5
      n(80, 6.6, 0.3), // G#5
      n(81, 7.0, 0.8), // A5

      // Left Hand F# min Chord (F#2 C#3 F#3) at 8.0
      n(42, 8.0, 3.8, "left"),
      n(49, 8.0, 3.8, "left"),
      n(54, 8.0, 3.8, "left"),

      n(80, 8.0, 0.4), // G#5
      n(78, 8.4, 0.4), // F#5
      n(76, 8.8, 0.4), // E5
      n(75, 9.2, 0.4), // D#5
      n(73, 9.6, 0.4), // C#5
      n(73, 10.0, 0.4), // C#5
      n(75, 10.4, 0.4), // D#5
      n(76, 10.8, 0.4), // E5
      n(78, 11.2, 0.6), // F#5

      // Left Hand G# Sus4 -> G# 7 chords
      n(44, 12.0, 1.8, "left"), // G#2
      n(51, 12.0, 1.8, "left"), // D#3
      n(56, 12.0, 1.8, "left"), // G#3
      
      n(80, 12.0, 0.3), // G#5
      n(78, 12.3, 0.3), // F#5
      n(76, 12.6, 0.3), // E5
      n(76, 12.9, 0.3), // E5

      n(44, 14.0, 1.8, "left"), // G#2 (dominant 7th shift)
      n(50, 14.0, 1.8, "left"), // D3 (diminished 5th element)
      n(56, 14.0, 1.8, "left"), // G#3
      
      n(76, 14.0, 0.3), // E5
      n(78, 14.3, 0.3), // F#5
      n(75, 14.6, 0.4), // D#5
      n(73, 15.0, 0.8), // C#5
    ],
  },
  {
    id: "mai_agar_kahoon",
    title: "Mai Agar Kahoon",
    artist: "Shreya & Sonu",
    bpm: 82,
    keySignature: "Dm",
    timeSignature: "4/4",
    chordProgression: ["D min", "G min", "C Major", "F Major", "A Major"],
    melodyPhrases: [
      {
        label: "Main Phrase",
        notation: "D F A D C Bb A G F G A",
      },
      {
        label: "Sargam Fill",
        notation: "Sa Re Ga Ma Pa Dha Ni Sa",
      }
    ],
    demoNotes: [
      // D Min
      n(50, 0.0, 3.8, "left"),
      n(57, 0.0, 3.8, "left"),
      n(62, 0.0, 3.8, "left"),
      
      n(62, 0.0, 0.4), // D4
      n(65, 0.4, 0.4), // F4
      n(69, 0.8, 0.4), // A4
      n(74, 1.2, 0.6), // D5
      n(72, 1.8, 0.4), // C5
      n(70, 2.2, 0.4), // Bb4
      n(69, 2.6, 0.6), // A4
      
      // G Min
      n(43, 4.0, 3.8, "left"),
      n(50, 4.0, 3.8, "left"),
      n(55, 4.0, 3.8, "left"),
      
      n(67, 4.0, 0.4), // G4
      n(70, 4.4, 0.4), // Bb4
      n(74, 4.8, 0.4), // D5
      n(72, 5.2, 0.6), // C5
      n(70, 5.8, 0.4), // Bb4
      n(69, 6.2, 0.4), // A4
      n(67, 6.6, 0.8), // G4
    ],
  },
  {
    id: "bella_ciao",
    title: "Bella Ciao",
    artist: "Folk",
    bpm: 125,
    keySignature: "Am",
    timeSignature: "4/4",
    chordProgression: ["A min", "D min", "E 7"],
    melodyPhrases: [
      {
        label: "Hook Phrase",
        notation: "E A B C A - E A B C A",
      },
      {
        label: "Climax Line",
        notation: "E B C D C B A E B C A",
      }
    ],
    demoNotes: [
      // A Minor Chord
      n(45, 0.0, 1.8, "left"),
      n(52, 0.0, 1.8, "left"),
      n(57, 0.0, 1.8, "left"),
      
      // E A B C A
      n(64, 0.0, 0.25), // E4
      n(69, 0.25, 0.25), // A4
      n(71, 0.5, 0.25), // B4
      n(72, 0.75, 0.5), // C5
      n(69, 1.25, 0.5), // A4

      // A Minor Chord
      n(45, 2.0, 1.8, "left"),
      n(52, 2.0, 1.8, "left"),
      n(57, 2.0, 1.8, "left"),

      // E A B C A
      n(64, 2.0, 0.25), // E4
      n(69, 2.25, 0.25), // A4
      n(71, 2.5, 0.25), // B4
      n(72, 2.75, 0.5), // C5
      n(69, 3.25, 0.5), // A4
    ],
  },
];
