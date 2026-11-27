---
name: Flask + uv venv setup
description: How to install Python packages and run Flask in this Replit NixOS environment
---

`pip install` is blocked by PEP 668 and the Nix store is immutable. `pip install --break-system-packages` fails with EACCES.

**Rule:** Always use `uv` to create and populate a virtual environment:
```bash
uv venv .venv
uv pip install --python .venv/bin/python3 flask requests <other-packages>
```

**How to apply:** Set the workflow command to `.venv/bin/python app.py` (not `python app.py`). The `installLanguagePackages` CodeExecution callback also fails in this environment.

**Why:** The Python runtime comes from NixOS (`python-base-3.13` module). Its site-packages in `/nix/store` are read-only. `uv` installs into a local `.venv` that is writable.
