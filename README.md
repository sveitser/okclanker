# okclanker

**https://okclanker.app/**

Which model to use, and what it runs on. Every value links to its source.

- `data/`: one TOML file per model and per measured speed
- `src/`: Blood program that checks `data/`, fits the speed estimates to the measurements and writes every page to `out/`, as HTML and as Markdown
- `bench/`: measures speeds on your computer
- `site/`: what the pages share. `page.html` is the frame, `layout.css` placement and the switches, `theme.css` colours, type and shapes, `looks.css` the same for each theme, `scenes/` the pictures, `search.js` and `fuzzy.js` the search. Everything else works without JavaScript
- [`docs/representation.md`](docs/representation.md): how the data is laid out

## Add a measured speed

```sh
sh -c "$(curl -fsSL https://okclanker.app/bench.sh)"
```

For Linux and Macs with Apple chips. It recognises the computer, lists the models that fit, downloads the ones you pick, measures, deletes the downloads, and offers to open a pull request or an issue with the result. Nothing is sent before that. It measures with every engine that suits the computer, and fetches those that aren't installed for the run:

| Engine | Where | Reads |
|---|---|---|
| [llama.cpp](https://github.com/ggml-org/llama.cpp) | everywhere | GGUF |
| [Strata](https://github.com/Niko1221/Strata) | Linux with a graphics card, Mac | GGUF of a few models |
| [vLLM](https://github.com/vllm-project/vllm) | Linux with an NVIDIA card, driver 580 or newer | its own builds; 7.6 GB to fetch, 30 GB of space |
| [Kapitsa](https://github.com/nace-ai/kapitsa), [mlx-serve](https://github.com/ddalcu/mlx-serve) | Mac | MLX |

Every engine measures a model twice: plain, and with a draft model that guesses ahead. `e` switches engines and drafting off, without a screen `--engine` and `--plain` do. On NixOS only llama.cpp is fetched.

Options go after a name: `sh -c "$(curl -fsSL https://okclanker.app/bench.sh)" bench --help`. For example, `--run` measures without a screen.

### All models overnight

Press `a` to pick everything that fits and that nobody has measured, then Enter. The computer stays awake, one model at a time is on the disk, and each result is kept as soon as it is there. In the morning, `r` and `p` open one pull request with all of them. Without a screen: `--run --all --pr`.

### Build it yourself

The command above downloads a program that [GitHub builds from this repository](.github/workflows/bench.yml). To build it on your own computer, with Nix:

```sh
nix run github:sveitser/okclanker
```

Or with [Blood 0.0.25](https://github.com/anomalyco/blood) and Clang (on Linux `lld` too):

```sh
git clone https://github.com/sveitser/okclanker
cd okclanker/bench
blood pkg fetch
blood build --release -o okclanker-bench
./okclanker-bench
```

### Without the program

By hand: copy a file in `data/runs/<device>/`, change the values, give it a name nobody has, open a pull request. More than one device: one `[[device]]` block per kind, with a `count`.

Or submit it to [LocalMaxxing](https://www.localmaxxing.com): the daily update [picks it up](docs/representation.md#daily-update).

## Add a draft model

`[draft]` in the model's file: `url` of the GGUF, `file_gb`, `type` and `tokens` as in [llama.cpp's options](https://github.com/ggml-org/llama.cpp/blob/master/docs/speculative.md), and the page these settings come from as `source`.

A build for vLLM or MLX has its own, in `[build.draft]`: `url` and `file_gb`, unless the build includes it, and for vLLM the value of `--speculative-config` as `config`, with `{draft}` where the draft model goes.

## Add a provider

Open an issue: [API provider](https://github.com/sveitser/okclanker/issues/new?template=provider.yml) or [confidential provider](https://github.com/sveitser/okclanker/issues/new?template=confidential-provider.yml). Or open a pull request: an `[[api.offer]]` with a `source` in the model's file, or a `[[host]]` in `data/hosts.toml` and a `[[confidential]]` per model.

Hosts on OpenRouter and confidentialinference.net are [pulled daily](docs/representation.md#daily-update).

## Add a theme

1. Add a `[data-look=name]` block to `site/looks.css`. Each colour is `light-dark(bright, dark)`; the build rewrites it for older browsers.
2. Add its name to `data-look` and its button to the list in `site/page.html`, and the font of its headings to `site/fonts/` and `site/fonts.css`.
3. Optional: draw its picture, 1200×240, as `site/scenes/name-light.svg` and `name-dark.svg`, and name them in `--scene`.

`?look=name` opens the page with a theme.

## Add a benchmark

Add a `[[benchmark]]` to `data/benchmarks.toml`, with its name in [Epoch's data](https://epoch.ai/benchmarks/use-this-data) as `source_name`. The daily update fills in the results.

## Add a family to the chart

Add a `[[maker.family]]` to `data/families.toml`: a name, and patterns for the model names that belong to it.

## Build

```sh
blood pkg fetch
blood run    # Blood 0.0.25; prints what is wrong with which file, or writes out/
blood test
ui/test.sh   # clicks through the built site in Chrome at random; needs Node and Python
blood run okclanker.update.main    # today's prices, scores, speeds and attestation
```

To release the benchmark program, raise `version` in `bench/package.blood`. On `main`, CI then builds it for every system, tries it, tags it and publishes it.

## Credits

- Questions for measuring with a draft model: [MT-Bench](https://github.com/lm-sys/FastChat/tree/main/fastchat/llm_judge) by LMSYS, [Apache 2.0](bench/LICENSE-MT-Bench). The idea of one question per kind of text is from [Spec-Bench](https://github.com/hemingkx/Spec-Bench) and [SPEED-Bench](https://huggingface.co/datasets/nvidia/SPEED-Bench).
- Draft models and their settings: `[draft]` in `data/models/*.toml` links each author.
- Data: [sources](docs/representation.md#sources). Speed estimates: [sources](docs/speed.md#sources).

## Licence

[MIT](LICENSE): use it for anything, keep the notice. What you contribute, measurements included, comes under it too. The MT-Bench questions and data from [other sources](docs/representation.md#sources) stay under their own terms.
