// The sites with all versions of their settings.
export const SITES: readonly string[] = [
  // Always empty. See `refuseUnless`.
  `create table refusal (
    not_allowed integer not null default 0,
    not_found integer not null default 0,
    changed integer not null default 0,
    taken integer not null default 0,
    restoring integer not null default 0
  )`,
  `create table site (
    workspace text not null,
    id text not null,
    version bigint,
    latest bigint not null,
    was_version bigint,
    decided bigint not null,
    created_at bigint not null,
    primary key (workspace, id)
  )`,
  // Sites that staff removed, until nothing is left of them.
  `create table deleted_site (
    workspace text not null,
    id text not null,
    primary key (workspace, id)
  )`,
  `create table site_version (
    workspace text not null,
    site text not null,
    number bigint not null,
    settings text not null,
    author text not null,
    created_at bigint not null,
    primary key (workspace, site, number),
    foreign key (workspace, site) references site (workspace, id) on delete cascade
  )`,
];
