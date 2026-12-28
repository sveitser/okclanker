#!/usr/bin/env python3
"""Measure how fast a model runs on this computer, and share it with https://sveitser.github.io/slopindex/

    python3 bench.py                 asks what to run
    python3 bench.py --list          what fits here, and what nobody has measured yet
    python3 bench.py --model gemma-4-12b --yes

Needs Python 3.9 and llama.cpp (llama-bench) or, on a Mac, MLX (mlx_lm.benchmark). Nothing is installed.
Models you already have are used where they are. What this downloads, it deletes again, also after Ctrl-C.
Nothing leaves the computer unless you say so, and you see the exact file first.
"""
import argparse, datetime, hashlib, json, os, platform, re, shutil, signal, statistics, subprocess, sys, time, urllib.parse, urllib.request
from pathlib import Path

REPO = "sveitser/slopindex"
CATALOG = "https://sveitser.github.io/slopindex/index.json"
HF = "https://huggingface.co"
PROMPT, OUTPUT, RUNS = 4096, 128, 5
SPARE = 5e9  # bytes to leave free on the disk

INSTALL = """No benchmark tool found. Install one of these, then run this again:
  llama.cpp   brew install llama.cpp | winget install llama.cpp | https://github.com/ggml-org/llama.cpp/releases
  MLX (Mac)   uv tool install mlx-lm | pip install mlx-lm
On NixOS or a Mac with Nix:   nix run github:sveitser/slopindex"""


class Stop(Exception):
    """Something the person has to know; printed without a traceback."""


def get(url, headers=None):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "slopindex-bench", **(headers or {})}), timeout=60)


def run(cmd):
    """The output of a command, or nothing if it isn't there or fails."""
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=60).stdout
    except (OSError, subprocess.TimeoutExpired):
        return ""


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def gb(n):
    return f"{n / 1e9:.1f} GB"


def ask(question, yes):
    if yes:
        return True
    if not sys.stdin.isatty():
        raise Stop(f"{question}\nNo terminal to answer on. Add --yes.")
    return input(f"{question} [y/N] ").strip().lower() in ("y", "yes")


# --- this computer ---------------------------------------------------------------------------------------------------

def plain(name):
    """`NVIDIA GeForce RTX 4090` and `AMD Radeon RX 9070 XT (RADV NAVI48)` as the site writes them."""
    name = re.sub(r"\((?:R|TM|C)\)", "", name, flags=re.I)
    name = re.sub(r"\([^)]*\)", "", name)
    name = re.sub(r"\b(NVIDIA|GeForce|AMD|Intel|Graphics|GPU)\b", "", name, flags=re.I)
    return slug(re.sub(r"\bRadeon (?=RX)", "", name, flags=re.I))


def ram_gb():
    try:
        return os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES") / 2**30
    except (AttributeError, ValueError, OSError):
        return 0


def seen_by_llama():
    """The cards llama.cpp would use: (its name for it, description, GiB). No cards means it would run on the processor."""
    text = run(["llama-bench", "--list-devices"])
    found = re.findall(r"^\s+(\w+): (.*) \((\d+) MiB, \d+ MiB free\)\s*$", text, re.M)
    return [(n, d, int(m) / 1024) for n, d, m in found if int(m) > 0]


def find_mac(devices):
    info = json.loads(run(["system_profiler", "-json", "SPHardwareDataType"]) or "{}").get("SPHardwareDataType", [{}])[0]
    name = f"{info.get('machine_name', 'Mac')} {info.get('chip_type', '').replace('Apple ', '')} {info.get('physical_memory', '')}"
    return next((d for d in devices if slug(d["name"]) == slug(name)), None), name, 1, []


