*History: a design note for the first version. The routing and fields it describes are not how new creatures are made now: see [architecture-map.md](architecture-map.md).*

# Phenotype routing and reusable neck adornment

1. Keep the existing five semantic stages and typed genome; add no free-text generation.
2. Add one gate Noul: whether recognizing this concept depends on characteristic appearance.
3. Use that gate only to prune or unlock bounded color, pattern, and adornment questions.
4. Real, described, hybrid, and invented concepts still share the same reusable vocabulary.
5. Explicit locks always outrank Jev answers and family defaults.
6. Move description-only temperament/scale judgments into Concept so ordinary creatures can skip Routing.
7. Add `neck_adornment` Choice and `neck_adornment_scale` Score as reusable morphology.
8. Render mane, ruff, and frill geometry around any compatible head without reading species names.
9. Migrate schema-v2 genomes deterministically; legacy `adaptation=mane` becomes a medium mane.
10. Preserve distributions, dependencies, renderer rule IDs, and old decision provenance.
