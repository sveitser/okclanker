# Speed estimates

Measured speeds come from `data/runs/`. Where there is none, the page shows an estimate (○) with an error bar. The constants are in `data/speed.toml`.

## Output

```
ms per token = file_gb × active_b / params_b ÷ (bandwidth_gb_s × efficiency) × 1000 + layers × layer_ms + token_ms
```

Writing a token means reading the weights it uses once, so memory bandwidth is the limit. Small and mixture-of-experts models read little, and a fixed cost per layer takes over.

| | efficiency | layer_ms | token_ms | error bar |
|---|---|---|---|---|
| NVIDIA | 0.87 | 0.04 | 1 | ×0.39 to ×1.30 |
| Apple | 0.87 | 0.2 | 1 | ×0.67 to ×1.34 |
| AMD | 0.75 | 0 | 1 | ×0.74 to ×1.50 |

## Prompt

```
tok/s = gpu_cores × k ÷ active_b
```

`k` is the median of the measurements of a GPU generation. Macs sold with two GPU sizes get a bar that covers both.

| | error bar |
|---|---|
| NVIDIA | ×0.71 to ×1.61 |
| Apple | ×0.80 to ×1.16 |

## Error bars

One model is left out, the formula is fitted on the others and predicts the one left out. This is repeated for every model. The bar holds the middle 80% of those errors. It is not centred: current software is often faster than the older runs in the data, and some old runs are much slower.

## Leave-one-out tests

How far the estimate is off for the median measurement, when one measurement, one device or one model is left out of the fit. The last column is stricter: neither the formula nor the error bar has seen the model.

| Speed | | Measurements | One measurement | One device | One model | Unseen models inside the bar |
|---|---|---|---|---|---|---|
| Output | NVIDIA | 103 | ±19% | ±19% | ±27% | 70% |
| Output | Apple | 130 | ±15% | ±15% | ±24% | 67% |
| Output | AMD | 19 | ±13% | ±13% | ±25% | 79% |
| Prompt | NVIDIA | 99 | ±18% | ±18% | ±27% | 36% |
| Prompt | Apple | 89 | ±7% | ±8% | ±10% | 81% |

- The bars aim for 80%. NVIDIA prompt speed is far below that: the data has three models, too few to size a bar for a fourth.
- Most models on the site were not in the fit. The exceptions are four small ones, on AMD only.
- The data has five models or fewer per vendor, and nearly all runs from current llama.cpp are of one 7B model. With that one left out, 90% or more of its output speeds on NVIDIA and Apple were above the bar the others gave.
- AMD output: 15 of 19 measurements are of one model.
- The figures are in `data/speed.toml` as `[[test]]`.

## Not estimated

- Experts in system RAM, and more than one device: no tested formula.
- Mixture-of-experts models on AMD: no measurement to test against.
- Mistral 5 Nano: two Macs measured well below the estimate, even with a draft model.
- Prompt speed of mixture-of-experts models: up to 5 times off on our own measurements.
- Prompt speed on AMD: all measurements are of one model, so there is no error on an unseen one.
- Prompt speed of models below about 7B: up to 2 times off.
- Prompt speed on M5 and M6: our M5 measurements are about twice what the public data gives, and there is none for M6.
- "Any 6 GB card" and similar: no bandwidth.
- GTX 10 and 16, Tesla P40 and P100: [measured](https://huggingface.co/datasets/cn0303/local-llm-speed-benchmarks) at 0.16 to 0.61 times the estimate.
- Intel Arc, RX 500 and RX 5000: no tested formula.
- RTX 20, RTX Ada, Tesla V100 and T4 are estimated but were not in the fit: measured at 0.42 to 1.06 times the estimate, inside the bar.

## Limits

- No draft model. With speculative decoding, our measured speeds are 0.8 to 2.9 times the estimate.
- Short prompt. Output slows down as the context fills up.
- Mixture-of-experts output was checked on few runs: [gpt-oss-20b on an RTX 4090 and gpt-oss-120b on an M2 Ultra](https://discuss.huggingface.co/t/estimating-local-decode-speed-of-moe-models-from-active-parameters-method-and-calibration/190497) are inside the error bar.

## Sources

- Measurements: [LocalScore and llama.cpp community runs](https://huggingface.co/datasets/cn0303/local-llm-speed-benchmarks), [Liquid AI](https://www.liquid.ai/blog/lfm3). Only the fitted constants are stored here.
- Method: [llmrun.dev](https://llmrun.dev/how-it-works).
- Bandwidth and cores: `bandwidth_url` of each device in `data/devices.toml`.
- Active parameters and layers: `[size]` in `data/models/*.toml`.
