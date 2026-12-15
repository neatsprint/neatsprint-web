"use client";

import { Camera, Loader2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ChangeEvent } from "react";

import { CameraDialog } from "@/app/me/camera-dialog";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { InlineAlert } from "@/components/ui/inline-alert";
import { useToast } from "@/components/ui/toast";
import { avatarSizeError, avatarTypeError, prepareAvatar } from "@/lib/avatar";

type Problem = {
  detail?: string;
  message?: string;
  errors?: { message?: string }[];
};

type Presign = { upload_url: string; object_key: string };

async function problemMessage(response: Response, fallback: string): Promise<string> {
  const payload = (await response.json().catch(() => ({}))) as Problem;
  return (
    payload.errors?.[0]?.message ??
    payload.detail ??
    payload.message ??
    fallback
  );
}

/**
 * Profile picture: a saved image or a webcam capture, uploaded straight to object storage through
 * the IAM presign/confirm pair. The stored image replaces the initials everywhere the shell shows
 * the user.
 */
export function ProfileAvatar({
  name,
  email,
  hasAvatar,
}: {
  name: string;
  email: string;
  hasAvatar: boolean;
}) {
  const toast = useToast();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  // Server renders without a camera; React re-reads the capability after hydration.
  const hasCamera = useSyncExternalStore(
    () => () => {},
    () => Boolean(navigator.mediaDevices?.getUserMedia),
    () => false,
  );
  const [cameraOpen, setCameraOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  function showPreview(blob: Blob) {
    if (typeof URL.createObjectURL !== "function") return;
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = URL.createObjectURL(blob);
    setPreview(previewRef.current);
  }

  async function upload(source: Blob) {
    const typeError = avatarTypeError(source.type);
    if (typeError) {
      setError(typeError);
      return;
    }
    const sizeError = avatarSizeError(source.size);
    if (sizeError) {
      setError(sizeError);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const photo = await prepareAvatar(source);
      const contentType = photo.type || "image/jpeg";

      const presign = await fetch("/api/session/me/avatar/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content_type: contentType }),
      });
      if (!presign.ok) {
        throw new Error(
          await problemMessage(presign, "The picture could not be prepared. Try again."),
        );
      }
      const { data } = (await presign.json()) as { data?: Presign };
      if (!data?.upload_url || !data.object_key) {
        throw new Error("The picture could not be prepared. Try again.");
      }

      const put = await fetch(data.upload_url, {
        method: "PUT",
        headers: { "Content-Type": contentType },
        body: photo,
      });
      if (!put.ok) {
        throw new Error("The picture could not be uploaded. Check your connection and try again.");
      }

      const confirm = await fetch("/api/session/me/avatar/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ object_key: data.object_key }),
      });
      if (!confirm.ok) {
        throw new Error(
          await problemMessage(confirm, "The picture could not be saved. Try again."),
        );
      }

      showPreview(photo);
      window.dispatchEvent(new Event("ns:profile-updated"));
      router.refresh();
      toast.success("Profile picture updated");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The picture could not be saved. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset so choosing the same file again still fires a change event.
    event.target.value = "";
    if (file) void upload(file);
  }

  const src = preview ?? (hasAvatar ? "/api/session/me/avatar" : null);

  return (
    <>
      <div className="flex items-center gap-4">
        <Avatar name={name} src={src} sizeClass="size-12 text-sm" />
        <div className="min-w-0">
          <p className="truncate text-base font-semibold">{name}</p>
          <p className="truncate text-[13px] text-[var(--text-secondary)]">{email}</p>
        </div>
      </div>

      <section aria-labelledby="profile-picture-heading" className="mt-5 border-t pt-4">
        <h2 id="profile-picture-heading" className="text-[13px] font-semibold">
          Profile picture
        </h2>
        <p className="mt-0.5 text-[12px] text-[var(--text-tertiary)]">
          A photo helps teammates recognise you. PNG, JPEG or WebP, up to 5 MB. Photos are cropped
          to a square.
        </p>
        {error ? (
          <div className="mt-3">
            <InlineAlert>{error}</InlineAlert>
          </div>
        ) : null}

        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          aria-label="Choose a profile picture"
          className="sr-only"
          onChange={choose}
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
            {src ? "Change picture" : "Choose a picture"}
          </Button>
          {hasCamera ? (
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => setCameraOpen(true)}
            >
              <Camera size={16} />
              Take a photo
            </Button>
          ) : null}
        </div>
        <p className="mt-2 text-[12px] text-[var(--text-tertiary)]">
          {busy ? "Saving your picture…" : "Your initials show until you add a picture."}
        </p>
      </section>

      {cameraOpen ? (
        <CameraDialog
          onClose={() => setCameraOpen(false)}
          onCapture={(photo) => void upload(photo)}
        />
      ) : null}
    </>
  );
}
