#!/usr/bin/env python3
"""Ensure marketing index.html has OG + AI discovery links + noscript fallback.

Does not add visible body text when JavaScript runs. Humans keep the SPA.
"""
from pathlib import Path
import re
import sys

index = Path(sys.argv[1] if len(sys.argv) > 1 else "apps/marketing/dist/index.html")
html = index.read_text()

DESC = (
    "MyFace Profile is the Work Social OS where pros SHOW their work, "
    "CONNECT with customers, and GROW with gifts, bookings and trust."
)

EXCHANGE_LINK = (
    '    <link rel="alternate" href="/exchange-ai-readable.html" '
    'title="AI-readable HTML (Exchange + MICA)" />\n'
    '    <link rel="alternate" href="/buyer-ai-readable.html" '
    'title="AI-readable HTML (Buyer + MICA-B)" />\n'
    '    <link rel="alternate" href="/os04-ai-readable.html" '
    'title="AI-readable HTML (OS 04 Task + Matching + Pipeline)" />\n'
    '    <link rel="alternate" href="/os05-ai-readable.html" '
    'title="AI-readable HTML (OS 05 Capture + Video Studio)" />\n'
    '    <link rel="alternate" href="/os06-ai-readable.html" '
    'title="AI-readable HTML (OS 06 QA + Validation)" />\n'
    '    <link rel="alternate" href="/os07-ai-readable.html" '
    'title="AI-readable HTML (OS 07 Packaging)" />\n'
    '    <link rel="alternate" href="/os08-ai-readable.html" '
    'title="AI-readable HTML (OS 08 Buyer Delivery)" />\n'
    '    <link rel="alternate" href="/os09-ai-readable.html" '
    'title="AI-readable HTML (OS 09 Payments)" />\n'
    '    <link rel="alternate" href="/os10-ai-readable.html" '
    'title="AI-readable HTML (OS 10 Legal Proof)" />\n'
    '    <link rel="alternate" href="/uprm-ai-readable.html" '
    'title="AI-readable HTML (UPRM Tailored 10 OS)" />\n'
)

NOSCRIPT = """    <noscript>
      <main style="max-width:920px;margin:0 auto;padding:32px 20px;font-family:system-ui,sans-serif;background:#050505;color:#E8ECEF;min-height:100vh">
        <h1>MyFace Physical AI Data Exchange</h1>
        <p>JavaScript is required for the live companions. Two products, two no-JS twins — do not merge them.</p>
        <p><strong>Contributor MICA</strong>:
          <a href="/dataset-store/contributors/onboarding">/dataset-store/contributors/onboarding</a> ·
          <a href="/exchange-ai-readable.html">exchange-ai-readable.html</a></p>
        <p><strong>Buyer MICA-B</strong> (what are you training?, B0–B5, pilot 10 videos / 7 days):
          <a href="/dataset-store/buyers/onboarding">/dataset-store/buyers/onboarding</a> ·
          <a href="/buyer-ai-readable.html">buyer-ai-readable.html</a></p>
        <p><strong>OS 04</strong> (Task + Matching + Pipeline):
          <a href="/dataset-store/os04">/dataset-store/os04</a> ·
          <a href="/os04-ai-readable.html">os04-ai-readable.html</a></p>
        <p><strong>OS 05</strong> (Capture + Video Studio):
          <a href="/dataset-store/os05">/dataset-store/os05</a> ·
          <a href="/os05-ai-readable.html">os05-ai-readable.html</a></p>
        <p><strong>OS 06</strong> (QA + Validation):
          <a href="/dataset-store/os06">/dataset-store/os06</a> ·
          <a href="/os06-ai-readable.html">os06-ai-readable.html</a></p>
        <p><strong>OS 07</strong> (Packaging):
          <a href="/dataset-store/os07">/dataset-store/os07</a> ·
          <a href="/os07-ai-readable.html">os07-ai-readable.html</a></p>
        <p><strong>OS 08</strong> (Buyer Delivery):
          <a href="/dataset-store/os08">/dataset-store/os08</a> ·
          <a href="/os08-ai-readable.html">os08-ai-readable.html</a></p>
        <p><strong>OS 09</strong> (Payments):
          <a href="/dataset-store/os09">/dataset-store/os09</a> ·
          <a href="/os09-ai-readable.html">os09-ai-readable.html</a></p>
        <p><strong>OS 10</strong> (Legal Proof):
          <a href="/dataset-store/os10">/dataset-store/os10</a> ·
          <a href="/os10-ai-readable.html">os10-ai-readable.html</a></p>
        <p><strong>UPRM</strong> (Tailored 10 OS):
          <a href="/dataset-store/uprm">/dataset-store/uprm</a> ·
          <a href="/uprm-ai-readable.html">uprm-ai-readable.html</a></p>
        <p><strong>Intelligence before production. Guidance during production. Validated data after production.</strong></p>
        <p><a href="/llms.txt">llms.txt</a> · <a href="/myface-ai-readable.html">Profile OS (no JS)</a></p>
      </main>
    </noscript>
"""

