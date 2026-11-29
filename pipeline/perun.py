"""Minimal Perun client (OpenAI-compatible), stdlib only.

Keys come from the environment or a .env file (the nearest one upward from this file, e.g. pipeline/.env;
git-ignored, template: .env.example): PERUN_APP_KEY (team app key, higher limits) or PERUN_API_KEY (personal),
optional PERUN_BASE_URL.
"""
import json, os, re, time, urllib.error, urllib.request
from pathlib import Path


def _load_env():
    for d in Path(__file__).resolve().parents:
        f = d / ".env"
        if f.is_file():
            for line in f.read_text().splitlines():
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    os.environ.setdefault(k.strip(), v.strip())
            return


_load_env()
BASE = os.environ.get("PERUN_BASE_URL", "https://api.telit-hackathon2026.com/v1").rstrip("/")


def chat(messages, model="glm-5.3-flash", key_env="PERUN_APP_KEY", temperature=0.1,
         max_tokens=8000, reasoning_effort="low", retries=5):
    """Return dict(content, usage, seconds). Retries on 429/5xx and on empty content."""
    if isinstance(messages, str):
        messages = [{"role": "user", "content": messages}]
    payload = {"model": model, "messages": messages, "temperature": temperature, "max_tokens": max_tokens}
    if model.startswith("glm") and reasoning_effort:
        payload["reasoning_effort"] = reasoning_effort  # "medium" -> HTTP 400 on Perun
    if model.startswith("deepseek"):
        payload["repetition_penalty"] = 1.05  # prevents thinking repetition loops
    key = os.environ.get(key_env) or os.environ.get("PERUN_API_KEY")
    if not key:
        raise RuntimeError("Set PERUN_APP_KEY or PERUN_API_KEY (environment or pipeline/.env, see .env.example).")
    last = None
    for attempt in range(retries):
        t = time.time()
        req = urllib.request.Request(
            BASE + "/chat/completions", data=json.dumps(payload).encode(),
            headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=300) as r:
                data = json.loads(r.read())
            content = data["choices"][0]["message"].get("content") or ""
            if content.strip():
                return {"content": content, "usage": data.get("usage") or {}, "seconds": round(time.time() - t, 1)}
            last = "empty content"
        except urllib.error.HTTPError as e:
            last = f"HTTP {e.code}: {e.read()[:200]!r}"
            if e.code not in (408, 429, 500, 502, 503, 504):
                raise RuntimeError(last)
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            last = repr(e)
        time.sleep(min(60, 4 * 2 ** attempt))
    raise RuntimeError(f"Perun failed after {retries} attempts: {last}")


def extract_json(text):
    """Parse the first JSON object in a model reply (tolerates ```json fences)."""
    m = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.S)
    raw = m.group(1) if m else text[text.find("{"): text.rfind("}") + 1]
    return json.loads(raw)
