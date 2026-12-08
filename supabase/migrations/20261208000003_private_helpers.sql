-- The two policy helpers do not need to be callable over the API (/rest/v1/rpc/…).
-- A schema that PostgREST does not expose keeps them internal; the policies keep
-- working because they point at the functions themselves, not at their names.
create schema if not exists private;
grant usage on schema private to authenticated;

alter function public.is_admin() set schema private;
alter function public.owns_business(uuid) set schema private;
