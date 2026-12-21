"""Exercise the actual stdio bridge. Add --render for two local frozen-blade takes."""
import asyncio
import json
import sys
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


async def main():
    server = StdioServerParameters(command=sys.executable, args=[str(Path(__file__).with_name("server.py"))])
    async with stdio_client(server) as (reader, writer), ClientSession(reader, writer) as session:
        await session.initialize()
        tools = {item.name for item in (await session.list_tools()).tools}
        assert tools == {"engine_status", "list_voices", "render_take"}
        async def call(name, args=None, error=False):
            res = await session.call_tool(name, args or {})
            if bool(res.isError) != error:
                raise RuntimeError(res.content[0].text)
            return res.structuredContent or (None if error else json.loads(res.content[0].text))
        print(await call("engine_status"))
        voices = (await call("list_voices"))["result"]
        print([(v["name"], len(v["styles"])) for v in voices])
        args = dict(character="hiyuki", clip="ue_katana_iai", line="freeze", text="凍れ。",
                    start_frame=128, end_frame=154, style_id=888753763)
        for changes in [dict(character="../"), dict(text=""), dict(style_id=-1)]:
            await call("render_take", args | changes, error=True)
        if "--render" in sys.argv:
            for style in [888753763, 1878365376]:
                take = await call("render_take", args | dict(style_id=style))
                print(json.dumps(take, ensure_ascii=False))


if __name__ == "__main__":
    asyncio.run(main())
