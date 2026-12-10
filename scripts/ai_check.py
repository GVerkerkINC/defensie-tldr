#!/usr/bin/env python3
"""Send one tiny request to every configured AI model and print whether it answers.

Used by the manual "Check AI providers" workflow, so a new key can be verified without
waiting until the other providers run out of quota. Prints no keys or answers beyond a short status.
"""
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402

if not build.PROVIDERS:
    print("No AI provider has a key set.")
for name, url, key, model in build.PROVIDERS:
    payload = {
        "model": model,
        "temperature": 0,
        "max_tokens": 50,
        "response_format": {"type": "json_object"},
        "messages": [{"role": "system", "content": "Answer with JSON only."},
                     {"role": "user", "content": 'Return {"ok": true}.'}],
    }
    req = urllib.request.Request(url, data=json.dumps(payload).encode(), method="POST", headers={
        "Authorization": f"Bearer {key}", "Content-Type": "application/json",
        "Accept": "application/json", "User-Agent": build.UA})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            content = json.loads(r.read())["choices"][0]["message"]["content"]
        print(f"OK    {name}/{model}: {content.strip()[:60]!r}")
    except urllib.error.HTTPError as ex:
        print(f"FAIL  {name}/{model}: HTTP {ex.code} {ex.read()[:200]!r}")
    except Exception as ex:  # noqa: BLE001
        print(f"FAIL  {name}/{model}: {ex}")
