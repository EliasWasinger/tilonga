"""The workflow file is valid YAML and every shell step parses: python3 tests/workflow_test.py [file]"""
import re, subprocess, sys, yaml
d = yaml.safe_load(open(sys.argv[1] if len(sys.argv) > 1 else ".github/workflows/flow.yml")); steps = [s for j in d["jobs"].values() for s in j["steps"]]
for s in steps:
    if "run" in s: subprocess.run(["bash", "-n"], input=re.sub(r"\$\{\{.*?\}\}", "x", s["run"]), text=True, check=True)
print("workflow ok,", len(steps), "steps")
