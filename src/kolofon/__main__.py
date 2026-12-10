"""The command line: build, check, query, read, schema.

    python -m kolofon build    # readings + native rows + projection
    python -m kolofon check    # one line per law
    python -m kolofon query -- queries/Q01-citations.cypher
    python -m kolofon read     # needs OPENROUTER_API_KEY
    python -m kolofon schema   # print the schema hash
"""

import sys


def main(argv=None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__.strip())
        return 0
    cmd, rest = argv[0], argv[1:]
    if cmd == "schema":
        from .schema import main as m
    elif cmd == "read":
        from .read import main as m
    elif cmd == "readings":
        from .readings import main as m
    elif cmd == "native":
        from .native import main as m
    elif cmd == "project":
        from .project import main as m
    elif cmd == "digest":
        from .project import digest as m
    elif cmd == "build":
        from .build import main as m
    elif cmd == "check":
        from .check import main as m
    elif cmd == "query":
        from .query import main as m
    else:
        print(f"kolofon: no such command {cmd!r}; try --help",
              file=sys.stderr)
        return 2
    return m(rest)


if __name__ == "__main__":
    sys.exit(main())
