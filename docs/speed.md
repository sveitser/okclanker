# Speed estimates

Measured speeds come from `data/runs/`. Where there is none, the page shows an estimate (○) with an error bar. The constants are in `data/speed.toml`.

## Output

```
ms per token = file_gb × active_b / params_b ÷ (bandwidth_gb_s × efficiency) × 1000 + layers × layer_ms + token_ms
```

Writing a token means reading the weights it uses once, so memory bandwidth is the limit. Small and mixture-of-experts models read little, and a fixed cost per layer takes over.

| | efficiency | layer_ms | token_ms | error bar |
|---|---|---|---|---|
| NVIDIA | 0.87 | 0.04 | 1 | ×0.70 to ×1.29 |
| NVIDIA, mixture of experts | 0.59 | 0.071 | 0 | ×0.52 to ×1.50 |
| Apple | 0.87 | 0.2 | 1 | ×0.63 to ×1.19 |
| Apple, mixture of experts | 0.87 | 0.2 | 1 | ×0.63 to ×1.56 |
| AMD | 0.75 | 0 | 1 | ×0.89 to ×1.30 |
| AMD, mixture of experts | 0.95 | 0.179 | 0 | ×0.50 to ×1.32 |
| Intel Arc B | 0.75 | 0 | 1 | ×0.60 to ×1.12 |
| Intel Arc B, mixture of experts | 0.43 | 0.087 | 2.88 | ×0.66 to ×1.59 |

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

One model is left out, the formula is fitted on the others and predicts the one left out. This is repeated for every model. The bar holds the middle 80% of those errors. It is not centred. Fine-tunes and versions with the same layers and size count as one model.

## Runs left out

Runs are compared with each other, never with the estimate. Of 1,646 runs, 86 were left out:

- 49 outliers: more than 1.5 times off the median of at least three similar runs. Similar means the same architecture, engine, device and number of cards, a similar prompt length and a file within 1.5 times the size, with speed scaled by that size. One vote per person and file, other people's first. 90% of runs are within 0.71 to 1.33 times.
- 26 faster than the memory can deliver, by more than 10%: a draft model nobody mentioned, or a wrong file size.
- 11 from one setup whose runs are typically more than 2 times off everyone else's.

Prompt speed gets the same outlier test. Runs with a draft model do not, as their speed depends on the text. The daily import of measured speeds applies the first two rules as well.

## Leave-one-out tests

How far the estimate is off for the median measurement, when one measurement, one device or one model is left out of the fit. The last column is stricter: neither the formula nor the error bar has seen the model.

| Speed | | Measurements | One measurement | One device | One model | Unseen models inside the bar |
|---|---|---|---|---|---|---|
| Output | NVIDIA | 355 | ±11% | ±11% | ±11% | 78% |
| Output | NVIDIA, mixture of experts | 116 | ±26% | ±29% | ±28% | 80% |
| Output | Apple | 21 | ±19% | ±19% | ±19% | 76% |
| Output | Apple, mixture of experts | 29 | ±24% | ±24% | ±24% | 77% |
| Output | AMD | 92 | ±11% | ±11% | ±11% | 73% |
| Output | AMD, mixture of experts | 101 | ±18% | ±19% | ±19% | 77% |
| Output | Intel | 28 | ±22% | ±22% | ±22% | 78% |
| Output | Intel, mixture of experts | 31 | ±13% | ±12% | ±14% | 69% |
| Prompt | NVIDIA | 66 | ±21% | ±21% | ±21% | 93% |
| Prompt | Apple | 89 | ±7% | ±8% | ±10% | 81% |
| Prompt | AMD | 33 | ±15% | – | ±15% | 85% |

- Three equal figures: the constants come from [older runs](https://huggingface.co/datasets/cn0303/local-llm-speed-benchmarks) and none of these measurements were used for them. Refitting on the new runs was no better, so they stayed. Intel uses the AMD constants. NVIDIA, Apple and AMD output have the error bar set from these measurements.
- A measurement is the median for one model, build, device and number of cards, from single requests on llama.cpp with a prompt under 16,000 tokens, no draft model and nothing in system RAM.
- The Apple bar counts the older and the new runs equally. It holds 88% of the older ones. M5 is often faster than the estimate.
- Apple and Intel are the thinnest: 6 chips and 3 cards.
- Runs are reported by users and mostly not verified.
- The figures are in `data/speed.toml` as `[[test]]`.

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

- Measurements: [LocalMaxxing](https://www.localmaxxing.com) and its users, [LocalScore and llama.cpp community runs](https://huggingface.co/datasets/cn0303/local-llm-speed-benchmarks), [Liquid AI](https://www.liquid.ai/blog/lfm3). Only the fitted constants are stored here.
- Method: [llmrun.dev](https://llmrun.dev/how-it-works).
- Bandwidth and cores: `bandwidth_url` of each device in `data/devices.toml`.
- Active parameters and layers: `[size]` in `data/models/*.toml`.
