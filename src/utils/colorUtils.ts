/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ColorTheme } from "../types";

export interface ThemeColors {
  start: string;
  end: string;
}

export function getHandColors(hand: "left" | "right", theme: ColorTheme): ThemeColors {
  if (theme === "blue-orange") {
    if (hand === "right") {
      return { start: "#00D2FF", end: "#0066FF" }; // Blue
    } else {
      return { start: "#FF9900", end: "#FF5E00" }; // Orange
    }
  } else if (theme === "gold-teal") {
    if (hand === "right") {
      return { start: "#FFE000", end: "#AA7C11" }; // Gold/Yellow
    } else {
      return { start: "#00FFFF", end: "#008080" }; // Teal
    }
  } else {
    // default: "pink-green"
    if (hand === "right") {
      return { start: "#FF00FF", end: "#CC00CC" }; // Pink
    } else {
      return { start: "#00FF00", end: "#00CC00" }; // Green
    }
  }
}
