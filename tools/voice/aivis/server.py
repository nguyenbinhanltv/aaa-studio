"""Silent, project-local AivisSpeech auditions. Run over MCP stdio only."""
import array
import hashlib
import io
import json
import math
import re
import wave
from pathlib import Path
from uuid import uuid4

import httpx
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("aivis_local", log_level="WARNING")
ROOT = Path(__file__).resolve().parents[3] / "work" / "voice"
URL = "http://127.0.0.1:10101"


def request(method, path, **opts):
    try:
        with httpx.Client(base_url=URL, trust_env=False, timeout=60, follow_redirects=False) as client:
            response = client.request(method, path, **opts)
            response.raise_for_status()
            return response
    except httpx.TimeoutException:
        raise ValueError("AivisSpeech timed out. No retry was made.") from None
    except httpx.HTTPError as exc:
        raise ValueError(f"AivisSpeech unavailable ({type(exc).__name__}). Check the local editor.") from None


@mcp.tool()
def engine_status() -> dict:
    """Check local AivisSpeech Engine availability and version."""
    try:
        return {"online": True, "version": request("GET", "/version", timeout=3).json()}
    except ValueError as exc:
        return {"online": False, "reason": str(exc)}


@mcp.tool()
def list_voices() -> list[dict]:
    """Return installed Japanese speakers, models and style IDs."""
    models = request("GET", "/aivm_models").json()
    by_speaker = {}
    for item in models.values():
        model = item["manifest"]
        for speaker in model["speakers"]:
            by_speaker[speaker["uuid"]] = {
                "model_uuid": model["uuid"], "version": model["version"],
                "license": model["license"].splitlines()[0],
            }
    return [dict(name=s["name"], speaker_uuid=s["speaker_uuid"], styles=s["styles"],
                 **by_speaker[s["speaker_uuid"]]) for s in request("GET", "/speakers").json()]


def destination(*names):
    path = ROOT
    for name in names:
        if not re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,47}", name) or re.fullmatch(r"con|nul|prn|aux|com\d|lpt\d", name):
            raise ValueError("Invalid character, clip or line ID")
        path /= name
        if path.is_symlink() or path.is_junction() or not path.resolve().is_relative_to(ROOT.resolve()):
            raise ValueError("Invalid output directory")
    return path


def analyze(raw, start, end):
    try:
        with wave.open(io.BytesIO(raw), "rb") as wav:
            if wav.getsampwidth() != 2 or wav.getnchannels() != 1:
                raise ValueError("Expected mono PCM16")
            rate, frames = wav.getframerate(), wav.getnframes()
            samples = array.array("h", wav.readframes(frames))
    except (wave.Error, EOFError, OverflowError):
        raise ValueError("Invalid WAV") from None
    peak = max(map(abs, samples), default=0)
    if peak < 32 or len(samples) != frames or not rate:
        raise ValueError("Silent or incomplete WAV")
    threshold = max(32, peak * .01)
    first = next(i for i, x in enumerate(samples) if abs(x) >= threshold)
    last = len(samples) - next(i for i, x in enumerate(reversed(samples)) if abs(x) >= threshold)
    finish = start + (last-first) * 30 / rate
    return dict(rate=rate, samples=frames, duration=frames/rate, first_sample=first, end_sample=last,
                start_frame=start, end_frame_exclusive=finish, allowed_through=end,
                overrun=finish > end+1, peak_dbfs=20*math.log10(peak/32768))


@mcp.tool()
def render_take(character: str, clip: str, line: str, text: str, style_id: int,
                start_frame: int, end_frame: int, speed: float = 1.0,
                expression: float = 1.0, pitch: float = 0.0) -> dict:
    """Write a new silent audition WAV + JSON locally. Japanese text, inclusive 30 fps window.
    Use first_sample as the audio offset when aligning the take to start_frame.
    """
    folder = destination(character, clip, line)
    if not 0 < len(text.strip()) <= 160 or not 0 <= start_frame <= end_frame:
        raise ValueError("Invalid text or frame interval")
    if not (.65 <= speed <= 1.6 and 0 <= expression <= 2 and -.12 <= pitch <= .12):
        raise ValueError("Voice controls out of range")
    voice = next((dict(v, style=style) for v in list_voices()
                  for style in v["styles"] if style["id"] == style_id), None)
    if not voice:
        raise ValueError("Unknown style ID, call list_voices")
    voice.pop("styles")
    query = request("POST", "/audio_query", params={"speaker": style_id, "text": text}).json()
    query.update(speedScale=speed, intonationScale=expression, pitchScale=pitch,
                 outputStereo=False, prePhonemeLength=.04, postPhonemeLength=.08)
    raw = request("POST", "/synthesis", params={"speaker": style_id}, json=query).content
    metrics = analyze(raw, start_frame, end_frame)
    folder.mkdir(parents=True, exist_ok=True)
    stem = folder / f"{style_id}-{uuid4().hex[:12]}"
    report = dict(wav=str(stem.with_suffix(".wav")), metadata=str(stem.with_suffix(".json")),
                  sha256=hashlib.sha256(raw).hexdigest(), **metrics)
    with open(report["wav"], "xb") as f:
        f.write(raw)
    with open(report["metadata"], "x", encoding="utf-8") as f:
        json.dump(dict(**report, text=text, voice=voice, query=query, engine=engine_status(),
                       decision="pending"), f, ensure_ascii=False, indent=2)
    return report


if __name__ == "__main__":
    mcp.run(transport="stdio")
