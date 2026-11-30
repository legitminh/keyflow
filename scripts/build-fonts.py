#!/usr/bin/env python3
"""Rebuild the bundled Noto Sans Mono files in src/lib/fonts from the upstream variable font.

Requires fonttools and brotli (`pip install fonttools brotli`). Usage:
    python3 scripts/build-fonts.py path/to/NotoSansMono[wdth,wght].ttf
The upstream file is at github.com/google/fonts, ofl/notosansmono. Width is pinned to 100;
weight stays variable. Every OpenType layout feature is kept (Keyflow turns on `zero`).
Subsets and unicode ranges follow src/lib/fonts/noto-sans-mono.css.
"""
import os, re, subprocess, sys, tempfile

fonts = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'lib', 'fonts')
source = sys.argv[1]
css = open(os.path.join(fonts, 'noto-sans-mono.css')).read()
with tempfile.TemporaryDirectory() as work:
    instance = os.path.join(work, 'wght.ttf')
    subprocess.run([sys.executable, '-m', 'fontTools.varLib.instancer', source, 'wdth=100', '-o', instance], check=True)
    for name, ranges in re.findall(r"url\(\./([^)]+\.woff2)\)[^}]*unicode-range: ([^;]+);", css):
        subprocess.run([sys.executable, '-m', 'fontTools.subset', instance, '--unicodes=' + ranges.replace('U+', ''),
                        '--layout-features=*', '--name-IDs=*', '--notdef-outline', '--flavor=woff2',
                        '--output-file=' + os.path.join(fonts, name)], check=True)
        print(name)
