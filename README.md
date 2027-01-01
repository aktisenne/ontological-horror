# Ontological Horror Atlas v0.2.0

An experimental taxonomy of fictional horror in which reality itself threatens or destabilizes its inhabitants. [Explore the atlas](https://aktisenne.github.io/ontological-horror/) or open `index.html` offline.

## Model

- **W — What:** substrate or nature.
- **H — How:** mechanism or behavior.
- **P — Why:** apparent function (not proof of conscious intention).
- **A — Activation:** optional, example-specific profile from 0 to 4. Unknown is omitted, never assigned a default.

24 categories, 8 substrates, 10 mechanisms and 8 purposes form 640 theoretical core coordinates. A category is an interpretive label, not a single exclusive definition. Each fictional example has its own stable ID and can have many mappings; each coordinate can hold many examples. The dataset includes 32 example records, 58 mappings, and 5 original concepts. Related mappings are analogies, not canonical or independently verified facts.

## Stable composite addressing

The canonical form uses semantic keys: `W:artifact.H:bargains.P:exchange`. The stable compact alias is `W07.H09.P07`; appending `.A04` adds the optional activation profile. There is no global integer ID. Codes are explicitly assigned in the axis registry, never derived from list order, and must never be reassigned. Appending a new value does not change existing addresses. Axis selectors and enumeration read the registry; the original visual graph and heatmap are focused on W/H/P.

Queries are order-independent and support partial coordinates, wildcards, and profile suffixes:

- `W*.H09.P*` — all bargaining coordinates.
- `W:artifact.H:bargains.P:exchange` — exact semantic address.
- `W07.H09.P07.A04` — coordinate with an example at activation 4.
- `P:propagation` — all propagation coordinates.

The possibility explorer enumerates all core coordinates, counts coverage, filters by evidence, shows a W × H coverage heatmap and lists mapped neighbors at Hamming distance one. Empty coordinates have algorithmically assembled speculative prompts, not verified or hand-authored fiction. Five original concepts are separately identified. Coverage priority is primary > related-only > original-only > unmapped. Profiles do not multiply the core coordinate count.

## Repository

- `ontology.json` — axis registries, category mappings, independent examples and optional profiles, original concepts.
- `template.html` — source for the dependency-free explorer.
- `build.py` — deterministic builder and validation of identifiers, mappings, profiles and coordinate uniqueness.
- `index.html` — generated offline explorer.

Edit the JSON and template, then run:

    python3 build.py
    python3 build.py --check

Future axes should have unique namespaces and stable value IDs. Optional profile values must remain separate from the core Cartesian product until explicitly promoted to a core dimension. Future research should distinguish function from ultimate motivation and document provenance for proposed mappings. Fictional titles and characters are references for conceptual analysis, not included assets.
