"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  RotateCcw,
  RotateCw,
  UploadCloud,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button, Card } from "@/components/ui";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const CROP_VIEWPORT_PX = 260;
const OUTPUT_SIZE_PX = 512;

export function ProfilePhotoCropperModal({
  open,
  initialFile,
  uploading,
  onClose,
  onUploadCropped,
}: {
  open: boolean;
  initialFile: File | null;
  uploading: boolean;
  onClose: () => void;
  onUploadCropped: (croppedFile: File) => Promise<void>;
}) {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  const resetTransforms = useCallback(() => {
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  }, []);

  const loadFile = useCallback(
    (file: File | null) => {
      if (!file) return;
      if (!ALLOWED_TYPES.has(file.type)) {
        setError("Unsupported file format. Please upload a JPG, JPEG, PNG, or WebP image.");
        return;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        setError("Image is too large. Maximum allowed file size is 5 MB.");
        return;
      }
      setError(null);
      resetTransforms();
      const url = URL.createObjectURL(file);
      setImageSrc((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
    },
    [resetTransforms]
  );

  useEffect(() => {
    if (open && initialFile) {
      loadFile(initialFile);
    }
    if (!open) {
      setError(null);
      setDragOver(false);
    }
  }, [open, initialFile, loadFile]);

  useEffect(() => {
    return () => {
      if (imageSrc) URL.revokeObjectURL(imageSrc);
    };
  }, [imageSrc]);

  // ESC to close when not uploading
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !uploading) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, uploading, onClose]);

  const drawCroppedToCanvas = useCallback(
    (canvas: HTMLCanvasElement, targetSize: number) => {
      const img = imgRef.current;
      if (!img || !naturalSize) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      canvas.width = targetSize;
      canvas.height = targetSize;
      ctx.clearRect(0, 0, targetSize, targetSize);

      // Base cover scale so image fills the square viewport at zoom = 1
      const baseScale = Math.max(
        CROP_VIEWPORT_PX / naturalSize.w,
        CROP_VIEWPORT_PX / naturalSize.h
      );
      const scaleRatio = targetSize / CROP_VIEWPORT_PX;
      const drawW = naturalSize.w * baseScale * zoom * scaleRatio;
      const drawH = naturalSize.h * baseScale * zoom * scaleRatio;

      ctx.save();
      ctx.translate(
        targetSize / 2 + offset.x * scaleRatio,
        targetSize / 2 + offset.y * scaleRatio
      );
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    },
    [naturalSize, zoom, rotation, offset]
  );

  // Live circular preview sync
  useEffect(() => {
    if (!previewCanvasRef.current || !naturalSize) return;
    drawCroppedToCanvas(previewCanvasRef.current, 128);
  }, [drawCroppedToCanvas, naturalSize]);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!imageSrc || uploading) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: offset.x,
      oy: offset.y,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    const maxPan = CROP_VIEWPORT_PX * zoom * 0.65;
    setOffset({
      x: Math.max(-maxPan, Math.min(maxPan, dragStartRef.current.ox + dx)),
      y: Math.max(-maxPan, Math.min(maxPan, dragStartRef.current.oy + dy)),
    });
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (dragging) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setDragging(false);
      dragStartRef.current = null;
    }
  }

  async function handleSave() {
    if (!imageSrc || !naturalSize || uploading) return;
    setError(null);

    const outCanvas = document.createElement("canvas");
    drawCroppedToCanvas(outCanvas, OUTPUT_SIZE_PX);

    const blob = await new Promise<Blob | null>((resolve) => {
      outCanvas.toBlob(
        (b) => {
          if (b) {
            resolve(b);
          } else {
            outCanvas.toBlob(resolve, "image/jpeg", 0.9);
          }
        },
        "image/webp",
        0.9
      );
    });

    if (!blob) {
      setError("Could not process the cropped image. Please try another photo.");
      return;
    }

    const mime = blob.type === "image/webp" ? "image/webp" : "image/jpeg";
    const ext = mime === "image/webp" ? "webp" : "jpg";
    const croppedFile = new File([blob], `profile-avatar.${ext}`, { type: mime });

    await onUploadCropped(croppedFile);
  }

  if (!open) return null;

  const baseScale = naturalSize
    ? Math.max(CROP_VIEWPORT_PX / naturalSize.w, CROP_VIEWPORT_PX / naturalSize.h)
    : 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crop-avatar-title"
    >
      <Card className="max-h-[92vh] w-full max-w-lg overflow-y-auto p-5 sm:p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="crop-avatar-title" className="text-[16px] font-medium text-ink">
              Upload & Crop Profile Photo
            </h3>
            <p className="mt-0.5 text-[12px] text-muted">
              Drag to reposition, zoom, or rotate. Exported as a crisp 512×512 1:1 avatar.
            </p>
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            aria-label="Close cropper"
            className="rounded-[8px] p-1.5 text-muted hover:bg-surface-muted hover:text-ink disabled:opacity-40"
          >
            <X size={16} />
          </button>
        </div>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            if (f) loadFile(f);
            e.target.value = "";
          }}
        />

        {error && (
          <div className="mt-4 rounded-[8px] border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-[12px] text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {!imageSrc ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer.files?.[0] ?? null;
              loadFile(f);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`mt-5 flex cursor-pointer flex-col items-center justify-center rounded-[12px] border-2 border-dashed px-6 py-12 text-center transition-colors ${
              dragOver
                ? "border-brand bg-brand/[0.06]"
                : "border-line bg-surface-muted/40 hover:border-brand/50"
            }`}
          >
            <UploadCloud size={28} className="text-brand" />
            <div className="mt-3 text-[14px] font-medium text-ink">
              Click to choose a photo or drag and drop
            </div>
            <div className="mt-1 text-[12px] text-muted">
              JPG, JPEG, PNG, or WebP · Max 5 MB
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            {/* Crop Canvas + Live Circular Previews */}
            <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start sm:justify-center">
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="relative shrink-0 touch-none select-none overflow-hidden rounded-[12px] border border-line bg-[#080808]"
                style={{
                  width: CROP_VIEWPORT_PX,
                  height: CROP_VIEWPORT_PX,
                  cursor: dragging ? "grabbing" : "grab",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  ref={imgRef}
                  src={imageSrc}
                  alt="Crop source preview"
                  draggable={false}
                  onLoad={(e) => {
                    const el = e.currentTarget;
                    setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
                  }}
                  onError={() => {
                    setError("The selected file appears corrupted or unreadable.");
                    setImageSrc(null);
                  }}
                  className="pointer-events-none absolute left-1/2 top-1/2 max-w-none"
                  style={{
                    width: naturalSize ? naturalSize.w * baseScale : CROP_VIEWPORT_PX,
                    height: naturalSize ? naturalSize.h * baseScale : CROP_VIEWPORT_PX,
                    transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg) scale(${zoom})`,
                  }}
                />
                {/* Circular avatar framing guide */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-white/90"
                  style={{
                    boxShadow: "0 0 0 9999px rgba(8, 8, 8, 0.52)",
                  }}
                />
              </div>

              <div className="flex flex-row items-center gap-4 sm:flex-col sm:items-center">
                <div className="text-center">
                  <div className="text-[11px] font-medium text-muted">
                    Avatar Preview
                  </div>
                  <canvas
                    ref={previewCanvasRef}
                    width={128}
                    height={128}
                    className="mx-auto mt-2 h-16 w-16 rounded-full border border-line bg-surface-muted object-cover"
                  />
                </div>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-[8px] border border-line px-3 py-1.5 text-[12px] font-medium text-secondary hover:bg-surface-muted hover:text-ink disabled:opacity-40"
                >
                  Choose another
                </button>
              </div>
            </div>

            {/* Zoom, Rotate & Reset Controls */}
            <div className="space-y-3 rounded-[10px] border border-line bg-surface-muted/50 p-3.5">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Zoom out"
                  disabled={uploading || zoom <= 1}
                  onClick={() => setZoom((z) => Math.max(1, Number((z - 0.15).toFixed(2))))}
                  className="rounded-[6px] p-1 text-secondary hover:bg-surface hover:text-ink disabled:opacity-40"
                >
                  <ZoomOut size={15} />
                </button>
                <input
                  type="range"
                  aria-label="Zoom level"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  disabled={uploading}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="h-1.5 flex-1 cursor-pointer accent-[#FA3002]"
                />
                <button
                  type="button"
                  aria-label="Zoom in"
                  disabled={uploading || zoom >= 3}
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))}
                  className="rounded-[6px] p-1 text-secondary hover:bg-surface hover:text-ink disabled:opacity-40"
                >
                  <ZoomIn size={15} />
                </button>
                <span className="w-10 text-right font-mono text-[11px] text-muted">
                  {Math.round(zoom * 100)}%
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                    className="inline-flex items-center gap-1.5 rounded-[7px] border border-line bg-surface px-2.5 py-1.5 text-[12px] font-medium text-ink hover:bg-surface-muted disabled:opacity-40"
                  >
                    <RotateCw size={13} /> Rotate 90°
                  </button>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={resetTransforms}
                    className="inline-flex items-center gap-1.5 rounded-[7px] border border-line bg-surface px-2.5 py-1.5 text-[12px] font-medium text-secondary hover:bg-surface-muted hover:text-ink disabled:opacity-40"
                  >
                    <RotateCcw size={13} /> Reset crop
                  </button>
                </div>
                <span className="text-[11px] text-muted">1:1 · 512×512 px</span>
              </div>
            </div>
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={uploading}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!imageSrc || !naturalSize}
            loading={uploading}
            loadingText="Uploading Profile Photo..."
            onClick={handleSave}
          >
            Save Profile Photo
          </Button>
        </div>
      </Card>
    </div>
  );
}
