#!/usr/bin/env python3
"""Generate static store links from the app landing pages; use --check in validation."""

import argparse
import html
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
APPS = {
    "diary": "秒速日記",
    "kinenka": "キネンカ",
    "mio": "MIO",
    "nihon-tabinikki": "日本旅日記",
    "taiju-log": "きょうの体重",
    "tile-hugs": "Tile Hugs",
    "yorunabi": "夜会計ナビ",
}
# Remove this entry once the Japanese App Store listing opens publicly.
UNAVAILABLE = {"tile-hugs": {"ios"}}
HOSTS = {"apps.apple.com": "ios", "play.google.com": "android"}
LABELS = {"ios": "App Store", "android": "Google Play"}


class Landing(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stores = {}
        self.description = ""

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "meta" and values.get("name") == "description":
            self.description = values.get("content", "")
        if tag != "a":
            return
        href = values.get("href") or ""
        url = urlparse(href)
        platform = HOSTS.get(url.netloc)
        if url.scheme == "https" and platform:
            if platform in self.stores and self.stores[platform] != href:
                raise ValueError(f"Multiple different links for {platform}: {href}")
            self.stores[platform] = href


def render(slug, name, landing):
    disabled = UNAVAILABLE.get(slug, set())
    stores = "\n".join(
        f'      <li><a data-store="{platform}" href="{html.escape(href, quote=True)}">{LABELS[platform]}</a></li>'
        for platform, href in sorted(landing.stores.items(), reverse=True)
        if platform not in disabled
    )
    name = html.escape(name)
    description = html.escape(landing.description or f"{name}のアプリ紹介とダウンロード先。")
    return f"""<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, follow">
  <meta name="description" content="{description}">
  <link rel="canonical" href="https://misoclub.pro/apps/{slug}/">
  <title>{name}のダウンロード | misoclub</title>
  <script defer src="../../../js/store-redirect.js"></script>
  <style>
    body {{ margin: 0; color: #242425; background: #f7f6f4; font-family: system-ui, sans-serif; }}
    main {{ box-sizing: border-box; max-width: 36rem; margin: 8vh auto; padding: 1.5rem; }}
    h1 {{ font-size: 1.8rem; }}
    p {{ line-height: 1.6; }}
    ul {{ display: flex; flex-wrap: wrap; gap: .75rem; padding: 0; list-style: none; }}
    li a {{ display: inline-block; padding: .75rem 1rem; border-radius: .65rem; background: #272729; color: white; }}
  </style>
</head>
<body>
  <main>
    <h1>{name}</h1>
    <p>{description}</p>
    <p>ストアが自動で開かない場合は、下のリンクをご利用ください。</p>
    <ul>
{stores}
    </ul>
    <p><a data-details href="../">{name}の紹介ページへ</a></p>
  </main>
</body>
</html>
"""


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--check", action="store_true")
    args = cli.parse_args()
    stale = []
    for slug, name in APPS.items():
        directory = ROOT / "apps" / slug
        landing = Landing()
        landing.feed((directory / "index.html").read_text(encoding="utf-8"))
        if set(landing.stores) != set(LABELS):
            raise SystemExit(f"{slug}: expected both store links in the landing page")
        path = directory / "store" / "index.html"
        content = render(slug, name, landing)
        if args.check:
            if not path.is_file() or path.read_text(encoding="utf-8") != content:
                stale.append(str(path.relative_to(ROOT)))
        else:
            path.parent.mkdir(exist_ok=True)
            path.write_text(content, encoding="utf-8")
    if stale:
        raise SystemExit("Run python3 tools/gen-store-links.py to update: " + ", ".join(stale))
    print(f"Store links: {len(APPS)} app pages")


if __name__ == "__main__":
    main()
