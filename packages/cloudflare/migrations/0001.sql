create table refusal (
    not_allowed integer not null default 0,
    not_found integer not null default 0,
    changed integer not null default 0,
    taken integer not null default 0,
    restoring integer not null default 0
  );
create table site (
    workspace text not null,
    id text not null,
    version integer,
    latest integer not null,
    was_version integer,
    decided integer not null,
    created_at integer not null,
    primary key (workspace, id)
  );
create table deleted_site (
    workspace text not null,
    id text not null,
    primary key (workspace, id)
  );
create table site_version (
    workspace text not null,
    site text not null,
    number integer not null,
    settings text not null,
    author text not null,
    created_at integer not null,
    primary key (workspace, site, number),
    foreign key (workspace, site) references site (workspace, id) on delete cascade
  );
create table site_text (
    workspace text not null,
    id text not null,
    site text not null,
    published integer,
    latest integer not null,
    was_published integer,
    decided integer not null,
    primary key (workspace, id),
    foreign key (workspace, site) references site (workspace, id) on delete cascade
  );
create index site_text_site on site_text (workspace, site, id);
create table revision (
    workspace text not null,
    text_id text not null,
    number integer not null,
    title text not null,
    body text not null,
    url text,
    starts_at integer,
    ends_at integer,
    is_exact integer not null,
    author text not null,
    created_at integer not null,
    primary key (workspace, text_id, number),
    foreign key (workspace, text_id) references site_text (workspace, id) on delete cascade
  );
create table website (
    workspace text not null,
    site text not null,
    address text,
    leave_out text not null,
    rhythm text not null,
    saved integer not null,
    next_at integer not null default 0,
    round integer not null default 0,
    began_at integer,
    listing text,
    run text,
    until integer not null default 0,
    worked_at integer,
    read_at integer,
    failing_since integer,
    skipped integer not null default 0,
    primary key (workspace, site),
    foreign key (workspace, site) references site (workspace, id) on delete cascade
  );
create table page (
    workspace text not null,
    id text not null,
    site text not null,
    url text not null,
    path text not null,
    state text not null,
    rank integer not null,
    found integer not null,
    tried integer not null default 0,
    tries integer not null default 0,
    done integer not null default 0,
    primary key (workspace, id),
    unique (workspace, site, url),
    foreign key (workspace, site) references website (workspace, site) on delete cascade
  );
create table page_text (
    workspace text not null,
    page text not null,
    site text not null,
    url text not null,
    title text not null,
    body text not null,
    hash text not null,
    changed_at integer not null,
    read_at integer not null,
    expires_at integer not null,
    primary key (workspace, page),
    foreign key (workspace, page) references page (workspace, id) on delete cascade
  );
create index page_text_site on page_text (workspace, site, page);
create table learned (
    workspace text not null,
    text_id text not null,
    site text not null,
    revision integer not null,
    model text not null,
    packed text not null,
    primary key (workspace, text_id)
  );
create index learned_site on learned (workspace, site);
create table conversation (
    workspace text not null,
    id text not null,
    site text not null,
    locale text not null,
    token_hash text not null,
    started_at integer not null,
    expires_at integer not null,
    primary key (workspace, id)
  );
create unique index conversation_token on conversation (workspace, token_hash);
create index conversation_site on conversation (workspace, site);
create index conversation_expires on conversation (workspace, expires_at);
create table turn (
    workspace text not null,
    conversation text not null,
    id text not null,
    site text not null,
    attempt text not null,
    question text not null,
    answer text,
    outcome text,
    reason text,
    sources text not null,
    behind text not null,
    record text,
    helpful integer,
    started_at integer not null,
    search text not null,
    primary key (workspace, conversation, id),
    foreign key (workspace, conversation) references conversation (workspace, id) on delete cascade
  );
create index turn_site on turn (workspace, site, started_at, conversation, id);
create index turn_outcome on turn (workspace, site, outcome, started_at, conversation, id);
create table spending (
    workspace text not null,
    site text not null,
    day text not null,
    nano_usd integer not null,
    day_refused integer,
    month_refused integer,
    primary key (workspace, site, day),
    foreign key (workspace, site) references site (workspace, id) on delete cascade
  );
create table model_use (
    workspace text not null,
    site text not null,
    day text not null,
    model text not null,
    calls integer not null,
    fresh integer not null,
    cache_read integer not null,
    cache_write integer not null,
    out integer not null,
    nano_usd integer not null,
    primary key (workspace, site, day, model),
    foreign key (workspace, site) references site (workspace, id) on delete cascade
  );
create table activity (
    workspace text not null,
    site text not null,
    day text not null,
    kind text not null,
    count integer not null,
    primary key (workspace, site, day, kind),
    foreign key (workspace, site) references site (workspace, id) on delete cascade
  );
create table ai_key (
    workspace text not null,
    provider text not null,
    sealed text not null,
    ending text not null,
    region text not null,
    author text not null,
    added_at integer not null,
    primary key (workspace, provider)
  );
create table person (
    workspace text not null,
    id text not null,
    email text not null,
    name text not null,
    role text not null,
    admitted integer not null,
    access integer not null,
    link_hash text,
    link_until integer,
    wants_alerts integer not null,
    restored integer not null default 0,
    primary key (workspace, id),
    unique (workspace, email)
  );
create unique index person_link on person (workspace, link_hash);
create table passkey (
    workspace text not null,
    id text not null,
    person_id text not null,
    name text not null,
    public_key text not null,
    sign_count integer not null,
    transports text not null,
    created_at integer not null,
    primary key (workspace, id),
    foreign key (workspace, person_id) references person (workspace, id) on delete cascade
  );
create index passkey_person on passkey (workspace, person_id);
create table session (
    workspace text not null,
    id text not null,
    token_hash text not null,
    passkey_id text not null,
    started_at integer not null,
    expires_at integer not null,
    primary key (workspace, id),
    foreign key (workspace, passkey_id) references passkey (workspace, id) on delete cascade
  );
create unique index session_token on session (workspace, token_hash);
create index session_passkey on session (workspace, passkey_id);
create table challenge (
    workspace text not null,
    id text not null,
    person_id text,
    expires_at integer not null,
    primary key (workspace, id)
  );
create table audit (
    workspace text not null,
    id text not null,
    at integer not null,
    person_id text not null,
    person_name text not null,
    action text not null,
    target_id text,
    target_name text,
    detail text,
    restored integer not null default 0,
    primary key (workspace, id)
  );
create index audit_at on audit (workspace, at, id);
create table job (
    workspace text not null primary key,
    id text not null,
    name text not null,
    state text not null,
    run text,
    until integer not null
  );
create table alert (
    workspace text not null,
    id text not null,
    kind text not null,
    site text,
    detail text,
    at integer not null,
    primary key (workspace, id),
    foreign key (workspace, site) references site on delete cascade
  );
create index alert_at on alert (workspace, at, id);
create table alert_delivery (
    workspace text not null,
    alert text not null,
    recipient text not null,
    name text,
    failures integer not null,
    due integer,
    error text,
    primary key (workspace, alert, recipient),
    foreign key (workspace, alert) references alert on delete cascade deferrable initially deferred
  );
create index alert_delivery_due on alert_delivery (workspace, due);
create table chore_run (
    workspace text not null,
    chore text not null,
    done_at integer not null,
    primary key (workspace, chore)
  );
create table trace (
    workspace text not null,
    id text not null,
    kind text not null,
    site text,
    started_at integer not null,
    ms integer not null,
    outcome text not null,
    spans text not null,
    primary key (workspace, id)
  );
create index trace_time on trace (workspace, started_at);
