/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from "react";

interface MidiInputProps {
  onNoteOn: (midi: number, hand: "left" | "right", velocity: number) => void;
  onNoteOff: (midi: number) => void;
  enabled: boolean;
}

export function useMidiInput({ onNoteOn, onNoteOff, enabled }: MidiInputProps) {
  const [deviceName, setDeviceName] = useState<string | null>(null);
  const [midiAccess, setMidiAccess] = useState<any>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  
  const onNoteOnRef = useRef(onNoteOn);
  const onNoteOffRef = useRef(onNoteOff);

  useEffect(() => {
    onNoteOnRef.current = onNoteOn;
    onNoteOffRef.current = onNoteOff;
  }, [onNoteOn, onNoteOff]);

  useEffect(() => {
    if (!enabled) {
      if (midiAccess) {
        // Disconnect listeners
        midiAccess.inputs.forEach((input: any) => {
          input.onmidimessage = null;
        });
      }
      setDeviceName(null);
      return;
    }

    if (!navigator.requestMIDIAccess) {
      setToastMessage("Web MIDI API not supported in this browser.");
      return;
    }

    let activeAccess: any = null;

    const handleMidiMessage = (event: any) => {
      const [status, note, velocity] = event.data;
      const command = status & 0xf0;
      const channel = status & 0x0f;

      // Ensure note is in our supported piano range (or we can clamp/let engine handle it)
      if (note < 48 || note > 95) return;

      // Hand routing:
      // MIDI Channel 0 = right, MIDI Channel 1 = left.
      // Auto-split: If channel is not 0 or 1, notes < 60 (C4) are Left Hand, >= 60 are Right Hand.
      let hand: "left" | "right" = "right";
      if (channel === 1) {
        hand = "left";
      } else if (channel === 0) {
        hand = "right";
      } else {
        // Auto-split based on note pitch (C3-B4 is left, C5-B6 is right)
        hand = note < 60 ? "left" : "right";
      }

      if (command === 0x90 && velocity > 0) {
        // Note On
        onNoteOnRef.current(note, hand, velocity / 127);
      } else if (command === 0x80 || (command === 0x90 && velocity === 0)) {
        // Note Off
        onNoteOffRef.current(note);
      }
    };

    const setupInputs = (access: any) => {
      const inputs = Array.from(access.inputs.values());
      if (inputs.length > 0) {
        const names = inputs.map((i: any) => i.name).join(", ");
        setDeviceName(names);
        setToastMessage(`MIDI Device Connected: ${names}`);

        inputs.forEach((input: any) => {
          input.onmidimessage = handleMidiMessage;
        });
      } else {
        setDeviceName(null);
        setToastMessage("No MIDI device detected. Play with on-screen keys!");
      }
    };

    navigator.requestMIDIAccess()
      .then((access: any) => {
        activeAccess = access;
        setMidiAccess(access);
        setupInputs(access);

        // Listen for connection changes
        access.onstatechange = (e: any) => {
          setupInputs(access);
        };
      })
      .catch((err) => {
        console.error("MIDI access request failed", err);
        setToastMessage("Could not access MIDI devices.");
      });

    return () => {
      if (activeAccess) {
        activeAccess.inputs.forEach((input: any) => {
          input.onmidimessage = null;
        });
        activeAccess.onstatechange = null;
      }
    };
  }, [enabled, midiAccess]);

  // Clear toast after 3 seconds
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  return { deviceName, toastMessage, setToastMessage };
}
