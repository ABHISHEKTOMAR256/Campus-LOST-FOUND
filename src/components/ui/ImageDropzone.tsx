"use client";

import React, { useRef, useState } from "react";
import { Camera, UploadCloud, X, ShieldCheck, FileText } from "lucide-react";
import {
  validateUploadFile,
  type UploadFolder,
} from "@/lib/firebase/storage-upload";

export interface SelectedFileItem {
  id: string;
  file: File;
  previewUrl: string;
}

interface ImageDropzoneProps {
  folder: UploadFolder;
  files: SelectedFileItem[];
  onChange: (files: SelectedFileItem[]) => void;
  maxFiles?: number;
  allowCamera?: boolean;
  label?: string;
  helperText?: string;
  onError?: (msg: string) => void;
  showAiConsent?: boolean;
  aiConsentChecked?: boolean;
  onAiConsentChange?: (checked: boolean) => void;
}

export function ImageDropzone({
  folder,
  files,
  onChange,
  maxFiles = 3,
  allowCamera = true,
  label = "Item Photographs",
  helperText = "JPG, PNG, or WebP up to 5 MB each. Crop out personal ID numbers or sensitive faces where practical.",
  onError,
  showAiConsent = false,
  aiConsentChecked = true,
  onAiConsentChange,
}: ImageDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const accept =
    folder === "ownership-evidence"
      ? "image/jpeg,image/png,image/webp,application/pdf"
      : "image/jpeg,image/png,image/webp";

  const addFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    const next = [...files];
    for (const file of Array.from(incoming)) {
      if (next.length >= maxFiles) {
        onError?.(`Maximum ${maxFiles} file(s) allowed.`);
        break;
      }
      const err = validateUploadFile(file, folder);
      if (err) {
        onError?.(err);
        continue;
      }
      const previewUrl = file.type.startsWith("image/")
        ? URL.createObjectURL(file)
        : "";
      next.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl,
      });
    }
    onChange(next);
  };

  const removeFile = (id: string) => {
    const target = files.find((f) => f.id === id);
    if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
    onChange(files.filter((f) => f.id !== id));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-[#212121]">
          {label}
        </label>
        <span className="text-xs text-slate-500">
          {files.length} / {maxFiles} selected
        </span>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed rounded-lg p-5 text-center transition-colors ${
          dragging
            ? "border-[#F58220] bg-orange-50/70"
            : "border-slate-300 bg-[#F5F6F8] hover:border-[#F58220]/70"
        }`}
      >
        <UploadCloud className="h-8 w-8 text-[#F58220] mx-auto mb-2" />
        <p className="text-sm font-medium text-[#212121]">
          Drag and drop photographs here, or choose an option below
        </p>
        <p className="text-xs text-slate-500 mt-1">{helperText}</p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-white border border-slate-300 text-xs font-medium text-[#212121] hover:border-[#F58220] hover:text-[#F58220] transition-colors cursor-pointer"
          >
            <UploadCloud className="h-4 w-4" />
            Choose from Gallery / Files
          </button>

          {allowCamera && (
            <button
              type="button"
              onClick={() => cameraRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#F58220] text-white text-xs font-medium hover:bg-[#D96B0F] transition-colors cursor-pointer"
            >
              <Camera className="h-4 w-4" />
              Capture with Camera
            </button>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={maxFiles > 1}
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        {allowCamera && (
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        )}
      </div>

      {files.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {files.map((item) => (
            <div
              key={item.id}
              className="relative group bg-white border border-slate-200 rounded-lg overflow-hidden shadow-xs"
            >
              {item.previewUrl ? (
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  className="h-28 w-full object-cover"
                />
              ) : (
                <div className="h-28 w-full flex flex-col items-center justify-center bg-slate-50 p-2">
                  <FileText className="h-7 w-7 text-[#F58220]" />
                  <span className="text-[11px] text-slate-600 mt-1 truncate max-w-full">
                    {item.file.name}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => removeFile(item.id)}
                className="absolute top-1.5 right-1.5 h-6 w-6 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-red-600 transition-colors cursor-pointer"
                aria-label="Remove file"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <div className="px-2 py-1 text-[11px] text-slate-600 truncate border-t border-slate-100">
                {item.file.name}
              </div>
            </div>
          ))}
        </div>
      )}

      {showAiConsent && onAiConsentChange && (
        <label className="flex items-start gap-2.5 p-3 rounded-lg bg-orange-50/70 border border-orange-200 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={aiConsentChecked}
            onChange={(e) => onAiConsentChange(e.target.checked)}
            className="mt-0.5 accent-[#F58220] h-4 w-4 rounded"
          />
          <span className="leading-relaxed">
            <span className="font-semibold text-[#212121] inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#F58220]" />
              Gemini AI Processing Consent:
            </span>{" "}
            I consent to analyzing uploaded item photographs with Google Gemini AI
            to extract non-PII visual traits and match lost/found records.
          </span>
        </label>
      )}
    </div>
  );
}
