"""Smaller copies of a model's pictures for its lower levels (pipelines/avatar/lod.mjs).

  blender -b --factory-startup --python pipelines/avatar/lod-images.py -- JOBS.json
  JOBS.json: [{"from": picture, "to": png, "max": longest side in px}, ...]
"""
import json
import sys

import bpy

with open(sys.argv[sys.argv.index('--') + 1], encoding='utf-8') as f:
    jobs = json.load(f)
for job in jobs:
    image = bpy.data.images.load(job['from'], check_existing=False)
    width, height = image.size
    if not width or not height:
        raise ValueError('Cannot read ' + job['from'])
    ratio = min(1, job['max'] / max(width, height))
    image.scale(max(1, round(width * ratio)), max(1, round(height * ratio)))
    image.filepath_raw = job['to']
    image.file_format = 'PNG'
    image.save()
    bpy.data.images.remove(image)
