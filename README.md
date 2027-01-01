# Ontological Horror Atlas

An experimental, compositional taxonomy of fictional horror in which reality itself threatens or destabilizes its inhabitants. Developed through a discussion of Wonder of U, the Backrooms, G-Man, Caine, Doctor Doom, ECHO, the Borg, Cube (1997), and the Wired from Serial Experiments Lain, and the Behelit from Berserk.

## Explore

Open `index.html` in a browser. It works offline, with no external dependencies. Select a category to isolate its path across the graph, or combine a substrate, mechanism and purpose to explore possible premises.

## Model

- **Ontology / what:** the substrate or nature of a phenomenon.
- **Mechanism / how:** its operation or behavior.
- **Teleology / why:** its apparent function or purpose. An unknown ultimate motive is not the same as an absent motive; rule execution describes a function, not necessarily a designer’s intention.

There are 24 proposed categories, 8 substrates, 10 mechanisms and 8 purposes (640 theoretical combinations). A category may describe different logical levels; the example mappings are interpretations, not exclusive definitions or verified canon. Different examples may require different mappings. Some examples are not horror works in the strict sense. Fictional titles and characters are references for analysis, not included assets.

## Repository

- `ontology.json` — canonical taxonomy and illustrative examples
- `index.html` — self-contained interactive explorer generated from the dataset
- `build.py` — deterministic HTML builder and schema validation
- `template.html` — explorer source

## Update

Edit the JSON, then run:

```sh
python3 build.py
python3 build.py --check
git add .
git commit -m "Update ontology"
```

This is an original conceptual framework, not an established academic classification. Future additions should distinguish a phenomenon’s nature, behavior, function, and ultimate motivation, and document uncertainty. No proprietary artwork or music is included.

## Open questions

- Model multiple pathways per category instead of one illustrative example.
- Split intrinsic function from inferred intention, and known absent intention from unknown intention.
- Add source citations and provenance when extending the examples.
- Introduce numerical axes (agency, adaptivity, intervention, assimilation, autonomy loss, legibility, reality distortion, procedurality) as a separate optional profile, rather than confusing them with the categorical ontology.

## Conditional activation

The optional activation spectrum describes representative phenomena from persistent or discretionary operation (0–1) through interaction and exposure (2–3) to a discrete triggering condition (4). It is interpretive, example-specific, and independent of the three compositional dimensions. Unknown triggers remain unclassified. Contractual horror explores conditional offers and irreversible prices; related examples include Faust, Hellraiser, and The Monkey’s Paw.
