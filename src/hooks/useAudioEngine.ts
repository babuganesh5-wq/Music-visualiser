/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from "react";
import * as Tone from "tone";
import { midiToName } from "../utils/noteUtils";

// Soundfont instruments base config from nbrosowsky's CDN-backed high quality samples
const BASE_SAMPLE_URL = "https://cdn.jsdelivr.net/gh/nbrosowsky/tonejs-instruments@master/samples/";

export type InstrumentType = "piano" | "clarinet" | "flute" | "violin" | "guitar";

const PIANO_MAP = {
  "A0": "A0.mp3", "C1": "C1.mp3", "D#1": "Ds1.mp3", "F#1": "Fs1.mp3",
  "A1": "A1.mp3", "C2": "C2.mp3", "D#2": "Ds2.mp3", "F#2": "Fs2.mp3",
  "A2": "A2.mp3", "C3": "C3.mp3", "D#3": "Ds3.mp3", "F#3": "Fs3.mp3",
  "A3": "A3.mp3", "C4": "C4.mp3", "D#4": "Ds4.mp3", "F#4": "Fs4.mp3",
  "A4": "A4.mp3", "C5": "C5.mp3", "D#5": "Ds5.mp3", "F#5": "Fs5.mp3",
  "A5": "A5.mp3", "C6": "C6.mp3", "D#6": "Ds6.mp3", "F#6": "Fs6.mp3",
  "A6": "A6.mp3", "C7": "C7.mp3", "D#7": "Ds7.mp3", "F#7": "Fs7.mp3",
  "A7": "A7.mp3"
};

const GUITAR_MAP = {
  "F#1": "Fs1.mp3", "A1": "A1.mp3", "C2": "C2.mp3", "D#2": "Ds2.mp3",
  "F#2": "Fs2.mp3", "A2": "A2.mp3", "C3": "C3.mp3", "D#3": "Ds3.mp3",
  "F#3": "Fs3.mp3", "A3": "A3.mp3", "C4": "C4.mp3", "D#4": "Ds4.mp3",
  "F#4": "Fs4.mp3", "A4": "A4.mp3", "C5": "C5.mp3", "D#5": "Ds5.mp3"
};

const VIOLIN_MAP = {
  "G3": "G3.mp3", "A3": "A3.mp3", "C4": "C4.mp3", "D#4": "Ds4.mp3",
  "F#4": "Fs4.mp3", "A4": "A4.mp3", "C5": "C5.mp3", "D#5": "Ds5.mp3",
  "F#5": "Fs5.mp3", "A5": "A5.mp3", "C6": "C6.mp3", "D#6": "Ds6.mp3",
  "F#6": "Fs6.mp3"
};

const FLUTE_MAP = {
  "A3": "A3.mp3", "C4": "C4.mp3", "D#4": "Ds4.mp3", "F#4": "Fs4.mp3",
  "A4": "A4.mp3", "C5": "C5.mp3", "D#5": "Ds5.mp3", "F#5": "Fs5.mp3",
  "A5": "A5.mp3", "C6": "C6.mp3", "D#6": "Ds6.mp3", "F#6": "Fs6.mp3",
  "A6": "A6.mp3", "C7": "C7.mp3", "D#7": "Ds7.mp3"
};

const CLARINET_MAP = {
  "F2": "F2.mp3", "A#2": "As2.mp3", "D3": "D3.mp3", "F3": "F3.mp3",
  "A#3": "As3.mp3", "D4": "D4.mp3", "F4": "F4.mp3", "A#4": "As4.mp3",
  "D5": "D5.mp3", "F5": "F5.mp3", "A#5": "As5.mp3", "D6": "D6.mp3"
};

const INSTRUMENT_SAMPLES_CONFIG: Record<InstrumentType, { path: string; urls: Record<string, string> }> = {
  piano: {
    path: "piano/",
    urls: PIANO_MAP
  },
  guitar: {
    path: "guitar-acoustic/",
    urls: GUITAR_MAP
  },
  violin: {
    path: "violin/",
    urls: VIOLIN_MAP
  },
  flute: {
    path: "flute/",
    urls: FLUTE_MAP
  },
  clarinet: {
    path: "clarinet/",
    urls: CLARINET_MAP
  }
};

