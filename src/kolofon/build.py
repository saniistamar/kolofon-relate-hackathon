"""build = readings + native rows + projection."""

from . import project


def main(argv=None) -> int:
    return project.main(argv)
