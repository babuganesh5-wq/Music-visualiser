/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import { getNotesInRange, getWhiteKeysInRange, isBlackKey, midiToName, START_MIDI, END_MIDI } from "../utils/noteUtils";
import { getSargamLabel } from "../utils/sargamUtils";
import { getHandColors } from "../utils/colorUtils";
import { ColorTheme } from "../types";

interface PianoKeyboardProps {
  activeKeys: Set<number>; // currently colliding keys
  physicalActiveKeys: Set<number>; // physically pressed keys
  physicalActiveSources?: Record<number, "mouse" | "computer" | "midi" | "file">;
  onNoteOn: (midi: number) => void;
  onNoteOff: (midi: number) => void;
  showNoteLabels: boolean;
  showSargamLabels: boolean;
  rootNoteMidi: number; // default C = 60
  theme: ColorTheme;
  startMidi?: number;
  endMidi?: number;
  isShortScreen?: boolean;
}

export default function PianoKeyboard({
  activeKeys,
  physicalActiveKeys,
  physicalActiveSources = {},
  onNoteOn,
  onNoteOff,
  showNoteLabels,
  showSargamLabels,
  rootNoteMidi,
  theme,
  startMidi = START_MIDI,
  endMidi = END_MIDI,
  isShortScreen = false,
}: PianoKeyboardProps) {
  const isMouseDownRef = useRef(false);
  const activeTouchesRef = useRef<Map<number, number>>(new Map()); // TouchID -> Midi note
  const mouseActiveKeysRef = useRef<Set<number>>(new Set());

  // Combine both types of active keys to determine highlighting and color rendering
  const isKeyActive = (midi: number) => {
    return activeKeys.has(midi) || physicalActiveKeys.has(midi);
  };

  // Determine active color for a key
  const getKeyStyle = (midi: number, isBlack: boolean) => {
    const active = isKeyActive(midi);
    if (!active) {
      return isBlack 
        ? "bg-zinc-950 text-white border-zinc-800" 
        : "bg-zinc-200 text-zinc-800 border-zinc-300";
    }

    // Determine hand color
    // Use pitch split for keyboard hover look: < 60 is left, >= 60 is right
    const hand = midi < 60 ? "left" : "right";
    const colors = getHandColors(hand, theme);

    if (isBlack) {
      return `glow-black-active text-white border-transparent`;
    } else {
      return `glow-white-active text-zinc-90 w-full h-full border-transparent`;
    }
  };

  const getActiveBackground = (midi: number, isBlack: boolean) => {
    if (!isKeyActive(midi)) return {};
    const source = physicalActiveSources?.[midi] || "mouse";

    // Dynamic, distinctive, and vibrant gradients based on source
    let startColor = "";
    let endColor = "";

    if (source === "computer") {
      // Fuchsia-Purple theme for desktop keyboard input
      startColor = "#e879f9";
      endColor = "#a855f7";
    } else if (source === "midi") {
      // Emerald-Green theme for physical external MIDI controller
      startColor = "#34d399";
      endColor = "#059669";
    } else if (source === "file") {
      // Sky-Blue theme for synced MIDI stream playback
      startColor = "#38bdf8";
      endColor = "#2563eb";
    } else {
      // Default Touch/Screen click (from hand configuration setup)
      const hand = midi < 60 ? "left" : "right";
      const colors = getHandColors(hand, theme);
      startColor = colors.start;
      endColor = colors.end;
    }

    return {
      background: `linear-gradient(to bottom, ${startColor}, ${endColor})`,
      boxShadow: `0 0 16px ${startColor}, 0 0 4px ${endColor}`,
    };
  };

  const whiteKeys = getWhiteKeysInRange(startMidi, endMidi);
  const allNotes = getNotesInRange(startMidi, endMidi);

  const handleKeyInteractionStart = (midi: number) => {
    if (!mouseActiveKeysRef.current.has(midi)) {
      mouseActiveKeysRef.current.add(midi);
      onNoteOn(midi);
    }
  };

  const handleKeyInteractionEnd = (midi: number) => {
    if (mouseActiveKeysRef.current.has(midi)) {
      mouseActiveKeysRef.current.delete(midi);
      onNoteOff(midi);
    }
  };

  // Mouse drag play support
  useEffect(() => {
    const handleMouseUpGlobal = () => {
      isMouseDownRef.current = false;
      // Release all mouse active keys to prevent stuck notes on drag-out
      mouseActiveKeysRef.current.forEach((midi) => {
        onNoteOff(midi);
      });
      mouseActiveKeysRef.current.clear();
    };
    window.addEventListener("mouseup", handleMouseUpGlobal);
    return () => window.removeEventListener("mouseup", handleMouseUpGlobal);
  }, [onNoteOff]);

  // Multi-touch handler
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.preventDefault();
    const container = e.currentTarget;
    const rect = container.getBoundingClientRect();
    const changedTouches = Array.from(e.changedTouches);

    changedTouches.forEach((touch: any) => {
      const touchX = touch.clientX - rect.left;
      const touchY = touch.clientY - rect.top;
      const xPct = (touchX / rect.width) * 100;
      const yPct = (touchY / rect.height) * 100;
      
      // Determine which key was tapped based on offset
      const midi = getMidiFromCoords(xPct, yPct);
      if (midi) {
        activeTouchesRef.current.set(touch.identifier, midi);
        onNoteOn(midi);
      }
    });
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    e.preventDefault();
    const container = e.currentTarget;
    const rect = container.getBoundingClientRect();
    const targetTouches = Array.from(e.targetTouches);

    targetTouches.forEach((touch: any) => {
      const touchX = touch.clientX - rect.left;
      const touchY = touch.clientY - rect.top;
      const xPct = (touchX / rect.width) * 100;
      const yPct = (touchY / rect.height) * 100;
      
      const prevMidi = activeTouchesRef.current.get(touch.identifier);
      const currentMidi = getMidiFromCoords(xPct, yPct);
      
      if (prevMidi !== currentMidi) {
        if (prevMidi) onNoteOff(prevMidi);
        if (currentMidi) {
          activeTouchesRef.current.set(touch.identifier, currentMidi);
          onNoteOn(currentMidi);
        } else {
          activeTouchesRef.current.delete(touch.identifier);
        }
      }
    });
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.preventDefault();
    const changedTouches = Array.from(e.changedTouches);

    changedTouches.forEach((touch: any) => {
      const prevMidi = activeTouchesRef.current.get(touch.identifier);
      if (prevMidi) {
        onNoteOff(prevMidi);
        activeTouchesRef.current.delete(touch.identifier);
      }
    });
  };

  const getMidiFromCoords = (pctX: number, pctY: number): number | null => {
    const numWhite = whiteKeys.length;
    const W_white = 100 / numWhite;
    const W_black = W_white * 0.58;

    // Black keys only exist in the top 60% of height (pctY < 60)
    if (pctY < 60) {
      // Check black keys first (since they overlap)
      for (let m = startMidi; m <= endMidi; m++) {
        if (isBlackKey(m)) {
          const leftWhiteMidi = m - 1;
          const idx = whiteKeys.indexOf(leftWhiteMidi);
          if (idx !== -1) {
            const left = (idx + 1) * W_white - W_black / 2;
            const right = left + W_black;
            if (pctX >= left && pctX <= right) {
              return m;
            }
          }
        }
      }
    }

    // Check white keys
    const whiteIdx = Math.floor(pctX / W_white);
    if (whiteIdx >= 0 && whiteIdx < whiteKeys.length) {
      return whiteKeys[whiteIdx];
    }

    return null;
  };

  return (
    <div className="w-full relative select-none" id="piano-keyboard-outer">
      {/* Visual bottom neon glow line above core piano */}
      <div className="h-1 w-full bg-gradient-to-r from-fuchsia-500 via-green-500 to-fuchsia-500 opacity-80" />

      {/* Piano Keyboard core */}
      <div
        className={`w-full ${isShortScreen ? "h-[85px]" : "h-[140px] sm:h-[165px] md:h-[200px]"} flex relative border-t border-zinc-900 bg-black cursor-pointer overflow-hidden touch-none`}
        onMouseDown={() => { isMouseDownRef.current = true; }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        id="piano-keyboard-container"
      >
        {/* White Keys */}
        {whiteKeys.map((midi, whiteIdx) => {
          const isNoteC = midiToName(midi).startsWith("C");
          const sargamSyllable = getSargamLabel(midi, rootNoteMidi);
          const name = midiToName(midi);

          return (
            <div
              key={`white-${midi}`}
              id={`piano-key-${midi}`}
              className={`h-full flex-1 border-r border-b border-zinc-400 select-none flex flex-col justify-end items-center ${isShortScreen ? "pb-0.5" : "pb-2 md:pb-4"} transition-all duration-75 relative ${getKeyStyle(
                midi,
                false
              )}`}
              style={getActiveBackground(midi, false)}
              onMouseDown={(e) => {
                e.preventDefault();
                handleKeyInteractionStart(midi);
              }}
              onMouseEnter={(e) => {
                if (isMouseDownRef.current) {
                  handleKeyInteractionStart(midi);
                }
              }}
              onMouseLeave={() => {
                handleKeyInteractionEnd(midi);
              }}
              onMouseUp={() => {
                handleKeyInteractionEnd(midi);
              }}
            >
              <div className={`flex flex-col items-center justify-center pointer-events-none gap-0.5 ${isShortScreen ? "text-[7px]" : "text-[9px] md:text-xxs"} font-semibold uppercase tracking-wider`}>
                {showSargamLabels && (
                  <span className={`${isKeyActive(midi) ? "text-white" : "text-emerald-700"} font-mono ${isShortScreen ? "text-[7px]" : "text-[9px]"}`}>
                    {sargamSyllable}
                  </span>
                )}
                {showNoteLabels && (
                  <span className={`${isKeyActive(midi) ? "text-white" : isNoteC ? "text-zinc-900 font-bold" : "text-zinc-600"} ${isShortScreen ? "text-[7px]" : "text-[8px] md:text-[9px]"}`}>
                    {name}
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {/* Black Keys overlaid absolute percentages */}
        {allNotes.filter(isBlackKey).map((midi) => {
          const leftWhiteMidi = midi - 1;
          const idx = whiteKeys.indexOf(leftWhiteMidi);
          if (idx === -1) return null;
          const W_white = 100 / whiteKeys.length;
          const W_black = W_white * 0.58;
          const leftPct = (idx + 1) * W_white - W_black / 2;
          const sargamSyllable = getSargamLabel(midi, rootNoteMidi);
          const name = midiToName(midi);

          return (
            <div
              key={`black-${midi}`}
              id={`piano-key-${midi}`}
              className={`h-[60%] select-none border border-black rounded-b flex flex-col justify-end items-center ${isShortScreen ? "pb-0.5" : "pb-1"} transition-all duration-75 absolute z-20 ${getKeyStyle(
                midi,
                true
              )}`}
              style={{
                left: `${leftPct}%`,
                width: `${W_black}%`,
                ...getActiveBackground(midi, true),
              }}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation(); // prevent triggering underlying white key
                handleKeyInteractionStart(midi);
              }}
              onMouseEnter={(e) => {
                if (isMouseDownRef.current) {
                  handleKeyInteractionStart(midi);
                }
              }}
              onMouseLeave={() => {
                handleKeyInteractionEnd(midi);
              }}
              onMouseUp={() => {
                handleKeyInteractionEnd(midi);
              }}
            >
              <div className={`flex flex-col items-center pointer-events-none ${isShortScreen ? "text-[6px]" : "text-[8px] md:text-xxs"} scale-90 md:scale-100 gap-0.5 font-medium tracking-tight`}>
                {showSargamLabels && <span className={`text-emerald-300 font-mono ${isShortScreen ? "text-[6px]" : "text-[8px]"}`}>{sargamSyllable}</span>}
                {showNoteLabels && <span className={`text-zinc-400 font-mono ${isShortScreen ? "text-[6px]" : "text-[7px]"}`}>{name}</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
