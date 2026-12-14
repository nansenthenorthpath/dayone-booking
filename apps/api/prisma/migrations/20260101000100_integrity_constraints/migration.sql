CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "users" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();
ALTER TABLE "resources" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();
ALTER TABLE "bookings" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();
ALTER TABLE "refresh_tokens" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();
ALTER TABLE "audit_logs" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();
ALTER TABLE "idempotency_keys" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

ALTER TABLE "resources"
  ADD CONSTRAINT "resources_capacity_positive" CHECK ("capacity" > 0),
  ADD CONSTRAINT "resources_working_hours_valid" CHECK (
    "work_start_minute" >= 0 AND "work_end_minute" <= 1440 AND "work_start_minute" < "work_end_minute"
  );

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_end_after_start" CHECK ("end_at" > "start_at");

-- Two ACTIVE bookings of one resource can never overlap. '[)' makes 10:00-11:00 and 11:00-12:00 compatible.
ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_no_overlap" EXCLUDE USING gist (
    "resource_id" WITH =,
    tstzrange("start_at", "end_at", '[)') WITH &&
  ) WHERE ("status" = 'ACTIVE');

-- "My active upcoming bookings" count for the per-user limit.
CREATE INDEX "bookings_user_active_start_idx" ON "bookings" ("user_id", "start_at") WHERE "status" = 'ACTIVE';

-- Admin listing sorted by the keyset (start_at, id) and filtered by status / resource.
CREATE INDEX "bookings_start_at_id_idx" ON "bookings" ("start_at", "id");
CREATE INDEX "bookings_status_start_at_id_idx" ON "bookings" ("status", "start_at", "id");
CREATE INDEX "bookings_resource_start_at_id_idx" ON "bookings" ("resource_id", "start_at", "id");
