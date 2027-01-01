# Ontological Horror Atlas v0.2.2

An experimental taxonomy of fictional horror in which reality itself threatens or destabilizes its inhabitants. [Explore the atlas](https://aktisenne.github.io/ontological-horror/) or open `index.html` offline.

## Model

- **W — What:** substrate or nature.
- **H — How:** mechanism or behavior.
- **P — Why:** apparent function (not proof of conscious intention).
- **A — Activation:** optional, example-specific profile from 0 to 4. Unknown is omitted, never assigned a default.

24 categories, 9 substrates, 10 mechanisms and 9 purposes form 810 theoretical core coordinates. A category is an interpretive label, not a single exclusive definition. Each fictional example has its own stable ID and can have many mappings; each coordinate can hold many examples. The dataset includes 77 example records, 103 mappings, and 5 original concepts. Related mappings are analogies, not canonical or independently verified facts.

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

Current coverage: 21 primary, 45 sourced-only, 8 related-only, 5 original-only, 731 unmapped (79 of 810 occupied). Try `W08.H*.P*` to explore absence-based horror and `W08.H07.P00` for the first researched example.
