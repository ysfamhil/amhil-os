"use client";

import { useRef, useState, type DragEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Camera, Check, Loader2, Trash2, Upload } from "lucide-react";
import { updateProfile } from "@/lib/actions/profile";
import { initials } from "@/lib/admin-metrics";
import { AVATAR_MAX_CHARS, AVATAR_MAX_UPLOAD_BYTES, AVATAR_SIZE } from "@/lib/avatar";
import { outlineButton } from "@/components/dashboard/panel";
import { primaryButton, settingsInput, settingsLabel } from "./settings-ui";

/**
 * Turns an image file into a square AVATAR_SIZE JPEG data: URL: centre-cropped, resized and compressed in the
 * browser, so nothing larger than a small picture is ever sent or stored.
 */
async function toAvatar(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file (JPG, PNG or WebP).");
  if (file.size > AVATAR_MAX_UPLOAD_BYTES) throw new Error("That image is larger than 10 MB. Choose a smaller one.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This browser can't read that image. Use a JPG, PNG or WebP.");
  }
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't resize images.");
  ctx.fillStyle = "#e8e8e1"; // behind transparent pixels, since JPEG has no transparency
  ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  bitmap.close();
  for (const quality of [0.86, 0.74, 0.6]) {
    const url = canvas.toDataURL("image/jpeg", quality);
    if (url.length <= AVATAR_MAX_CHARS) return url;
  }
  throw new Error("That image couldn't be made small enough. Try another one.");
}

/** Same update as before (updateProfile: trimmed name; empty picture clears it); the picture is now uploaded. */
export function ProfileForm({ fullName, avatarUrl, email }: { fullName: string | null; avatarUrl: string | null; email: string | null }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(fullName ?? "");
  const [avatar, setAvatar] = useState(avatarUrl ?? "");
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const changed = name !== (fullName ?? "") || avatar !== (avatarUrl ?? "");
  const showImage = avatar !== "" && failedUrl !== avatar;

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    setSaved(false);
    setReading(true);
    try {
      setAvatar(await toAvatar(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that image.");
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setPending(true);
    try {
      await updateProfile({ full_name: name, avatar_url: avatar });
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setPending(false);
    }
  }

  const dropProps = {
    onDragOver: (e: DragEvent) => {
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setDragging(false);
      void pick(e.dataTransfer.files?.[0]);
    },
  };

  const statusLine = error ? (
    <p role="alert" className="text-[13px] text-red">{error}</p>
  ) : saved ? (
    <p role="status" className="flex items-center gap-1.5 text-[13px] text-green">
      <Check size={15} aria-hidden="true" /> Saved
    </p>
  ) : changed ? (
    <p className="flex items-center gap-2 text-[13px] text-amber">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber" /> Unsaved changes
    </p>
  ) : (
    <p className="text-[13px] text-t6">Up to date</p>
  );

  return (
    <form onSubmit={handleSubmit} className="-mx-4 -mb-4 flex flex-1 flex-col sm:-mx-5 sm:-mb-5">
      {/* Photo with the name and email beside it; a picture can also be dropped here. */}
      <div {...dropProps} className="relative px-4 sm:px-5">
        <div className={clsx("flex items-center gap-4 rounded-[16px] transition-colors", dragging && "bg-a16")}>
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label={avatar ? "Change profile picture" : "Upload a profile picture"}
              className="group relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-surface3 text-[30px] font-semibold tracking-[-0.02em] text-t3 shadow-card"
            >
              {showImage ? (
                // eslint-disable-next-line @next/next/no-img-element -- the person's own picture (uploaded data: URL or their https link)
                <img src={avatar} alt="" className="h-full w-full object-cover" onError={() => setFailedUrl(avatar)} />
              ) : (
                initials(name || null, email)
              )}
              <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                {reading ? <Loader2 size={22} className="animate-spin" /> : <Camera size={22} />}
              </span>
            </button>
            <span aria-hidden="true" className="pointer-events-none absolute bottom-0.5 right-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-accent text-on-accent ring-4 ring-surface">
              {reading ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[19px] font-semibold tracking-[-0.02em]">{name.trim() || "No name yet"}</p>
            <p className="truncate text-[13px] text-t5">{email}</p>
          </div>
        </div>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/heic,image/heif" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => void pick(e.target.files?.[0])} />
      </div>

      <div className="flex flex-1 flex-col gap-4 px-4 pt-5 sm:px-5">
        <div className="flex flex-col gap-2 rounded-[14px] border border-line bg-surface2 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold">Profile picture</p>
            <p className="text-[12.5px] text-t5">{dragging ? "Drop it to use it" : "JPG, PNG or WebP. Cropped to a square. You can also drop an image here."}</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} disabled={reading || pending} className={outlineButton}>
              {reading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} {avatar ? "Change" : "Upload"}
            </button>
            {avatar && (
              <button
                type="button"
                onClick={() => {
                  setAvatar("");
                  setSaved(false);
                  setError(null);
                }}
                disabled={reading || pending}
                className={clsx(outlineButton, "text-red hover:text-red")}
              >
                <Trash2 size={14} /> Remove
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="profile-name" className={settingsLabel}>Display name</label>
          <input
            id="profile-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSaved(false);
            }}
            placeholder="Your name"
            autoComplete="name"
            className={settingsInput}
          />
          <p className="text-[12px] text-t6">Shown in the sidebar and to the owner in Admin.</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3.5 sm:px-5">
        {statusLine}
        <button type="submit" disabled={pending || reading || !changed} className={primaryButton}>
          {pending && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          {pending ? "Saving…" : "Save profile"}
        </button>
      </div>
    </form>
  );
}
