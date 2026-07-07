/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";
import { FallingNote } from "../types";
import { START_MIDI, END_MIDI, isBlackKey, getWhiteKeysInRange } from "../utils/noteUtils";

interface UseNotePhysicsProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  bpm: number;
  inputMode: "keys" | "midi" | "file";
  isPlaying: boolean; // For playback
  playbackTime: number; // For MIDI files
  liveElapsedSeconds: number; // For live play
  theme: "pink-green" | "blue-orange" | "gold-teal";
  onCollisionChange: (activeKeys: Set<number>) => void;
  startMidi?: number;
  endMidi?: number;
}

export interface KeyGeometry {
  midi: number;
  isBlack: boolean;
  x: number;
  width: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
  size: number;
}

export function useNotePhysics({
  canvasRef,
  bpm,
  inputMode,
  isPlaying,
  playbackTime,
  liveElapsedSeconds,
  theme,
  onCollisionChange,
  startMidi = START_MIDI,
  endMidi = END_MIDI,
}: UseNotePhysicsProps) {
  const notesRef = useRef<FallingNote[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const animationFrameId = useRef<number | null>(null);
  const geometriesRef = useRef<Map<number, KeyGeometry>>(new Map());
  const activeKeysRef = useRef<Set<number>>(new Set());

  // Handle dimensions
  const [dimensions, setDimensions] = useState({ width: 800, height: 400 });

  // Calculate coordinates for white and black keys
  const calculateGeometries = (width: number, height: number) => {
    const geometries = new Map<number, KeyGeometry>();
    const whiteKeys = getWhiteKeysInRange(startMidi, endMidi);
    const numWhiteKeys = whiteKeys.length;
    const whiteWidth = width / numWhiteKeys;
    const blackWidth = whiteWidth * 0.58;

    // First assign white keys
    whiteKeys.forEach((midi, idx) => {
      geometries.set(midi, {
        midi,
        isBlack: false,
        x: idx * whiteWidth,
        width: whiteWidth,
      });
    });

    // Then assign black keys based on white key indexes
    let currentWhiteIdx = 0;
    for (let m = startMidi; m <= endMidi; m++) {
      if (isBlackKey(m)) {
        // Find which white index is to the left of this black key
        const leftWhiteIdx = currentWhiteIdx - 1;
        const boundaryX = (leftWhiteIdx + 1) * whiteWidth;
        geometries.set(m, {
          midi: m,
          isBlack: true,
          x: boundaryX - blackWidth / 2,
          width: blackWidth,
        });
      } else {
        currentWhiteIdx++;
      }
    }

    geometriesRef.current = geometries;
  };

  useEffect(() => {
    calculateGeometries(dimensions.width, dimensions.height);
  }, [startMidi, endMidi, dimensions]);

  // Add a live note block
  const spawnLiveNote = (midi: number, hand: "left" | "right", colorStart: string, colorEnd: string) => {
    const newNote: FallingNote = {
      id: `${midi}-${performance.now()}`,
      noteNumber: midi,
      y: 0,
      height: 0,
      colorStart,
      colorEnd,
      hand,
      active: true,
      spawnTime: liveElapsedSeconds,
    };
    notesRef.current.push(newNote);
  };

  // Release a live note block
  const releaseLiveNote = (midi: number) => {
    notesRef.current.forEach((n) => {
      if (n.noteNumber === midi && n.active) {
        n.active = false;
        n.endTime = liveElapsedSeconds;
      }
    });
  };

  // Get current active notes list (e.g. for display)
  const setNotesList = (newNotes: FallingNote[]) => {
    notesRef.current = newNotes;
  };

  // Resize canvas handler
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const parentWidth = canvas.parentElement?.offsetWidth || rect.width || window.innerWidth;
      const parentHeight = canvas.parentElement?.offsetHeight || rect.height || 300;

      canvas.width = parentWidth;
      canvas.height = parentHeight;
      setDimensions({ width: parentWidth, height: parentHeight });
      calculateGeometries(parentWidth, parentHeight);
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    
    // Quick double check after a short timeout to make sure dimensions are right
    const t = setTimeout(handleResize, 100);

    return () => {
      window.removeEventListener("resize", handleResize);
      clearTimeout(t);
    };
  }, [canvasRef]);

  // Main animation frame loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let lastTime = performance.now();

    const loop = (time: number) => {
      ctx.clearRect(0, 0, dimensions.width, dimensions.height);

      // Current playhead clock
      const currentTime = inputMode === "file" ? playbackTime : liveElapsedSeconds;

      // Speed configuration: (BPM / 120) * BASE_SPEED
      // BASE_SPEED = 180px per second (3px per frame at 120 BPM)
      const speed = (bpm / 120) * 180; 

      // Draw horizontal keyboard border gradient
      const bottomGlowGradient = ctx.createLinearGradient(0, dimensions.height - 2, dimensions.width, dimensions.height);
      bottomGlowGradient.addColorStop(0, "#FF00FF");
      bottomGlowGradient.addColorStop(0.5, "#00FF00");
      bottomGlowGradient.addColorStop(1, "#FF00FF");
      ctx.fillStyle = bottomGlowGradient;
      ctx.fillRect(0, dimensions.height - 3, dimensions.width, 3);

      const currentlyColliding = new Set<number>();
      const currentNotes = notesRef.current;
      const updatedNotes: FallingNote[] = [];

      // Draw and update falling notes
      for (let i = 0; i < currentNotes.length; i++) {
        const note = currentNotes[i];
        const geom = geometriesRef.current.get(note.noteNumber);
        if (!geom) continue;

        // Calculate start & end relative positions
        let noteYStart = 0;
        let noteHeight = 0;

        if (inputMode === "file") {
          // MIDI File mode: position calculated from playback time
          const startDelta = note.spawnTime - currentTime;
          const durationSec = note.endTime ? (note.endTime - note.spawnTime) : 0.5;

          // bottom of note represents start time
          // if startDelta is > 0, note is in the future (above keyboard)
          const yBottom = dimensions.height - (startDelta * speed);
          const yTop = yBottom - (durationSec * speed);

          noteYStart = yTop;
          noteHeight = yBottom - yTop;
        } else {
          // Live playing mode
          const startDelta = currentTime - note.spawnTime;
          const duration = note.active
            ? startDelta
            : ((note.endTime || currentTime) - note.spawnTime);

          const yBottom = dimensions.height - (currentTime - note.spawnTime - startDelta) * speed; 
          // Wait, actually:
          // A live note starts falling at spawning.
          // Bottom edge descends towards H.
          // Let's say bottom of bar is at:
          // yBottom = H - (time_since_release_or_completed) * speed
          // But actually, it stays anchored to bottom while active!
          let yBot = dimensions.height;
          if (!note.active && note.endTime) {
            const timePassedSinceRelease = currentTime - note.endTime;
            yBot = dimensions.height - (timePassedSinceRelease * speed);
          }
          const yTop = yBot - (duration * speed);

          noteYStart = yTop;
          noteHeight = yBot - yTop;
        }

        // Draw note if visible
        if (noteYStart + noteHeight > -100 && noteYStart < dimensions.height + 100) {
          // Note is within viewport
          ctx.save();
          // Glow effect on active blocks
          if (noteYStart + noteHeight >= dimensions.height - 10 && noteYStart <= dimensions.height) {
            ctx.shadowBlur = 15;
            ctx.shadowColor = note.colorStart;
          }

          // rounded rectangle
          const r = 6; // border radius
          const x = geom.x + 2;
          const y = noteYStart;
          const w = Math.max(geom.width - 4, 3);
          const h = noteHeight;

          if (h > 2) {
            const grad = ctx.createLinearGradient(x, y, x, y + h);
            grad.addColorStop(0, note.colorStart);
            grad.addColorStop(1, note.colorEnd);
            ctx.fillStyle = grad;

            ctx.beginPath();
            ctx.moveTo(x + r, y);
            ctx.lineTo(x + w - r, y);
            ctx.quadraticCurveTo(x + w, y, x + w, y + r);
            ctx.lineTo(x + w, y + h - r);
            ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
            ctx.lineTo(x + r, y + h);
            ctx.quadraticCurveTo(x, y + h, x, y + h - r);
            ctx.lineTo(x, y + r);
            ctx.quadraticCurveTo(x, y, x + r, y);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          // Check for collision with keyboard boundary (Y = dimensions.height)
          const isColliding = noteYStart + noteHeight >= dimensions.height - 2 && noteYStart <= dimensions.height;
          if (isColliding) {
            currentlyColliding.add(note.noteNumber);

            // Spawn sparkles at collision point
            if (Math.random() < 0.4) {
              const particleX = geom.x + Math.random() * geom.width;
              particlesRef.current.push({
                x: particleX,
                y: dimensions.height - 3,
                vx: (Math.random() - 0.5) * 4,
                vy: -Math.random() * 5 - 2,
                color: note.colorStart,
                alpha: 1.0,
                size: Math.random() * 3 + 2,
              });
            }
          }

          // Keep note if it hasn't completely passed the keyboard
          if (noteYStart < dimensions.height + 50) {
            updatedNotes.push(note);
          }
        }
      }

      notesRef.current = updatedNotes;

      // Update and draw particles
      const activeParticles: Particle[] = [];
      const parts = particlesRef.current;
      for (let p = 0; p < parts.length; p++) {
        const part = parts[p];
        part.x += part.vx;
        part.y += part.vy;
        part.vy += 0.1; // gravity
        part.alpha -= 0.02;

        if (part.alpha > 0) {
          ctx.save();
          ctx.globalAlpha = part.alpha;
          ctx.fillStyle = part.color;
          ctx.beginPath();
          ctx.arc(part.x, part.y, part.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          activeParticles.push(part);
        }
      }
      particlesRef.current = activeParticles;

      // Handle collision events mapping to app state
      const prevActiveKeys = activeKeysRef.current;
      let keysChanged = false;
      if (currentlyColliding.size !== prevActiveKeys.size) {
        keysChanged = true;
      } else {
        for (const k of currentlyColliding) {
          if (!prevActiveKeys.has(k)) {
            keysChanged = true;
            break;
          }
        }
      }

      if (keysChanged) {
        activeKeysRef.current = currentlyColliding;
        onCollisionChange(currentlyColliding);
      }

      animationFrameId.current = requestAnimationFrame(loop);
    };

    animationFrameId.current = requestAnimationFrame(loop);

    return () => {
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
    };
  }, [dimensions, bpm, inputMode, playbackTime, liveElapsedSeconds, onCollisionChange]);

  return {
    spawnLiveNote,
    releaseLiveNote,
    setNotesList,
    geometries: geometriesRef.current,
    dimensions,
  };
}
