BEGIN;
CREATE TABLE counsel_tasks (
 id uuid PRIMARY KEY,
 office_id uuid NOT NULL,
 matter_id uuid NOT NULL,
 owner_id uuid NOT NULL,
 title text NOT NULL CHECK(length(title) BETWEEN 3 AND 120),
 priority text NOT NULL CHECK(priority IN ('low','normal','high','urgent')),
 due_date date,
 status text NOT NULL DEFAULT 'todo' CHECK(status IN ('todo','in_progress','review','done')),
 version integer NOT NULL DEFAULT 1 CHECK(version>=1),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(office_id,id),
 FOREIGN KEY(office_id,matter_id) REFERENCES assistance_requests(office_id,id),
 FOREIGN KEY(office_id,owner_id) REFERENCES memberships(office_id,user_id)
);
CREATE INDEX counsel_tasks_owner ON counsel_tasks(office_id,owner_id,updated_at DESC,id DESC);
CREATE TABLE counsel_task_events (
 office_id uuid NOT NULL,
 task_id uuid NOT NULL,
 actor_id uuid NOT NULL,
 version integer NOT NULL,
 status text NOT NULL CHECK(status IN ('todo','in_progress','review','done')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(office_id,task_id,version),
 FOREIGN KEY(office_id,task_id) REFERENCES counsel_tasks(office_id,id),
 FOREIGN KEY(office_id,actor_id) REFERENCES memberships(office_id,user_id)
);
ALTER TABLE counsel_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE counsel_tasks FORCE ROW LEVEL SECURITY;
CREATE POLICY counsel_task_boundary ON counsel_tasks
 USING (office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid AND owner_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid)
 WITH CHECK (office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid AND owner_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid);
ALTER TABLE counsel_task_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE counsel_task_events FORCE ROW LEVEL SECURITY;
CREATE POLICY counsel_task_event_boundary ON counsel_task_events
 USING (office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid AND actor_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid)
 WITH CHECK (office_id=nullif(current_setting('vakeelnow.office_id',true),'')::uuid AND actor_id=nullif(current_setting('vakeelnow.actor_id',true),'')::uuid);
COMMIT;
