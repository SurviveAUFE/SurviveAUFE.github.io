import sys
from pathlib import Path
from PIL import Image

source,target=map(Path,sys.argv[1:])
with Image.open(source) as image:
    rgb=image.convert("RGB")
    rgb.info.clear()
    for quality in range(84,39,-2):
        rgb.save(target,quality=quality,method=6)
        if target.stat().st_size<=240000: break
    else: raise ValueError("Poster exceeds budget")
