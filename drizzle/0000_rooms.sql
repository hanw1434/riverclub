CREATE TABLE rooms (
 code TEXT PRIMARY KEY NOT NULL,
 data TEXT NOT NULL,
 rev INTEGER NOT NULL,
 updated INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX room_expiry ON rooms(updated);
