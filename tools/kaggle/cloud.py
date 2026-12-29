"""One step of the cloud render, run on every scheduled pass: collect what is finished, or start what is missing. Never waits, so it costs about a minute of GitHub time.
Usage: python tools/kaggle/cloud.py <id>-<es|en> ...   (KAGGLE_API_TOKEN in the environment). Prints "collected", "running", "started" or "failed"."""
import json, os, re, subprocess, sys, time
SRC, KERNEL, STATE, FINAL = "tilonga-src", "tilonga-render", "data/render-state.json", "out/final"
def kaggle(*a, check=True):
    r = subprocess.run(["kaggle", *a], capture_output=True, text=True)
    if check and r.returncode: sys.exit(f"kaggle {a[0]} {a[1]} failed: {(r.stdout + r.stderr)[-300:]}")
    return r.stdout + r.stderr
def load(): return json.load(open(STATE)) if os.path.exists(STATE) else {"jobs": [], "tries": {}}
def save(s): json.dump(s, open(STATE, "w"), indent=1)
def passed(key):
    try: return json.load(open(f"{FINAL}/{key}.json"))["pass"]
    except (OSError, ValueError, KeyError): return False
def show_log(folder=FINAL, lines=60):
    """The end of the notebook log, which Kaggle saves as a JSON list of {data} pieces."""
    for f in os.listdir(folder):
        if not f.endswith(".log"): continue
        t = open(f"{folder}/{f}", encoding="utf-8", errors="replace").read()
        try: t = "".join(x.get("data", "") for x in json.loads(t))
        except ValueError: pass
        print("KAGGLE LOG"); print(*("K| " + l[:300] for l in t.replace("\r", "\n").split("\n")[-lines:] if l.strip()), sep="\n")
STUCK = 3 * 3600   # seconds in the Kaggle queue before the notebook is sent again
def decide(state, wanted, status, now=0):
    """What to do now: ("running", []), ("collect", jobs) or ("start", jobs). A video that failed 3 times waits for a person."""
    todo = [k for k in wanted if state["tries"].get(k, 0) < 3]
    if state["jobs"]:
        if re.search(r"queued|pending", status, re.I) and now - state.get("started", 0) > STUCK: return ("start", todo[:4]) if todo else ("forget", [])
        if re.search(r"running|queued|pending", status, re.I): return "running", []
        return "collect", state["jobs"]
    return ("start", todo[:4]) if todo else ("nothing", [])
def main(wanted):
    from kaggle.api.kaggle_api_extended import KaggleApi
    api = KaggleApi(); api.authenticate(); user = api.get_config_value("username") or sys.exit("no Kaggle user")
    print(f"::add-mask::{user}"); s = load()
    status = kaggle("kernels", "status", f"{user}/{KERNEL}", check=False) if s["jobs"] else ""
    act, jobs = decide(s, wanted, status, time.time()); bad = False
    if act == "collect":
        os.makedirs(FINAL, exist_ok=True); kaggle("kernels", "output", f"{user}/{KERNEL}", "-p", FINAL, check=False)
        good = [k for k in jobs if passed(k)]
        for k in jobs: s["tries"].pop(k, None) if k in good else s["tries"].__setitem__(k, s["tries"].get(k, 0) + 1)
        s["jobs"] = []; save(s); print("collected", *good)
        for k in set(jobs) - set(good): print(f"::error::{k} did not render, try {s['tries'][k]} of 3 (log in the Kaggle notebook {KERNEL})")
        if len(good) < len(jobs): show_log()
        bad = len(good) < len(jobs)
        # The next batch starts in the same pass: waiting for the next one would lose half of the day.
        act, jobs = decide(s, [k for k in wanted if k not in good], "")
        if act != "start": sys.exit(1 if bad else 0)
    if act == "forget": s["jobs"] = []; save(s); print("the queued videos were finished elsewhere")
    if act == "start":
        os.makedirs("k/data", exist_ok=True); os.makedirs("k/run", exist_ok=True)
        subprocess.run(["tar", "czf", "k/data/src.dat", "package.json", "package-lock.json", "engine", "episodes", "voices", "tools", "data"], check=True)
        json.dump({"title": SRC, "id": f"{user}/{SRC}", "licenses": [{"name": "other"}]}, open("k/data/dataset-metadata.json", "w"))
        exists = "ready" in kaggle("datasets", "status", f"{user}/{SRC}", check=False)
        print(kaggle("datasets", "version", "-p", "k/data", "-m", "update")[-200:] if exists else kaggle("datasets", "create", "-p", "k/data")[-200:])   # private by default
        for _ in range(12):
            time.sleep(10)
            if "ready" in kaggle("datasets", "status", f"{user}/{SRC}", check=False): break
        else: sys.exit("the source dataset is not ready")
        src = open("tools/kaggle/render.py").read().replace("'__JOBS__'", repr(json.dumps([k.rsplit("-", 1) for k in jobs]))); open("k/run/render.py", "w").write(src)
        json.dump({"id": f"{user}/{KERNEL}", "title": KERNEL, "code_file": "render.py", "language": "python", "kernel_type": "script", "is_private": True, "enable_gpu": True, "machine_shape": "NvidiaTeslaT4", "enable_internet": True, "dataset_sources": [f"{user}/{SRC}"], "competition_sources": [], "kernel_sources": []}, open("k/run/kernel-metadata.json", "w"))
        out = kaggle("kernels", "push", "-p", "k/run")
        if "error" in out.lower(): sys.exit("push failed: " + out[-300:])
        s["jobs"] = jobs; s["started"] = int(time.time()); save(s); print("started", *jobs); sys.exit(1 if bad else 0)
    if act == "running":   # say what it is doing, so a stuck notebook is seen at once
        if "queued" in status.lower():   # an account runs few GPU notebooks at a time: show which others are active
            refs = [l.split(",")[0] for l in kaggle("kernels", "list", "--mine", "--sort-by", "dateRun", "--page-size", "8", "--csv", check=False).split("\n") if "/" in l.split(",")[0]]
            for r in refs: print("OTHER", kaggle("kernels", "status", r, check=False).strip()[-120:].replace("\n", " "))
        print(status.strip()[-300:]); log = kaggle("kernels", "logs", f"{user}/{KERNEL}", check=False).replace("\r", "\n").split("\n")
        print(*("K| " + l[:300] for l in log[-25:] if l.strip()), sep="\n")
    print(act)
if __name__ == "__main__": main(sys.argv[1:])
