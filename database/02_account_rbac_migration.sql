-- ============================================================================
-- Migration 02: Detailed Accounts (Tutor / Student / Parent) & Tutor RBAC
-- Idempotent migration for existing PostgreSQL 16 deployments.
-- ============================================================================

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS address TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT '';

ALTER TABLE role_permissions
  ADD COLUMN IF NOT EXISTS perm_key VARCHAR(100),
  ADD COLUMN IF NOT EXISTS scope VARCHAR(20) DEFAULT 'admin',
  ADD COLUMN IF NOT EXISTS tutor BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE tutor_profiles
  ADD COLUMN IF NOT EXISTS tutor_type VARCHAR(20) DEFAULT 'instructor',
  ADD COLUMN IF NOT EXISTS hourly_rate_notes TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS approved_at TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS approved_by TEXT DEFAULT '';

ALTER TABLE student_profiles
  ADD COLUMN IF NOT EXISTS school VARCHAR(255) DEFAULT '',
  ADD COLUMN IF NOT EXISTS target_goal TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS enrolled_courses TEXT[] DEFAULT '{}';
