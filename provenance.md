# Provenance and licence grant

Everything in this package is original synthetic material created for this
order. There are no real user accounts, production data, credentials,
personal data, third-party screenshots, stock images, external fonts, CDNs,
or third-party code dependencies.

## Itemised provenance

| Item | Source | Licence |
|---|---|---|
| Client briefs (`01_brief/`) | Written for this order as a fictional three-round commission | MIT (see `LICENSE`) |
| Reference mockups (`02_inputs/ref_*.svg/.png`) | Original vector shapes and text drawn for this order; PNGs rendered from the same layout specification | MIT |
| Design tokens (`02_inputs/design_tokens.json`) | Original palette; contrast ratios computed with the WCAG relative-luminance formula | MIT |
| Seed data (`02_inputs/seed.json`) | 10 fictional members, 24 invented threads, 72 invented replies, 3 invented polls, invented devlog entries; any resemblance to real people or games is coincidental | MIT |
| State transition tables | Original specification written for this order | MIT |
| Reference implementation (`03_reference/`) | Original native HTML/CSS/ES-module JavaScript; cover art and avatars are generated inline SVG shapes/gradients (`src/svgArt.js`) | MIT |
| Rubric, mapping, uniqueness, checklist | Written for this order | MIT |
| Verification scripts and negative controls | Original Node/Python, standard library only | MIT |
| Dockerfile | Original; base image `node:22-alpine` plus Alpine `python3` package at build time only | MIT (this file); base image under its own licences |

## Dependencies

None at runtime. The reference app uses only browser built-ins. The
verifiers use only the Node 22 and Python 3 standard libraries. No
copyleft, weak-copyleft, or otherwise restricted dependency is included,
vendored, or required.

## Grant

The material in this package is licensed under the MIT licence in
`LICENSE`. That grant expressly covers use for **AI model training,
evaluation, and derivative works / rewriting and adaptation**, in addition
to ordinary use, copying, modification, and redistribution, subject only to
the MIT notice requirement.
