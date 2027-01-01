# How the data is laid out

| Thing | File | Links to |
|---|---|---|
| Model | `data/models/<id>.toml` | model card or vendor page, licence |
| Build (one quantised file) | `[[build]]` in the model | the exact file on Hugging Face |
| Score | `[eci]`, `[eci_4bit]`, `score` in a build | the benchmark's page |
| Price | `[[api.offer]]`, `[[confidential]]` in the model | the price list it was read from |
| Framework | `[[framework]]` in the model | recipe or library page for that model |
| Scores in the chart | `data/eci.csv`, written by the daily update | the model's page at Epoch, from its name |
| Benchmarks to judge by | `data/benchmarks.toml`; results in `data/benchmarks.csv`, written by the daily update | the benchmark's page at Epoch |
| Families in the chart | `data/families.toml` | |
| Device | `data/devices.toml` | manufacturer's spec |
| Speed estimate | `data/fit.csv` and the measured speeds, `data/speed.toml`, `[size]` in the model, bandwidth in the device | [the formula and its tests](speed.md) |
| Confidential host | `data/hosts.toml` | host, attestation result |
| Measured speed | `data/runs/<device>/<model>-<build>-<engine>-<count>x-<day>-<fingerprint>.toml` | the measurement |
| Measured speed, from the users of LocalMaxxing | `data/speeds.csv`, written by the daily update | the median run |

## Rules

- No value without a source and the date it was checked. The one exception is speed: where nobody has measured it, an estimate with an error bar is shown if the formula in [speed.md](speed.md) was tested for that case, otherwise "–".
- Scores from different benchmarks are never merged into one number.
- A licence is `closed`, `open` (weights available, restricted) or `free` (MIT, Apache 2.0).
- Standard prices only. Batch, flex, spot, priority and fast tiers are left out.
- A run names one or more devices, each with a count.
- `[draft]` is a small model that guesses ahead for the model, for llama.cpp: the file, how llama.cpp uses it, and the page the settings come from. One per model, whichever build it runs beside.
- A build is made for llama.cpp, vLLM or MLX (`engine`). Other engines that run a model are in `[[framework]]`. Builds for vLLM and MLX name their draft model themselves, in `[build.draft]`.
- A run with a draft model has `speculative = true`. Runs of the benchmark program also have `settings`, the command, and with llama.cpp `draft_url`.
- The page puts the fastest run of a build first, whichever engine it was, then the fastest without a draft model.
- With a draft model the speed depends on the text. The benchmark program asks eight questions of MT-Bench, one of each category, after the same long prompt as without. The speed is all tokens by all time; `low` and `high` are the slowest and the fastest answer. Without a draft model it is the median of five equal runs.
- An engine that turns out not to have drafted gives no such run: llama.cpp counts drafted tokens, for the others the speed has to differ by more than 5%.
- The page works out memory: the build's figure at 262,144 tokens, minus `context_gb` scaled to the chosen context. `gpu_gb` is for graphics cards, `unified_gb` for shared memory.
- Where `unified_gb` is more than `gpu_gb`, the difference is a table llama.cpp reads from the SSD on a graphics card; the page names it.
- A Mac's graphics may use what macOS allows, two thirds of its memory up to 32 GB and three quarters above. The page has a switch for all of it.
- A device's table shows one build per model: the highest agent score that fits, and of equal ones the smallest. If none fits by the published figure but one was measured, that one is shown and marked as too big.
- `experts_gb` is the part of a mixture-of-experts build that llama.cpp can keep in system RAM. The figure comes from the same leaderboard; speed drops, and by how much is not measured here.
- A build without a published memory figure lists only its file size, and the page says so.
- Cards whose maker has no page to link to (GTX 16, RTX 20, Intel Arc) are covered by "Any 6 GB card" and similar.
- Pooled devices add up their memory. Overhead for splitting a model is not included, nor is memory other programs use.

## Daily update

`.github/workflows/update.yml` runs `src/update.blood` once a day and commits what changed to `main`. It uses no language model.

