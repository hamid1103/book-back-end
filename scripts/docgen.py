#!/usr/bin/env python3
"""Update CHANGELOG.md and per-module docs from new git commits using an LLM.

Reads docgen.json from the repo root. Tracks the last processed commit in
docs/.docgen-state so each run only looks at new work.
"""
import json
import subprocess
import sys
from pathlib import Path

import os
import time
import urllib.error
import urllib.request

CFG = json.loads(Path("docgen.json").read_text())
MODELS = CFG.get("models", ["openrouter/free"])  # tried in order
DOCS = Path(CFG.get("docs_dir", "docs"))
STATE = DOCS / ".docgen-state"
CHANGELOG = Path(CFG.get("changelog", "CHANGELOG.md"))
MODULES = CFG.get("modules", {})  # {"name": "path/prefix/"}
EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904"
MAX_DIFF_CHARS = CFG.get("max_diff_chars", 40000)

API_URL = "https://openrouter.ai/api/v1/chat/completions"
API_KEY = os.environ.get("OPENROUTER_API_KEY", "")
MIN_SECONDS_BETWEEN_CALLS = 4  # free tier allows 20 requests/minute
_last_call = 0.0


def git(*args):
    return subprocess.run(["git", *args], check=True, capture_output=True, text=True).stdout


def base_sha():
    if STATE.exists():
        return STATE.read_text().strip()
    # First run: look at the last N commits only.
    n = CFG.get("initial_commit_window", 20)
    shas = git("rev-list", f"--max-count={n}", "HEAD").split()
    if not shas:
        return EMPTY_TREE
    has_parent = subprocess.run(
        ["git", "rev-parse", "--verify", "-q", shas[-1] + "^"], capture_output=True
    ).returncode == 0
    return shas[-1] + "^" if has_parent else EMPTY_TREE


def _post(model, system, prompt):
    body = json.dumps({
        "model": model,
        "max_tokens": 8000,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": prompt},
        ],
    }).encode()
    req = urllib.request.Request(
        API_URL,
        data=body,
        headers={
            "Authorization": f"Bearer {API_KEY}",
            "Content-Type": "application/json",
            "X-Title": "docgen",
        },
    )
    with urllib.request.urlopen(req, timeout=180) as r:
        data = json.load(r)
    text = (data["choices"][0]["message"].get("content") or "").strip()
    if not text:
        raise ValueError("empty response")
    return text


def ask(system, prompt):
    """Try each configured model in order; retry transient errors."""
    global _last_call
    last_err = None
    for model in MODELS:
        for attempt in range(3):
            wait = MIN_SECONDS_BETWEEN_CALLS - (time.time() - _last_call)
            if wait > 0:
                time.sleep(wait)
            _last_call = time.time()
            try:
                return _post(model, system, prompt)
            except urllib.error.HTTPError as e:
                last_err = f"{model}: HTTP {e.code} {e.read()[:200]!r}"
                if e.code == 402:
                    raise SystemExit(f"OpenRouter 402 (credit balance): {last_err}")
                if e.code in (429, 500, 502, 503, 504):
                    time.sleep(10 * (attempt + 1))
                    continue
                break  # 400/404 etc: try next model
            except (urllib.error.URLError, TimeoutError, ValueError, KeyError) as e:
                last_err = f"{model}: {e}"
                time.sleep(5)
    raise SystemExit(f"All models failed. Last error: {last_err}")


def update_changelog(commits_text, diffstat):
    existing = CHANGELOG.read_text() if CHANGELOG.exists() else "# Changelog\n"
    out = ask(
        "You write concise, user-facing release notes. Output only Markdown bullets, "
        "grouped under these headings when applicable: ### Added, ### Changed, ### Fixed, "
        "### Removed. Merge related commits, skip pure chores/typos/CI noise, and never "
        "invent behaviour that the commits and diffstat do not support.",
        f"Commits (newest first):\n{commits_text}\n\nFiles changed:\n{diffstat}\n\n"
        "Write the new entries.",
    )
    marker = "## Unreleased"
    if marker in existing:
        head, tail = existing.split(marker, 1)
        CHANGELOG.write_text(f"{head}{marker}\n\n{out}\n{tail}")
    else:
        first, _, rest = existing.partition("\n")
        CHANGELOG.write_text(f"{first}\n\n{marker}\n\n{out}\n{rest}")


def update_module_doc(name, prefix, base, commits_text):
    diff = git("diff", f"{base}..HEAD", "--", prefix)[:MAX_DIFF_CHARS]
    if not diff.strip():
        return False
    path = DOCS / f"{name}.md"
    existing = path.read_text() if path.exists() else f"# {name}\n"
    new = ask(
        "You maintain developer documentation. You get the current doc page, the commits, and "
        "the code diff for one module. Return the COMPLETE updated Markdown page. Change only "
        "what the diff makes outdated or missing; keep structure, tone and unaffected text as is. "
        "Document only what the code shows. If something is unclear, add a line "
        "'<!-- TODO(docgen): verify ... -->' rather than guessing. Output the page only.",
        f"Module: {name} ({prefix})\n\nCURRENT DOC:\n{existing}\n\nCOMMITS:\n{commits_text}\n\nDIFF:\n{diff}",
    )
    DOCS.mkdir(parents=True, exist_ok=True)
    path.write_text(new + "\n")
    return True


def main():
    if not API_KEY:
        raise SystemExit("OPENROUTER_API_KEY is not set")
    base = base_sha()
    log_args = ["HEAD"] if base == EMPTY_TREE else [f"{base}..HEAD"]
    commits_text = git("log", *log_args, "--no-merges", "--format=%h %s%n%b---").strip()
    if not commits_text:
        print("No new commits.")
        return 0
    diffstat = git("diff", "--stat", f"{base}..HEAD")

    update_changelog(commits_text, diffstat)
    for name, prefix in MODULES.items():
        if update_module_doc(name, prefix, base, commits_text):
            print(f"Updated docs for {name}")

    DOCS.mkdir(parents=True, exist_ok=True)
    STATE.write_text(git("rev-parse", "HEAD").strip() + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
