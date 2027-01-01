# Ontological Horror Atlas v0.4.0

An experimental taxonomy of fictional horror in which reality itself threatens or destabilizes its inhabitants. [Explore the atlas](https://aktisenne.github.io/ontological-horror/) or open `index.html` offline.

## Workspace UX patch 1

Draft title edits no longer remount the active editor, preserving focus when moving to notes. Region selection offers a box tool and lasso with invalid-gesture protection and feedback; point-click and Shift-add semantics remain unchanged. Compare pages through all selected profiles in groups of six, while distributions still cover the entire selection. The mobile workspace shortcut provides direct access to pins, notes and drafts. Imports now validate the schema and show a count of unavailable IDs before the user confirms replacement. Explicit unknown axis values survive persistence.

The ontology, eight axes, source evidence and projection algorithms are unchanged. This is a focused UX patch, not the next analytics release.

## Research workspace (v0.4.0)

The atlas is now a three-mode workspace with a shared selection and local research notebook. Explore retains the categorical point cloud, 2D/3D PCA, UMAP, t-SNE, source confidence, tags and axis toggles. Shift-click points, pin a mapping in the inspector, pin the visible result set, or draw a lasso on the projected screen. Lasso replaces the selection unless Shift is held; switching projections and filtering preserve pins. The lasso selects displayed point positions (including overlap offsets), not a region of the original eight-dimensional space.

Research provides a paginated, searchable catalog with source provenance and relational inspection; Compare / cluster shows all eight axes side by side for six pinned records per page, pairwise known-axis overlap for two records, and distributions over the **entire** selection. Unknown values are excluded from known-value proportions. The cluster summary describes a user-selected group, not automatic clustering. Coverage, research leads and legacy taxonomy remain accessible as separate research views.

Create includes the existing combination explorer and locally editable concept drafts. Drafts can retain pinned parent mapping IDs, generated coordinates, theme tags, a prompt and notes. Collections, selections, drafts and research notes persist in local browser storage; export/import full workspace JSON for backups and portability. Data stay on the device, with no account or server sync. Import replaces the current local workspace only after confirmation and drops unavailable record IDs.

The underlying v0.3.3 ontology is unchanged. The next iterations can add ranked gap discovery, alternative distance metrics/axis weighting, automatic cluster detection and creative genealogy operations. These are not implemented in v0.4.0.

Run `python3 build.py && python3 build.py --check`, `node test-workspace.js` and `node test-cloud.js`. An optional local Chromium smoke script (`node browser-smoke.js`) requires Playwright and a Chromium executable; set `CHROMIUM_PATH` when needed. The static site remains dependency-free and works offline.

## Atlas expansion (v0.3.3)

200 additional fictional subject mappings: 93 previous unplotted leads and 107 newly researched candidates, for 293 example entries, 320 mappings and five original concepts (325 cloud points). The batch adds 60 distinct legacy W/H/P addresses and 69 exact six-axis addresses, counting unresolved coordinates where applicable. These are interpretive coverage figures, not verified canon or a count of distinct franchises.

New mappings include source links, source quality, evidence basis, rationale, eight-axis profiles, relationship statements and applicable tags. Confidence: 24 high, 128 medium, 48 low (provisional). Assessment: 97 core, 57 adjacent, 46 uncertain. Source support varies; the source establishes the premise rather than every proposed classification. The cloud has a confidence filter, and the relational record inspector shows confidence and evidence provenance. Filtering does not refit projections. The full record table no longer truncates at 125. Nonlinear projections run in a cancellable browser worker where supported, with a main-thread fallback.

## Ontology cloud (v0.3.2)

Three alternative projections: PCA (linear baseline), UMAP (exact fuzzy k-nearest graph, full-pair cross-entropy with Adam, fixed min_dist=.1, spread=1) and exact t-SNE (Gaussian affinities with perplexity, Student-t embedding, early exaggeration and momentum). The small-data nonlinear implementations are dependency-free, not wrappers around umap-learn or sklearn. They use deterministic seeded PCA initialization with jitter, separate 2D/3D embeddings, and a bounded in-memory cache. Neighborhood size and seed are selectable; filters preserve all point positions. Compare visual vs mutually-known categorical nearest neighbors.

The 10-neighbor coverage diagnostic is the fraction of projected top-ten neighbors within the original tenth-neighbor radius, including ties; it can be inflated by the atlas's discrete categorical values. It is not explained variance, trustworthiness, or cluster validation. Unknown buckets affect all projection methods but are excluded from exact comparisons. No clustering labels or novelty claims are inferred from the projection. See [UMAP](https://arxiv.org/abs/1802.03426) and [t-SNE](https://www.jmlr.org/papers/v9/vandermaaten08a.html). Run `node test-cloud.js` for deterministic and synthetic-cluster checks.

## Ontology cloud (v0.3.1)

Interactive 3D/2D PCA of the 125 mapping records. Toggle any of the eight categorical axes, color by an axis or mapping status, filter by tag or text, rotate and zoom, inspect exact profiles and compare categorical nearest neighbors. One-hot features give each axis equal raw mismatch weight; unknowns have an explicit unresolved bucket. Points retain fixed positions when filtering; three components are a lossy view, not a natural-kind or severity metric. The v0.3.0 ontology schema and creative explorer are unchanged.

## Creative engine (v0.3.0)

[Open the creative explorer](https://aktisenne.github.io/ontological-horror/#creative). All 93 fictional examples (120 mappings) and five original concepts now have a relational interpretation, linked to their original mapping. The old W/H/P registry and its 891 theoretical cells, sources, research leads, A profiles and D00–D04 facets are unchanged.

- **K:** kind (10 substantive values plus unresolved); **V:** violated principle (11); **E:** epistemic access (7).
- **W, H, P:** existing substrate, operation and apparent function. I (intentionality) and L (reality level) can be included in the full projection; missing profiles remain unclassified.
- **Relations:** source, operation, affected subject, violated principle, consequence. Each overlay has a stable record key (example ID + legacy mapping index, validated against original address). Do not reorder existing mappings without a migration.
- **Tags:** 44 interpretive tags in families, retaining D00–D04. Tags filter mappings and optionally shape generated prompts; they do not multiply coordinates or change legacy facets.
- **Projections:** WHP, KVH, KWVHP, KWVHPE and full KWVHPEIL. Default generator excludes unresolved values. KWVHP has 87,120 nominal creative coordinates; KWVHPE has 609,840. These are theoretical products, not proof of coherent possibilities or originality. Partial records do not count as fully occupied cells.
- **Explorer:** stable semantic or compact partial addresses, lazy paginated mixed-radix enumeration, mapped/unmapped filters, random constrained sampling, nearest examples, relationship inspection, theme tags, heuristic coherence warnings and exportable speculative prompts. Filtered occupancy does not imply global novelty.
- New axes, profiles and tags are interpretive trial annotations (not independently sourced canonical claims). Existing evidence and confidence remain separate. Research leads are not promoted by this change.

The builder inlines `creative-section.html` and `creative.js` into the offline `index.html`. Run `python3 build.py && python3 build.py --check` to validate every overlay and rebuild.

## Model

- **W — What:** substrate or nature.
- **H — How:** mechanism or behavior.
- **P — Why:** apparent function (not proof of conscious intention).
- **A — Activation:** optional, example-specific profile from 0 to 4. Unknown is omitted, never assigned a default.

24 categories, 9 substrates, 11 mechanisms and 9 purposes form 891 theoretical core coordinates. A category is an interpretive label, not a single exclusive definition. Each fictional example has its own stable ID and can have many mappings; each coordinate can hold many examples. The current dataset includes 293 example entries, 320 mappings, and 5 original concepts. Related mappings are analogies, not canonical or independently verified facts.

## Stable composite addressing

The canonical form uses semantic keys: `W:artifact.H:bargains.P:exchange`. The stable compact alias is `W07.H09.P07`; appending `.A04` adds the optional activation profile. There is no global integer ID. Codes are explicitly assigned in the axis registry, never derived from list order, and must never be reassigned. Appending a new value does not change existing addresses. Axis selectors and enumeration read the registry; the original visual graph and heatmap are focused on W/H/P.

Queries are order-independent and support partial coordinates, wildcards, and profile suffixes:

- `W*.H09.P*` — all bargaining coordinates.
- `W:artifact.H:bargains.P:exchange` — exact semantic address.
- `W07.H09.P07.A04` — coordinate with an example at activation 4.
- `P:propagation` — all propagation coordinates.

The possibility explorer enumerates all core coordinates, counts coverage, filters by evidence, shows a W × H coverage heatmap and lists mapped neighbors at Hamming distance one. Empty coordinates have algorithmically assembled speculative prompts, not verified or hand-authored fiction. Five original concepts are separately identified. Coverage priority is primary > sourced-only > related-only > original-only > unmapped. Profiles and distinctions do not multiply the core coordinate count.

## Repository

- `ontology.json` — axis registries, category mappings, independent examples, mapping-level sources and confidence, optional profiles and distinctions, original concepts.
- `template.html` — source for the dependency-free explorer.
- `build.py` — deterministic builder and validation of identifiers, mappings, profiles and coordinate uniqueness.
- `index.html` — generated offline explorer.

Edit the JSON and template, then run:

    python3 build.py
    python3 build.py --check

Future axes should have unique namespaces and stable value IDs. Optional profile values must remain separate from the core Cartesian product until explicitly promoted to a core dimension. Future research should distinguish function from ultimate motivation and document provenance for proposed mappings. Fictional titles and characters are references for conceptual analysis, not included assets.

## Research and distinctions (v0.2.1)

Twenty previously proposed fictional examples plus The Fly and SCP-2000 are added as sourced research mappings, without changing the existing category taxonomy. Each research mapping includes a rationale, source links, and a confidence level (high: all three axes strongly supported; medium: one or more axes interpretive; low: provisional fit). Confidence rates the mapping, not the authenticity of the fiction. Earlier examples remain explicitly unrated until reviewed. Sources establish the premise; placement is our interpretation.

P08 / `no-intended-purpose` distinguishes an accidental outcome with no intended purpose from P00 / `unknown`. Appending P08 creates 80 new core coordinates, for 720 total, without renumbering older coordinates.

The optional multivalued D namespace identifies cross-cutting distinctions: D00 / antimemetic, D01 / retrocausal, D02 / geometric, D03 / accidental, D04 / restorative. D facets can be appended to mapping addresses or queried (e.g. `D:retrocausal`, `W07.D01`, `P08.D03`). Multiple D segments require all named facets on the same mapping. They do not multiply the core product; untagged means not yet classified. Confidence and facet filters operate on example mappings, independently from core coordinates.

v0.2.1 coverage: 21 primary, 22 sourced-only, 8 related-only, 5 original-only, 664 unmapped coordinates. The 22 new mappings have 12 high, 9 medium and 1 low confidence rating.

## Research expansion (v0.2.2)

Twenty-two previously proposed examples occupy distinct formerly empty coordinates. W08 / `absence-nonbeing` represents privation or nonexistence as the operative substrate, distinct from H07 (erasure as a mechanism) and P00 (unknown purpose). SCP-3930 is the first sourced W08 example. The 23 new mappings have 14 high and 9 medium confidence ratings; sources support fictional premises, while the assignments are interpretive. Appending W08 preserves all existing addresses and creates 90 new coordinates.

v0.2.2 coverage: 21 primary, 45 sourced-only, 8 related-only, 5 original-only, 731 unmapped (79 of 810 occupied). Try `W08.H*.P*` to explore absence-based horror and `W08.H07.P00` for the first researched example.

## Research backlog and substitution (v0.2.3)

H10 / `substitutes` distinguishes replacement of a subject by a separate counterpart or reconstruction from H08 assimilation and H04 transformation. SCP-2000 receives an additional H10 mapping; the previous mapping is preserved. Appending H10 adds 81 core coordinates.

The v0.2.3 research registry originally retained 120 reviewed candidate phenomena and 10 provisional leads from three Terra research tracks and follow-up investigation. Sixteen strong, officially sourced candidates are promoted to researched examples; four leads match existing mappings, seven are alternatives for existing examples, 61 need mapping review, 32 need source review, and ten remain provisional. Lead records include subject, work, rationale, source provenance, mapping confidence, purpose basis, optional per-axis confidence, alternate coordinates, facets, and review status. A source supports a premise, not necessarily every axis. Per-axis confidence is left unrated unless separately assigned. Source quality is independent of mapping confidence.

The possibility explorer overlays leads separately from accepted coverage and exposes a frontier filter for empty cells with reviewed lead proposals. The research panel supports search by work, subject, code or rationale, review status, source type, pagination and coordinate inspection. Provisional leads and alternate coordinates never count as accepted mappings unless explicitly promoted. Baseline-occupied records describe v0.2.2 before promotion.

Current coverage: 21 primary, 60 sourced-only, 8 related-only, 5 original-only, 797 unmapped (94 of 891 occupied); 53 empty cells have at least one reviewed lead or alternate proposal. All 130 leads are retained, including 10 with release status or source detail still unverified.
