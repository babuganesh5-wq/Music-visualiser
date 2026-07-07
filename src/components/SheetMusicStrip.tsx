/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SheetMusicMode, NoteEvent } from "../types";
import InteractiveGrandStaff from "./InteractiveGrandStaff";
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
  isMobilePortrait?: boolean;
  isShortScreen?: boolean;
  
  // Interactive communication callbacks
  activeKeys: Set<number>;
  physicalActiveKeys: Set<number>;
  physicalActiveSources?: Record<number, "mouse" | "computer" | "midi" | "file">;
  onNoteOn?: (midi: number) => void;
  onNoteOff?: (midi: number) => void;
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
  isMobilePortrait = false,
  isShortScreen = false,
  activeKeys,
  physicalActiveKeys,
  physicalActiveSources = {},
  onNoteOn,
  onNoteOff,
}: SheetMusicStripProps) {
  return (
    <div
      className={`w-full ${isShortScreen ? "h-[90px]" : isMobilePortrait ? "h-[105px]" : "h-[155px]"} ${isShortScreen ? "" : "sm:h-[185px]"} bg-zinc-950 text-white border-b border-zinc-900 overflow-hidden relative shrink-0`}
      id="sheet-music-strip"
    >
      {sheetMusicMode === "static" && (
        <InteractiveGrandStaff
          activeKeys={activeKeys}
          physicalActiveKeys={physicalActiveKeys}
          physicalActiveSources={physicalActiveSources}
          onNoteOn={onNoteOn}
          onNoteOff={onNoteOff}
          keySignature={keySignature}
          theme={theme}
          isMobilePortrait={isMobilePortrait}
          isShortScreen={isShortScreen}
        />
      )}
      
      {sheetMusicMode === "live" && (
        <InteractiveGrandStaff
          activeKeys={activeKeys}
          physicalActiveKeys={physicalActiveKeys}
          physicalActiveSources={physicalActiveSources}
          onNoteOn={onNoteOn}
          onNoteOff={onNoteOff}
          keySignature={keySignature}
          theme={theme}
          isMobilePortrait={isMobilePortrait}
          isShortScreen={isShortScreen}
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
