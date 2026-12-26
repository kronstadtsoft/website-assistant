alter table site_version add column with_look text;
create table look_file (
    workspace text not null,
    id text not null,
    data text not null,
    created_at integer not null,
    primary key (workspace, id)
  );
