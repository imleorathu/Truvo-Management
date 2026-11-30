-- Migration 0011: Profile Bio & Persistent Profile Photo Metadata (Pure Additive DDL)

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS bio text,
  ADD COLUMN IF NOT EXISTS profile_photo_key text,
  ADD COLUMN IF NOT EXISTS profile_photo_mime_type text,
  ADD COLUMN IF NOT EXISTS profile_photo_updated_at timestamptz;
