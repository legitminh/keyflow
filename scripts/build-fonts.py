#!/usr/bin/env python3
"""Rebuild a bundled font's files in src/lib/fonts from its upstream variable font.

Requires fonttools and brotli (`pip install fonttools brotli`). Usage:
    python3 scripts/build-fonts.py noto-sans-mono path/to/NotoSansMono[wdth,wght].ttf
    python3 scripts/build-fonts.py playpen-sans path/to/PlaypenSans[wght].ttf
The upstream files are at github.com/google/fonts, ofl/notosansmono and ofl/playpensans. A width
axis is pinned to 100; weight stays variable. Every OpenType layout feature is kept (Keyflow turns
on `zero` for Noto Sans Mono). Subsets and unicode ranges follow src/lib/fonts/<name>.css.
"""
import os, re, shutil, subprocess, sys, tempfile
from fontTools.ttLib import TTFont

fonts = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'lib', 'fonts')
name, source = sys.argv[1], sys.argv[2]
css = open(os.path.join(fonts, name + '.css')).read()
with tempfile.TemporaryDirectory() as work:
    instance = os.path.join(work, 'wght.ttf')
    if any(axis.axisTag == 'wdth' for axis in TTFont(source)['fvar'].axes):
        subprocess.run([sys.executable, '-m', 'fontTools.varLib.instancer', source, 'wdth=100', '-o', instance], check=True)
    else:
        shutil.copy(source, instance)
    for file, ranges in re.findall(r"url\(\./([^)]+\.woff2)\)[^}]*unicode-range: ([^;]+);", css):
        subprocess.run([sys.executable, '-m', 'fontTools.subset', instance, '--unicodes=' + ranges.replace('U+', ''),
                        '--layout-features=*', '--name-IDs=*', '--notdef-outline', '--flavor=woff2',
                        '--output-file=' + os.path.join(fonts, file)], check=True)
        print(file)
