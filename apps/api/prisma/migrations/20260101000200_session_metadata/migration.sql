ALTER TABLE "refresh_tokens"
  ADD COLUMN "user_agent" TEXT,
  ADD COLUMN "ip" TEXT,
  ADD COLUMN "signed_in_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN "last_used_at" TIMESTAMPTZ NOT NULL DEFAULT now();
