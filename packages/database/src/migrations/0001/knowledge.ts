// What the assistant answers from: texts by staff, the pages of the website, and what the search knows of them.
export const KNOWLEDGE: readonly string[] = [
  `create table site_text (
    workspace text not null,
    id text not null,
    site text not null,
    published bigint,
    latest bigint not null,
    was_published bigint,
    decided bigint not null,
    primary key (workspace, id),
    foreign key (workspace, site) references site (workspace, id) on delete cascade
  )`,
  'create index site_text_site on site_text (workspace, site, id)',
  `create table revision (
    workspace text not null,
    text_id text not null,
    number bigint not null,
    title text not null,
    body text not null,
    url text,
    starts_at bigint,
    ends_at bigint,
    is_exact integer not null,
    author text not null,
    created_at bigint not null,
    primary key (workspace, text_id, number),
    foreign key (workspace, text_id) references site_text (workspace, id) on delete cascade
  )`,
  // What the assistant reads by itself. `address` is null when that is nothing. A round reads the whole website, and
  // `run` has it `until` then. `began_at` and `listing` tell how far the round at work is.
  `create table website (
    workspace text not null,
    site text not null,
    address text,
    leave_out text not null,
    rhythm text not null,
    saved bigint not null,
    next_at bigint not null default 0,
    round bigint not null default 0,
    began_at bigint,
    listing text,
    run text,
    until bigint not null default 0,
    worked_at bigint,
    read_at bigint,
    failing_since bigint,
    skipped bigint not null default 0,
    primary key (workspace, site),
    foreign key (workspace, site) references site (workspace, id) on delete cascade
  )`,
  // What the reading knows of a page. `found`, `tried` and `done` are rounds.
  `create table page (
    workspace text not null,
    id text not null,
    site text not null,
    url text not null,
    path text not null,
    state text not null,
    rank bigint not null,
    found bigint not null,
    tried bigint not null default 0,
    tries bigint not null default 0,
    done bigint not null default 0,
    primary key (workspace, id),
    unique (workspace, site, url),
    foreign key (workspace, site) references website (workspace, site) on delete cascade
  )`,
  // The text of a page that visitors are answered from. Without a row, they get nothing of it.
  `create table page_text (
    workspace text not null,
    page text not null,
    site text not null,
    url text not null,
    title text not null,
    body text not null,
    hash text not null,
    changed_at bigint not null,
    read_at bigint not null,
    expires_at bigint not null,
    primary key (workspace, page),
    foreign key (workspace, page) references page (workspace, id) on delete cascade
  )`,
  'create index page_text_site on page_text (workspace, site, page)',
  // For the search by meaning, one row for a text or a page. `model` also says how the text was cut into parts.
  `create table learned (
    workspace text not null,
    text_id text not null,
    site text not null,
    revision bigint not null,
    model text not null,
    packed text not null,
    primary key (workspace, text_id)
  )`,
  'create index learned_site on learned (workspace, site)',
];
