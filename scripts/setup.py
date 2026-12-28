#!/usr/bin/env python3
"""Setup and cross-agent installer for code23d (Blender-free by default)."""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent

AGENT_TARGETS = {
    "claude-code": (".claude/skills/code23d", Path.home() / ".claude" / "skills" / "code23d"),
    "antigravity": (".agents/skills/code23d", Path.home() / ".gemini" / "config" / "skills" / "code23d"),
    "codex": (".agents/skills/code23d", Path.home() / ".agents" / "skills" / "code23d"),
    "gemini-cli": (".gemini/skills/code23d", Path.home() / ".gemini" / "skills" / "code23d"),
    "cline": (".cline/skills/code23d", Path.home() / ".cline" / "skills" / "code23d"),
    "cursor": (".cursor/skills/code23d", Path.home() / ".agents" / "skills" / "code23d"),
}


def install_dependencies(install_python: bool = True, install_node: bool = True) -> None:
    if install_node:
        npm_bin = shutil.which("npm")
        if npm_bin:
            print("Installing Node.js dependencies (three)...")
            subprocess.run([npm_bin, "install"], cwd=str(REPO_ROOT), check=True)
        else:
            print("Warning: npm not found. Install Node.js 18+ to enable the Three.js engine.")
    if install_python:
        req = REPO_ROOT / "requirements.txt"
        if req.exists():
            print("Installing lightweight Python dependencies (numpy, Pillow, playwright)...")
            subprocess.run([sys.executable, "-m", "pip", "install", "-r", str(req)], check=True)


def install_skill(agent: str, scope: str, project_root: Path) -> Path:
    rel_proj, global_dir = AGENT_TARGETS[agent]
    target = (project_root / rel_proj) if scope == "project" else global_dir
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists() or target.is_symlink():
        if target.is_symlink() or target.is_file():
            target.unlink()
        else:
            shutil.rmtree(target)
    shutil.copytree(
        REPO_ROOT,
        target,
        ignore=shutil.ignore_patterns(".git", "__pycache__", "*.pyc", ".venv"),
    )
    return target


def main() -> int:
    parser = argparse.ArgumentParser(description="Initialize code23d dependencies and install into coding agents.")
    parser.add_argument("--install-deps", action="store_true", help="Run npm install and pip install -r requirements.txt")
    parser.add_argument("--agent", choices=sorted(AGENT_TARGETS.keys()), default=None, help="Install skill for an agent")
    parser.add_argument("--scope", choices=["project", "global"], default="project")
    parser.add_argument("--project-root", type=Path, default=Path.cwd())
    args = parser.parse_args()

    if args.install_deps:
        install_dependencies()
    if args.agent:
        dest = install_skill(args.agent, args.scope, args.project_root)
        print(f"Installed code23d skill for {args.agent} ({args.scope}) at: {dest}")
    if not args.install_deps and not args.agent:
        print("Run with --install-deps and/or --agent <claude-code|antigravity|codex|gemini-cli|cline|cursor>.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
