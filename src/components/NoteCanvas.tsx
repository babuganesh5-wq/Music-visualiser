/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { forwardRef, useImperativeHandle, useRef } from "react";
import { useNotePhysics } from "../hooks/useNotePhysics";
import { ColorTheme } from "../types";

interface NoteCanvasProps {
  bpm: number;
  inputMode: "keys" | "midi" | "file";
  isPlaying: boolean;
  playbackTime: number;
  liveElapsedSeconds: number;
  theme: ColorTheme;
  onCollisionChange: (activeKeys: Set<number>) => void;
  children?: React.ReactNode;
}

export interface NoteCanvasRef {
  spawnLiveNote: (midi: number, hand: "left" | "right", colorStart: string, colorEnd: string) => void;
  releaseLiveNote: (midi: number) => void;
  setNotesList: (notes: any[]) => void;
}

const NoteCanvas = forwardRef<NoteCanvasRef, NoteCanvasProps>(
  ({ bpm, inputMode, isPlaying, playbackTime, liveElapsedSeconds, theme, onCollisionChange, children }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    const { spawnLiveNote, releaseLiveNote, setNotesList, dimensions } = useNotePhysics({
      canvasRef,
      bpm,
      inputMode,
      isPlaying,
      playbackTime,
      liveElapsedSeconds,
      theme,
      onCollisionChange,
    });

    useImperativeHandle(ref, () => ({
      spawnLiveNote,
      releaseLiveNote,
      setNotesList,
    }));

    return (
      <div
        className="w-full flex-1 relative bg-black overflow-hidden"
        style={{ minHeight: "220px" }}
        id="falling-notes-canvas-wrapper"
      >
        <canvas
          ref={canvasRef}
          id="falling-notes-canvas"
          className="absolute inset-0 w-full h-full block"
        />
        {children}
      </div>
    );
  }
);

NoteCanvas.displayName = "NoteCanvas";

export default NoteCanvas;
