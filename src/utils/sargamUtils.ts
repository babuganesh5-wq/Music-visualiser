/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const SARGAM_SYLLABLES = [
  "Sa",  // 0
  "re",  // 1 (Komal re)
  "Re",  // 2 (Shuddha Re)
  "ga",  // 3 (Komal ga)
  "Ga",  // 4 (Shuddha Ga)
  "ma",  // 5 (Shuddha ma)
  "Ma",  // 6 (Teevra Ma)
  "Pa",  // 7 (Pa)
  "dha", // 8 (Komal dha)
  "Dha", // 9 (Shuddha Dha)
  "ni",  // 10 (Komal ni)
  "Ni"   // 11 (Shuddha Ni)
];

/**
 * Gets the Sargam syllable for a MIDI note given a root MIDI note.
 * Defaults to C (semitone offset index).
 */
export function getSargamLabel(midi: number, rootMidi: number = 60): string {
  // Normalize difference to 0-11
  let diff = (midi - rootMidi) % 12;
  if (diff < 0) {
    diff += 12;
  }
  return SARGAM_SYLLABLES[diff];
}
