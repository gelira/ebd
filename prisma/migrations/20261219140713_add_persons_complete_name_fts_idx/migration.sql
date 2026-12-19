CREATE INDEX "persons_complete_name_fts_idx"
ON "persons" 
USING GIN (to_tsvector('simple', coalesce("complete_name", '')));
