/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { NoteEvent } from "../types";

/**
 * Encodes up to 50 notes into a compressed JSON structure, then converts to Base64
 * to produce a shareable playback link.
 */
export function encodePlaybackLink(notes: any[]): string {
  try {
    // Keep only necessary fields and clamp to max 50 notes
    const sliced = notes.slice(0, 50).map((n) => [
      n.noteNumber || n.note || 60,
      parseFloat((n.startTime || n.time || 0).toFixed(3)),
      parseFloat((n.duration || 0.5).toFixed(3)),
      n.hand === "left" ? 1 : 0,
    ]);

    const jsonStr = JSON.stringify(sliced);
    // Base64 encoding
    const b64 = btoa(unescape(encodeURIComponent(jsonStr)));
    
    // Create link
    const cleanUrl = window.location.origin + window.location.pathname;
    return `${cleanUrl}#shared=${b64}`;
  } catch (err) {
    console.error("Failed to generate shareable link:", err);
    return window.location.href;
  }
}

/**
 * Decodes notes list from a URL hash parameter.
 */
export function decodePlaybackLink(hash: string): NoteEvent[] {
  if (!hash || !hash.includes("#shared=")) return [];
  try {
    const rawVal = hash.substring(hash.indexOf("#shared=") + 8);
    const decodedJson = decodeURIComponent(escape(atob(rawVal)));
    const parsed = JSON.parse(decodedJson);

    if (Array.isArray(parsed)) {
      return parsed.map((item: any, idx: number) => ({
        id: `shared-${idx}-${item[0]}`,
        noteNumber: item[0],
        startTime: item[1],
        duration: item[2],
        hand: item[3] === 1 ? "left" : "right",
      }));
    }
  } catch (err) {
    console.warn("Could not decode shared url hash parameter:", err);
  }
  return [];
}
