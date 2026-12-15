"use client";

import { Camera, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";

/**
 * Webcam capture for the profile picture. The stream is stopped on close so the camera light goes
 * out, and the caller only receives the captured square frame.
 */
export function CameraDialog({
  onClose,
  onCapture,
}: {
  onClose: () => void;
  onCapture: (photo: Blob) => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("This browser cannot reach a camera. Choose a saved photo instead.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setReady(true);
      } catch {
        if (!cancelled) {
          setError(
            "The camera could not start. Allow camera access, or choose a saved photo instead.",
          );
        }
      }
    }
    void start();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setError("The camera is still starting. Try again in a moment.");
      return;
    }
    const edge = Math.min(video.videoWidth, video.videoHeight);
    const canvas = document.createElement("canvas");
    canvas.width = edge;
    canvas.height = edge;
    const context = canvas.getContext("2d");
    if (!context) {
      setError("The photo could not be captured. Choose a saved photo instead.");
      return;
    }
    context.drawImage(
      video,
      (video.videoWidth - edge) / 2,
      (video.videoHeight - edge) / 2,
      edge,
      edge,
      0,
      0,
      edge,
      edge,
    );
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError("The photo could not be captured. Try again.");
          return;
        }
        onCapture(blob);
        onClose();
      },
      "image/jpeg",
      0.92,
    );
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="camera-title"
        tabIndex={-1}
        className="w-full max-w-lg rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-e3)] outline-none"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="camera-title" className="text-base font-semibold">
              Take a photo
            </h2>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
              Centre your face in the frame. The photo is cropped to a square.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close camera"
            onClick={onClose}
            className="rounded-[var(--radius-md)] p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-4">
          {error ? <InlineAlert>{error}</InlineAlert> : null}
          {error ? null : (
            <div className="relative aspect-square overflow-hidden rounded-[var(--radius-md)] bg-black">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                aria-label="Camera preview"
                className={ready ? "size-full object-cover" : "invisible size-full"}
              />
              {ready ? null : (
                <p className="absolute inset-0 grid place-items-center text-[13px] text-white">
                  Starting the camera…
                </p>
              )}
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={capture} disabled={!ready || Boolean(error)}>
            <Camera size={16} />
            Capture
          </Button>
        </div>
      </div>
    </div>
  );
}