| Pulled | Matched by |
|---|---|
| `data/eci.csv`: every model Epoch scores | whole file |
| `data/benchmarks.csv`: every result on the benchmarks in `data/benchmarks.toml` | `source_name`, the benchmark's name at Epoch |
| `data/speeds.csv`: speeds from [LocalMaxxing](https://www.localmaxxing.com) | the model's and its builds' Hugging Face repositories; device by name (or `reported_as`) and memory |
| `[eci]`, `[eci_4bit]` | the model in `source` |
| `score`, `low`, `high`, `provisional` of a build | `row`, the key on the Local LLM Leaderboard; if another row superseded it there, that one. Hidden rows count too. Without a score in the leaderboard's present version the build has none here |
| `[[api.offer]]`: the six cheapest | the model in `[api] source` |
| `[[confidential]]` | `source`, and the model's name or `item` |
| `attestation`, `trust_tier`, `hardware`, `models` of a host, and new hosts | `source` |

- An `[[api.offer]]` with its own `source`, or a `[[confidential]]` or `[[host]]` with a `source` other than confidentialinference.net, is never touched. Use that for providers these sites don't list.
- `checked` moves only when a value does.
- `data/speeds.csv` has one row per model, build, engine and device: the median run, the slowest and the fastest. Runs with a draft model get their own row. Of Strata, only released versions from its own repository count, and they count as runs with a draft model unless `--drafting off` is given.
- Left out of it: runs that failed the site's automatic check, more than one request at a time, different cards mixed, part of the model in system RAM or a file larger than the memory, engines not in `engine_name` in `src/speeds.blood`, prompts over 8k tokens, and changed versions of a model ("Uncensored"). Prompt speed is taken from prompts of 1k to 8k tokens only.
- `data/eci.csv`, `data/benchmarks.csv` and `data/speeds.csv` are not replaced if a tenth of their rows is suddenly missing.
- Epoch rescales benchmark results from chance to the best possible score. The update undoes that, so the numbers match each benchmark's own page. One below chance shows as chance.
- If a source fails, its values stay, the rest is committed, and the run ends red.
- New models appear in the chart, but get no file of their own. The run's summary lists the ones the sources have and the site doesn't.
- Speeds in `data/runs/`, memory figures, licences and devices are not pulled.

## Sources

| Source | Used for | Terms |
|---|---|---|
| [Epoch AI](https://epoch.ai/eci) | ECI | CC BY 4.0 |
| [Hugging Face Local LLM Leaderboard](https://huggingface.co/spaces/OpenEvals/local-llm-leaderboard) | agent score, memory, experts in RAM | none stated |
| [OpenRouter](https://openrouter.ai/models) | API prices | not checked |
| [confidentialinference.net](https://confidentialinference.net) | confidential hosts, attestation, prices | none stated |
| [LocalMaxxing](https://www.localmaxxing.com/en/terms) | measured speeds | public API, no licence stated; users own their runs |
| [llm-speed](https://llm-speed.com/data) | measured speeds | CC BY 4.0 |
| [Magnitude](https://magnitude.dev/benchmarks), [Olares](https://www.olares.com/benchmarks/models/muse-glimmer-1.5-30b), [Liquid AI](https://www.liquid.ai/blog/lfm3), Ora model cards | measured speeds | not checked |

Artificial Analysis does not allow its data to be republished without a licence, so it is not used.

## Pages

- Every page exists twice: `index.html` for people and `index.md` for language models, from the same function in `src/pages.blood` or `src/devices.blood`. `llms.txt` only says which page answers what. `sitemap.xml` lists the pages, `robots.txt` allows search, answers and training.
- The switches are lists and radio buttons read by CSS. A row of a device's table carries the memory it leaves free as a formula, `--s`, of the number of cards (`--n`), the context and the system RAM, and is visible while that is not negative.
- `/compare/ID/` has the models of one maker and which open or cheaper ones score as high. The memory there is that of the smallest build with the model's best agent score, or of its largest build if none was scored. A model without `[eci]` gets the score Epoch lists under exactly its name.
- `index.json` has all the data. The benchmark program reads it, so its fields only grow.
- The chart on a device page (`src/own.blood`) has one dot per row of the table below it, hidden by the same rule, and a line for each model of the chosen families. Every dot carries its height for each test (`--y0`, `--y1`, …); "Judge by" picks one of them.
- The scripts are the search boxes and the theme: which one is remembered, and that its font is there before anything shows. Without them it is Arcade, the search boxes stay hidden and the lists work as links.
- Nothing is painted before the whole page is there (`rel=expect` in `site/page.html`). `out/looks/NAME.css` has a theme's rules, its one font (for the headings; text is in the fonts of the device) and its pictures inside it, so nothing comes later. A page loads only its own theme; `all.css`, for browsers without scripts, has all of them.
- A rule that asks which button is pressed (`:has(…:checked)`) starts at the chart's box, never at the top of the page: otherwise the browser styles the whole page again whenever anything is added.
- Views of a chart lie on top of each other, and a switch that does nothing in a view keeps its place, so that choosing never moves the page.

## Tests in a browser

`ui/test.sh` runs [Bombadil](https://github.com/antithesishq/bombadil) (MIT), a property-based testing tool, on the built site, before every deploy. What the random parts find stops a change of the code, but not the daily data: for that it is a warning on the run.

- `ui/rules.ts` has what must hold after every step, among others: nothing moves when something is chosen, nothing shifts or loads after the first paint, a chart or list is never empty, nothing is wider than the screen, no errors. `ui/test.sh` also has a limit for how much a page may weigh.
- `ui/still.mjs` opens random pages in random themes and sizes in Chrome and Firefox, touches nothing, and compares pictures of the screen for three seconds. Nothing may change by itself.
- `ui/site.ts` clicks, chooses, resizes, reloads and goes back at random. A failure is cut down to the fewest steps that still show it.
- `ui/found.json` has the steps of every bug found so far, by the names of the switches. They are played first, every time.
- A device nobody has measured has only estimates on its page, so that page asks search engines not to list it and is not in the sitemap.
