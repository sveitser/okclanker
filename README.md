# slopindex

**https://sveitser.github.io/slopindex/**

Which model to use, and what it runs on. Every value links to its source.

- `data/`: one TOML file per model and per measured speed
- `src/`: Blood program that checks `data/` and writes `out/`
- `bench/`: measures speeds on your computer
- `site/`: the page. `theme.css` holds colours, type and shapes, `looks.css` the same for each theme, `look.js` the theme picker, `scenes.js` the pictures, `layout.css` placement, `app.js` the filters, `chart.js` the chart, `score.js` what both judge models by, `pick.js` the lists, `fuzzy.js` their text search
- [`docs/representation.md`](docs/representation.md): how the data is laid out

## Add a measured speed

```sh
curl -fsSLO https://sveitser.github.io/slopindex/bench.py && python3 bench.py
```

It finds your graphics card or Mac, lists the models that fit and that nobody has measured on it, checks the disk, downloads, measures, deletes the download, and offers to open a pull request with the result. It uses the llama.cpp or MLX you have (`--help` for the options). On NixOS, or a Mac with Nix, `nix run github:sveitser/slopindex` brings llama.cpp along; on NixOS the first run compiles it.

By hand: copy a file in `data/runs/<device>/`, change the values, open a pull request. More than one device: one `[[device]]` block per kind, with a `count`.

Or submit it to [LocalMaxxing](https://www.localmaxxing.com): the daily update [picks it up](docs/representation.md#daily-update).

## Add a provider

Open an issue: [API provider](https://github.com/sveitser/slopindex/issues/new?template=provider.yml) or [confidential provider](https://github.com/sveitser/slopindex/issues/new?template=confidential-provider.yml). Or open a pull request: an `[[api.offer]]` with a `source` in the model's file, or a `[[host]]` in `data/hosts.toml` and a `[[confidential]]` per model.

Hosts on OpenRouter and confidentialinference.net are [pulled daily](docs/representation.md#daily-update).

## Add a theme

1. Add a `[data-look=name]` block to `site/looks.css`. Each colour is `light-dark(bright, dark)`.
2. List it in `site/look.js` with its name, three button colours and Google Fonts.
3. Optional: draw its picture in `site/scenes.js`.

`?look=name` opens the page with a theme.

## Add a benchmark

Add a `[[benchmark]]` to `data/benchmarks.toml`, with its name in [Epoch's data](https://epoch.ai/benchmarks/use-this-data) as `source_name`. The daily update fills in the results.

## Add a family to the chart

Add a `[[maker.family]]` to `data/families.toml`: a name, and a pattern for the model names that belong to it.

## Build

```sh
blood pkg fetch
blood run    # Blood 0.0.25; prints what is wrong with which file, or writes out/
blood test
blood run slopindex.update.main    # today's prices, scores, speeds and attestation
```
