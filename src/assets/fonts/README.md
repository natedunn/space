# Fonts

## Ioskeley Mono

`ioskeley-mono-regular.woff2` is [Ioskeley Mono](https://github.com/ahatem/IoskeleyMono)
v2.2.0 Regular, licensed under the SIL Open Font License 1.1 (`IoskeleyMono-LICENSE.txt`).
It's used for code in devlog updates (`--font-code` in `src/styles.css`).

It's a subset of `WOFF2/IoskeleyMono-Regular.woff2` from the release's
`IoskeleyMono-Web.zip`: 17 KB instead of 96 KB. To rebuild it (or add a
character), with fonttools and brotli installed (`pip install fonttools brotli`):

```sh
pyftsubset IoskeleyMono-Regular.woff2 \
  --unicodes="U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+02C6,U+02DC,U+2010-2027,U+2030,U+2039-203A,U+20AC,U+2122,U+2190-2199,U+21B5,U+2212,U+2260,U+2264-2265,U+2500-257F,U+2713,U+2717" \
  --no-hinting --desubroutinize --flavor=woff2 \
  --output-file=ioskeley-mono-regular.woff2
```

That keeps ASCII, Latin-1, typographic punctuation, arrows, math comparisons,
box drawing (for tree output) and check marks, with the default OpenType
features, including `calt` (the font's code ligatures). A character outside the
subset falls back to the system monospace for that character alone.