def find_card(devices, cards):
    """The site's entry for the best card here, how many there are, and llama.cpp's names for them."""
    if not cards:
        return None, "no graphics card", 0, []
    cards = sorted(cards, key=lambda c: -c[2])
    for _, description, memory in cards:
        for d in devices:
            names = [re.sub(r" \d+ GB$", "", d["name"]), *d.get("reported_as", [])]
            unified = d["kind"] == "unified"
            size = ram_gb() if unified else memory
            if plain(description) in [plain(n) for n in names] and abs(size - d["memory_gb"]) < d["memory_gb"] * (.12 if unified else .08):
                same = [c[0] for c in cards if c[1] == description]
                return d, description, len(same), same
    return None, f"{cards[0][1]}, {cards[0][2]:.0f} GB", 1, [cards[0][0]]


# --- what to run -----------------------------------------------------------------------------------------------------

def choices(data, device, count):
    """Every llama.cpp build that fits, unmeasured ones first, then by score."""
    # Macs keep about a quarter of the memory for the system.
    room = device["memory_gb"] * count * (.72 if device["kind"] == "mac" else .92) - 1
    out = []
    for m in data["models"]:
        for b in m.get("build", []):
            if b["engine"] != "llama.cpp" or b["file_gb"] > room or not re.search(r"/(blob|tree)/main/.", b["url"]):
                continue
            done = any(r["model"] == m["id"] and r["build"] == b["name"] and r["engine"] == "llama.cpp" and not r.get("speculative")
                       and r["device"] == [{"id": device["id"], "count": count}] for r in data["runs"])
            out.append((done, m, b))
    return sorted(out, key=lambda c: (c[0], -c[2].get("score", 0), c[2]["file_gb"]))


def show(items):
    for i, (done, m, b) in enumerate(items, 1):
        print(f"{i:3}  {m['name'] + ' ' + b['name']:<44}{b['file_gb']:>7.1f} GB  {'measured' if done else ''}")


def pick(items, args):
    named = [c for c in items if (not args.model or c[1]["id"] == args.model) and (not args.build or slug(c[2]["name"]) == slug(args.build))]
    if not named:
        raise Stop("No build with that name fits here. --list shows those that do.")
    if args.model or args.yes:
        return named[0]
    show(named[:15])
    if not sys.stdin.isatty():
        raise Stop("No terminal to choose on. Use --model, and --build if you like.")
    answer = input(f"Which one? [1-{min(15, len(named))}] ").strip()
    if not answer.isdigit() or not 1 <= int(answer) <= min(15, len(named)):
        raise Stop("Nothing chosen.")
    return named[int(answer) - 1]


# --- files -----------------------------------------------------------------------------------------------------------

def files_of(build):
    """The files behind a build's link: (repository, path, bytes, sha256). Large ones come in parts."""
    repo, kind, path = re.fullmatch(HF + r"/([^/]+/[^/]+)/(blob|tree)/main/(.+)", build["url"]).groups()
    path = urllib.parse.unquote(path)
    folder = path if kind == "tree" else path.rpartition("/")[0]
    entries = json.load(get(f"{HF}/api/models/{repo}/tree/main/{urllib.parse.quote(folder)}"))
    wanted = [e for e in entries if (e["path"] == path if kind == "blob" else e["path"].endswith(".gguf") and "mmproj" not in e["path"])]
    if not wanted:
        raise Stop(f"{build['url']} is gone.")
    return [(repo, e["path"], e["size"], e.get("lfs", {}).get("oid")) for e in sorted(wanted, key=lambda e: e["path"])]


def already_here(files, extra):
    """The first file if all of them are on this computer in one folder, by name and size."""
    home = Path.home()
    places = [extra, os.environ.get("HF_HUB_CACHE"), os.environ.get("LLAMA_CACHE"), os.environ.get("HF_HOME") and os.environ["HF_HOME"] + "/hub",
              home / ".cache/huggingface/hub", home / ".cache/llama.cpp", home / "Library/Caches/llama.cpp", home / ".lmstudio/models", home / "models"]
    first = Path(files[0][1]).name
    for place in {str(p) for p in places if p}:
        for hit in Path(place).rglob(first) if Path(place).is_dir() else []:
            if all((hit.parent / Path(p).name).is_file() and (hit.parent / Path(p).name).stat().st_size == size for _, p, size, _ in files):
                return hit
    return None


