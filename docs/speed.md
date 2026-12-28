# Speed estimates

Measured speeds come from `data/runs/`. Where there is none, the page shows a range marked "estimate". The constants are in `data/speed.toml`.

## Output

```
ms per token = file_gb × active_b / params_b ÷ (bandwidth_gb_s × efficiency) × 1000 + layers × layer_ms + token_ms
```

Writing a token means reading the weights it uses once, so memory bandwidth is the limit. Small and mixture-of-experts models read little, and a fixed cost per layer takes over.

| | efficiency | layer_ms | token_ms | range shown | measurements inside the range |
|---|---|---|---|---|---|
| NVIDIA | 0.87 | 0.04 | 1 | ×0.59 to ×1.22 | 81% of 103, 36 devices |
| Apple | 0.87 | 0.2 | 1 | ×0.72 to ×1.24 | 81% of 130, 48 devices |
| AMD | 0.75 | 0 | 1 | ×0.65 to ×1.20 | 89% of 19, 16 devices |

Each device was predicted by constants fitted without it. The range is wide because it covers old and current llama.cpp builds.

## Prompt

```
tok/s = gpu_cores × k ÷ active_b
```

`k` is a range per GPU generation that holds about 80% of the measurements it was taken from. It was not tested on held-out devices.

## Not estimated

- Experts in system RAM, and more than one device: no tested formula.
- Mixture-of-experts models on AMD: no measurement to test against.
- Mistral 5 Nano: two Macs measured below the range, even with a draft model.
- Prompt speed of mixture-of-experts models: up to 5 times off on our own measurements.
- Prompt speed of models below about 7B: up to 2 times off.
- Prompt speed on M5 and M6: our M5 measurements are about twice what the public data gives, and there is none for M6.
- "Any 6 GB card" and similar: no bandwidth. GTX 16 cards came out up to 6 times too fast.

## Limits

- No draft model. With speculative decoding, our measured speeds are 0.8 to 2.9 times the middle of the range.
- Short prompt. Output slows down as the context fills up.
- Mixture-of-experts output was checked on few runs: [gpt-oss-20b on an RTX 4090 and gpt-oss-120b on an M2 Ultra](https://discuss.huggingface.co/t/estimating-local-decode-speed-of-moe-models-from-active-parameters-method-and-calibration/190497) are inside the range.

## Sources

- Measurements: [LocalScore and llama.cpp community runs](https://huggingface.co/datasets/cn0303/local-llm-speed-benchmarks), [Liquid AI](https://www.liquid.ai/blog/lfm3). Only the fitted constants are stored here.
- Method: [llmrun.dev](https://llmrun.dev/how-it-works).
- Bandwidth and cores: `bandwidth_url` of each device in `data/devices.toml`.
- Active parameters and layers: `[size]` in `data/models/*.toml`.
