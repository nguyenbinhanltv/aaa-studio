"""Re-encode WebP or JPEG images as 8-bit PNG without changing their pixels.

Called by pipelines/avatar/image-png.mjs when a registration command receives an image whose bytes
are not PNG (Tripo Studio saves WebP files named image.png):

  blender -b --factory-startup --python pipelines/avatar/image-to-png.py -- IN OUT [IN OUT ...]

Size, pixels and background stay as they are; nothing is cropped, resized or recolored.
"""
import json
import os
import sys

import bpy

PNG_MAGIC = b'\x89PNG\r\n\x1a\n'


def convert(source, target):
    image = bpy.data.images.load(os.path.abspath(source), check_existing=False)
    try:
        image.colorspace_settings.name = 'Non-Color'
        width, height = image.size
        if not width or not height or not len(image.pixels):
            raise ValueError('画像を読み込めません: ' + source)
        image.filepath_raw = os.path.abspath(target)
        image.file_format = 'PNG'
        image.save()
        depth = image.depth
    finally:
        bpy.data.images.remove(image)
    with open(target, 'rb') as handle:
        if handle.read(8) != PNG_MAGIC:
            raise RuntimeError('PNG を書き出せませんでした: ' + target)
    return dict(width=width, height=height, alpha=depth in (32, 64))


def main(argv):
    args = argv[argv.index('--') + 1:] if '--' in argv else []
    if not args or len(args) % 2:
        raise SystemExit('Usage: blender -b --factory-startup --python pipelines/avatar/image-to-png.py -- IN OUT [IN OUT ...]')
    results = [convert(args[i], args[i + 1]) for i in range(0, len(args), 2)]
    print('IMAGE_TO_PNG ' + json.dumps(results))


if __name__ == '__main__':
    main(sys.argv)
