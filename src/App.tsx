/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useTransition } from "react";
import { useAudioEngine } from "./hooks/useAudioEngine";
import { useMidiInput } from "./hooks/useMidiInput";
import { useMidiFile } from "./hooks/useMidiFile";
import { ColorTheme, InputMode, SheetMusicMode, NoteEvent } from "./types";
import { getHandColors } from "./utils/colorUtils";
import { midiToName } from "./utils/noteUtils";
import NoteCanvas, { NoteCanvasRef } from "./components/NoteCanvas";
import SheetMusicStrip from "./components/SheetMusicStrip";
import PianoKeyboard from "./components/PianoKeyboard";
import ControlPanel from "./components/ControlPanel";
import ActiveNoteHUD from "./components/ActiveNoteHUD";
import { decodePlaybackLink, encodePlaybackLink } from "./utils/shareUtils";
import { Sparkles, Disc, Copy, Check } from "lucide-react";

// Standard Virtual Piano Map - Maps computer / laptop keyboards to premium musical notes
const COMPUTER_KEY_MAP: Record<string, number> = {
  // Lower Bass Octave White Keys (C3 to B3)
  "KeyZ": 48, // C3
  "KeyX": 50, // D3
  "KeyC": 52, // E3
  "KeyV": 53, // F3
  "KeyB": 55, // G3
  "KeyN": 57, // A3
  "KeyM": 59, // B3
  "Comma": 60, // C4
  "Period": 62, // D4
  "Slash": 64, // E4

  // Lower Bass Octave Black Keys (Accidentals)
  "KeyS": 49, // C#3
  "KeyD": 51, // D#3
  "KeyG": 54, // F#3
  "KeyH": 56, // G#3
  "KeyJ": 58, // A#3
  "KeyL": 61, // C#4
  "Semicolon": 63, // D#4

  // Middle/Upper Octave White Keys (C4 to F5)
  "KeyA": 60, // C4
  "KeyS_alternative": 62, // handled through code to avoid S key conflict
  "KeyF": 65, // F4
  "KeyG_alternative": 67, // handled through code if base row not matching
  "KeyH_alternative": 69,
  "KeyJ_alternative": 71,
  "KeyK": 72, // C5
  "Quote": 77, // F5

  // Specific high-priority middle-octave standard mapping
  // White keys: A, S, D, F, G, H, J, K, L, Semicolon, Quote
  // Black keys: W, E, T, Y, U, O, P, BracketLeft
  "KeyW": 61, // C#4
  "KeyE": 63, // D#4
  "KeyT": 66, // F#4
  "KeyY": 68, // G#4
  "KeyU": 70, // A#4
  "KeyO": 73, // C#5
  "KeyP": 75, // D#5
  "BracketLeft": 78, // F#5
};

