"use client";

import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import {
  getFirebaseAuth,
  getFirebaseStorage,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const ALLOWED_EVIDENCE_TYPES = [...ALLOWED_IMAGE_TYPES, "application/pdf"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_EVIDENCE_BYTES = 8 * 1024 * 1024; // 8 MB

export type UploadFolder =
  | "lost-reports"
  | "found-items"
  | "ownership-evidence"
  | "avatars";

export function validateUploadFile(file: File, folder: UploadFolder): string | null {
  const isEvidence = folder === "ownership-evidence";
  const allowed = isEvidence ? ALLOWED_EVIDENCE_TYPES : ALLOWED_IMAGE_TYPES;
  const maxSize = isEvidence ? MAX_EVIDENCE_BYTES : MAX_IMAGE_BYTES;

  if (!allowed.includes(file.type)) {
    return isEvidence
      ? "Only JPG, PNG, WebP images or PDF receipts are allowed."
      : "Only JPG, PNG, or WebP photographs are allowed.";
  }

  if (file.size <= 0 || file.size > maxSize) {
    return `File size must be under ${isEvidence ? "8 MB" : "5 MB"}.`;
  }

  return null;
}

async function compressImageToDataUrl(file: File, maxDim = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas unavailable for image compression."));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.78));
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read image."));
    };
    img.src = objectUrl;
  });
}

export async function uploadCampusFile(
  file: File,
  folder: UploadFolder,
  uid: string,
  onProgress?: (percent: number) => void
): Promise<string> {
  const validationError = validateUploadFile(file, folder);
  if (validationError) {
    throw new Error(validationError);
  }

  // Only attempt Firebase Storage upload when a real Firebase Auth session exists
  const canUseStorage =
    isFirebaseClientConfigured() && Boolean(getFirebaseAuth().currentUser);

  if (canUseStorage) {
    try {
      const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
      const path = `${folder}/${uid}/${Date.now()}-${sanitizedName}`;
      const storage = getFirebaseStorage();
      const storageRef = ref(storage, path);

      return await new Promise((resolve, reject) => {
        const task = uploadBytesResumable(storageRef, file, {
          contentType: file.type,
        });

        task.on(
          "state_changed",
          (snapshot) => {
            if (onProgress && snapshot.totalBytes > 0) {
              onProgress(
                Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
              );
            }
          },
          (err) => reject(err),
          async () => {
            try {
              const url = await getDownloadURL(task.snapshot.ref);
              resolve(url);
            } catch (err) {
              reject(err);
            }
          }
        );
      });
    } catch {
      // Fallback to compressed inline image below
    }
  }

  // Fallback for demo-session mode or uninitialized Firebase Storage
  if (file.type.startsWith("image/")) {
    onProgress?.(60);
    const dataUrl = await compressImageToDataUrl(file);
    onProgress?.(100);
    return dataUrl;
  }

  throw new Error("PDF upload requires Firebase Storage; please upload an image instead.");
}

export function fileToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const commaIdx = result.indexOf(",");
      if (commaIdx === -1) {
        reject(new Error("Could not read image data."));
        return;
      }
      resolve({
        base64: result.slice(commaIdx + 1),
        mimeType: file.type || "image/jpeg",
      });
    };
    reader.onerror = () => reject(new Error("Failed to read local file."));
    reader.readAsDataURL(file);
  });
}
