"""Local stdio transport for Igneos Systems MCP."""
import sys

from .bridge import run


def main():
    if len(sys.argv) > 1:
        from .cli import main as diagnostics
        raise SystemExit(diagnostics(sys.argv[1:]))
    run()
