"""Decisions of the cloud render step: python tests/cloud_test.py"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "tools", "kaggle"))
import cloud as c
S = lambda jobs=(), tries=None: {"jobs": list(jobs), "tries": tries or {}}
assert c.decide(S(), ["a-es"], "") == ("start", ["a-es"])
assert c.decide(S(["a-es"]), ["a-es"], 'status "KernelWorkerStatus.RUNNING"') == ("running", [])
assert c.decide(S(["a-es"]), ["a-es"], 'status "KernelWorkerStatus.COMPLETE"') == ("collect", ["a-es"])
assert c.decide(S(["a-es"]), ["a-es"], 'status "KernelWorkerStatus.ERROR"') == ("collect", ["a-es"])
Q = 'status "KernelWorkerStatus.QUEUED"'
assert c.decide({**S(["a-es"]), "started": 1000}, ["a-es"], Q, 2000) == ("running", [])
assert c.decide({**S(["a-es"]), "started": 1000}, ["b-es"], Q, 1000 + c.STUCK + 1) == ("start", ["b-es"])   # stuck: sent again, only with what is still missing
assert c.decide({**S(["a-es"]), "started": 1000}, [], Q, 1000 + c.STUCK + 1) == ("forget", [])
assert c.decide({**S(["a-es"]), "started": 1000}, ["a-es"], '"RUNNING"', 1000 + c.STUCK + 1) == ("running", [])
assert c.decide(S([], {"a-es": 3}), ["a-es"], "") == ("nothing", [])
src = open("tools/kaggle/render.py").read(); assert src.count("'__JOBS__'") == 1; compile(src.replace("'__JOBS__'", "'[]'"), "render.py", "exec")
print("cloud step ok")
