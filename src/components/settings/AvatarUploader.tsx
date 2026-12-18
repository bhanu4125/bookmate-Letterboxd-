"use client";

import { useRef, useState } from "react";

import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { ApiRequestError, deleteJson, type ApiEnvelope } from "@/lib/api/client";

export interface AvatarUploaderProps {
  username: string;
  initialImage: string | null;
}

/**
 * Avatar preview, upload (JPEG/PNG/WebP up to 2 MB), and clear control.
 */
export function AvatarUploader({
  username,
  initialImage,
}: AvatarUploaderProps) {
  const [image, setImage] = useState<string | null>(initialImage);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || busy) return;
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/settings/avatar", {
        method: "POST",
        body: formData,
      });
      const payload = (await res.json().catch(() => null)) as
        | ApiEnvelope<{ image: string | null }>
        | null;
      if (!res.ok || !payload || "error" in payload) {
        const message =
          payload && "error" in payload
            ? payload.error.message
            : "Avatar upload failed.";
        throw new Error(message);
      }
      setImage(payload.data.image);
      toast({ message: "Avatar updated", tone: "success" });
    } catch (err) {
      toast({
        message: err instanceof Error ? err.message : "Avatar upload failed.",
        tone: "error",
      });
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleClear() {
    if (busy || !image) return;
    setBusy(true);
    try {
      await deleteJson<{ image: string | null }>("/api/settings/avatar");
      setImage(null);
      toast({ message: "Avatar removed", tone: "success" });
    } catch (err) {
      toast({
        message:
          err instanceof ApiRequestError
            ? err.message
            : "Could not remove avatar.",
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded border border-hairline bg-surface p-6">
      <div className="flex items-center gap-4">
        <Avatar src={image} name={username} size="lg" />
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">
            Profile Avatar
          </h2>
          <p className="text-xs text-ink-muted">
            JPEG, PNG, or WebP up to 2 MB.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => void handleFileChange(e)}
          className="sr-only"
          id="avatar-file-input"
        />
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          {busy ? "Uploading..." : "Upload photo"}
        </Button>
        {image ? (
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            onClick={() => void handleClear()}
          >
            Remove
          </Button>
        ) : null}
      </div>
    </section>
  );
}
