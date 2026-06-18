/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from "react";
// @ts-ignore
import { Renderer, Stave, StaveConnector } from "vexflow";

interface StaticStaffProps {
  bpm: number;
  timeSignature: string;
  keySignature: string;
}

export default function StaticStaff({ bpm, timeSignature, keySignature }: StaticStaffProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;
    
    // Clear previous SVG
    container.innerHTML = "";

    try {
      // VexFlow rendering
      const width = container.clientWidth || 800;
      const height = 120;

      const renderer = new Renderer(container, Renderer.Backends.SVG);
      renderer.resize(width, height);
      const ctx = renderer.getContext();

      // Treble Clef Staff
      const staveTreble = new Stave(40, -10, width - 60);
      staveTreble.addClef("treble");
      staveTreble.addTimeSignature(timeSignature);
      staveTreble.addKeySignature(keySignature);
      staveTreble.setContext(ctx).draw();

      // Bass Clef Staff
      const staveBass = new Stave(40, 45, width - 60);
      staveBass.addClef("bass");
      staveBass.addTimeSignature(timeSignature);
      staveBass.addKeySignature(keySignature);
      staveBass.setContext(ctx).draw();

      // Left-side brace and single connector line
      const brace = new StaveConnector(staveTreble, staveBass);
      brace.setType(StaveConnector.type.BRACE);
      brace.setContext(ctx).draw();

      const lineLeft = new StaveConnector(staveTreble, staveBass);
      lineLeft.setType(StaveConnector.type.SINGLE);
      lineLeft.setContext(ctx).draw();

      // Right-side single connector line
      const lineRight = new StaveConnector(staveTreble, staveBass);
      lineRight.setType(StaveConnector.type.SINGLE_RIGHT);
      lineRight.setContext(ctx).draw();

      // Drawing the tempo indicator above the staff
      ctx.save();
      ctx.setFont("Arial", 11, "bold");
      ctx.fillText(`♩ = ${bpm}`, 120, 10);
      ctx.restore();

    } catch (err) {
      console.warn("VexFlow StaticStaff rendering error:", err);
      // Set simple text fallback inside container
      container.innerHTML = `
        <div class="flex items-center justify-center h-full text-slate-500 font-mono text-sm uppercase">
          Static Grand Staff (BPM: ${bpm}, Key: ${keySignature}, Time: ${timeSignature})
        </div>
      `;
    }
  }, [bpm, timeSignature, keySignature]);

  return (
    <div className="w-full h-full relative" id="vexflow-static-staff-container">
      <div ref={containerRef} className="w-full h-full flex justify-center items-center overflow-x-auto overflow-y-hidden" style={{ minWidth: "400px" }} />
    </div>
  );
}
