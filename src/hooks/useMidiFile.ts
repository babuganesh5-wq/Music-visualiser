/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from "react";
// @ts-ignore
import MidiParser from "midi-parser-js";
import { NoteEvent, RecordedNote } from "../types";

interface UseMidiFileProps {
  playNote: (midi: number, velocity?: number) => void;
  stopNote: (midi: number) => void;
}

export function useMidiFile({ playNote, stopNote }: UseMidiFileProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackTime, setPlaybackTime] = useState(0);
  const [bpm, setBpm] = useState(120);
  const [timeSignature, setTimeSignature] = useState("4/4");
  const [keySignature, setKeySignature] = useState("C");
  const [fileDuration, setFileDuration] = useState(0); // in seconds
  const [parsedNotes, setParsedNotes] = useState<NoteEvent[]>([]);
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0); // 0.5x, 0.75x, 1x, 1.25x, 1.5x

  const lastPlaybackTimeRef = useRef(0);
  const playNoteRef = useRef(playNote);
  const stopNoteRef = useRef(stopNote);

  // Keep references updated
  useEffect(() => {
    playNoteRef.current = playNote;
    stopNoteRef.current = stopNote;
  }, [playNote, stopNote]);

  // Keep track of which note IDs have been triggered to active in this session
  // or use a clean timer index
  const activeTriggeredNotes = useRef<Set<string>>(new Set());
  const activeReleasedNotes = useRef<Set<string>>(new Set());

  // Handle parsing a MIDI file buffer
  const parseMidiBuffer = (arrayBuffer: ArrayBuffer) => {
    try {
      const byteArray = new Uint8Array(arrayBuffer);
      const parsed = MidiParser.parse(byteArray);
      
      if (!parsed) {
        throw new Error("MidiParser returned empty result.");
      }

      console.log("Parsed MIDI raw:", parsed);

      // Extract time division
      const ticksPerBeat = parsed.timeDivision || 480;
      let detectedBpm = 120;
      let detectedTimeSig = "4/4";
      let detectedKeySig = "C";

      // Scan first for BPM and key signatures in any tracks
      parsed.track.forEach((track: any) => {
        if (!track.event) return;
        track.event.forEach((ev: any) => {
          if (ev.type === 255 && ev.metaEvent) {
            const subType = ev.metaEvent.type;
            // Set Tempo: 81 (0x51)
            if (subType === 81) {
              // Tempo is microseconds per quarter note
              let microSec = 0;
              if (Array.isArray(ev.metaEvent.data)) {
                const data = ev.metaEvent.data;
                microSec = (data[0] << 16) | (data[1] << 8) | data[2];
              } else if (typeof ev.metaEvent.data === "number") {
                microSec = ev.metaEvent.data;
              }
              if (microSec > 0) {
                detectedBpm = Math.round(60000000 / microSec);
              }
            }
            // Time Signature: 88 (0x58)
            else if (subType === 88 && Array.isArray(ev.metaEvent.data)) {
              const num = ev.metaEvent.data[0];
              const denPow = ev.metaEvent.data[1];
              detectedTimeSig = `${num}/${Math.pow(2, denPow)}`;
            }
            // Key Signature: 89 (0x59)
            else if (subType === 89 && Array.isArray(ev.metaEvent.data)) {
              // Format key signature as name
              const sf = ev.metaEvent.data[0]; // sharps/flats count
              const mi = ev.metaEvent.data[1]; // 0=major, 1=minor
              // basic map
              const majorKeys = ["Cb", "Gb", "Db", "Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#"];
              const keyIdx = sf + 7; // offset from Cb at index 0
              if (keyIdx >= 0 && keyIdx < majorKeys.length) {
                detectedKeySig = majorKeys[keyIdx] + (mi === 1 ? "m" : "");
              }
            }
          }
        });
      });

      setBpm(detectedBpm);
      setTimeSignature(detectedTimeSig);
      setKeySignature(detectedKeySig);

      // Extracted Notes array
      const notes: NoteEvent[] = [];

      // Determine which tracks actually have note events
      const tracksWithNotes = parsed.track.filter((t: any) => {
        return t.event && t.event.some((e: any) => e.type === 9 || e.type === 8);
      });

      parsed.track.forEach((track: any, trackIdx: number) => {
        if (!track.event) return;

        let currentTick = 0;
        // Keep track of pending active note-on events to find their corresponding note-off duration
        const noteTracker = new Map<number, { tickStart: number; velocity: number }>();

        track.event.forEach((ev: any) => {
          currentTick += ev.deltaTime;

          if (ev.type === 9) {
            // Note On
            const [note, velocity] = ev.data;
            if (velocity > 0) {
              noteTracker.set(note, { tickStart: currentTick, velocity });
            } else {
              // treat velocity 0 as note off
              const pending = noteTracker.get(note);
              if (pending) {
                const startBeat = pending.tickStart / ticksPerBeat;
                const endBeat = currentTick / ticksPerBeat;
                const startSec = startBeat * (60 / detectedBpm);
                const durationSec = (endBeat - startBeat) * (60 / detectedBpm);

                // Hand detection:
                // Rule: If 2 tracks with notes, track 0 = right (pink), track 1 = left (green)
                // Fallback / Auto-split: notes < 60 are left hand, >= 60 are right hand
                let hand: "left" | "right" = "right";
                if (tracksWithNotes.length === 2) {
                  const actualTrackRank = tracksWithNotes.indexOf(track);
                  hand = actualTrackRank === 0 ? "right" : "left";
                } else {
                  hand = note < 60 ? "left" : "right";
                }

                notes.push({
                  id: `${note}-${pending.tickStart}-${trackIdx}`,
                  noteNumber: note,
                  startTime: startSec,
                  duration: durationSec,
                  hand,
                  velocity: pending.velocity / 127,
                });
                noteTracker.delete(note);
              }
            }
          } else if (ev.type === 8) {
            // Note Off
            const [note, velocity] = ev.data;
            const pending = noteTracker.get(note);
            if (pending) {
              const startBeat = pending.tickStart / ticksPerBeat;
              const endBeat = currentTick / ticksPerBeat;
              const startSec = startBeat * (60 / detectedBpm);
              const durationSec = (endBeat - startBeat) * (60 / detectedBpm);

              let hand: "left" | "right" = "right";
              if (tracksWithNotes.length === 2) {
                const actualTrackRank = tracksWithNotes.indexOf(track);
                hand = actualTrackRank === 0 ? "right" : "left";
              } else {
                hand = note < 60 ? "left" : "right";
              }

              notes.push({
                id: `${note}-${pending.tickStart}-${trackIdx}`,
                noteNumber: note,
                startTime: startSec,
                duration: durationSec,
                hand,
                velocity: pending.velocity / 127,
              });
              noteTracker.delete(note);
            }
          }
        });

        // Clear any unfinished notes
        noteTracker.forEach((pending, note) => {
          const startBeat = pending.tickStart / ticksPerBeat;
          const endBeat = currentTick / ticksPerBeat;
          const startSec = startBeat * (60 / detectedBpm);
          const durationSec = Math.max((endBeat - startBeat) * (60 / detectedBpm), 0.5);

          let hand: "left" | "right" = "right";
          if (tracksWithNotes.length === 2) {
            const actualTrackRank = tracksWithNotes.indexOf(track);
            hand = actualTrackRank === 0 ? "right" : "left";
          } else {
            hand = note < 60 ? "left" : "right";
          }

          notes.push({
            id: `${note}-${pending.tickStart}-${trackIdx}`,
            noteNumber: note,
            startTime: startSec,
            duration: durationSec,
            hand,
            velocity: pending.velocity / 127,
          });
        });
      });

      // Sort notes by start time
      notes.sort((a, b) => a.startTime - b.startTime);

      setParsedNotes(notes);
      
      const maxDuration = notes.reduce((max, n) => Math.max(max, n.startTime + n.duration), 0);
      setFileDuration(maxDuration);

      // Re-initialize playback states
      setPlaybackTime(0);
      lastPlaybackTimeRef.current = 0;
      activeTriggeredNotes.current.clear();
      activeReleasedNotes.current.clear();

      console.log(`Parsed ${notes.length} notes, duration = ${maxDuration.toFixed(2)}s`);
    } catch (err) {
      console.error("Failed to parse MIDI file:", err);
      alert("Error parsing MIDI file. Please check if it's a valid standard MIDI (.mid) file.");
    }
  };

  // Run the playback progression frame timer
  useEffect(() => {
    if (!isPlaying) return;

    let animFrame: number;
    let lastTime = performance.now();

    const update = (time: number) => {
      const delta = (time - lastTime) / 1000; // in seconds
      lastTime = time;

      setPlaybackTime((prevTime) => {
        const nextTime = prevTime + delta * playbackSpeed;
        if (nextTime >= fileDuration && fileDuration > 0) {
          setIsPlaying(false);
          return fileDuration;
        }

        // Trigger notes playing in real-time
        const curTime = lastPlaybackTimeRef.current;
        parsedNotes.forEach((n) => {
          // Play note trigger
          if (n.startTime > curTime && n.startTime <= nextTime && !activeTriggeredNotes.current.has(n.id)) {
            activeTriggeredNotes.current.add(n.id);
            playNoteRef.current(n.noteNumber, n.velocity);
          }
          // Stop note trigger
          const noteEnd = n.startTime + n.duration;
          if (noteEnd > curTime && noteEnd <= nextTime && !activeReleasedNotes.current.has(n.id)) {
            activeReleasedNotes.current.add(n.id);
            stopNoteRef.current(n.noteNumber);
          }
        });

        lastPlaybackTimeRef.current = nextTime;
        return nextTime;
      });

      animFrame = requestAnimationFrame(update);
    };

    animFrame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(animFrame);
  }, [isPlaying, parsedNotes, fileDuration, playbackSpeed]);

  const togglePlay = () => {
    if (parsedNotes.length === 0) return;
    setIsPlaying(!isPlaying);
  };

  const stopPlayback = () => {
    setIsPlaying(false);
    setPlaybackTime(0);
    lastPlaybackTimeRef.current = 0;
    activeTriggeredNotes.current.clear();
    activeReleasedNotes.current.clear();

    // Trigger stop on all active sounds
    parsedNotes.forEach((n) => {
      stopNoteRef.current(n.noteNumber);
    });
  };

  const seekToTime = (time: number) => {
    const targetTime = Math.max(0, Math.min(time, fileDuration));
    
    // Stop all notes that are currently playing to prevent ringing
    parsedNotes.forEach((n) => {
      stopNoteRef.current(n.noteNumber);
    });

    setPlaybackTime(targetTime);
    lastPlaybackTimeRef.current = targetTime;

    // Reset scheduled active indicators
    activeTriggeredNotes.current.clear();
    activeReleasedNotes.current.clear();

    // Re-fill notes that started before targetTime and end after targetTime to prevent sound skips
    // However, during rapid drag seeking, we generally don't want to play random sounds.
    // So we just mark all notes starting before targetTime as already triggered/released
    parsedNotes.forEach((n) => {
      if (n.startTime < targetTime) {
        activeTriggeredNotes.current.add(n.id);
      }
      if (n.startTime + n.duration < targetTime) {
        activeReleasedNotes.current.add(n.id);
      }
    });
  };

  return {
    parsedNotes,
    isPlaying,
    playbackTime,
    bpm,
    setBpm,
    timeSignature,
    keySignature,
    fileDuration,
    playbackSpeed,
    setPlaybackSpeed,
    parseMidiBuffer,
    togglePlay,
    stopPlayback,
    seekToTime,
  };
}
