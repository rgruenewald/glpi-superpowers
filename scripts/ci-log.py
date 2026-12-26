"""Duplicate a CI byte stream without platform-specific tee/splice operations."""
from contextlib import suppress
import sys


def main():
    failed = False
    outputs = [sys.stdout.buffer]
    try:
        outputs.append(open(sys.argv[1], 'wb'))
    except OSError:
        failed = True
    # Drain even after a destination fails so a broken log cannot kill a gate
    # mid-cleanup. The parent waits for this process before recording success.
    while chunk := sys.stdin.buffer.read1(65536):
        for stream in outputs.copy():
            try:
                stream.write(chunk)
                stream.flush()
            except OSError:
                failed = True
                outputs.remove(stream)
                with suppress(OSError):
                    stream.close()
    for stream in outputs:
        stream.close()
    return int(failed)


if __name__ == '__main__':
    sys.exit(main())
