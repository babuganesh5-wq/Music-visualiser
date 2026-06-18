/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

const CHORD_TEMPLATES = [
  { name: "", suffix: "Major", intervals: [0, 4, 7] },
  { name: "min", suffix: "Minor", intervals: [0, 3, 7] },
  { name: "7", suffix: "Dominant 7th", intervals: [0, 4, 7, 10] },
  { name: "maj7", suffix: "Major 7th", intervals: [0, 4, 7, 11] },
  { name: "min7", suffix: "Minor 7th", intervals: [0, 3, 7, 10] },
  { name: "Sus4", suffix: "Suspended 4th", intervals: [0, 5, 7] },
  { name: "Sus2", suffix: "Suspended 2nd", intervals: [0, 2, 7] },
  { name: "dim", suffix: "Diminished", intervals: [0, 3, 6] },
  { name: "dim7", suffix: "Diminished 7th", intervals: [0, 3, 6, 9] },
  { name: "aug", suffix: "Augmented", intervals: [0, 4, 8] },
  { name: "6", suffix: "Major 6th", intervals: [0, 4, 7, 9] },
  { name: "m6", suffix: "Minor 6th", intervals: [0, 3, 7, 9] },
];

export interface DetectedChord {
  name: string;      // Short display name (e.g., "C# min", "G# 7")
  fullName: string;  // Long name (e.g., "C# Minor", "G# Dominant 7th")
  root: string;      // Root note (e.g., "C#")
  notes: string[];   // Individual member notes (e.g., ["C#", "E", "G#"])
}

/**
 * Detects the chord from a list of currently active MIDI note numbers.
 */
export function detectChord(midiNotes: number[]): DetectedChord | null {
  if (midiNotes.length < 3) return null;

  // 1. Get unique pitch classes (value 0 to 11)
  const pitchClasses = Array.from(new Set(midiNotes.map((n) => n % 12))).sort((a, b) => a - b);

  // 2. We test each pitch class in our active set as a potential Root.
  for (const rootCandidate of pitchClasses) {
    // Determine offsets of all active pitch classes relative to this root
    const relativeOffsets = pitchClasses.map((pc) => (pc - rootCandidate + 12) % 12);
    const offsetSet = new Set(relativeOffsets);

    // Try to match offsets against chord templates
    for (const template of CHORD_TEMPLATES) {
      // Check if all needed intervals are present in our active sets
      const isMatch = template.intervals.every((interval) => offsetSet.has(interval));

      if (isMatch) {
        // Build the chord member note names
        const rootName = NOTE_NAMES[rootCandidate];
        
        // Map interval offsets back to actual note names
        const chordNotes = template.intervals.map((interval) => {
          const noteIndex = (rootCandidate + interval) % 12;
          return NOTE_NAMES[noteIndex];
        });

        const shortName = `${rootName}${template.name ? " " + template.name : ""}`;
        const fullName = `${rootName} ${template.suffix}`;

        return {
          name: shortName,
          fullName: fullName,
          root: rootName,
          notes: chordNotes,
        };
      }
    }
  }

  // Fallback for 2-note intervals or power chords if 3+ is not fully matched
  if (pitchClasses.length >= 2) {
    const root = pitchClasses[0];
    const offset = (pitchClasses[1] - root + 12) % 12;

    if (offset === 7) {
      return {
        name: `${NOTE_NAMES[root]} 5`,
        fullName: `${NOTE_NAMES[root]} Power Chord`,
        root: NOTE_NAMES[root],
        notes: [NOTE_NAMES[root], NOTE_NAMES[(root + 7) % 12]],
      };
    }
  }

  return null;
}
