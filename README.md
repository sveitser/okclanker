# slopindex

Which model to use, and what it runs on. Every value links to its source.

- `data/`: one TOML file per model and per measured speed
- `src/`: Blood program that checks `data/` and writes `out/`
- `site/`: the page. `theme.css` holds colours, type and shapes, `layout.css` placement, `app.js` the filters, `fuzzy.js` the text search
- [`docs/representation.md`](docs/representation.md): how the data is laid out

## Add a measured speed

Copy a file in `data/runs/<device>/`, change the values, open a pull request. More than one device: one `[[device]]` block per kind, with a `count`.

## Build

```sh
blood pkg fetch
blood run    # Blood 0.0.25; prints what is wrong with which file, or writes out/
blood test
```