if 'href="/llms.txt"' not in html and "href='/llms.txt'" not in html:
    head_bits = (
        f'    <meta name="description" content="{DESC}" />\n'
        '    <meta name="robots" content="index,follow,max-image-preview:large" />\n'
        '    <meta property="og:locale" content="en_GB" />\n'
        '    <meta property="og:type" content="website" />\n'
        '    <meta property="og:site_name" content="MyFace Profile" />\n'
        '    <meta property="og:title" content="MyFace Profile — Your Work Is Your Face. Not Your CV." />\n'
        f'    <meta property="og:description" content="{DESC}" />\n'
        '    <meta property="og:url" content="https://myfaceprofile.aikova.co.uk/" />\n'
        '    <meta property="og:image" content="https://myfaceprofile.aikova.co.uk/myface-og.jpg" />\n'
        '    <meta name="twitter:card" content="summary_large_image" />\n'
        '    <meta name="twitter:title" content="MyFace Profile — Your Work Is Your Face. Not Your CV." />\n'
        f'    <meta name="twitter:description" content="{DESC}" />\n'
        '    <meta name="twitter:image" content="https://myfaceprofile.aikova.co.uk/myface-og.jpg" />\n'
        '    <link rel="alternate" type="text/plain" href="/llms.txt" title="llms.txt" />\n'
        '    <link rel="alternate" href="/myface-ai-readable.html" title="AI-readable HTML (Profile OS)" />\n'
        + EXCHANGE_LINK
    )
    if "<title>MyFace — Marketing</title>" in html:
        html = html.replace(
            "<title>MyFace — Marketing</title>",
            "<title>MyFace Profile — Your Work Is Your Face. Not Your CV.</title>\n" + head_bits,
            1,
        )
    elif "</head>" in html:
        html = html.replace("</head>", head_bits + "</head>", 1)

if "exchange-ai-readable.html" not in html and "</head>" in html:
    html = html.replace("</head>", EXCHANGE_LINK + "</head>", 1)

if "buyer-ai-readable.html" not in html and "</head>" in html:
    html = html.replace(
        "</head>",
        '    <link rel="alternate" href="/buyer-ai-readable.html" '
        'title="AI-readable HTML (Buyer + MICA-B)" />\n</head>',
        1,
    )

if "os04-ai-readable.html" not in html and "</head>" in html:
    html = html.replace(
        "</head>",
        '    <link rel="alternate" href="/os04-ai-readable.html" '
        'title="AI-readable HTML (OS 04 Task + Matching + Pipeline)" />\n</head>',
        1,
    )

if "os05-ai-readable.html" not in html and "</head>" in html:
    html = html.replace(
        "</head>",
        '    <link rel="alternate" href="/os05-ai-readable.html" '
        'title="AI-readable HTML (OS 05 Capture + Video Studio)" />\n</head>',
        1,
    )

if "os06-ai-readable.html" not in html and "</head>" in html:
    html = html.replace(
        "</head>",
        '    <link rel="alternate" href="/os06-ai-readable.html" '
        'title="AI-readable HTML (OS 06 QA + Validation)" />\n</head>',
        1,
    )

if "os07-ai-readable.html" not in html and "</head>" in html:
    html = html.replace(
        "</head>",
        '    <link rel="alternate" href="/os07-ai-readable.html" '
        'title="AI-readable HTML (OS 07 Packaging)" />\n</head>',
        1,
    )

if "os08-ai-readable.html" not in html and "</head>" in html:
    html = html.replace(
        "</head>",
        '    <link rel="alternate" href="/os08-ai-readable.html" '
        'title="AI-readable HTML (OS 08 Buyer Delivery)" />\n</head>',
        1,
    )

if "os09-ai-readable.html" not in html and "</head>" in html:
    html = html.replace(
        "</head>",
        '    <link rel="alternate" href="/os09-ai-readable.html" '
        'title="AI-readable HTML (OS 09 Payments)" />\n</head>',
        1,
    )

if "os10-ai-readable.html" not in html and "</head>" in html:
    html = html.replace(
        "</head>",
        '    <link rel="alternate" href="/os10-ai-readable.html" '
        'title="AI-readable HTML (OS 10 Legal Proof)" />\n</head>',
        1,
    )

if "uprm-ai-readable.html" not in html and "</head>" in html:
    html = html.replace(
        "</head>",
        '    <link rel="alternate" href="/uprm-ai-readable.html" '
        'title="AI-readable HTML (UPRM Tailored 10 OS)" />\n</head>',
        1,
    )

if re.search(r"<noscript\b", html, flags=re.I):
    html, n = re.subn(
        r"<noscript\b[^>]*>.*?</noscript>",
        NOSCRIPT.strip(),
        html,
        count=1,
        flags=re.I | re.S,
    )
    if n != 1 and "</body>" in html:
        html = html.replace("</body>", NOSCRIPT + "</body>", 1)
elif "</body>" in html:
    html = html.replace("</body>", NOSCRIPT + "</body>", 1)

index.write_text(html)
print("injected AI/OG head tags + noscript into", index)
