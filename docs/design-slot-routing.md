*History: a design note for the first version. The routing and fields it describes are not how new creatures are made now: see [architecture-map.md](architecture-map.md).*

# Design note: schema revision 2

1. Keep the genome flat and add four shared slot fields: head, body, limbs, appendages.
2. Each slot is one Choice over authored anatomical families, never a species name.
3. Non-hybrids derive all four slots from `anatomy_family` at zero Jev cost.
4. Composite routing asks the four independent slot questions in the existing rules call.
5. `body_family` selects the primary construction grammar; other slots refine attachments.
6. Existing 85-field genomes migrate by copying `anatomy_family` into missing slots.
7. Migration is versioned, deterministic, and never changes old decision provenance.
8. New summaries carry `genome_schema_version` and pinned model provenance.
9. Renderers accept migrated or current genomes and remain pure for `(genome, seed)`.
10. Contract tests replace assumptions about implicit family-wide inheritance.
