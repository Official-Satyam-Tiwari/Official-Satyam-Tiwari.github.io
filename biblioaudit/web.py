"""Browser glue for BiblioAudit: runs biblioaudit.py in Pyodide.

aiohttp cannot open sockets in the browser, so a small stand-in built on
fetch() is installed before biblioaudit is imported. The .bib file is read
in the page; only the lookups (titles, DOIs) go to the public databases.
"""
import asyncio
import io
import json
import sys
import types
from urllib.parse import urlencode

from pyodide.http import pyfetch

# ---- minimal aiohttp stand-in ------------------------------------------------
aiohttp = types.ModuleType("aiohttp")


class ClientTimeout:
    def __init__(self, total=None, **kw):
        self.total = total


class _Response:
    def __init__(self, status, body):
        self.status = status
        self._body = body

    async def json(self, *a, **kw):
        return json.loads(self._body)

    async def text(self, *a, **kw):
        return self._body


class _Request:
    def __init__(self, url, params, headers, timeout):
        if params:
            url += ("&" if "?" in url else "?") + urlencode(params, doseq=True)
        self.url = url
        # Browsers forbid setting User-Agent; keep the rest (e.g. Accept, API keys).
        self.headers = {k: v for k, v in (headers or {}).items() if k.lower() != "user-agent"}
        self.total = getattr(timeout, "total", None) or 10

    async def __aenter__(self):
        async def go():
            r = await pyfetch(self.url, headers=self.headers)
            return _Response(r.status, await r.string())
        # Browser requests are slower to start than aiohttp's; allow some slack.
        return await asyncio.wait_for(go(), self.total + 6)

    async def __aexit__(self, *exc):
        return False


class ClientSession:
    def __init__(self, *a, **kw):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        return False

    def get(self, url, params=None, headers=None, timeout=None, **kw):
        return _Request(url, params, headers, timeout)


aiohttp.ClientTimeout = ClientTimeout
aiohttp.ClientSession = ClientSession
aiohttp.ClientError = Exception
sys.modules["aiohttp"] = aiohttp

import bibtexparser  # noqa: E402
from bibtexparser.bparser import BibTexParser  # noqa: E402

import biblioaudit as ba  # noqa: E402
from utility import fetch_canonical_bibtex, format_source_name, to_csv  # noqa: E402

_last = {}


def parse(bib_text):
    parser = BibTexParser()
    parser.ignore_nonstandard_types = False
    return bibtexparser.loads(bib_text, parser=parser).entries


async def audit(bib_text, on_progress=None, rate=4):
    """Audit a .bib string. Calls on_progress(done, total, row) after each entry.
    Returns a JSON list of rows for the table."""
    entries = parse(bib_text)
    if not entries:
        raise ValueError("No BibTeX entries found in this file")
    sem = asyncio.Semaphore(rate)
    results = []
    async with ClientSession() as session:
        tasks = [ba.process_entry(e, session, sem) for e in entries]
        for coro in asyncio.as_completed(tasks):
            res = await coro
            results.append(res)
            if on_progress:
                on_progress(len(results), len(entries), json.dumps(_row(res)))
    order = {e.get("ID"): i for i, e in enumerate(entries)}
    results.sort(key=lambda r: order.get(r.get("key"), 10**9))
    _last["results"] = results
    return json.dumps([_row(r) for r in results])


def _row(r):
    conf = r.get("confidence", 0)
    status = "Verified" if conf >= 90 else "Needs attention" if r.get("exists") else "Not found"
    issues = [f"{f}: '{c.get('bibtex')}' vs '{c.get('correct')}'"
              for f, c in (r.get("field_check") or {}).items() if c.get("status") not in ("ok", None)]
    return {"key": r.get("key"), "confidence": conf, "status": status,
            "source": format_source_name(r.get("resolution")) if r.get("exists") else "",
            "doi": r.get("verified_doi") or "", "url": r.get("doi_url") or "", "issues": issues}


def csv_report():
    return to_csv(_last.get("results", [])).decode("utf-8")


def fixed_bib():
    """Corrected .bib text, built the same way as `biblioaudit --fix`."""
    out = io.StringIO()
    for r in _last.get("results", []):
        conf = r.get("confidence", 0)
        clean = r.get("clean_data")
        if clean and r.get("exists") and conf >= 80:
            out.write(fetch_canonical_bibtex(r["key"], r.get("verified_doi"), clean) + "\n\n")
            continue
        orig = r.get("original_entry") or {}
        out.write(f"@{orig.get('ENTRYTYPE', r.get('entry_type', 'misc'))}{{{r['key']},\n")
        wrote_doi = False
        for field, val in orig.items():
            if field in ("ENTRYTYPE", "ID"):
                continue
            wrote_doi |= field.lower() == "doi"
            out.write(f"  {field} = {{{val}}},\n")
        if not wrote_doi and r.get("verified_doi") and conf >= 70:
            out.write(f"  doi = {{{r['verified_doi']}}},\n")
        out.write("}\n\n")
    return out.getvalue()
