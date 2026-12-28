# How the data is laid out

| Thing | File | Links to |
|---|---|---|
| Model | `data/models/<id>.toml` | model card or vendor page, licence |
| Build (one quantised file) | `[[build]]` in the model | the exact file on Hugging Face |
| Score | `[eci]`, `[eci_4bit]`, `score` in a build | the benchmark's page |
| Price | `[[api.offer]]`, `[[confidential]]` in the model | the price list it was read from |
| Framework | `[[framework]]` in the model | recipe or library page for that model |
| Device | `data/devices.toml` | manufacturer's spec |
| Confidential host | `data/hosts.toml` | host, attestation result |
| Measured speed | `data/runs/<device>/<model>-<build>-<engine>.toml` | the measurement |

## Rules

- No value without a source and the date it was checked. The one exception is speed: where nobody has measured it, a range marked "estimate" is shown if the formula in [speed.md](speed.md) was tested for that case, otherwise "–".
- Scores from different benchmarks are never merged into one number.
- A licence is `closed`, `open` (weights available, restricted) or `free` (MIT, Apache 2.0).
- Standard prices only. Batch, flex, spot, priority and fast tiers are left out.
- A run names one or more devices, each with a count.
- The page works out memory: the build's figure at 262,144 tokens, minus `context_gb` scaled to the chosen context. `gpu_gb` is for graphics cards, `unified_gb` for shared memory.
- `experts_gb` is the part of a mixture-of-experts build that llama.cpp can keep in system RAM. The figure comes from the same leaderboard; speed drops, and by how much is not measured here.
- A build without a published memory figure lists only its file size, and the page says so.
- Cards whose maker has no page to link to (GTX 16, RTX 20, Intel Arc) are covered by "Any 6 GB card" and similar.
- Pooled devices add up their memory. Overhead for splitting a model is not included, nor is memory the operating system uses.

## Sources

| Source | Used for | Terms |
|---|---|---|
| [Epoch AI](https://epoch.ai/eci) | ECI | CC BY 4.0 |
| [Hugging Face Local LLM Leaderboard](https://huggingface.co/spaces/OpenEvals/local-llm-leaderboard) | agent score, memory, experts in RAM | none stated |
| [OpenRouter](https://openrouter.ai/models) | API prices | not checked |
| [confidentialinference.net](https://confidentialinference.net) | confidential hosts, attestation, prices | none stated |
| [Magnitude](https://magnitude.dev/benchmarks), [Olares](https://www.olares.com/benchmarks/models/muse-glimmer-1.5-30b), [Liquid AI](https://www.liquid.ai/blog/lfm3), Ora model cards | measured speeds | not checked |

Artificial Analysis does not allow its data to be republished without a licence, so it is not used.

## Not built yet

- The per-device text files for agents (`/for/<device>.md`, `/llms.txt`). The page previews them; `index.json` has all the data.
- The filters are JavaScript. A trial of the memory calculation in Blood compiled to a 1.9 kB WebAssembly file with the same result, so they can move.
- Prices and attestation are a snapshot. They need a scheduled refresh.
