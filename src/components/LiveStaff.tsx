/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from "react";
// @ts-ignore
import { Renderer, Stave, StaveConnector, StaveNote, Voice, Formatter, Annotation } from "vexflow";
import { NoteEvent } from "../types";

interface LiveStaffProps {
  parsedNotes: NoteEvent[];
  playbackTime: number;
  bpm: number;
  timeSignature: string;
  keySignature: string;
  isLiveMode: boolean; // true if keys or midi, false if playing file
}

function midiToVexFlowPitch(midi: number): string {
  const keys = ["c", "c#", "d", "d#", "e", "f", "f#", "g", "g#", "a", "a#", "b"];
  const noteIdx = midi % 12;
  const octave = Math.floor(midi / 12) - 1;
  const acc = keys[noteIdx].replace("#", "##"); // VexFlow style sharp
  return `${keys[noteIdx].charAt(0)}/${octave}`;
}

export default function LiveStaff({
  parsedNotes,
  playbackTime,
  bpm,
  timeSignature,
  keySignature,
  isLiveMode,
}: LiveStaffProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playheadRef = useRef<HTMLDivElement | null>(null);
  const [hasError, setHasError] = useState(false);

  // Configure bar parameters
  const beatsPerBar = 4; // standard 4/4
  const beatSec = 60 / bpm;
  const barDurationSec = beatsPerBar * beatSec;

  // Determine current bar range
  const currentBar = Math.floor(playbackTime / barDurationSec);
  const currentVisibleBarStart = Math.floor(currentBar / 4) * 4;

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;
    container.innerHTML = "";
    setHasError(false);

    try {
      const width = container.clientWidth || 800;
      const height = 120;
      const staveXOffset = 40;
      const availableWidth = width - staveXOffset - 20;
      const staveWidth = availableWidth / 4;

      const renderer = new Renderer(container, Renderer.Backends.SVG);
      renderer.resize(width, height);
      const ctx = renderer.getContext();

      // We render 4 bars starting from currentVisibleBarStart
      for (let barIdx = 0; barIdx < 4; barIdx++) {
        const absoluteBar = currentVisibleBarStart + barIdx;
        const xPos = staveXOffset + barIdx * staveWidth;

        // Create treble/bass staves
        const staveTreble = new Stave(xPos, -15, staveWidth);
        const staveBass = new Stave(xPos, 45, staveWidth);

        // Add details to the very first visible bar
        if (barIdx === 0) {
          staveTreble.addClef("treble");
          staveTreble.addTimeSignature(timeSignature);
          staveTreble.addKeySignature(keySignature);

          staveBass.addClef("bass");
          staveBass.addTimeSignature(timeSignature);
          staveBass.addKeySignature(keySignature);
        }

        staveTreble.setContext(ctx).draw();
        staveBass.setContext(ctx).draw();

        // Connect the left-most staves of the system with a bracket
        if (barIdx === 0) {
          const brace = new StaveConnector(staveTreble, staveBass);
          brace.setType(StaveConnector.type.BRACE);
          brace.setContext(ctx).draw();

          const lineLeft = new StaveConnector(staveTreble, staveBass);
          lineLeft.setType(StaveConnector.type.SINGLE);
          lineLeft.setContext(ctx).draw();
        }

        // Connect the right-most staves
        if (barIdx === 3) {
          const lineRight = new StaveConnector(staveTreble, staveBass);
          lineRight.setType(StaveConnector.type.SINGLE_RIGHT);
          lineRight.setContext(ctx).draw();
        }

        // Render notes for this bar from parsed MIDI file
        if (!isLiveMode) {
          const barStartTime = absoluteBar * barDurationSec;
          const barEndTime = barStartTime + barDurationSec;

          // Find notes belonging to this bar
          const barNotes = parsedNotes.filter(
            (n) => n.startTime >= barStartTime && n.startTime < barEndTime
          );

          if (barNotes.length > 0) {
            // Draw visual notes on stave if they are clean
            // To prevent formatting crashes, we'll draw simple notes or annotations on the staves
            barNotes.slice(0, 4).forEach((note, noteIdx) => {
              const relTime = note.startTime - barStartTime;
              const noteX = xPos + (relTime / barDurationSec) * staveWidth;

              ctx.save();
              ctx.fillStyle = note.hand === "right" ? "#FF00FF" : "#00FF00";
              ctx.strokeStyle = note.hand === "right" ? "#CC00CC" : "#00CC00";
              
              // Draw simple circles to represent notes elegantly and immune to VexFlow tick formatting errors
              const isTreble = note.noteNumber >= 60;
              const noteY = isTreble 
                ? 15 - Math.min(Math.max((note.noteNumber - 60) * 1.5, -15), 15) // treble notes range
                : 75 - Math.min(Math.max((note.noteNumber - 48) * 1.5, -15), 15); // bass notes range

              ctx.beginPath();
              ctx.arc(noteX + 8, noteY, 4, 0, Math.PI * 2, false);
              ctx.fill();
              ctx.stroke();

              // note stem
              ctx.beginPath();
              ctx.moveTo(noteX + 11, noteY);
              ctx.lineTo(noteX + 11, noteY - 12);
              ctx.stroke();

              ctx.restore();
            });
          }
        }
      }

      // Live mode custom rolling note render (buffered note)
      if (isLiveMode && parsedNotes.length > 0) {
        // Render last 8 played notes across the 4 bar space
        parsedNotes.slice(-16).forEach((note, idx) => {
          const stepWidth = (availableWidth) / 16;
          const noteX = staveXOffset + idx * stepWidth;

          ctx.save();
          ctx.fillStyle = note.hand === "right" ? "#FF00FF" : "#00FF00";
          ctx.strokeStyle = note.hand === "right" ? "#CC00CC" : "#00CC00";

          const isTreble = note.noteNumber >= 60;
          const noteY = isTreble 
            ? 15 - Math.min(Math.max((note.noteNumber - 60) * 2, -15), 15)
            : 75 - Math.min(Math.max((note.noteNumber - 48) * 2, -15), 15);

          ctx.beginPath();
          ctx.arc(noteX + 8, noteY, 4, 0, Math.PI * 2, false);
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(noteX + 11, noteY);
          ctx.lineTo(noteX + 11, noteY - 12);
          ctx.stroke();

          ctx.restore();
        });
      }

    } catch (err) {
      console.warn("VexFlow LiveStaff layout exception:", err);
      setHasError(true);
    }
  }, [parsedNotes, currentVisibleBarStart, isLiveMode, bpm, timeSignature, keySignature]);

  // Handle Playhead rendering
  useEffect(() => {
    const playhead = playheadRef.current;
    const container = containerRef.current;
    if (!playhead || !container || isLiveMode) return;

    const width = container.clientWidth || 800;
    const staveXOffset = 40;
    const availableWidth = width - staveXOffset - 20;
    const staveWidth = availableWidth / 4;

    // Calculate relative percentage through active 4-bar block
    const maxBlockSec = 4 * barDurationSec;
    const elapsedInBlock = playbackTime - currentVisibleBarStart * barDurationSec;
    const fraction = Math.max(0, Math.min(elapsedInBlock / maxBlockSec, 1.0));

    const playheadX = staveXOffset + fraction * availableWidth;
    playhead.style.transform = `translateX(${playheadX}px)`;
  }, [playbackTime, currentVisibleBarStart, barDurationSec, isLiveMode]);

  return (
    <div className="w-full h-full relative" id="vexflow-live-staff-container">
      {/* Red vertical playhead */}
      {!isLiveMode && !hasError && (
        <div
          ref={playheadRef}
          className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-10 transition-transform duration-75 pointer-events-none"
          style={{ height: "120px" }}
        />
      )}

      {hasError ? (
        <div className="flex items-center justify-center h-full text-slate-500 font-mono text-sm uppercase">
          Re-routed to Static Grand Staff
        </div>
      ) : (
        <div
          ref={containerRef}
          className="w-full h-full flex justify-center items-center overflow-hidden"
        />
      )}
    </div>
  );
}
