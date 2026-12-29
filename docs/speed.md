# Speed estimates

Measured speeds come from `data/runs/`. Where there is none, the page shows an estimate (○) with an error bar.

The output formula is fitted again on every build of the site, so also when a pull request with new runs is merged and after the daily pull. The current constants, factors, error bars and test results are in [index.json](https://okclanker.app/index.json) under `speed`, and the tests [on the page](https://okclanker.app/estimates/). The code is `src/fit.blood`.

## Output

```
ms per token = file_gb × active_b / params_b ÷ (bandwidth_gb_s × efficiency) × 1000 + layers × layer_ms + token_ms
tok/s = 1000 ÷ ms per token × chip factor × model factor
```

Writing a token means reading the weights it uses once, so memory bandwidth is the limit. Small and mixture-of-experts models read little, and a fixed cost per layer takes over.

- **Constants:** efficiency, layer_ms and token_ms, separate for NVIDIA, Apple, AMD and Intel, and for mixture-of-experts models. The fit starts from the known ones in `data/speed.toml`, which weigh as much as about ten measurements spread over models and chips. Few new runs change little, many replace them.
- **Chip factor:** how much faster or slower than the formula a chip was measured, separate for mixture-of-experts models. It counts from the first model measured on that chip and is held back like four models that run as estimated.
- **Model factor:** the same for a model over all chips, held back like one chip. Inkling 2 Mini is why: in llama.cpp it runs at about half the estimate everywhere.
- Large errors count less than their square. Many runs of one model or chip share their weight. A model on a chip has one vote for the factors, however many builds were tested.

`active_b` comes from the model's config: all weights, without the unused experts and the lookup tables. A looped layer counts once per pass.

Equal cards with pooled memory take turns, so they are estimated like one card with more memory: up to 4 from NVIDIA, up to 3 from AMD. Two NVIDIA cards measured like one, within 10%.

## Prompt

```
tok/s = gpu_cores × k ÷ active_b
```

`k` is the median of the measurements of a GPU generation; on AMD of one chip. Macs sold with two GPU sizes get a bar that covers both.

| | error bar |
|---|---|
| NVIDIA | ×0.71 to ×1.61 |
| Apple | ×0.80 to ×1.16 |
| AMD Ryzen AI Max+ 395 and R9700 | ×0.83 to ×1.21 |

## Error bars

One model is left out, constants and factors are fitted on the others and predicts the one left out. This is repeated for every model. The bar holds the middle 80% of those errors. It is not centred. Fine-tunes and versions with the same layers and size count as one model.

## Measurements

- `data/fit.csv`: 772 medians of runs reported to LocalMaxxing until 23 December 2026, one per model, build, chip and number of cards. `run` is the page `https://www.localmaxxing.com/en/runs/<run>`. Models with the same layers and size share a `family`. `read_gb` is what one token reads: the active weights and the context. This file was made once and is not updated.
- `data/runs/`: every llama.cpp run without a draft model on one kind of device.
- `data/speeds.csv`: the daily pulled runs that are newer than `data/fit.csv`, if the size of the build is known.

## Runs left out

For `data/fit.csv`, runs were compared with each other, never with the estimate. Of 1,646 runs, 87 were left out:

- 49 outliers: more than 1.5 times off the median of at least three similar runs. Similar means the same architecture, engine, device and number of cards, a similar prompt length and a file within 1.5 times the size, with speed scaled by that size. One vote per person and file, other people's first. 90% of runs are within 0.71 to 1.33 times.
- 26 faster than the memory can deliver, by more than 10%: a draft model nobody mentioned, or a wrong file size.
- 12 from two setups whose runs are typically more than 2 times off everyone else's.

Every build of the site compares once more, now with the runs of this repository: a run less than half as fast as the same model on chips of the same maker with no more bandwidth is left out. The log of the build names them.

Prompt speed gets the same outlier test. Runs with a draft model do not, as their speed depends on the text. The daily import of measured speeds applies the first two rules as well.

## Leave-one-out tests

How far the estimate is off for the median measurement, when one measurement, one device or one model is left out of the fit. The last column is stricter: neither the formula nor the error bar has seen the model.

Output is on [the page](https://okclanker.app/estimates/), as it changes with new runs. Prompt speed is not fitted again automatically:

| Prompt | Measurements | One measurement | One device | One model | Unseen models inside the bar |
|---|---|---|---|---|---|
| NVIDIA | 66 | ±21% | ±21% | ±21% | 93% |
| Apple | 89 | ±7% | ±8% | ±10% | 81% |
| AMD | 33 | ±15% | – | ±15% | 85% |

- The known output constants of dense models come from [older runs](https://huggingface.co/datasets/cn0303/local-llm-speed-benchmarks) that are not in this repository.
- A measurement is the median for one model, build, device and number of cards, from single requests on llama.cpp with a prompt under 16,000 tokens, no draft model and nothing in system RAM.
- Apple and Intel are the thinnest: 6 chips and 3 cards. On Intel the factors do not help: without them unseen dense models were off by 22%, with them by 30%.
- Runs are reported by users and mostly not verified.

## Not estimated

- Experts in system RAM: the RAM speed that 23 setups imply runs from 2 to 255 GB/s, too far apart for a formula.
- Different devices together, and equal cards beyond the numbers above. Two to four Intel cards measured 1.2 to 1.9 times one card.
- Mistral 5 Nano: two Macs measured well below the estimate, even with a draft model.
- Prompt speed of mixture-of-experts models: off by 34 to 179% on most chips.
- Prompt speed on other AMD cards and on Intel: the constant of one card does not carry over to the next.
- Prompt speed of models below about 6B: up to 4 times off.
- Prompt speed on M5 and M6: too few measurements, and they disagree.
- "Any 6 GB card" and similar: no bandwidth.
- GTX 10, Tesla P100, RX 500 and RX 5000: measured at 0.4 to 0.7 times the estimate, some P100 runs at 1.5 times. GTX 16 and Tesla P40 had no usable new runs.
- Intel Arc A: no measurement.
- RX 6000 and RX 7000 mixture-of-experts output is estimated from few measurements: 5 of the 101. Arc B570, B580 and Pro B50 are estimated but were not measured.

## Limits

- No draft model. With one, the middle 80% of runs were at these multiples of the estimate:

| | dense | mixture of experts |
|---|---|---|
| NVIDIA | 1.0 to 3.4 | 0.6 to 1.9 |
| Apple | 1.2 to 1.6 | too few |
| AMD | 1.1 to 2.8 | 0.4 to 1.6 |
| Intel | 0.8 to 2.2 | 0.9 to 2.4 |

- Short prompt. Output slows down as the context fills up.

## Sources

- Measurements: [LocalMaxxing](https://www.localmaxxing.com) and its users, [LocalScore and llama.cpp community runs](https://huggingface.co/datasets/cn0303/local-llm-speed-benchmarks), [Liquid AI](https://www.liquid.ai/blog/lfm3). Of the last two only constants are stored here.
- Method: [llmrun.dev](https://llmrun.dev/how-it-works).
- Bandwidth and cores: `bandwidth_url` of each device in `data/devices.toml`.
- Active parameters and layers: `[size]` in `data/models/*.toml`.
