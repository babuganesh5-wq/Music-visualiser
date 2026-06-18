/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from "react";
import { NoteEvent } from "../types";
import { getHandColors } from "../utils/colorUtils";

interface NotePreviewProps {
  parsedNotes: NoteEvent[];
  playbackTime: number;
  theme: "pink-green" | "blue-orange" | "gold-teal";
}

export default function NotePreview({ parsedNotes, playbackTime, theme }: NotePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animFrame: number;

    const render = () => {
      if (!canvas || !ctx) return;
      
      const W = canvas.parentElement?.clientWidth || canvas.width || 800;
      const H = canvas.parentElement?.clientHeight || canvas.height || 120;
      
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }

      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, W, H);

      // Draw horizontal baseline
      ctx.strokeStyle = "#222222";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, H - 20);
      ctx.lineTo(W, H - 20);
      ctx.stroke();

      // Label "Note Preview (2s Lookahead)"
      ctx.fillStyle = "#666666";
      ctx.font = "9px monospace";
      ctx.fillText("NOTE PREVIEW (2S LOOKAHEAD)", 10, 15);

      // 48 notes from MIDI 48 to 95
      const noteWidth = W / 48;
      const lookahead = 2.0; // 2 seconds lookahead

      parsedNotes.forEach((note) => {
        const relativeStart = note.startTime - playbackTime;
        
        // Check if note falls within our 2s lookahead window
        if (relativeStart >= 0 && relativeStart <= lookahead) {
          const x = (note.noteNumber - 48) * noteWidth;
          const y = (H - 20) - (relativeStart / lookahead) * (H - 30);
          
          const colors = getHandColors(note.hand, theme);
          
          ctx.fillStyle = colors.start;
          
          // Draw round rect for piano roll block
          const rx = x + 1;
          const ry = y - 4; // center vertically on y
          const rw = Math.max(noteWidth - 2, 2);
          const rh = 8; // fixed height

          ctx.beginPath();
          ctx.ellipse(rx + rw/2, ry + rh/2, rw/2, rh/2, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      animFrame = requestAnimationFrame(render);
    };

    animFrame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animFrame);
  }, [parsedNotes, playbackTime, theme]);

  return (
    <div className="w-full h-full relative" id="note-preview-canvas-container">
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}