def download(repo, path, size, sha, folder):
    target, check, have, tries = folder / Path(path).name, hashlib.sha256(), 0, 0
    with open(target, "wb") as out:
        while have < size:
            try:
                with get(f"{HF}/{repo}/resolve/main/{urllib.parse.quote(path)}", {"Range": f"bytes={have}-"}) as r:
                    if have and r.status != 206:
                        raise Stop("The server can't continue a broken download.")
                    while chunk := r.read(1 << 22):
                        out.write(chunk)
                        check.update(chunk)
                        have += len(chunk)
                        tries = 0
                        print(f"\r{target.name}  {gb(have)} of {gb(size)}", end="", flush=True)
            except OSError as e:
                tries += 1
                if tries > 5 or getattr(e, "errno", None) == 28:  # 28: disk full
                    raise Stop(f"\nDownload failed: {e}")
                time.sleep(3)
    print()
    if have != size or (sha and check.hexdigest() != sha):
        raise Stop(f"{target.name} arrived damaged.")
    return target


def room_for(size, folder):
    folder.mkdir(parents=True, exist_ok=True)
    free = shutil.disk_usage(folder).free
    if free < size + SPARE:
        raise Stop(f"Not enough disk space in {folder}: {gb(size)} to download, {gb(SPARE)} to leave free, {gb(free)} there. --dir picks another place.")
    return free


class Workdir:
    """A folder that is gone afterwards, whatever happens. Leftovers of a run that was killed go too."""

    def __init__(self, base, keep):
        self.base, self.keep, self.path = base, keep, base / f"run-{os.getpid()}"

    def __enter__(self):
        if os.name == "posix":
            for old in self.base.glob("run-*"):
                pid = old.name[4:]
                if pid.isdigit() and not alive(int(pid)):
                    shutil.rmtree(old, ignore_errors=True)
        self.path.mkdir(parents=True)
        return self.path

    def __exit__(self, *_):
        if self.keep:
            print(f"Kept: {self.path}")
        else:
            shutil.rmtree(self.path, ignore_errors=True)


def alive(pid):
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        pass
    return True


# --- measuring -------------------------------------------------------------------------------------------------------

def output_of(cmd, env=None):
    """Runs the benchmark. It is stopped when this program is."""
    with subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, env=env) as p:
        try:
            out, err = p.communicate()
        except BaseException:
            p.kill()
            raise
    if p.returncode:
        raise Stop(f"{cmd[0]} failed:\n" + "\n".join(err.strip().splitlines()[-8:]))
    return out


def llama(path, cards):
    cmd = ["llama-bench", "-m", str(path), "-p", str(PROMPT), "-n", str(OUTPUT), "-r", str(RUNS), "-ngl", "999", "-o", "json"]
    if cards:
        cmd += ["-dev", "/".join(cards)]
    tests = json.loads(output_of(cmd))
    prompt = next(t for t in tests if t["n_prompt"] and not t["n_gen"])
    out = next(t for t in tests if t["n_gen"] and not t["n_prompt"])
    return {"engine": "llama.cpp", "version": f"b{out['build_number']} ({out['build_commit']}), {out['backends']}", "prompt": prompt["samples_ts"], "out": out["samples_ts"]}


def mlx(repo, env):
    text = output_of(["mlx_lm.benchmark", "--model", repo, "-p", str(PROMPT), "-g", str(OUTPUT), "-n", str(RUNS)], env)
    trials = re.findall(r"Trial \d+:\s+prompt_tps=([\d.]+), generation_tps=([\d.]+)", text)
    if not trials:
        raise Stop("mlx_lm.benchmark printed nothing this script can read.")
    return {"engine": "MLX", "version": "mlx-lm", "prompt": [float(t[0]) for t in trials], "out": [float(t[1]) for t in trials]}


