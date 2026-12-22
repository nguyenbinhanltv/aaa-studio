"""Render Katana dialogue via the project-local stdio MCP bridge, never a speaker."""
import asyncio
import json
import sys
from pathlib import Path
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

HERE = Path(__file__).resolve().parent
name=sys.argv[1]
OUT = HERE.parents[3] / 'work/hiyuki-twin' /name
LINES = [
    ('read','見切った。','Đã nhìn thấu.',4,55,1.08),
    ('end','終わりね。','Kết thúc rồi.',326,393,1.01),
] if name=='unity' else [
    ('wind','風よ、集え。','Gió ơi, hội tụ.',72,157,1.04),
    ('break','砕け。','Vỡ đi.',404,457,1.04),
    ('sleep','静かに眠れ。','Hãy yên nghỉ.',768,857,1.06),
]
async def main():
    bridge = HERE.parents[3] / 'pipelines/voice/aivis/server.py'
    config = StdioServerParameters(command=sys.executable, args=[str(bridge)])
    async with stdio_client(config) as streams, ClientSession(*streams) as client:
        await client.initialize()
        await client.list_tools()

        async def call(name, **args):
            r = await client.call_tool(name, args)
            if r.isError:
                raise RuntimeError(r.content[0].text)
            return r.structuredContent or json.loads(r.content[0].text)

        status = await call('engine_status')
        if not status['online']:
            raise RuntimeError(status)
        voices = (await call('list_voices'))['result']
        voice = next(v for v in voices if v['speaker_uuid']=='5680ac39-43c9-487a-bc3e-018c0d29cc38')
        style = next(s for s in voice['styles'] if s['name']=='ノーマル' and s['type']=='talk')
        manifest = dict(engine=status, speaker=voice['name'], model=voice['model_uuid'],
                        version=voice['version'], style=style, fps=60, takes=[])
        print(manifest)
        OUT.mkdir(parents=True,exist_ok=True)
        for key, text, vi, start, end, speed in LINES:
            # The shared render_take tool accepts inclusive ranges in 30 Hz units.
            r = await call('render_take', character='hiyuki', clip='katana_'+name, line=key,
                           text=text, style_id=style['id'], start_frame=start//2,
                           end_frame=end//2, speed=speed, expression=1.0)
            print(key, r['duration'], r['overrun'], r['peak_dbfs'])
            manifest['takes'].append(dict(line=key, text=text, vi=vi, frame=start,
                                           through=end, source=r))
        (OUT/'voice.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2),encoding='utf8')

if __name__=='__main__':
    asyncio.run(main())
