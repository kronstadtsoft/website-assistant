// How each assistant looks.
export const LOOKS: readonly string[] = [
  // The settings from here on. "settings" beside it is for the release before, which knows no looks, and is all that
  // there is when that release saved them.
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