def as_toml(model, build, url, size, device, count, r, today, path):
    """The file for data/runs/. Speeds are medians."""
    q, one = json.dumps, lambda x: round(x, 1)
    return f"""model = {q(model)}
build = {q(build)}
url = {q(url)}
engine = {q(r['engine'])}
file_gb = {round(size / 1e9, 2)}
speculative = false
runs = {len(r['out'])}

[[device]]
id = {q(device)}
count = {count}

[speed]
decode_tok_s = {one(statistics.median(r['out']))}
low = {one(min(r['out']))}
high = {one(max(r['out']))}
prefill_tok_s = {round(statistics.median(r['prompt']))}

[test]
prompt_tokens = {PROMPT}
output_tokens = {OUTPUT}
engine_version = {q(r['version'])}
system = {q(platform.system() + ' ' + platform.machine())}

[source]
name = "bench.py"
url = "https://github.com/{REPO}/commits/main/{path}"
checked = {today}
"""


# --- sharing ---------------------------------------------------------------------------------------------------------

def gh(*args):
    p = subprocess.run(["gh", *args], capture_output=True, text=True)
    if p.returncode:
        raise Stop(f"gh {args[0]} {args[1]} failed: {p.stderr.strip()}")
    return p.stdout.strip()


def pull_request(path, text, title):
    import base64
    me = gh("api", "user", "--jq", ".login")
    home = REPO
    if gh("api", f"repos/{REPO}", "--jq", ".permissions.push") != "true":
        gh("repo", "fork", REPO, "--clone=false")
        home = f"{me}/{REPO.split('/')[1]}"
    branch = f"bench-{Path(path).stem}-{int(time.time())}"
    head = gh("api", f"repos/{REPO}/git/ref/heads/main", "--jq", ".object.sha")
    gh("api", f"repos/{home}/git/refs", "-f", f"ref=refs/heads/{branch}", "-f", f"sha={head}")
    gh("api", "-X", "PUT", f"repos/{home}/contents/{path}", "-f", f"message={title}", "-f", f"branch={branch}", "-f", "content=" + base64.b64encode(text.encode()).decode())
    return gh("pr", "create", "--repo", REPO, "--base", "main", "--head", f"{me}:{branch}" if home != REPO else branch, "--title", title, "--body", "Measured with `bench/bench.py`.")


def share(path, text, title, args):
    print(f"\n{path}\n\n{text}")
    issue = f"https://github.com/{REPO}/issues/new?" + urllib.parse.urlencode({"template": "speed.yml", "title": title, "file": text})
    if args.no_share:
        return
    signed_in = shutil.which("gh") and subprocess.run(["gh", "auth", "status"], capture_output=True).returncode == 0
    if signed_in and (args.pr or (sys.stdin.isatty() and ask(f"Open a public pull request on {REPO} with exactly this, from your GitHub account?", False))):
        try:
            return print(pull_request(path, text, title))
        except Stop as e:
            print(e)
    elif signed_in:
        return
    print(f"To share it, open this link; the form is filled in:\n{issue}")


# --- all together ----------------------------------------------------------------------------------------------------

def options():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--list", action="store_true", help="show what fits, run nothing")
    p.add_argument("--model", help="a model's id on the site")
    p.add_argument("--build", help="a build's name, such as UD-Q4_K_XL")
    p.add_argument("--mlx", metavar="REPO", help="measure this Hugging Face repository with MLX; needs --model")
    p.add_argument("--device", help="this computer's id in data/devices.toml, if it is not recognised")
    p.add_argument("--models", metavar="DIR", help="another folder to look for models in")
    p.add_argument("--dir", type=Path, default=Path.home() / ".cache/slopindex-bench", help="where downloads go meanwhile")
    p.add_argument("--keep", action="store_true", help="don't delete the download")
    p.add_argument("--yes", action="store_true", help="download and run without asking; still shares nothing")
    p.add_argument("--pr", action="store_true", help="open a pull request without asking")
    p.add_argument("--no-share", action="store_true", help="don't ask about sharing")
    p.add_argument("--catalog", default=CATALOG, help=argparse.SUPPRESS)
    return p.parse_args()


