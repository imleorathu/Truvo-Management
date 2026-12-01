-- Migration 0007: Profile Bio & Profile Photo Metadata (Oracle Autonomous Database)

ALTER TABLE profiles ADD (
  bio CLOB,
  profile_photo_key VARCHAR2(1000),
  profile_photo_mime_type VARCHAR2(64),
  profile_photo_updated_at TIMESTAMP WITH TIME ZONE
);
