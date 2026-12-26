// How each assistant looks.
export const LOOKS: readonly string[] = [
  // Version 0.3 reads only this one, where it is, and wrote its settings here. Since version 0.4 they are in "settings"
  // again, and this one is for the release before.
  'alter table site_version add column with_look text',
  // The pictures and fonts, in base64. Each name is the hash of what is in the file.
  `create table look_file (
    workspace text not null,
    id text not null,
    data text not null,
    created_at bigint not null,
    primary key (workspace, id)
  )`,
];