def main():
    args = options()
    if args.mlx and not args.model:
        raise Stop("--mlx needs --model, the model's id on the site.")
    tool = "mlx_lm.benchmark" if args.mlx else "llama-bench"
    if not shutil.which(tool):
        raise Stop(INSTALL)
    data = json.load(get(args.catalog))
    if args.model and args.model not in [m["id"] for m in data["models"]]:
        raise Stop(f"{args.model} is not on the site. Models: " + ", ".join(m["id"] for m in data["models"] if m.get("build")))

    cards = [] if args.mlx else seen_by_llama()
    device, name, count, use = find_mac(data["devices"]) if sys.platform == "darwin" else find_card(data["devices"], cards)
    if not args.mlx and not cards:
        raise Stop("This llama.cpp sees no graphics card and would measure the processor. It needs a build for your card (CUDA, Vulkan, ROCm or Metal).")
    if args.device:
        device, count = next((d for d in data["devices"] if d["id"] == args.device), None), count or 1
    if not device:
        raise Stop(f"Found {name}, which is not on the site yet. If it is there under another name, use --device. "
                   f"Otherwise ask for it: https://github.com/{REPO}/issues/new?" + urllib.parse.urlencode({"title": f"Device: {name}"}))
    print(f"{count} x {device['name']}")

    with_mlx = {}
    if args.mlx:
        info = json.load(get(f"{HF}/api/models/{args.mlx}?blobs=true"))
        size = sum(f.get("size") or 0 for f in info["siblings"])
        model, build, url, files = args.model, args.mlx.split("/")[1], f"{HF}/{args.mlx}", []
        cache = Path(os.environ.get("HF_HUB_CACHE") or Path(os.environ.get("HF_HOME") or Path.home() / ".cache/huggingface") / "hub")
        here = (cache / f"models--{args.mlx.replace('/', '--')}").is_dir()
    else:
        items = choices(data, device, count)
        if args.list:
            return show(items)
        _, m, b = pick(items, args)
        model, build, url = m["id"], b["name"], b["url"].split("/blob/")[0].split("/tree/")[0]
        files = files_of(b)
        size = sum(f[2] for f in files)
        here = already_here(files, args.models)

    if here:
        print(f"Already on this computer: {here if files else args.mlx}")
    else:
        free = room_for(size, args.dir)
        if not ask(f"Download {model} {build}, {gb(size)}? {gb(free)} are free. It is {'kept' if args.keep else 'deleted'} afterwards.", args.yes):
            return
    with Workdir(args.dir, args.keep and not here) as folder:
        if files:
            path = here or [download(*f, folder) for f in files][0]
        elif not here:
            with_mlx = {"HF_HUB_CACHE": str(folder)}
        print(f"Measuring: {PROMPT} tokens in, {OUTPUT} out, {RUNS} times. Close other programs that use the graphics card.")
        result = llama(path, use) if files else mlx(args.mlx, {**os.environ, **with_mlx})

    today = datetime.date.today().isoformat()
    where = f"data/runs/{device['id']}/{model}-{slug(build)}-{slug(result['engine'])}-{count}x-{today}.toml"
    text = as_toml(model, build, url, size, device["id"], count, result, today, where)
    print(f"\nOutput {statistics.median(result['out']):.1f} tok/s, prompt {statistics.median(result['prompt']):.0f} tok/s")
    share(where, text, f"Speed: {model} {build} on {count} x {device['name']}", args)


def interrupted(*_):
    raise KeyboardInterrupt


if __name__ == "__main__":
    for s in ("SIGTERM", "SIGHUP"):
        if hasattr(signal, s):
            signal.signal(getattr(signal, s), interrupted)
    try:
        main()
    except Stop as e:
        sys.exit(str(e))
    except BrokenPipeError:  # `--list | head`
        os._exit(0)
    except KeyboardInterrupt:
        sys.exit("\nStopped. Downloads of this run are deleted.")
