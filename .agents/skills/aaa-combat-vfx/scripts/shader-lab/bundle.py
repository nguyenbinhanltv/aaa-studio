"""Extract just the requested GLSL dependency closure from a trusted local checkout."""
import argparse
import importlib.util
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile

REVISION = "6b5b79a60355a65126fede68501b22306bfc43be"
GROUPS = {
    "trail": ["sdQuadraticBezier", "gradientNoise"],
    "crystal": ["voronoiBorder", "gradientNoiseD"],
    "dissolve": ["warpedFbm", "gradientNoise"],
    "vortex": ["curlNoise", "volumeStep"],
    "impact": ["gradientNoise", "hash12"]
}


def load(root):
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=root, text=True).strip()
    if git("rev-parse", "HEAD") != REVISION or git("status", "--porcelain"):
        raise ValueError("Expected a clean shader-skills checkout at " + REVISION)
    skill = root / "skills/shader-art-coding"
    spec = importlib.util.spec_from_file_location("glsl_tools", skill / "scripts/glsl_tools.py")
    tools = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = tools
    spec.loader.exec_module(tools)
    lib = tools.Library()
    names = {i.name for i in lib.items if i.kind == "fn"}
    if len(names) != 275 or len(lib.modules) != 25:
        raise ValueError("Incomplete shader library")
    return lib, names, (root / "LICENSE").read_text(encoding="utf8")


def extract(lib, names, license_text, requests):
    missing = set(requests) - names
    if not requests or missing:
        raise ValueError("Expected known GLSL functions. Unknown " + str(sorted(missing)))
    # Give the upstream parser a synthetic caller. Overload selection is deliberately
    # left to the compiler. Only the dependencies, never this caller, are emitted.
    caller = "void fxProbe() {\n" + "".join(f"{fn}();\n" for fn in requests) + "}"
    source, deps = lib.bundle(caller, keep_docs=False)
    defined = {item.name for item in deps}
    if not set(requests) <= defined:
        raise ValueError("Incomplete dependency closure")
    if any(x.kind == "proto" and x.name == "map" for x in deps):
        raise ValueError("Requires an authored scene map. Use the upstream scene workflow.")
    # These identifiers can be defined by common Three.js shader chunks.
    for name in ["PI", "TAU", "saturate"]:
        source = re.sub(r"\b" + name + r"\b", "lab_" + name, source)
    return "/* shader-skills " + REVISION + "\n" + license_text + "*/\n" + source + "\n"


def compile_helpers(root, groups):
    # Only helper definitions belong here. Full material programs need Three.js.
    cli = root / "skills/shader-art-coding/scripts/glsl_tools.py"
    with tempfile.TemporaryDirectory(prefix="glsl-lab-") as folder:
        files = []
        for name, text in groups.items():
            path = Path(folder) / (name + ".glsl")
            path.write_text(text, encoding="utf8")
            files.append(str(path))
        subprocess.run([sys.executable, "-I", "-B", str(cli), "check", "--defs",
                        "--standalone", "--require-compiler", *files], check=True, stdout=sys.stderr)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("functions", nargs="*")
    parser.add_argument("--check", action="store_true", help="require glslangValidator on PATH")
    args = parser.parse_args()
    lib, names, license_text = load(args.source.resolve())
    if args.functions:
        source = extract(lib, names, license_text, args.functions)
        if args.check:
            compile_helpers(args.source.resolve(), {"selected": source})
        print(source)
        return
    modules = {m: sorted({i.name for i in lib.items if i.module == m and i.kind == "fn"})
               for m in lib.modules}
    shaders = {key: extract(lib, names, license_text, group) for key, group in GROUPS.items()}
    if args.check:
        compile_helpers(args.source.resolve(), shaders)
    print(json.dumps(dict(revision=REVISION, modules=modules, functions=len(names), shaders=shaders)))


if __name__ == "__main__":
    main()
