#!/usr/bin/env python3
"""Build hybrid onboarding shells for Meta / crawlers.

Profile `mica` → /dataset-store/contributors/onboarding
Profile `mica-b` → /dataset-store/buyers/onboarding

Puts the full twin text inside #root so Meta / crawlers that do not run JS
still see the page. The live SPA scripts stay in the document, so people
get the same companion — React replaces #root on boot.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

INDEX = Path(sys.argv[1] if len(sys.argv) > 1 else "/var/www/myfaceprofile/index.html")
TWIN = Path(sys.argv[2] if len(sys.argv) > 2 else "/var/www/myfaceprofile/exchange-ai-readable.html")
OUT = Path(sys.argv[3] if len(sys.argv) > 3 else "/var/www/myfaceprofile/mica-onboarding-shell.html")
PROFILE = sys.argv[4] if len(sys.argv) > 4 else "mica"

PROFILES = {
    "mica": {
        "url": "https://myfaceprofile.aikova.co.uk/dataset-store/contributors/onboarding",
        "title": "MICA — MyFace Intelligent Capture Assistant",
        "og": "MICA — AI companion, not a form",
        "mark": "mica",
        "desc": (
            "MICA is the MyFace AI companion for contributor onboarding — chat on the front, "
            "structured memory on the back. Intelligence before production. Guidance during "
            "production. Validated data after production. Guide the objective. Preserve the "
            "human behaviour. Validate the evidence."
        ),
    },
    "mica-b": {
        "url": "https://myfaceprofile.aikova.co.uk/dataset-store/buyers/onboarding",
        "title": "MICA-B — MyFace Buyer Gateway",
        "og": "MICA-B — Buyer Companion, not a form",
        "mark": "mica-b",
        "desc": (
            "MICA-B is the MyFace Buyer Companion. I’ll help you specify the exact data your "
            "model needs, so we only collect what you can actually use. Pilot first: 10 videos, "
            "7 days. No Day-1 volume order."
        ),
    },
    "os04": {
        "url": "https://myfaceprofile.aikova.co.uk/dataset-store/os04",
        "title": "MyFace OS 04 — Task + Matching + Pipeline",
        "og": "OS 04 — Task Brief, 7-filter match, Pipeline A–Z",
        "mark": "os04",
        "desc": (
            "OS 04 is the MyFace factory bridge: Buyer Memory → Task Brief → 7-filter matching → "
            "Contributor UPRM → Pipeline A-to-Z. Eligible pay only. Buyer never sees contributor name or face."
        ),
    },
    "os05": {
        "url": "https://myfaceprofile.aikova.co.uk/dataset-store/os05",
        "title": "MyFace OS 05 — Capture + Video Studio",
        "og": "OS 05 — Frozen Brief, capture gates, checksum upload",
        "mark": "os05",
        "desc": (
            "OS 05 is the MyFace Capture + Video Studio. Accept freezes the OS 04 Brief. Spec, privacy "
            "and safety gates block upload. Eligible pay only. Buyer sees MF-XXXX, never a name. "
            "Does not set AutoQA, does not pay, and does not store legal proof."
        ),
    },
    "os06": {
        "url": "https://myfaceprofile.aikova.co.uk/dataset-store/os06",
        "title": "MyFace OS 06 — QA + Validation",
        "og": "OS 06 — AutoQA, gates, HumanQA, BuyerQA",
        "mark": "os06",
        "desc": (
            "OS 06 is MyFace QA + Validation. Uploaded → AutoQA → HumanQA → BuyerQA. Mandatory Fail "
            "gates block Accept. Fail is not a low score. Buyer sees MF-XXXX only. Does not capture, "
            "package, deliver, pay, or store legal proof."
        ),
    },
    "os07": {
        "url": "https://myfaceprofile.aikova.co.uk/dataset-store/os07",
        "title": "MyFace OS 07 — Packaging",
        "og": "OS 07 — Dataset package, manifest, licence certificate",
        "mark": "os07",
        "desc": (
            "OS 07 is MyFace Packaging. Packaged pipeline videos become a Dataset Package with a "
            "manifest and licence certificate. Gate Fail videos cannot be added. Seal does not deliver. "
            "Buyer sees MF-XXXX only. Does not pay or store legal proof."
        ),
    },
    "os08": {
        "url": "https://myfaceprofile.aikova.co.uk/dataset-store/os08",
        "title": "MyFace OS 08 — Buyer Delivery",
        "og": "OS 08 — Signed link, checksum, delivery confirm",
        "mark": "os08",
        "desc": (
            "OS 08 is MyFace Buyer Delivery. ReadyForDelivery packages become a signed expiring "
            "download for one buyer. Confirm sets Package and Pipeline to Delivered. Buyer sees "
            "MF-XXXX only. Does not pay or store legal proof."
        ),
    },
    "os09": {
        "url": "https://myfaceprofile.aikova.co.uk/dataset-store/os09",
        "title": "MyFace OS 09 — Payments",
        "og": "OS 09 — Escrow, cooling, eligible payout",
        "mark": "os09",
        "desc": (
            "OS 09 is MyFace Payments. Buyer pays for a Delivered confirmed package. Funds sit in "
            "escrow for 7 days, then eligible MF-XXXX payouts are released. Never guaranteed pay. "
            "Does not store legal proof."
        ),
    },
    "os10": {
        "url": "https://myfaceprofile.aikova.co.uk/dataset-store/os10",
        "title": "MyFace OS 10 — Legal Proof",
        "og": "OS 10 — Hash chain, verify, certificate",
        "mark": "os10",
        "desc": (
            "OS 10 is MyFace Legal Proof. Hash chain of consent, capture, QA, package, delivery and "
            "payment. MF-XXXX only. Evidence record, not a court guarantee. Does not move money."
        ),
    },
    "uprm": {
        "url": "https://myfaceprofile.aikova.co.uk/dataset-store/uprm",
        "title": "MyFace UPRM — Tailored 10 OS",
        "og": "UPRM — Memory-fed production workspace",
        "mark": "uprm",
        "desc": (
            "UPRM is the MyFace production command centre after onboarding. Ten OS cards, eligible "
            "MFC wallet, tasks and timeline. Never guaranteed pay. Codes only in shared views."
        ),
    },
}
cfg = PROFILES.get(PROFILE, PROFILES["mica"])
URL = cfg["url"]
TITLE = cfg["title"]
DESC = cfg["desc"]
OG_TITLE = cfg["og"]
MARK = cfg["mark"]

index = INDEX.read_text()
twin = TWIN.read_text()

main = re.search(r"<main\b[^>]*>.*?</main>", twin, flags=re.I | re.S)
if not main:
    raise SystemExit("exchange-ai-readable.html has no <main> block")
main_html = main.group(0)

style = re.search(r"<style>(.*?)</style>", twin, flags=re.I | re.S)
ld = re.search(
    r'<script type="application/ld\+json">\s*\{.*?\}\s*</script>',
    twin,
    flags=re.I | re.S,
)

root = (
    '<div id="root">'
    f'<div class="mica-crawler-source" data-ai-readable="{MARK}" data-url="{URL}">'
    + main_html
    + "</div></div>"
)

html = index
# Index noscript is product-agnostic leftover. Never let contributor noscript
# leak into the buyer shell (crawlers that prefer <noscript> would cite MICA).
html = re.sub(r"<noscript\b[^>]*>.*?</noscript>", "", html, flags=re.I | re.S)

if '<div id="root"></div>' in html:
    html = html.replace('<div id="root"></div>', root, 1)
else:
    html, n = re.subn(
        r'<div id="root"[^>]*>.*?</div>',
        root,
        html,
        count=1,
        flags=re.I | re.S,
    )
    if n != 1:
        raise SystemExit("could not find #root in index.html")

html = re.sub(r"<title>[^<]*</title>", f"<title>{TITLE}</title>", html, count=1, flags=re.I)

def replace_meta(doc: str, attr: str, value: str) -> str:
    pattern = rf'(<meta[^>]+{attr}="[^"]*"[^>]*content=")[^"]*(")'
    doc, n = re.subn(pattern, rf"\1{value}\2", doc, flags=re.I)
    if n:
        return doc
    pattern = rf'(<meta[^>]+content=")[^"]*("[^>]+{attr}="[^"]*")'
    doc, n = re.subn(pattern, rf"\1{value}\2", doc, flags=re.I)
    return doc

html = replace_meta(html, "name=\"description\"", DESC)
html = replace_meta(html, "property=\"og:title\"", OG_TITLE)
html = replace_meta(html, "property=\"og:description\"", DESC)
html = replace_meta(html, "property=\"og:url\"", URL)
html = replace_meta(html, "name=\"twitter:title\"", TITLE)
html = replace_meta(html, "name=\"twitter:description\"", DESC)

html = re.sub(
    r'(<link[^>]+rel="canonical"[^>]+href=")[^"]*(")',
    rf"\1{URL}\2",
    html,
    count=1,
    flags=re.I,
)

head_extra = [
    '<script>document.documentElement.classList.add("mica-js");</script>',
    # JS on: clip the crawler dump so the companion is the only visible UI.
    # JS off (Meta): class never applies, full text stays in the document.
    "<style>html.mica-js .mica-crawler-source{position:absolute;width:1px;height:1px;"
    "padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}</style>",
]
if style:
    head_extra.append("<style>" + style.group(1) + "</style>")
if ld:
    head_extra.append(ld.group(0))
head_extra.append(f'<link rel="canonical" href="{URL}" />')
if "</head>" in html:
    html = html.replace("</head>", "\n".join(head_extra) + "\n</head>", 1)

NOSCRIPT = {
    "mica": (
        '<noscript><main style="max-width:920px;margin:0 auto;padding:32px 20px;'
        'font-family:system-ui,sans-serif;background:#050505;color:#E8ECEF">'
        '<h1>MICA — MyFace Intelligent Capture Assistant</h1>'
        '<p>JavaScript is required for the live companion. Full no-JS text: '
        '<a href="/exchange-ai-readable.html">/exchange-ai-readable.html</a>. '
        'Live: <a href="/dataset-store/contributors/onboarding">'
        '/dataset-store/contributors/onboarding</a>.</p></main></noscript>'
    ),
    "mica-b": (
        '<noscript><main style="max-width:920px;margin:0 auto;padding:32px 20px;'
        'font-family:system-ui,sans-serif;background:#050505;color:#E8ECEF">'
        '<h1>MICA-B — MyFace Buyer Companion</h1>'
        '<p>JavaScript is required for the live companion. Full no-JS text: '
        '<a href="/buyer-ai-readable.html">/buyer-ai-readable.html</a>. '
        'Live: <a href="/dataset-store/buyers/onboarding">'
        '/dataset-store/buyers/onboarding</a>. This is not contributor onboarding.</p>'
        '</main></noscript>'
    ),
    "os04": (
        '<noscript><main style="max-width:920px;margin:0 auto;padding:32px 20px;'
        'font-family:system-ui,sans-serif;background:#050505;color:#E8ECEF">'
        '<h1>MyFace OS 04 — Task + Matching + Pipeline</h1>'
        '<p>JavaScript is required for the live factory floor. Full no-JS text: '
        '<a href="/os04-ai-readable.html">/os04-ai-readable.html</a>. '
        'Live: <a href="/dataset-store/os04">/dataset-store/os04</a>. '
        'Not contributor onboarding. Not buyer onboarding.</p>'
        '</main></noscript>'
    ),
    "os05": (
        '<noscript><main style="max-width:920px;margin:0 auto;padding:32px 20px;'
        'font-family:system-ui,sans-serif;background:#050505;color:#E8ECEF">'
        '<h1>MyFace OS 05 — Capture + Video Studio</h1>'
        '<p>JavaScript is required for the live studio. Full no-JS text: '
        '<a href="/os05-ai-readable.html">/os05-ai-readable.html</a>. '
        'Live: <a href="/dataset-store/os05">/dataset-store/os05</a>. '
        'Not OS 04. Not contributor onboarding. Not buyer onboarding. '
        'Does not set AutoQA, does not pay, does not store legal proof.</p>'
        '</main></noscript>'
    ),
    "os06": (
        '<noscript><main style="max-width:920px;margin:0 auto;padding:32px 20px;'
        'font-family:system-ui,sans-serif;background:#050505;color:#E8ECEF">'
        '<h1>MyFace OS 06 — QA + Validation</h1>'
        '<p>JavaScript is required for the live QA floor. Full no-JS text: '
        '<a href="/os06-ai-readable.html">/os06-ai-readable.html</a>. '
        'Live: <a href="/dataset-store/os06">/dataset-store/os06</a>. '
        'Fail is not a low score. It is a block. Buyer sees MF-XXXX only.</p>'
        '</main></noscript>'
    ),
    "os07": (
        '<noscript><main style="max-width:920px;margin:0 auto;padding:32px 20px;'
        'font-family:system-ui,sans-serif;background:#050505;color:#E8ECEF">'
        '<h1>MyFace OS 07 — Packaging</h1>'
        '<p>JavaScript is required for the live packaging floor. Full no-JS text: '
        '<a href="/os07-ai-readable.html">/os07-ai-readable.html</a>. '
        'Live: <a href="/dataset-store/os07">/dataset-store/os07</a>. '
        'Gate Fail videos cannot be added. OS 07 does not deliver.</p>'
        '</main></noscript>'
    ),
    "os08": (
        '<noscript><main style="max-width:920px;margin:0 auto;padding:32px 20px;'
        'font-family:system-ui,sans-serif;background:#050505;color:#E8ECEF">'
        '<h1>MyFace OS 08 — Buyer Delivery</h1>'
        '<p>JavaScript is required for the live delivery floor. Full no-JS text: '
        '<a href="/os08-ai-readable.html">/os08-ai-readable.html</a>. '
        'Live: <a href="/dataset-store/os08">/dataset-store/os08</a>. '
        'Signed link. Checksum confirm. OS 08 does not pay.</p>'
        '</main></noscript>'
    ),
    "os09": (
        '<noscript><main style="max-width:920px;margin:0 auto;padding:32px 20px;'
        'font-family:system-ui,sans-serif;background:#050505;color:#E8ECEF">'
        '<h1>MyFace OS 09 — Payments</h1>'
        '<p>JavaScript is required for the live payments floor. Full no-JS text: '
        '<a href="/os09-ai-readable.html">/os09-ai-readable.html</a>. '
        'Live: <a href="/dataset-store/os09">/dataset-store/os09</a>. '
        'Escrow. Cooling. Eligible licensed hours only. Never guaranteed.</p>'
        '</main></noscript>'
    ),
    "os10": (
        '<noscript><main style="max-width:920px;margin:0 auto;padding:32px 20px;'
        'font-family:system-ui,sans-serif;background:#050505;color:#E8ECEF">'
        '<h1>MyFace OS 10 — Legal Proof</h1>'
        '<p>JavaScript is required for the live proof floor. Full no-JS text: '
        '<a href="/os10-ai-readable.html">/os10-ai-readable.html</a>. '
        'Live: <a href="/dataset-store/os10">/dataset-store/os10</a>. '
        'Hash chain. Verify. Evidence record, not a court guarantee.</p>'
        '</main></noscript>'
    ),
    "uprm": (
        '<noscript><main style="max-width:920px;margin:0 auto;padding:32px 20px;'
        'font-family:system-ui,sans-serif;background:#0B0B1E;color:#F6F3FF">'
        '<h1>MyFace UPRM — Tailored 10 OS</h1>'
        '<p>JavaScript is required for the live UPRM. Full no-JS text: '
        '<a href="/uprm-ai-readable.html">/uprm-ai-readable.html</a>. '
        'Live: <a href="/dataset-store/uprm">/dataset-store/uprm</a>. '
        'Memory feeds UPRM. Eligible spend credits only. Never guaranteed pay.</p>'
        '</main></noscript>'
    ),
}
ns = NOSCRIPT.get(PROFILE, NOSCRIPT["mica"])
if "</body>" in html:
    html = html.replace("</body>", ns + "\n</body>", 1)

OUT.write_text(html)
print("wrote", OUT, "bytes", OUT.stat().st_size)
