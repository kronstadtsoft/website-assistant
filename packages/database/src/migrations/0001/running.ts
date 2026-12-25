// What keeps an installation running: backups, alerts, timers and traces.
export const RUNNING: readonly string[] = [
  // At most one at a time. See `JobStore`.
  `create table job (
    workspace text not null primary key,
    id text not null,
    name text not null,
    state text not null,
    run text,
    until bigint not null
  )`,
  // What people hear of outside the panel.
  `create table alert (
    workspace text not null,
    id text not null,
    kind text not null,
    site text,
    detail text,
    at bigint not null,
    primary key (workspace, id),
    foreign key (workspace, site) references site on delete cascade
  )`,
  'create index alert_at on alert (workspace, at, id)',
  // Whom each alert goes to. `due` is when it is tried next, and null once it was sent or given up. These rows are written
  // before the alert, so the database looks for it only at the end.
  `create table alert_delivery (
    workspace text not null,
    alert text not null,
    recipient text not null,
    name text,
    failures integer not null,
    due bigint,
    error text,
    primary key (workspace, alert, recipient),
    foreign key (workspace, alert) references alert on delete cascade deferrable initially deferred
  )`,
  'create index alert_delivery_due on alert_delivery (workspace, due)',
  // When each of the things that the timer does last ended well.
  `create table chore_run (
    workspace text not null,
    chore text not null,
    done_at bigint not null,
    primary key (workspace, chore)
  )`,
  `create table trace (
    workspace text not null,
    id text not null,
    kind text not null,
    site text,
    started_at bigint not null,
    ms bigint not null,
    outcome text not null,
    spans text not null,
    primary key (workspace, id)
  )`,
  'create index trace_time on trace (workspace, started_at)',
];
