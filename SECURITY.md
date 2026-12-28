# Security Policy & Execution Isolation Guarantees

## Honest Threat Model
`code23d` executes generated JavaScript (`.mjs`/`.js`) via Node.js and Python (`.py`) scripts to build 3D geometry. Treating generated or third-party scripts as untrusted code requires **honest, layered isolation**.

## What `code23d` Enforces by Default (Defense-in-Depth Only)
1. **Static Pre-Flight Audit (`scripts/toolkit/security.py`)**:
   - Inspects Python ASTs for dangerous imports (`subprocess`, `socket`, `http`, `urllib`, `requests`, `ctypes`, `shutil`, etc.) and calls (`eval`, `exec`, `__import__`, `os.system`).
   - Inspects JavaScript sources for Node system/network module imports (`child_process`, `fs`, `net`, `http`, `https`, `worker_threads`, `vm`, `os`), `eval`/`Function`, `process.env`/`exit`, and `fetch`/`WebSocket`.
2. **Process Timeout**: `scripts/generate.py` enforces a configurable subprocess timeout (`--timeout`, default 120s).
3. **Local-Only Viewer Serving**: `scripts/render.py` binds its ephemeral HTTP server strictly to loopback `127.0.0.1` and shuts it down immediately after screenshot capture.

## Explicit Limitations (Not an OS Sandbox)
- **AST and regex filtering are NOT secure sandboxes.** Obfuscated JavaScript, prototype manipulation, dynamic imports, or Python introspection can bypass static checks.
- **Node.js `vm` contexts and Python `exec` globals are NOT secure sandboxes** for hostile code.

## Recommended Isolation for Untrusted Code
When running `code23d` on untrusted prompts or multi-tenant CI environments, wrap execution inside an OS-level boundary:
- **Container isolation**: Run inside Docker/Podman with `--network=none`, `--read-only`, `--tmpfs /tmp:size=256m`, `--cpus=2`, `--memory=2g`, `--pids-limit=128`, and a non-root user (`--user 1000:1000`), mounting only the single job `output/` directory read-write.
- **Node.js Permission Model (Node 20+)**: When running on trusted hosts with extra restriction, pass `--experimental-permission --allow-fs-read=<repo> --allow-fs-write=<output_dir>`.
- **Browser Rendering Isolation**: Run Playwright inside the same container with `--no-sandbox` disabled where kernel user namespaces allow, and block external network requests in Playwright page routes.

## Reporting Vulnerabilities
Please report security issues privately to the repository maintainers with reproduction steps and affected versions.
