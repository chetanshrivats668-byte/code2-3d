"""Pre-flight static security audit for generated Python and JavaScript 3D scripts.

HONEST SECURITY NOTICE:
Static AST / pattern filtering is a defense-in-depth pre-flight guardrail only.
It is NOT a security sandbox and can be bypassed by obfuscated or dynamic code.
For untrusted code execution, run code23d inside an OS-level isolation boundary
(Docker container with --network=none, read-only rootfs, CPU/RAM/PID limits,
or a restricted VM) and enforce process timeouts.
"""

from __future__ import annotations

import ast
import re
from pathlib import Path
from typing import Dict, List, Set

BLOCKED_PY_MODULES: Set[str] = {
    "subprocess",
    "socket",
    "http",
    "urllib",
    "requests",
    "httpx",
    "ftplib",
    "smtplib",
    "telnetlib",
    "ctypes",
    "multiprocessing",
    "shutil",
    "webbrowser",
    "pty",
    "fcntl",
    "winreg",
}

BLOCKED_PY_CALLS: Set[str] = {"eval", "exec", "compile", "__import__", "system", "popen"}

BLOCKED_JS_PATTERNS = [
    (re.compile(r"""(?:from\s+['"]|require\s*\(\s*['"])(?:node:)?(child_process|fs|net|dgram|http|https|http2|tls|dns|cluster|worker_threads|vm|os)['"]"""),
     "Blocked Node.js system/network module import"),
    (re.compile(r"\b(?:eval|Function)\s*\("), "Blocked dynamic JS code execution (eval/Function)"),
    (re.compile(r"\bprocess\.(?:env|exit|kill|dlopen|binding)\b"), "Blocked process control or environment access"),
    (re.compile(r"\b(?:fetch|XMLHttpRequest|WebSocket)\s*\("), "Blocked network API call"),
]


def audit_python_source(source: str, filename: str = "<string>") -> Dict[str, object]:
    findings: List[Dict[str, object]] = []
    try:
        tree = ast.parse(source, filename=filename)
    except SyntaxError as exc:
        return {
            "passed": False,
            "language": "python",
            "sandbox_guarantee": "static_preflight_only_not_os_sandbox",
            "findings": [{"severity": "error", "line": exc.lineno or 0, "message": f"SyntaxError: {exc.msg}"}],
        }

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                root = alias.name.split(".")[0]
                if root in BLOCKED_PY_MODULES:
                    findings.append({"severity": "error", "line": node.lineno, "message": f"Blocked import: '{alias.name}'"})
        elif isinstance(node, ast.ImportFrom) and node.module:
            root = node.module.split(".")[0]
            if root in BLOCKED_PY_MODULES:
                findings.append({"severity": "error", "line": node.lineno, "message": f"Blocked import from: '{node.module}'"})
        elif isinstance(node, ast.Call):
            if isinstance(node.func, ast.Name) and node.func.id in BLOCKED_PY_CALLS:
                findings.append({"severity": "error", "line": node.lineno, "message": f"Blocked builtin call: '{node.func.id}()'"})
            elif isinstance(node.func, ast.Attribute) and node.func.attr in {"system", "popen", "remove", "unlink", "rmdir"}:
                findings.append({"severity": "error", "line": node.lineno, "message": f"Blocked OS call: '.{node.func.attr}()'"})

    return {
        "passed": not any(f["severity"] == "error" for f in findings),
        "language": "python",
        "sandbox_guarantee": "static_preflight_only_not_os_sandbox",
        "findings": findings,
    }


def audit_javascript_source(source: str, filename: str = "<string>") -> Dict[str, object]:
    findings: List[Dict[str, object]] = []
    lines = source.splitlines()
    for idx, line in enumerate(lines, start=1):
        stripped = line.strip()
        if stripped.startswith("//"):
            continue
        for regex, msg in BLOCKED_JS_PATTERNS:
            if regex.search(line):
                findings.append({"severity": "error", "line": idx, "message": f"{msg}: {stripped[:80]}"})
    return {
        "passed": not any(f["severity"] == "error" for f in findings),
        "language": "javascript",
        "sandbox_guarantee": "static_preflight_only_not_os_sandbox",
        "findings": findings,
    }


def audit_source_code(source: str, filename: str = "<string>") -> Dict[str, object]:
    """Dispatch static audit by file extension (defaults to Python for backward compatibility)."""
    lower = filename.lower()
    if lower.endswith((".js", ".mjs", ".cjs")):
        return audit_javascript_source(source, filename=filename)
    return audit_python_source(source, filename=filename)


def audit_file(path: Path) -> Dict[str, object]:
    source = path.read_text(encoding="utf-8")
    return audit_source_code(source, filename=str(path))
