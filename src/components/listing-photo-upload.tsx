"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import Image from "next/image";

const maxFileSize = 4 * 1024 * 1024;

export async function uploadListingPhoto(file: File): Promise<string> {
  const formData = new FormData();
  formData.set("image", file);
  const response = await fetch("/api/listing-images", { method: "POST", body: formData });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
      ? body.error
      : "The image could not be uploaded.";
    throw new Error(message);
  }
  if (typeof body !== "object" || body === null || !("imagePath" in body) || typeof body.imagePath !== "string") {
    throw new Error("The image upload returned an invalid response.");
  }
  return body.imagePath;
}

export function ListingPhotoUpload({ file, onChange }: { file: File | null; onChange: (file: File | null) => void }) {
  const [previewUrl, setPreviewUrl] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.currentTarget.files?.[0] ?? null;
    setError("");
    if (!selected) {
      onChange(null);
      return;
    }
    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(selected.type.toLowerCase())) {
      event.currentTarget.value = "";
      onChange(null);
      setError("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (selected.size > maxFileSize) {
      event.currentTarget.value = "";
      onChange(null);
      setError("Choose an image smaller than 4 MB.");
      return;
    }
    onChange(selected);
  }

  return (
    <div className="listing-photo-field">
      <label className="field-label" htmlFor="listing-photo">Add a photo <span>(optional, max 4 MB)</span></label>
      <label className="listing-photo-picker" htmlFor="listing-photo">
        <ImagePlus size={18} />
        <span>{file ? file.name : "Choose a JPG, PNG, or WebP image"}</span>
        <input id="listing-photo" ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseFile} />
      </label>
      {previewUrl && <div className="listing-photo-preview">
        <Image src={previewUrl} alt="Selected listing preview" width={720} height={420} unoptimized />
        <button type="button" onClick={() => { onChange(null); if (inputRef.current) inputRef.current.value = ""; }} aria-label="Remove selected image"><X size={15} /></button>
      </div>}
      {error && <p className="form-alert" role="alert">{error}</p>}
    </div>
  );
}
