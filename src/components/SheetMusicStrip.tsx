/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SheetMusicMode, NoteEvent } from "../types";
import StaticStaff from "./StaticStaff";
import LiveStaff from "./LiveStaff";
import NotePreview from "./NotePreview";

interface SheetMusicStripProps {
  sheetMusicMode: SheetMusicMode;
  parsedNotes: NoteEvent[];
  playbackTime: number;
  bpm: number;
  timeSignature: string;
  keySignature: string;
  isLiveMode: boolean;
  theme: "pink-green" | "blue-orange" | "gold-teal";
}

export default function SheetMusicStrip({
  sheetMusicMode,
  parsedNotes,
  playbackTime,
  bpm,
  timeSignature,
  keySignature,
  isLiveMode,
  theme,
}: SheetMusicStripProps) {
  return (
    <div
      className="hidden md:block w-full h-[120px] bg-white text-black border-b border-zinc-800 overflow-hidden relative"
      id="sheet-music-strip"
    >
      {sheetMusicMode === "static" && (
        <StaticStaff
          bpm={bpm}
          timeSignature={timeSignature}
          keySignature={keySignature}
        />
      )}
      
      {sheetMusicMode === "live" && (
        <LiveStaff
          parsedNotes={parsedNotes}
          playbackTime={playbackTime}
          bpm={bpm}
          timeSignature={timeSignature}
          keySignature={keySignature}
          isLiveMode={isLiveMode}
        />
      )}

      {sheetMusicMode === "preview" && (
        <NotePreview
          parsedNotes={parsedNotes}
          playbackTime={playbackTime}
          theme={theme}
        />
      )}
    </div>
  );
}
