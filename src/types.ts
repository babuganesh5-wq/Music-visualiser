/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ColorTheme = "pink-green" | "blue-orange" | "gold-teal";
export type InputMode = "keys" | "midi" | "file";
export type SheetMusicMode = "static" | "live" | "preview";

export interface NoteEvent {
  id: string;
  noteNumber: number;
  startTime: number; // In beats or seconds
  duration: number;  // In beats or seconds
  hand: "left" | "right";
  velocity?: number;
}

export interface FallingNote {
  id: string;
  noteNumber: number;
  y: number;          // top relative or absolute position
  height: number;     // calculated visual block height
  colorStart: string;
  colorEnd: string;
  hand: "left" | "right";
  active: boolean;    // is currently playing
  spawnTime: number;  // performance.now() or playback timestamp
  endTime?: number;   // when note was released (for live play)
}

export interface RecordedNote {
  note: number;
  time: number;       // relative start time
  duration: number;
  channel: number;
  hand: "left" | "right";
}
