/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from "react";
import { UploadCloud, Music, FileWarning } from "lucide-react";

interface MidiFileUploaderProps {
  onFileLoaded: (arrayBuffer: ArrayBuffer, fileName: string) => void;
  isLoading: boolean;
}

export default function MidiFileUploader({ onFileLoaded, isLoading }: MidiFileUploaderProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const processFile = (file: File) => {
    if (!file.name.toLowerCase().endsWith(".mid") && !file.name.toLowerCase().endsWith(".midi")) {
      alert("Invalid file type. Please upload a standard MIDI file (.mid or .midi).");
      return;
    }

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const buffer = e.target?.result as ArrayBuffer;
      if (buffer) {
        onFileLoaded(buffer, file.name);
      }
    };
    reader.onerror = (err) => {
      console.error("FileReader error:", err);
      alert("Error reading MIDI file.");
    };
    reader.readAsArrayBuffer(file);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const triggerSelect = () => {
    fileInputRef.current?.click();
  };

  return (
    <div
      className={`border-2 border-dashed rounded-lg p-4 flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
        isDragOver
          ? "border-fuchsia-500 bg-fuchsia-950/20"
          : "border-zinc-800 hover:border-zinc-700 bg-zinc-900/50 hover:bg-zinc-900"
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={triggerSelect}
      id="midi-file-uploader-dropzone"
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".mid,.midi,audio/midi"
        className="hidden"
      />

      {isLoading ? (
        <div className="flex flex-col items-center gap-2">
          <div className="w-6 h-6 border-2 border-fuchsia-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-zinc-400 text-xs font-mono">Parsing MIDI Notes...</span>
        </div>
      ) : fileName ? (
        <div className="flex flex-col items-center gap-1">
          <Music className="w-6 h-6 text-fuchsia-400 animate-pulse" />
          <span className="text-white text-xs font-medium max-w-[180px] truncate">{fileName}</span>
          <span className="text-[10px] text-zinc-500 font-mono">Click or drop another file to replace</span>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2">
          <UploadCloud className="w-7 h-7 text-zinc-400 group-hover:text-zinc-200" />
          <div className="flex flex-col">
            <span className="text-zinc-200 text-xs font-medium">Click or Drag & Drop</span>
            <span className="text-zinc-500 text-[10px] uppercase tracking-wider mt-0.5">.mid / .midi</span>
          </div>
        </div>
      )}
    </div>
  );
}
