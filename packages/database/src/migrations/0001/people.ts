// Who works in the panel, with which keys, and what they did.
export const PEOPLE: readonly string[] = [
  `create table ai_key (
    workspace text not null,
    provider text not null,
    sealed text not null,
    ending text not null,
    region text not null,
    author text not null,
    added_at bigint not null,
    primary key (workspace, provider)
  )`,
  `create table person (
    workspace text not null,
    id text not null,
    email text not null,
    name text not null,
    role text not null,
    admitted integer not null,
    access bigint not null,
    link_hash text,
    link_until bigint,
    wants_alerts integer not null,
    restored integer not null default 0,
    primary key (workspace, id),
    unique (workspace, email)
  )`,
  'create unique index person_link on person (workspace, link_hash)',
  `create table passkey (
    workspace text not null,
    id text not null,
    person_id text not null,
    name text not null,
    public_key text not null,
    sign_count bigint not null,
    transports text not null,
    created_at bigint not null,
    primary key (workspace, id),
    foreign key (workspace, person_id) references person (workspace, id) on delete cascade
  )`,
  'create index passkey_person on passkey (workspace, person_id)',
  `create table session (
    workspace text not null,
    id text not null,
    token_hash text not null,
    passkey_id text not null,
    started_at bigint not null,
    expires_at bigint not null,
    primary key (workspace, id),
    foreign key (workspace, passkey_id) references passkey (workspace, id) on delete cascade
  )`,
  'create unique index session_token on session (workspace, token_hash)',
  'create index session_passkey on session (workspace, passkey_id)',
  `create table challenge (
    workspace text not null,
    id text not null,
    person_id text,
    expires_at bigint not null,
    primary key (workspace, id)
  )`,
  `create table audit (
    workspace text not null,
    id text not null,
    at bigint not null,
    person_id text not null,
    person_name text not null,
    action text not null,
    target_id text,
    target_name text,
    detail text,
    restored integer not null default 0,
    primary key (workspace, id)
  )`,
  'create index audit_at on audit (workspace, at, id)',
];
