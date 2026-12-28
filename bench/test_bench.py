import argparse, base64, contextlib, io, os, tempfile, tomllib, unittest
from pathlib import Path
from unittest import mock

import bench

DEVICES = tomllib.loads((Path(__file__).parent.parent / "data/devices.toml").read_text())["device"]


class Cards(unittest.TestCase):
    def found(self, *cards, ram=64):
        with mock.patch.object(bench, "ram_gb", return_value=ram):
            device, _, count, use = bench.find_card(DEVICES, [(f"GPU{i}", *c) for i, c in enumerate(cards)])
        return device and device["id"], count, len(use)

    def test_names(self):
        self.assertEqual(self.found(("NVIDIA GeForce RTX 4090", 23.99)), ("rtx-4090", 1, 1))
        self.assertEqual(self.found(("AMD Radeon RX 9070 XT (RADV NAVI48)", 15.9)), ("rx-9070-xt", 1, 1))
        self.assertEqual(self.found(("Intel(R) Arc(TM) Pro B70 Graphics (BMG G31)", 31.8)), ("arc-pro-b70", 1, 1))
        self.assertEqual(self.found(("NVIDIA GB10", 119.7), ram=119.7), ("dgx-spark", 1, 1))

    def test_memory_tells_versions_apart(self):
        self.assertEqual(self.found(("NVIDIA GeForce RTX 5060 Ti", 15.9))[0], "rtx-5060-ti-16gb")
        self.assertEqual(self.found(("NVIDIA GeForce RTX 5060 Ti", 7.96))[0], "rtx-5060-ti-8gb")

    def test_two_of_a_kind_and_an_integrated_one(self):
        self.assertEqual(self.found(("Intel(R) Graphics (RPL-S)", 47.0), ("NVIDIA GeForce RTX 3090", 24.0), ("NVIDIA GeForce RTX 3090", 24.0)), ("rtx-3090", 2, 2))

    def test_unknown(self):
        self.assertEqual(self.found(("NVIDIA GeForce GTX 1060", 6.0))[0], None)
        self.assertEqual(self.found()[0], None)


class Files(unittest.TestCase):
    def test_the_folder_goes_whatever_happens(self):
        with tempfile.TemporaryDirectory() as base:
            left = Path(base) / "run-999999999"
            left.mkdir()
            with self.assertRaises(KeyboardInterrupt), bench.Workdir(Path(base), False) as folder:
                (folder / "half.gguf").write_text("x")
                raise KeyboardInterrupt
            self.assertEqual(os.listdir(base), [])

    def test_a_full_disk_stops_it_before_the_download(self):
        with tempfile.TemporaryDirectory() as base, self.assertRaisesRegex(bench.Stop, "Not enough disk space"):
            bench.room_for(10**18, Path(base))

    def test_the_file_is_toml(self):
        r = {"engine": "llama.cpp", "version": "b1", "out": [10.0, 12.0, 11.0], "prompt": [100.0, 300.0, 200.0]}
        t = tomllib.loads(bench.as_toml("m", 'a "b"', "https://x", 2e9, "rtx-4090", 1, r, "2026-12-28", "data/runs/x.toml"))
        self.assertEqual((t["build"], t["runs"], t["speed"]), ('a "b"', 3, {"decode_tok_s": 11.0, "low": 10.0, "high": 12.0, "prefill_tok_s": 200}))


class Sharing(unittest.TestCase):
    def shared(self, answers, asked=True, pr=False):
        """What is printed and which gh commands run, for a person without write access."""
        calls = []

        def gh(cmd, **_):
            calls.append(cmd[1:])
            hit = next((v for k, v in answers.items() if k in " ".join(cmd)), "")
            return mock.Mock(returncode=1 if hit is None else 0, stdout=hit or "", stderr="refused")

        out = io.StringIO()
        with mock.patch.object(bench.shutil, "which", return_value="gh"), mock.patch.object(bench.subprocess, "run", gh), \
                mock.patch.object(bench.sys.stdin, "isatty", return_value=True, create=True), mock.patch.object(bench, "ask", return_value=asked), contextlib.redirect_stdout(out):
            bench.share("data/runs/x/y.toml", 'model = "m"\n', "Speed: m", argparse.Namespace(no_share=False, pr=pr))
        return out.getvalue(), calls

    GH = {"api user": "me", ".permissions.push": "false", ".object.sha": "abc", "pr create": "https://github.com/pull/1"}

    def test_a_pull_request_from_a_fork(self):
        out, calls = self.shared(self.GH)
        self.assertIn("https://github.com/pull/1", out)
        put = next(c for c in calls if "PUT" in c)
        self.assertIn("repos/me/slopindex/contents/data/runs/x/y.toml", put)
        self.assertEqual(base64.b64decode(put[-1].removeprefix("content=")).decode(), 'model = "m"\n')
        self.assertTrue(any(c[:2] == ["pr", "create"] and any(a.startswith("me:bench-y-") for a in c) for c in calls))

    def test_no_means_nothing_is_sent(self):
        out, calls = self.shared(self.GH, asked=False)
        self.assertEqual(calls, [["auth", "status"]])
        self.assertNotIn("issues/new", out)

    def test_a_link_when_the_pull_request_fails(self):
        self.assertIn("issues/new?template=speed.yml", self.shared({**self.GH, "git/refs ": None})[0])


class Engines(unittest.TestCase):
    def test_mlx(self):
        text = "Running warmup..\nTrial 1:  prompt_tps=812.500, generation_tps=61.250, peak_memory=4.1, total_time=7.1\nTrial 2:  prompt_tps=800.000, generation_tps=60.000, peak_memory=4.1, total_time=7.2\nAverages: prompt_tps=806.250, generation_tps=60.625, peak_memory=4.1"
        with mock.patch.object(bench, "output_of", return_value=text):
            r = bench.mlx("a/b", None)
        self.assertEqual((r["prompt"], r["out"]), ([812.5, 800.0], [61.25, 60.0]))

    def test_a_mac(self):
        info = '{"SPHardwareDataType": [{"machine_name": "MacBook Pro", "chip_type": "Apple M4 Max", "physical_memory": "128 GB"}]}'
        with mock.patch.object(bench, "run", return_value=info):
            device, name, _, _ = bench.find_mac(DEVICES)
        self.assertIsNotNone(device, name)


if __name__ == "__main__":
    unittest.main()
