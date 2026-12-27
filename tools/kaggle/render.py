# Runs inside a private Kaggle notebook with a GPU: unpacks the source, installs Node and Chrome from their vendors, renders JOBS and leaves the checked videos as output.
import glob, json, os, shutil, subprocess, sys, time
T0 = time.time(); clock = lambda what: print(f"[{(time.time() - T0) / 60:.1f} min] {what}", flush=True)
JOBS = json.loads('__JOBS__')
W, OUT = "/tmp/tilonga", "/kaggle/working"
sh = lambda c, **k: subprocess.run(c, shell=True, check=True, cwd=k.get("cwd", W))
os.makedirs(W, exist_ok=True)
sh(f"tar xzf {glob.glob('/kaggle/input/**/src.dat', recursive=True)[0]}")
NODE = "node-v22.20.0-linux-x64"
sh(f"curl -fsSLO https://nodejs.org/dist/v22.20.0/{NODE}.tar.xz && curl -fsSL https://nodejs.org/dist/v22.20.0/SHASUMS256.txt | grep {NODE}.tar.xz | sha256sum -c - && tar xf {NODE}.tar.xz")
os.environ["PATH"] = f"{W}/{NODE}/bin:" + os.environ["PATH"]
sh("npm ci --no-fund --no-audit --silent && (command -v google-chrome || npx playwright install --with-deps chrome) > /dev/null")
# The notebook image has the NVIDIA libraries but not the small files that tell EGL and Vulkan about them.
sh("apt-get install -y -qq libvulkan1 libegl1 libgles2 > /dev/null 2>&1 || true")
os.makedirs(f"{W}/icd", exist_ok=True); EGL, VK = f"{W}/icd/10_nvidia.json", f"{W}/icd/nvidia_icd.json"
json.dump({"file_format_version": "1.0.0", "ICD": {"library_path": "libEGL_nvidia.so.0"}}, open(EGL, "w"))
def show(c): print("$", c, "\n", subprocess.run(c, shell=True, capture_output=True, text=True).stdout[-900:])
show("nvidia-smi --query-gpu=name,driver_version --format=csv,noheader; ldconfig -p | grep -iE 'nvidia.*(egl|glx|glvk|glcore)|(egl|glx|glvk|glcore).*nvidia|libvulkan'; ls /dev/dri /dev/nvidia* /usr/share/vulkan/icd.d /etc/vulkan/icd.d /usr/share/glvnd/egl_vendor.d 2>/dev/null")
E, V = {"__EGL_VENDOR_LIBRARY_FILENAMES": EGL}, {"VK_ICD_FILENAMES": VK, "VK_DRIVER_FILES": VK}
VULKAN = "--no-sandbox --use-angle=vulkan --enable-features=Vulkan --disable-vulkan-surface --ignore-gpu-blocklist"
# Plain EGL goes first: on the T4 it is the one that keeps the reflected light (cloud test of 2026-12-27).
TRIES = [("egl", "--no-sandbox --use-gl=angle --use-angle=gl-egl --ignore-gpu-blocklist", E, None), ("gles", "--no-sandbox --use-gl=angle --use-angle=gles-egl --ignore-gpu-blocklist", E, None)] + [(f"vulkan {lib}", VULKAN, {**E, **V}, lib) for lib in ("libGLX_nvidia.so.0", "libEGL_nvidia.so.0")]
# Without the real GPU each picture takes about a minute: stop at once instead of burning the weekly quota.
for name, args, env, lib in TRIES:
    if lib: json.dump({"file_format_version": "1.0.0", "ICD": {"library_path": lib, "api_version": "1.3.0"}}, open(VK, "w"))
    try: gpu = subprocess.run("node tools/gpu.mjs", shell=True, cwd=W, capture_output=True, text=True, timeout=120, env={**os.environ, **env, "CHROME_ARGS": args})
    except subprocess.TimeoutExpired: print("TRY", name, "timeout"); continue
    print("TRY", name, gpu.returncode, gpu.stdout[-300:], gpu.stderr[-300:])
    if gpu.returncode: continue
    # The card must also draw the approved look: a wrong light once made every video too dark.
    try: look = subprocess.run("node tools/look-check.mjs", shell=True, cwd=W, capture_output=True, text=True, timeout=240, env={**os.environ, **env, "CHROME_ARGS": args})
    except subprocess.TimeoutExpired: print("LOOK", name, "timeout"); continue
    print("LOOK", name, look.returncode, look.stdout[-1500:], look.stderr[-500:])
    if not look.returncode: os.environ.update({**env, "CHROME_ARGS": args}); break
else: sys.exit("NO GOOD GRAPHICS: no real card, or it does not draw the approved look")
clock("ready"); failed = []
for vid, lang in JOBS:
    try: sh(f"node tools/render.mjs {vid} {lang}")
    except subprocess.CalledProcessError: failed.append(f"{vid}-{lang}")
    clock(f"{vid}-{lang} done")
    for f in glob.glob(f"{W}/out/final/{vid}-{lang}.*"): shutil.copy(f, OUT)
if failed: sys.exit("FAILED " + " ".join(failed))