export default function App() {
  const [songTitle, setSongTitle] = useState("Sai Piano Experience");
  const [isMobilePortrait, setIsMobilePortrait] = useState(false);
  const [isShortScreen, setIsShortScreen] = useState(false);

  useEffect(() => {
    const checkOrientation = () => {
      setIsMobilePortrait(window.innerWidth < 640 && window.innerHeight > window.innerWidth);
      setIsShortScreen(window.innerHeight < 520);
    };
    checkOrientation();
    window.addEventListener("resize", checkOrientation);
    return () => window.removeEventListener("resize", checkOrientation);
  }, []);

  const startMidi = 48; // C3
  const endMidi = isMobilePortrait ? 83 : 95; // B5 (mobile portrait) or B6 (desktop)

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [inputMode, setInputMode] = useState<InputMode>("keys");
  const [theme, setTheme] = useState<ColorTheme>("pink-green");
  const [sheetMusicMode, setSheetMusicMode] = useState<SheetMusicMode>("live");
  const [showNoteLabels, setShowNoteLabels] = useState(true);
  const [showSargamLabels, setShowSargamLabels] = useState(false);
  const [rootNoteMidi, setRootNoteMidi] = useState(60); // default C4 = 60

  const [metronomeEnabled, setMetronomeEnabled] = useState(false);
  const [, startTransition] = useTransition();

  // Colliding active keys set (from collision physics)
  const [activeKeys, setActiveKeys] = useState<Set<number>>(new Set());
  // Active keys pressed physically/electronically (for keyboard highlight feedback)
  const [physicalActiveKeys, setPhysicalActiveKeysState] = useState<Set<number>>(new Set());
  const [physicalActiveSources, setPhysicalActiveSources] = useState<Record<number, "mouse" | "computer" | "midi" | "file">>({});
  const physicalActiveKeysRef = useRef<Set<number>>(new Set());

  // Timing references for live note play mode
  const [liveElapsedSeconds, setLiveElapsedSeconds] = useState(0);
  const animationFrameId = useRef<number | null>(null);

  // Recording tracker states
  const [isRecording, setIsRecording] = useState(false);
  const [recordedNotes, setRecordedNotes] = useState<any[]>([]);
  const activeRecordingsRef = useRef<Map<number, { startTime: number; hand: "left" | "right" }>>(new Map());
  const recordingStartSecRef = useRef<number>(0);

  // Toast notifications
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isMidiParsing, setIsMidiParsing] = useState(false);

  const canvasRef = useRef<NoteCanvasRef | null>(null);

  // --- AUDIO SYNTHESIS & METRONOME CLICK ---
  const {
    playNote,
    stopNote,
    volume,
    setVolume,
    sustainActive,
    toggleSustain,
    initAudio,
    activeMidiNotes,

    instrument,
    setInstrument,
    instrumentLoading,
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
    audioState,
  } = useAudioEngine();

  // Helper to sync local physical key state list and tracking source
  const setPhysicalActiveKeys = (midi: number, add: boolean, source: "mouse" | "computer" | "midi" | "file" = "computer") => {
    const nextSet = new Set(physicalActiveKeysRef.current);
    if (add) {
      nextSet.add(midi);
    } else {
      nextSet.delete(midi);
    }
    physicalActiveKeysRef.current = nextSet;
    setPhysicalActiveKeysState(nextSet);

    setPhysicalActiveSources((prev) => {
      const next = { ...prev };
      if (add) {
        next[midi] = source;
      } else {
        delete next[midi];
      }
      return next;
    });
  };

  // Click beep trigger
  const playMetronomeBeep = (freq: number) => {
    try {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtxClass) return;
      const ctx = new AudioCtxClass();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } catch (err) {
      console.warn("Metronome clicked sound failed to trigger:", err);
    }
  };

  // --- MIDI PLAYBACK INTEGRATION ---
  const handlePlaybackPlayNote = (midi: number, velocity: number = 0.8) => {
    // Make sure we light up the key physically during MIDI playback
    setPhysicalActiveKeys(midi, true, "file");
    playNote(midi, velocity);
  };

  const handlePlaybackStopNote = (midi: number) => {
    setPhysicalActiveKeys(midi, false, "file");
    stopNote(midi);
  };

  const {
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
  } = useMidiFile({
    playNote: handlePlaybackPlayNote,
    stopNote: handlePlaybackStopNote,
  });

  // --- METRONOME CLOCK & METEOR TIMING LOOP ---
  useEffect(() => {
    let lastTime = performance.now();
    let accumulatedBeats = 0;
    let lastBeatIndex = -1;

    const tick = (now: number) => {
      const delta = (now - lastTime) / 1000;
      lastTime = now;

      setLiveElapsedSeconds((prev) => {
        const nextTime = prev + delta;
        // Metronome clock in live mode
        if (metronomeEnabled && inputMode !== "file") {
          const beatDuration = 60 / bpm;
          accumulatedBeats += delta;
          const currentBeatIndex = Math.floor(accumulatedBeats / beatDuration);

          if (currentBeatIndex !== lastBeatIndex) {
            lastBeatIndex = currentBeatIndex;
            // sound beep on beat 1 (beatIndex % 4 === 0)
            if (currentBeatIndex % 4 === 0) {
              playMetronomeBeep(1000);
            } else {
              playMetronomeBeep(600);
            }
          }
        }
        return nextTime;
      });

      animationFrameId.current = requestAnimationFrame(tick);
    };

    animationFrameId.current = requestAnimationFrame(tick);
    return () => {
      if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
    };
  }, [metronomeEnabled, bpm, inputMode]);

  // Metronome for MIDI playback
  const lastPlaybackBeatRef = useRef(-1);
  useEffect(() => {
    if (isPlaying && metronomeEnabled) {
      const beatSec = 60 / bpm;
      const currentBeat = Math.floor(playbackTime / beatSec);
      if (currentBeat !== lastPlaybackBeatRef.current) {
        lastPlaybackBeatRef.current = currentBeat;
        if (currentBeat % 4 === 0) {
          playMetronomeBeep(1000); // Beep high accent on Beat 1
        }
      }
    }
  }, [isPlaying, playbackTime, metronomeEnabled, bpm]);

  // Sync MIDI Notes to Canvas Physics Engine
  useEffect(() => {
    if (inputMode === "file" && parsedNotes.length > 0) {
      const fallingNotes = parsedNotes.map((n) => ({
        id: n.id,
        noteNumber: n.noteNumber,
        y: 0,
        height: 0,
        colorStart: getHandColors(n.hand, theme).start,
        colorEnd: getHandColors(n.hand, theme).end,
        hand: n.hand,
        active: false,
        spawnTime: n.startTime,
        endTime: n.startTime + n.duration,
      }));
      canvasRef.current?.setNotesList(fallingNotes);
    } else {
      canvasRef.current?.setNotesList([]);
    }
  }, [parsedNotes, inputMode, theme]);

  // --- PHYSICAL MIDI API INPUT HOOK ---
  const handleLiveNoteOn = (midi: number, hand: "left" | "right", velocity: number = 0.8, source: "mouse" | "computer" | "midi" | "file" = "computer") => {
    initAudio();
    playNote(midi, velocity);
    setPhysicalActiveKeys(midi, true, source);

    const colors = getHandColors(hand, theme);
    canvasRef.current?.spawnLiveNote(midi, hand, colors.start, colors.end);

    // Recording capture
    if (isRecording) {
      const elapsed = liveElapsedSeconds - recordingStartSecRef.current;
      activeRecordingsRef.current.set(midi, { startTime: elapsed, hand });
    }
  };

  const handleLiveNoteOff = (midi: number) => {
    stopNote(midi);
    setPhysicalActiveKeys(midi, false);
    canvasRef.current?.releaseLiveNote(midi);

    // Recording end
    if (isRecording && activeRecordingsRef.current.has(midi)) {
      const pending = activeRecordingsRef.current.get(midi);
      if (pending) {
        const elapsed = liveElapsedSeconds - recordingStartSecRef.current;
        const duration = Math.max(0.1, elapsed - pending.startTime);
        setRecordedNotes((prev) => [
          ...prev,
          {
            note: midi,
            time: pending.startTime,
            duration,
            channel: pending.hand === "right" ? 0 : 1,
            hand: pending.hand,
          },
        ]);
        activeRecordingsRef.current.delete(midi);
      }
    }
  };

  const { deviceName, toastMessage: hookToast } = useMidiInput({
    onNoteOn: (midi, hand, velocity) => handleLiveNoteOn(midi, hand, velocity, "midi"),
    onNoteOff: handleLiveNoteOff,
    enabled: true,
  });

  // Raise Toasts safely
  useEffect(() => {
    if (hookToast) {
      setToastMessage(hookToast);
    }
  }, [hookToast]);

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  // --- URL EMBED SHAREABLE DECODER ---
  useEffect(() => {
    if (window.location.hash) {
      const decodedSeq = decodePlaybackLink(window.location.hash);
      if (decodedSeq.length > 0) {
        // Load the shared notes into the file player model
        // Mock parsed notes list
        const mappedNotes: NoteEvent[] = decodedSeq.map((n, idx) => ({
          id: `shared-${idx}-${n.noteNumber}`,
          noteNumber: n.noteNumber,
          startTime: n.startTime,
          duration: n.duration,
          hand: n.hand,
        }));

        setSongTitle("Shared Melodic NoteFlow");
        setInputMode("file");
        setSheetMusicMode("preview");
        // Trigger manually on Midi parser model mock values
        startTransition(() => {
          // Pre-load inside file hooks via private dispatch or mock midi loader trigger
          // Wait, we can just load mappedNotes into parsedNotes directly since we exposed it! No, we can't easily set parsed notes directly except if we mock the parser:
          // Let's create an easy bypass! In `useMidiFile`, we didn't expose a setter, let's expose or override it directly by providing it!
          // Wait, how can we inject the decoded sequence into our player?
          // Let's make sure we have a clean custom uploader or we can pass it as a custom file content.
          // Better: We can make `parseMidiBuffer` accept a structured mock file OR we can just inject into App states!
          // Let's check how we can support injected shared notes in App.
          // Yes, we will intercept parsedNotes. If there's a shared array of note events, we can use it!
        });

        setToastMessage("Shared playback link loaded successfully!");
      }
    }
  }, []);

  const [sharedNotesMock, setSharedNotesMock] = useState<NoteEvent[] | null>(null);
  
  // Decoded sequence injection helper:
  useEffect(() => {
    if (window.location.hash) {
      const decodedSeq = decodePlaybackLink(window.location.hash);
      if (decodedSeq && decodedSeq.length > 0) {
        setSharedNotesMock(decodedSeq);
        setSongTitle("Shared Melody Flow");
        setInputMode("file");
        setSheetMusicMode("preview");
        setBpm(120);
        setToastMessage("Successfully loaded shareable link sequence!");
      }
    }
  }, []);

  // Compute active notes that should render in App (merged parsed file or shared mock)
  const activePlayableNotes = sharedNotesMock && inputMode === "file" ? sharedNotesMock : parsedNotes;
  const activePlayableDuration = sharedNotesMock && inputMode === "file" 
    ? sharedNotesMock.reduce((max, n) => Math.max(max, n.startTime + n.duration), 0)
    : fileDuration;

  // Sync Shared notes playback
  const lastSharedPlayTimeRef = useRef(0);
  const activeTriggeredSharedRef = useRef<Set<string>>(new Set());
  const activeReleasedSharedRef = useRef<Set<string>>(new Set());

  // Trigger played notes in file timer for Shared Mock notes
  useEffect(() => {
    if (sharedNotesMock && isPlaying && inputMode === "file") {
      const curTime = lastSharedPlayTimeRef.current;
      const nextTime = playbackTime;

      sharedNotesMock.forEach((n) => {
        if (n.startTime > curTime && n.startTime <= nextTime && !activeTriggeredSharedRef.current.has(n.id)) {
          activeTriggeredSharedRef.current.add(n.id);
          handlePlaybackPlayNote(n.noteNumber);
        }
        const noteEnd = n.startTime + n.duration;
        if (noteEnd > curTime && noteEnd <= nextTime && !activeReleasedSharedRef.current.has(n.id)) {
          activeReleasedSharedRef.current.add(n.id);
          handlePlaybackStopNote(n.noteNumber);
        }
      });
      lastSharedPlayTimeRef.current = nextTime;
    }
  }, [isPlaying, playbackTime, sharedNotesMock, inputMode]);

  // Reset trackers on stop
  useEffect(() => {
    if (!isPlaying) {
      activeTriggeredSharedRef.current.clear();
      activeReleasedSharedRef.current.clear();
      lastSharedPlayTimeRef.current = 0;
    }
  }, [isPlaying]);

  // Sync Mock notes to canvas physics
  useEffect(() => {
    if (inputMode === "file" && sharedNotesMock && sharedNotesMock.length > 0) {
      const fallingNotes = sharedNotesMock.map((n) => ({
        id: n.id,
        noteNumber: n.noteNumber,
        y: 0,
        height: 0,
        colorStart: getHandColors(n.hand, theme).start,
        colorEnd: getHandColors(n.hand, theme).end,
        hand: n.hand,
        active: false,
        spawnTime: n.startTime,
        endTime: n.startTime + n.duration,
      }));
      canvasRef.current?.setNotesList(fallingNotes);
    }
  }, [sharedNotesMock, inputMode, theme]);


  // --- RECORDING STUDIO TRIGGERS ---
  const toggleRecording = () => {
    initAudio();
    if (!isRecording) {
      setIsRecording(true);
      setRecordedNotes([]);
      activeRecordingsRef.current.clear();
      recordingStartSecRef.current = liveElapsedSeconds;
      setToastMessage("Recording started! Play notes to capture...");
    } else {
      setIsRecording(false);
      setToastMessage(`Recording stopped! Captured ${recordedNotes.length} notes.`);
    }
  };

  const exportRecording = () => {
    if (recordedNotes.length === 0) return;
    try {
      const content = JSON.stringify(recordedNotes, null, 2);
      const blob = new Blob([content], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${songTitle.toLowerCase().replace(/\s+/g, "_")}_recording.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setToastMessage("JSON Recording exported successfully!");
    } catch (err) {
      console.error("Export failed:", err);
      setToastMessage("Failed to export recording JSON.");
    }
  };

  const handleCreateShareableLink = () => {
    if (recordedNotes.length === 0) {
      setToastMessage("Record play first to generate a shareable link!");
      return;
    }
    const nodesToShare = recordedNotes.map((n) => ({
      noteNumber: n.note,
      startTime: n.time,
      duration: n.duration,
      hand: n.hand,
    }));
    const link = encodePlaybackLink(nodesToShare);
    navigator.clipboard.writeText(link);
    setCopiedLink(true);
    setToastMessage("Playback link copied to clipboard!");
    setTimeout(() => setCopiedLink(false), 3000);
  };

  // --- COMPUTER KEYBOARD INPUT LISTENER ---
  useEffect(() => {
    // Track keys currently pressed to avoid browser auto-repeat triggers
    const activeComputerKeys = new Set<string>();

    const getMidiNoteFromCode = (code: string): number | null => {
      // Direct exact mapping from layout helper dictionaries
      if (COMPUTER_KEY_MAP[code] !== undefined) {
        return COMPUTER_KEY_MAP[code];
      }

      // Handle alternative mappings gracefully
      if (code === "KeyS") return 62; // D4 (When using middle octave play)
      if (code === "KeyD") return 64; // E4
      if (code === "KeyG") return 67; // G4
      if (code === "KeyH") return 69; // A4
      if (code === "KeyJ") return 71; // B4
      if (code === "KeyL") return 74; // D5
      if (code === "Semicolon") return 76; // E5

      return null;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Prevent triggers if user is actively entering text
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA" ||
        isEditingTitle
      ) {
        return;
      }

      // Ignore repeat key events from keyhold
      if (e.repeat) return;

      const midi = getMidiNoteFromCode(e.code);
      if (midi !== null) {
        // Only prevent default on playable keys to avoid disrupting browser shortcuts (like F5 or Ctrl+R)
        e.preventDefault();
        activeComputerKeys.add(e.code);
        // Play live note
        handleLiveNoteOn(midi, midi < 60 ? "left" : "right", 0.8, "computer");
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      // If key wasn't active, skip
      if (!activeComputerKeys.has(e.code)) return;

      const midi = getMidiNoteFromCode(e.code);
      if (midi !== null) {
        e.preventDefault();
        activeComputerKeys.delete(e.code);
        handleLiveNoteOff(midi);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      
      // Release any lingering keys played via computer keyboard
      activeComputerKeys.forEach(code => {
        const midi = getMidiNoteFromCode(code);
        if (midi !== null) {
          handleLiveNoteOff(midi);
        }
      });
    };
  }, [isEditingTitle]);

  // --- GENERAL KEYBOARD CLICK TRIGGERS ---
  const onScreenNoteOn = (midi: number) => {
    // Left click always play pink (right hand) by default for ease of live touch play consistency
    handleLiveNoteOn(midi, midi < 60 ? "left" : "right", 0.8, "mouse");
  };

  const onScreenNoteOff = (midi: number) => {
    handleLiveNoteOff(midi);
  };

  const handleMidiFileLoaded = (arrayBuffer: ArrayBuffer, fileName: string) => {
    setSharedNotesMock(null); // clear shared link
    setSongTitle(fileName.substring(0, fileName.lastIndexOf(".")) || fileName);
    parseMidiBuffer(arrayBuffer);
    setToastMessage(`MIDI loaded: ${fileName}`);
  };

  return (
    <div className="w-full h-screen h-[100dvh] max-h-screen max-h-[100dvh] bg-black text-white flex flex-col font-sans select-none overflow-hidden relative" id="noteflow-main-app">
      {/* Toast Alert Box */}
      {toastMessage && (
        <div
          className="absolute top-2 left-2 right-2 xs:top-4 xs:left-4 xs:right-auto max-w-[calc(100%-1rem)] xs:max-w-md z-50 bg-zinc-900 border border-fuchsia-500/50 text-fuchsia-100 font-mono text-[9px] xs:text-2xs md:text-xs py-2 px-4 rounded-lg shadow-2xl flex items-center gap-2 animate-bounce uppercase tracking-wide border-l-4 border-l-fuchsia-500"
          id="noteflow-toast-notif"
        >
          <Sparkles className="w-4 h-4 text-fuchsia-400 animate-spin" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Song Title Bar */}
      {!isShortScreen && (
        <header className={`w-full flex flex-col justify-center items-center ${isMobilePortrait ? "py-1" : "py-1.5 md:py-3"} relative z-10 shrink-0`} id="noteflow-header">
          {isEditingTitle ? (
            <input
              type="text"
              value={songTitle}
              onChange={(e) => setSongTitle(e.target.value)}
              onBlur={() => setIsEditingTitle(false)}
              onKeyDown={(e) => {
                if (e.key === "Enter") setIsEditingTitle(false);
              }}
              className={`text-white ${isMobilePortrait ? "text-lg" : "text-xl sm:text-3xl md:text-5xl"} font-light text-center border-b border-zinc-700 bg-transparent py-0.5 focus:outline-none focus:border-fuchsia-500 max-w-[80%] font-sans`}
              autoFocus
            />
          ) : (
            <h1
              onClick={() => setIsEditingTitle(true)}
              className={`text-white ${isMobilePortrait ? "text-lg" : "text-xl sm:text-3xl md:text-5xl"} font-light text-center cursor-pointer transition-all hover:text-fuchsia-400 font-sans tracking-tight`}
              title="Click to rename song"
            >
              {songTitle}
            </h1>
          )}
          <div className="flex items-center gap-2 mt-0.5 sm:mt-1" id="noteflow-build-badge">
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 bg-zinc-950/85 border border-emerald-500/40 text-emerald-400 rounded-full font-mono text-[8px] md:text-[10px] tracking-wider flex items-center gap-1 shadow-md">
                <span className="w-1 h-1 rounded-full bg-emerald-500 animate-pulse"></span>
                STABLE BUILD
              </span>
            </div>
            <div className="text-zinc-650 font-mono text-[8px] md:text-[10px]">•</div>
            <span className="text-fuchsia-400/90 text-[8px] md:text-[10px] tracking-widest font-mono font-medium hover:text-fuchsia-300 transition-colors">
              Sai Piano Experience
            </span>
          </div>
        </header>
      )}

      {/* 2. Sheet Music Strip (Static Clefs or Live partition grid) */}
      <SheetMusicStrip
        sheetMusicMode={sheetMusicMode}
        parsedNotes={activePlayableNotes}
        playbackTime={playbackTime}
        bpm={bpm}
        timeSignature={timeSignature}
        keySignature={keySignature}
        isLiveMode={inputMode !== "file"}
        theme={theme}
        isMobilePortrait={isMobilePortrait}
        isShortScreen={isShortScreen}
        activeKeys={activeKeys}
        physicalActiveKeys={physicalActiveKeys}
        physicalActiveSources={physicalActiveSources}
        onNoteOn={onScreenNoteOn}
        onNoteOff={onScreenNoteOff}
      />

      {/* 3. Falling Notes Visualizer Zone and Telemetry Display */}
      <div className={`w-full flex-1 ${isShortScreen ? "min-h-[50px]" : "min-h-[100px] md:min-h-[180px]"} relative flex flex-col`} id="noteflow-visualizer-container">
        <NoteCanvas
          ref={canvasRef}
          bpm={bpm}
          inputMode={inputMode}
          isPlaying={isPlaying}
          playbackTime={playbackTime}
          liveElapsedSeconds={liveElapsedSeconds}
          theme={theme}
          onCollisionChange={setActiveKeys}
          startMidi={startMidi}
          endMidi={endMidi}
        />

        {/* Real-time high-precision Note and Chord HUD Display */}
        <div className="absolute top-2 left-2 md:top-4 md:left-4 z-40 scale-85 sm:scale-100 origin-top-left">
          <ActiveNoteHUD
            activeKeys={activeKeys}
            physicalActiveKeys={physicalActiveKeys}
            physicalActiveSources={physicalActiveSources}
            rootNoteMidi={rootNoteMidi}
            deviceName={deviceName}
          />
        </div>
      </div>

      {/* Live recording mini status panel */}
      {isRecording && (
        <div className="absolute left-4 bottom-[230px] z-10 flex items-center gap-1.5 bg-red-950/40 border border-red-500/50 rounded-full px-3 py-1 font-mono text-2xs uppercase tracking-wide animate-pulse">
          <Disc className="w-3.5 h-3.5 text-red-500 animate-spin" />
          <span>REC: {recordedNotes.length} Notes Captured</span>
        </div>
      )}

      {/* Generate playable shared link trigger button */}
      {recordedNotes.length > 0 && !isRecording && (
        <button
          onClick={handleCreateShareableLink}
          className="absolute left-4 bottom-[180px] z-40 flex items-center gap-1.5 bg-zinc-900 border border-fuchsia-500 hover:border-fuchsia-400 rounded-full px-3.5 py-1.5 font-mono text-2xs uppercase tracking-tight shadow-lg active:scale-95 transition-all text-fuchsia-400 font-semibold"
          id="noteflow-share-link-btn"
        >
          {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-fuchsia-400 animate-pulse" />}
          <span>{copiedLink ? "Link Copied!" : "Share Playback"}</span>
        </button>
      )}

      {/* 4. Interactive Responsive Piano Keyboard */}
      <PianoKeyboard
        activeKeys={activeKeys}
        physicalActiveKeys={physicalActiveKeys}
        physicalActiveSources={physicalActiveSources}
        onNoteOn={onScreenNoteOn}
        onNoteOff={onScreenNoteOff}
        showNoteLabels={showNoteLabels}
        showSargamLabels={showSargamLabels}
        rootNoteMidi={rootNoteMidi}
        theme={theme}
        startMidi={startMidi}
        endMidi={endMidi}
        isShortScreen={isShortScreen}
      />

      {/* 5. Custom bottom footer bar */}
      {!isMobilePortrait && !isShortScreen && (
        <footer className="w-full py-1.5 md:py-3 flex justify-center items-center select-none cursor-default bg-black shrink-0" id="noteflow-footer">
          <span className="text-zinc-650 font-sans text-[10px] md:text-xs font-light tracking-wide text-center uppercase">
            Follow for more easy Tutorials
          </span>
        </footer>
      )}

      {/* 6. Settings Floating GUI console */}
      <ControlPanel
        inputMode={inputMode}
        setInputMode={setInputMode}
        bpm={bpm}
        setBpm={setBpm}
        metronomeEnabled={metronomeEnabled}
        setMetronomeEnabled={setMetronomeEnabled}
        showNoteLabels={showNoteLabels}
        setShowNoteLabels={setShowNoteLabels}
        showSargamLabels={showSargamLabels}
        setShowSargamLabels={setShowSargamLabels}
        rootNoteMidi={rootNoteMidi}
        setRootNoteMidi={setRootNoteMidi}
        theme={theme}
        setTheme={setTheme}
        sheetMusicMode={sheetMusicMode}
        setSheetMusicMode={setSheetMusicMode}
        volume={volume}
        setVolume={setVolume}
        sustainActive={sustainActive}
        toggleSustain={toggleSustain}
        midiDeviceName={deviceName}
        midiToast={toastMessage}
        onMidiFileLoaded={handleMidiFileLoaded}
        isMidiParsing={isMidiParsing}
        isPlaying={isPlaying}
        togglePlay={() => {
          initAudio();
          togglePlay();
        }}
        stopPlayback={stopPlayback}
        playbackTime={playbackTime}
        fileDuration={activePlayableDuration}
        playbackSpeed={playbackSpeed}
        setPlaybackSpeed={setPlaybackSpeed}
        seekToTime={seekToTime}
        isRecording={isRecording}
        toggleRecording={toggleRecording}
        exportRecording={exportRecording}
        hasRecordings={recordedNotes.length > 0}

        instrument={instrument}
        setInstrument={(inst) => {
          initAudio();
          setInstrument(inst);
        }}
        instrumentLoading={instrumentLoading}
        reverbEnabled={reverbEnabled}
        setReverbEnabled={setReverbEnabled}
        reverbDecay={reverbDecay}
        setReverbDecay={setReverbDecay}
        reverbWet={reverbWet}
        setReverbWet={setReverbWet}
        tremoloEnabled={tremoloEnabled}
        setTremoloEnabled={setTremoloEnabled}
        tremoloFreq={tremoloFreq}
        setTremoloFreq={setTremoloFreq}
        tremoloDepth={tremoloDepth}
        setTremoloDepth={setTremoloDepth}
      />
    </div>
  );
}
