/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from "react";
import * as Tone from "tone";
import { midiToName } from "../utils/noteUtils";

// Soundfont piano sampler mapping using flat notations (e.g. Db3, Eb3, Gb3, Ab3, Bb3)
const SAMPLE_MAP = {
  C3: "C3.mp3",
  Db3: "Db3.mp3",
  D3: "D3.mp3",
  Eb3: "Eb3.mp3",
  E3: "E3.mp3",
  F3: "F3.mp3",
  Gb3: "Gb3.mp3",
  G3: "G3.mp3",
  Ab3: "Ab3.mp3",
  A3: "A3.mp3",
  Bb3: "Bb3.mp3",
  B3: "B3.mp3",

  C4: "C4.mp3",
  Db4: "Db4.mp3",
  D4: "D4.mp3",
  Eb4: "Eb4.mp3",
  E4: "E4.mp3",
  F4: "F4.mp3",
  Gb4: "Gb4.mp3",
  G4: "G4.mp3",
  Ab4: "Ab4.mp3",
  A4: "A4.mp3",
  Bb4: "Bb4.mp3",
  B4: "B4.mp3",

  C5: "C5.mp3",
  Db5: "Db5.mp3",
  D5: "D5.mp3",
  Eb5: "Eb5.mp3",
  E5: "E5.mp3",
  F5: "F5.mp3",
  Gb5: "Gb5.mp3",
  G5: "G5.mp3",
  Ab5: "Ab5.mp3",
  A5: "A5.mp3",
  Bb5: "Bb5.mp3",
  B5: "B5.mp3",

  C6: "C6.mp3",
  Db6: "Db6.mp3",
  D6: "D6.mp3",
  Eb6: "Eb6.mp3",
  E6: "E6.mp3",
  F6: "F6.mp3",
  Gb6: "Gb6.mp3",
  G6: "G6.mp3",
  Ab6: "Ab6.mp3",
  A6: "A6.mp3",
  Bb6: "Bb6.mp3",
  B6: "B6.mp3",
};

export function useAudioEngine() {
  const [samplerLoaded, setSamplerLoaded] = useState(false);
  const [sustainActive, setSustainActive] = useState(false);
  const [volume, setVolume] = useState(0.8); // 0 to 1 value
  const samplerRef = useRef<Tone.Sampler | null>(null);
  const synthRef = useRef<Tone.PolySynth | null>(null);

  // Keep track of which midi notes are active physically (pressed)
  const pressedNotesRef = useRef<Set<number>>(new Set());
  // Keep track of notes that are currently sustained (on pedal down)
  const sustainedNotesRef = useRef<Set<number>>(new Set());

  // Web Audio Context initialization
  const initAudio = async () => {
    if (Tone.getContext().state !== "running") {
      await Tone.start();
      console.log("Tone.js Web Audio Context started!");
    }
  };

  useEffect(() => {
    // 1. Initialize PolySynth (glorious triangle oscillator fallback)
    const fallbackSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: "triangle" },
      envelope: { attack: 0.02, decay: 0.1, sustain: 0.3, release: 1.5 }
    }).toDestination();
    synthRef.current = fallbackSynth;

    // 2. Initialize Sampler (Acoustic Grand Piano)
    const sampler = new Tone.Sampler({
      urls: SAMPLE_MAP,
      baseUrl: "https://gleitz.github.io/midi-js-soundfonts/MusyngKite/acoustic_grand_piano-mp3/",
      onload: () => {
        console.log("Acoustic Grand Piano Sampler loaded successfully!");
        setSamplerLoaded(true);
      },
      onerror: (err) => {
        console.warn("Sampler load failed, relying on PolySynth fallback.", err);
        setSamplerLoaded(false);
      }
    }).toDestination();
    samplerRef.current = sampler;

    // Set initial volumes
    fallbackSynth.volume.value = Tone.gainToDb(0.8);
    sampler.volume.value = Tone.gainToDb(0.8);

    // Register global key listener for spacebar (sustain pedal)
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        setSustainActive(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        setSustainActive(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      
      fallbackSynth.dispose();
      sampler.dispose();
    };
  }, []);

  // Update volume when changed in UI
  useEffect(() => {
    const dbValue = Tone.gainToDb(volume);
    if (samplerRef.current) samplerRef.current.volume.value = dbValue;
    if (synthRef.current) synthRef.current.volume.value = dbValue;
  }, [volume]);

  // Handle sustain pedal release
  useEffect(() => {
    if (!sustainActive) {
      // Release all notes that are in sustained state but NOT currently pressed physically
      sustainedNotesRef.current.forEach((midi) => {
        if (!pressedNotesRef.current.has(midi)) {
          const noteName = midiToName(midi);
          if (samplerLoaded && samplerRef.current) {
            samplerRef.current.triggerRelease(noteName);
          } else if (synthRef.current) {
            synthRef.current.triggerRelease(noteName);
          }
        }
      });
      sustainedNotesRef.current.clear();
    }
  }, [sustainActive, samplerLoaded]);

  const playNote = async (midi: number, velocity: number = 0.8) => {
    await initAudio();
    const noteName = midiToName(midi);
    pressedNotesRef.current.add(midi);

    // If pedal is down, mark it as sustained too
    if (sustainActive) {
      sustainedNotesRef.current.add(midi);
    }

    if (samplerLoaded && samplerRef.current) {
      samplerRef.current.triggerAttack(noteName, Tone.now(), velocity);
    } else if (synthRef.current) {
      synthRef.current.triggerAttack(noteName, Tone.now(), velocity);
    }
  };

  const stopNote = (midi: number) => {
    const noteName = midiToName(midi);
    pressedNotesRef.current.delete(midi);

    // If sustain pedal is NOT held, release immediately
    // If sustain is active, we KEEP playing and defer release until pedal is released
    if (!sustainActive) {
      if (samplerLoaded && samplerRef.current) {
        samplerRef.current.triggerRelease(noteName);
      } else if (synthRef.current) {
        synthRef.current.triggerRelease(noteName);
      }
    } else {
      // It is held by pedal
      sustainedNotesRef.current.add(midi);
    }
  };

  return {
    playNote,
    stopNote,
    volume,
    setVolume,
    sustainActive,
    toggleSustain: () => setSustainActive(prev => !prev),
    samplerLoaded,
    initAudio,
    activeMidiNotes: pressedNotesRef,
    sustainedMidiNotes: sustainedNotesRef,
  };
}
