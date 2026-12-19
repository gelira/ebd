CREATE EXTENSION IF NOT EXISTS unaccent SCHEMA public;

CREATE OR REPLACE FUNCTION public.immutable_unaccent(text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
STRICT
SET search_path = public, pg_temp
AS $$
  SELECT public.unaccent('public.unaccent'::regdictionary, $1);
$$;

DROP INDEX IF EXISTS "persons_complete_name_fts_idx";

CREATE INDEX "persons_complete_name_fts_idx"
ON "persons"
USING GIN (to_tsvector('simple', public.immutable_unaccent(coalesce("complete_name", ''))));