export function useAudioEngine() {
  const [instrument, setInstrumentState] = useState<InstrumentType>("piano");
  const [instrumentLoading, setInstrumentLoading] = useState(false);
  const [sustainActive, setSustainActive] = useState(false);
  const [volume, setVolume] = useState(0.85);

  // Studio Effects State
  const [reverbEnabled, setReverbEnabled] = useState(true);
  const [reverbDecay, setReverbDecay] = useState(2.8); // used for room size multiplier (0.1 to 1.0)
  const [reverbWet, setReverbWet] = useState(0.35); // 0 to 1

  const [tremoloEnabled, setTremoloEnabled] = useState(false);
  const [tremoloFreq, setTremoloFreq] = useState(5.5); // 0.5Hz to 15.0Hz
  const [tremoloDepth, setTremoloDepth] = useState(0.5); // 0 to 1

  // Keep references to effects nodes
  const mainGainRef = useRef<Tone.Gain | null>(null);
  const tremoloRef = useRef<Tone.Tremolo | null>(null);
  const reverbRef = useRef<Tone.JCReverb | null>(null);
  const delayRef = useRef<Tone.FeedbackDelay | null>(null);

  // Cached samplers
  const samplersRef = useRef<Record<string, Tone.Sampler | null>>({});
  // Active synthesized synths per voice mode
  const synthsRef = useRef<Record<string, Tone.PolySynth | null>>({});

  // Keep track of active notes
  const pressedNotesRef = useRef<Set<number>>(new Set());
  const sustainedNotesRef = useRef<Set<number>>(new Set());

  // Local audio state representation
  const [audioState, setAudioState] = useState<string>("suspended");

  // Web Audio Context initialization
  const initAudio = () => {
    try {
      if (Tone.getContext().state !== "running") {
        Tone.start().catch((err) => {
          console.warn("Failed to resume Tone.js Context inside promise:", err);
        });
        console.log("Audio Engine context start triggered successfully!");
      }
      setAudioState(Tone.getContext().state);
    } catch (err) {
      console.warn("Failed to start Tone.js Context:", err);
    }
  };

  // Keep audio state in sync with actual context and auto-unmute on any human interaction
  useEffect(() => {
    // Standard silent resume trigger
    const autoResume = async () => {
      try {
        if (Tone.getContext().state !== "running") {
          await Tone.start();
          console.log("Audio Engine context auto-resumed on user interaction!");
        }
        setAudioState(Tone.getContext().state);
        
        // If successfully running, strip down the listeners
        if (Tone.getContext().state === "running") {
          removeListeners();
        }
      } catch (err) {
        // quiet failure
      }
    };

    const removeListeners = () => {
      window.removeEventListener("click", autoResume);
      window.removeEventListener("pointerdown", autoResume);
      window.removeEventListener("keydown", autoResume);
      window.removeEventListener("touchstart", autoResume);
      window.removeEventListener("mousedown", autoResume);
    };

    // Listen to standard interaction triggers globally
    window.addEventListener("click", autoResume, { passive: true });
    window.addEventListener("pointerdown", autoResume, { passive: true });
    window.addEventListener("keydown", autoResume, { passive: true });
    window.addEventListener("touchstart", autoResume, { passive: true });
    window.addEventListener("mousedown", autoResume, { passive: true });

    // Periodically query just in case it changes
    const interval = setInterval(() => {
      const state = Tone.getContext().state;
      setAudioState(state);
      if (state === "running") {
        removeListeners();
      }
    }, 1000);

    return () => {
      clearInterval(interval);
      removeListeners();
    };
  }, []);

  // Helper: setup DSP routing chain
  useEffect(() => {
    // 1. Gain Node controlling general volume
    const gainNode = new Tone.Gain();
    gainNode.gain.value = volume;
    mainGainRef.current = gainNode;

    // 2. Tremolo Studio FX (modulation)
    const tremolo = new Tone.Tremolo({
      frequency: tremoloFreq,
      depth: tremoloDepth,
      wet: tremoloEnabled ? tremoloDepth : 0
    }).start();
    tremoloRef.current = tremolo;

    // 3. JCReverb (Beautiful synchronous acoustic space emulator - V1 style)
    const safeRoomSize = 0.3 + (reverbDecay / 8.0) * 0.65;
    const reverb = new Tone.JCReverb({
      roomSize: Math.max(0.2, Math.min(0.98, safeRoomSize)),
      wet: reverbEnabled ? reverbWet : 0
    });
    reverbRef.current = reverb;

    // 4. Premium Grand Hall Delay line (adds immense spatial beauty and warmth to the notes)
    const hallDelay = new Tone.FeedbackDelay({
      delayTime: 0.38, // 380ms gorgeous stereo reflection delay
      feedback: 0.28,  // warm smooth tail
      wet: reverbEnabled ? Math.min(0.22, reverbWet * 0.55) : 0 // blend gently depending on reverb setting
    });
    delayRef.current = hallDelay;

    // Chain: Instrument Source -> Tremolo -> Reverb -> Feedback Delay -> Destination
    gainNode.chain(tremolo, reverb, hallDelay, Tone.getDestination());

    // Initialize custom synthesis engines
    initializeSynthesizers(gainNode);

    // Initial sampler load for Grand Steinberg Piano
    loadSamplerPreset("piano", gainNode);

    // Register sustain pedal keyboard hooks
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

      // Clean up nodes
      gainNode.dispose();
      tremolo.dispose();
      reverb.dispose();
      hallDelay.dispose();

      // Dispose all active samplers
      Object.values(samplersRef.current).forEach((s: any) => s?.dispose());
      Object.values(synthsRef.current).forEach((y: any) => y?.dispose());
    };
  }, []);

  // Initialize high-precision custom synthesizer voices
  const initializeSynthesizers = (outputNode: Tone.InputNode) => {
    // Grand Piano model synth
    const pianoSynth = new Tone.PolySynth(Tone.Synth).connect(outputNode);
    pianoSynth.set({
      oscillator: { type: "triangle" },
      envelope: { attack: 0.012, decay: 0.25, sustain: 0.45, release: 0.8 }
    });
    synthsRef.current["piano"] = pianoSynth;

    // Clarinet woodwind synth
    const clarinetSynth = new Tone.PolySynth(Tone.Synth).connect(outputNode);
    clarinetSynth.set({
      oscillator: { type: "square" },
      envelope: { attack: 0.04, decay: 0.2, sustain: 0.8, release: 0.3 }
    });
    synthsRef.current["clarinet"] = clarinetSynth;

    // Flute soft synth
    const fluteSynth = new Tone.PolySynth(Tone.Synth).connect(outputNode);
    fluteSynth.set({
      oscillator: { type: "sine" },
      envelope: { attack: 0.08, decay: 0.3, sustain: 0.7, release: 0.4 }
    });
    synthsRef.current["flute"] = fluteSynth;

    // Violin espresso bow string synth
    const violinSynth = new Tone.PolySynth(Tone.Synth).connect(outputNode);
    violinSynth.set({
      oscillator: { type: "sawtooth" },
      envelope: { attack: 0.15, decay: 0.4, sustain: 0.85, release: 0.6 }
    });
    synthsRef.current["violin"] = violinSynth;

    // Nylon pluck guitar synth
    const guitarSynth = new Tone.PolySynth(Tone.Synth).connect(outputNode);
    guitarSynth.set({
      oscillator: { type: "triangle" },
      envelope: { attack: 0.006, decay: 0.7, sustain: 0.1, release: 0.9 }
    });
    synthsRef.current["guitar"] = guitarSynth;
  };

  // Dynamically load high-quality Soundfont samplers on-demand
  const loadSamplerPreset = (preset: InstrumentType, outNode: Tone.InputNode) => {
    if (samplersRef.current[preset]) {
      return; // Already cached
    }

    setInstrumentLoading(true);
    const config = INSTRUMENT_SAMPLES_CONFIG[preset];
    const soundfontUrl = `${BASE_SAMPLE_URL}${config.path}`;

    const sampler = new Tone.Sampler({
      urls: config.urls,
      baseUrl: soundfontUrl,
      onload: () => {
        console.log(`Soundfont preset loaded successfully: ${preset}`);
        setInstrumentLoading(false);
      },
      onerror: (err) => {
        console.warn(`Soundfont preset loading failed for "${preset}". Falling back to custom synthesizers.`, err);
        setInstrumentLoading(false);
        // Clean up failed sampler so fallback is played
        try {
          sampler.dispose();
        } catch (e) {
          // ignore double-dispose
        }
        samplersRef.current[preset] = null;
      }
    }).connect(outNode);

    samplersRef.current[preset] = sampler;
  };

  // Update volume gain node
  useEffect(() => {
    if (mainGainRef.current) {
      mainGainRef.current.gain.rampTo(volume, 0.05);
    }
  }, [volume]);

  // Update Reverb & Ambient Delay Settings dynamically
  useEffect(() => {
    if (reverbRef.current) {
      reverbRef.current.wet.rampTo(reverbEnabled ? reverbWet : 0, 0.1);
      const safeRoomSize = 0.3 + (reverbDecay / 8.0) * 0.65;
      const finalRoomSize = Math.max(0.2, Math.min(0.98, safeRoomSize));
      // Safe, compliant roomSize configuration supporting both Signal interface and direct assign fallback
      if (reverbRef.current.roomSize && typeof reverbRef.current.roomSize === "object") {
        (reverbRef.current.roomSize as any).value = finalRoomSize;
      } else {
        (reverbRef.current as any).roomSize = finalRoomSize;
      }
    }
    if (delayRef.current) {
      delayRef.current.wet.rampTo(reverbEnabled ? Math.min(0.22, reverbWet * 0.55) : 0, 0.1);
    }
  }, [reverbEnabled, reverbDecay, reverbWet]);

  // Update Tremolo Settings dynamically
  useEffect(() => {
    if (tremoloRef.current) {
      tremoloRef.current.wet.rampTo(tremoloEnabled ? tremoloDepth : 0, 0.1);
      tremoloRef.current.frequency.rampTo(tremoloFreq, 0.1);
      tremoloRef.current.depth.rampTo(tremoloDepth, 0.1);
    }
  }, [tremoloEnabled, tremoloFreq, tremoloDepth]);

  // Handle instrument choice
  const setInstrument = async (inst: InstrumentType) => {
    setInstrumentState(inst);
    if (mainGainRef.current) {
      loadSamplerPreset(inst, mainGainRef.current);
    }
  };

  // Handle sustain pedal release
  useEffect(() => {
    if (!sustainActive) {
      sustainedNotesRef.current.forEach((midi) => {
        if (!pressedNotesRef.current.has(midi)) {
          const noteName = midiToName(midi);
          const activeSampler = samplersRef.current[instrument];
          
          if (activeSampler && activeSampler.loaded) {
            activeSampler.triggerRelease(noteName, Tone.now());
          } else {
            synthsRef.current[instrument]?.triggerRelease(noteName, Tone.now());
          }
        }
      });
      sustainedNotesRef.current.clear();
    }
  }, [sustainActive, instrument]);

  // Trigger sound play
  const playNote = (midi: number, velocity: number = 0.8) => {
    initAudio();
    const noteName = midiToName(midi);
    pressedNotesRef.current.add(midi);

    if (sustainActive) {
      sustainedNotesRef.current.add(midi);
    }

    const activeSampler = samplersRef.current[instrument];
    if (activeSampler && activeSampler.loaded) {
      activeSampler.triggerAttack(noteName, Tone.now(), velocity);
    } else {
       // Fallback synthesizer plays INSTANTLY with zero delay!
      synthsRef.current[instrument]?.triggerAttack(noteName, Tone.now(), velocity);
    }
  };

  // Stop note play
  const stopNote = (midi: number) => {
    const noteName = midiToName(midi);
    pressedNotesRef.current.delete(midi);

    if (!sustainActive) {
      const activeSampler = samplersRef.current[instrument];
      if (activeSampler && activeSampler.loaded) {
        activeSampler.triggerRelease(noteName, Tone.now());
      } else {
        synthsRef.current[instrument]?.triggerRelease(noteName, Tone.now());
      }
    } else {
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
    initAudio,
    activeMidiNotes: pressedNotesRef,
    sustainedMidiNotes: sustainedNotesRef,

    // Expose instrument systems
    instrument,
    setInstrument,
    instrumentLoading,

    // Expose studio FX systems
    reverbEnabled,
    setReverbEnabled,
    reverbDecay,
    setReverbDecay,
    reverbWet,
    setReverbWet,

    tremoloEnabled,
    setTremoloEnabled,
    tremoloFreq,
    setTremoloFreq,
    tremoloDepth,
    setTremoloDepth,

    // Exposure of Web Audio state
    audioState,
  };
}
