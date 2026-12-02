"use server";

import { revalidatePath } from "next/cache";
import { requireApprovedSession } from "@/lib/auth";
import { isAllowedAvatar } from "@/lib/avatar";

export interface ProfileInput {
  full_name?: string | null;
  avatar_url?: string | null;
}

export async function updateProfile(input: ProfileInput) {
  const { supabase, user } = await requireApprovedSession();

  const patch: ProfileInput = {};
  if ("full_name" in input) patch.full_name = input.full_name?.trim() || null;
  if ("avatar_url" in input) patch.avatar_url = input.avatar_url?.trim() || null;
  // Only a picture uploaded here (small JPEG/PNG/WebP) or an https link; never other schemes or SVG.
  if (!isAllowedAvatar(patch.avatar_url)) throw new Error("That picture can't be used. Upload a JPG, PNG or WebP image.");

  const { error } = await supabase.from("profiles").update(patch).eq("id", user.id);
  if (error) throw new Error(error.message);

  revalidatePath("/app/settings");
  revalidatePath("/app/dashboard");
}
