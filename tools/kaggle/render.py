# Runs inside a private Kaggle notebook with a GPU: unpacks the source, installs Node and Chrome from their vendors, renders JOBS and leaves the checked videos as output.
import glob, json, os, shutil, subprocess, sys
JOBS = json.loads('__JOBS__')
W, OUT = "/tmp/tilonga", "/kaggle/working"
sh = lambda c, **k: subprocess.run(c, shell=True, check=True, cwd=k.get("cwd", W))
os.makedirs(W, exist_ok=True)
sh(f"tar xzf {glob.glob('/kaggle/input/**/src.dat', recursive=True)[0]}")
NODE = "node-v22.20.0-linux-x64"
sh(f"curl -fsSLO https://nodejs.org/dist/v22.20.0/{NODE}.tar.xz && curl -fsSL https://nodejs.org/dist/v22.20.0/SHASUMS256.txt | grep {NODE}.tar.xz | sha256sum -c - && tar xf {NODE}.tar.xz")
os.environ["PATH"] = f"{W}/{NODE}/bin:" + os.environ["PATH"]
sh("npm ci --no-fund --no-audit --silent && (command -v google-chrome || npx playwright install --with-deps chrome) > /dev/null")
os.environ["CHROME_ARGS"] = "--no-sandbox --use-gl=angle --use-angle=gl-egl"
# Without the real GPU each picture takes about a minute: stop at once instead of burning the weekly quota.
gpu = subprocess.run("node tools/gpu.mjs", shell=True, cwd=W, capture_output=True, text=True); print(gpu.stdout, gpu.stderr[-800:])
if gpu.returncode: sys.exit("NO GPU: Chrome is not using the graphics card")
failed = []
for vid, lang in JOBS:
    try: sh(f"node tools/render.mjs {vid} {lang}")
    except subprocess.CalledProcessError: failed.append(f"{vid}-{lang}")
    for f in glob.glob(f"{W}/out/final/{vid}-{lang}.*"): shutil.copy(f, OUT)
if failed: sys.exit("FAILED " + " ".join(failed))
