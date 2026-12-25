// The conversations with visitors, and what they cost.
export const CHATS: readonly string[] = [
  // Without a reference to its site, because there can be too many of them to go in one transaction.
  `create table conversation (
    workspace text not null,
    id text not null,
    site text not null,
    locale text not null,
    token_hash text not null,
    started_at bigint not null,
    expires_at bigint not null,
    primary key (workspace, id)
  )`,
  'create unique index conversation_token on conversation (workspace, token_hash)',
  'create index conversation_site on conversation (workspace, site)',
  'create index conversation_expires on conversation (workspace, expires_at)',
  `create table turn (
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
    started_at bigint not null,
    search text not null,
    primary key (workspace, conversation, id),
    foreign key (workspace, conversation) references conversation (workspace, id) on delete cascade
  )`,
  'create index turn_site on turn (workspace, site, started_at, conversation, id)',
  'create index turn_outcome on turn (workspace, site, outcome, started_at, conversation, id)',
  // What counts against the caps of each site, in billionths of a dollar. Also what is held for answers at work.
  // `refused` is the cap that turned a question away on this day.
  `create table spending (
    workspace text not null,
    site text not null,
    day text not null,
    nano_usd bigint not null,
    day_refused bigint,
    month_refused bigint,
    primary key (workspace, site, day),
    foreign key (workspace, site) references site (workspace, id) on delete cascade
  )`,
  // What the models really did.
  `create table model_use (
    workspace text not null,
    site text not null,
    day text not null,
    model text not null,
    calls bigint not null,
    fresh bigint not null,
    cache_read bigint not null,
    cache_write bigint not null,
    out bigint not null,
    nano_usd bigint not null,
    primary key (workspace, site, day, model),
    foreign key (workspace, site) references site (workspace, id) on delete cascade
  )`,
  // How many conversations began and how the answers ended. It stays when the conversations are deleted.
  `create table activity (
    workspace text not null,
    site text not null,
    day text not null,
    kind text not null,
    count bigint not null,
    primary key (workspace, site, day, kind),
    foreign key (workspace, site) references site (workspace, id) on delete cascade
  )`,
];
