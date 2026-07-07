/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const START_MIDI = 48; // C3
export const END_MIDI = 95;   // B6 (total 48 notes, 28 white, 20 black)

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export function midiToName(midi: number): string {
  const octave = Math.floor(midi / 12) - 1;
  const noteIdx = midi % 12;
  return `${NOTE_NAMES[noteIdx]}${octave}`;
}

export function isBlackKey(midi: number): boolean {
  const noteIdx = midi % 12;
  return [1, 3, 6, 8, 10].includes(noteIdx);
}

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Get list of all white keys in our range
export function getWhiteKeysInRange(startMidi = START_MIDI, endMidi = END_MIDI): number[] {
  const keys: number[] = [];
  for (let m = startMidi; m <= endMidi; m++) {
    if (!isBlackKey(m)) {
      keys.push(m);
    }
  }
  return keys;
}

// Get list of all notes in range
export function getNotesInRange(startMidi = START_MIDI, endMidi = END_MIDI): number[] {
  const keys: number[] = [];
  for (let m = startMidi; m <= endMidi; m++) {
    keys.push(m);
  }
  return keys;
}
