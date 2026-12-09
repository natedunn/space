# Fonts

## Ioskeley Mono

`ioskeley-mono-regular.woff2` and `ioskeley-mono-bold.woff2` are
[Ioskeley Mono](https://github.com/ahatem/IoskeleyMono) v2.2.0 Regular and Bold,
licensed under the SIL Open Font License 1.1 (`IoskeleyMono-LICENSE.txt`).
They're the site's font (`--font-code` in `src/styles.css`); Bold is for
update titles and bold text in updates.

Each is a subset of `WOFF2/IoskeleyMono-Regular.woff2` or `-Bold.woff2` from
the release's `IoskeleyMono-Web.zip`: 17 KB instead of 96 KB. To rebuild one
(or add a character), with fonttools and brotli installed
(`pip install fonttools brotli`), run this on Regular, then on Bold with the
output named `ioskeley-mono-bold.woff2`:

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
