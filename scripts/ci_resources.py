"""Local CI capacity shared by linked worktrees. Never cache a gate result."""
import fcntl
import json
import os
import sys
import time

CAPACITY = {'stack': 4, 'codeql': 1}


def budget_directory():
    from pathlib import Path
    import subprocess

    common = subprocess.check_output(
        ['git', 'rev-parse', '--path-format=absolute', '--git-common-dir'], text=True, timeout=10
    ).strip()
    directory = Path(common) / 'superpowers-ci-slots'
    directory.mkdir(mode=0o700, exist_ok=True)
    info = directory.lstat()
    if directory.is_symlink() or info.st_uid != os.getuid() or info.st_mode & 0o077:
        raise PermissionError('Private CI slot directory required')
    return directory


def record(section, data):
    destination = os.environ.get('SUPERPOWERS_EVIDENCE_DIR')
    if destination:
        # Every timed step exits through here. Keep this path independent of
        # the slot manager, subprocess machinery and temporary-file discovery.
        directory = os.path.join(destination, section)
        try:
            os.mkdir(directory)
        except FileExistsError:
            if not os.path.isdir(directory):
                raise
        path = os.path.join(directory, os.urandom(16).hex() + '.json')
        fd = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
        with os.fdopen(fd, 'w') as stream:
            json.dump(data, stream)


def remember_stack(slot, context, project):
    # Persist before Compose starts. Never unlink the inode protected by flock.
    slot.seek(0)
    slot.truncate()
    json.dump([context, project], slot)
    slot.flush()


def stack_blocker(slot):
    import subprocess

    # Even SIGKILL releases flock, not necessarily the Docker resources.
    slot.seek(0)
    marker = slot.read()
    if not marker:
        return None
    try:
        context, project = json.loads(marker)
        remaining = subprocess.check_output(
            ['docker', '--context', context, 'ps', '-aq', '--filter',
             'label=com.docker.compose.project=' + project],
            timeout=10, stderr=subprocess.DEVNULL)
    except (OSError, ValueError, TypeError, subprocess.SubprocessError):
        return 'inspection-unavailable'
    if remaining.strip():
        return 'containers-remain'
    slot.truncate(0)
    return None


def acquire(directory, resource, step, timeout=3600, *, cancelled=None):
    """Return a locked file. Keep its descriptor open through worker cleanup."""
    started = time.monotonic()
    waiting = False
    reported = set()
    while True:
        for index in range(CAPACITY[resource]):
            if cancelled and cancelled():
                return None
            slot = (directory / f'{resource}-{index}').open('a+')
            try:
                fcntl.flock(slot, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                slot.close()
                continue
            except BaseException:
                slot.close()
                raise
            try:
                if resource == 'stack' and (reason := stack_blocker(slot)):
                    slot.close()
                    if (index, reason) not in reported:
                        reported.add((index, reason))
                        print(f'Stack slot {index}: {reason}', flush=True)
                    continue
                record('reservations', {'resource': resource, 'step': step, 'slot': index,
                                        'queue_seconds': time.monotonic() - started, 'status': 'acquired'})
                return slot
            except BaseException:
                slot.close()
                raise
        if not waiting:
            print('Waiting for shared CI capacity: ' + resource, flush=True)
            waiting = True
        elapsed = time.monotonic() - started
        if elapsed >= timeout:
            record('reservations', {'resource': resource, 'step': step,
                                    'queue_seconds': elapsed, 'status': 'timeout'})
            raise TimeoutError('Shared CI capacity unavailable: ' + resource)
        time.sleep(min(0.25, timeout - elapsed))


if __name__ == '__main__':
    # Workers register their actual Compose identity via the inherited lock,
    # never via an environment-provided pathname or a caller-selected project.
    fd = int(os.environ['SP_STACK_FD'])
    directory = budget_directory()
    if not any(os.path.samestat(os.fstat(fd), path.stat())
               for path in directory.glob('stack-[0-3]') if not path.is_symlink()):
        raise ValueError('Expected an inherited stack slot')
    with os.fdopen(fd, 'a+') as slot:
        fcntl.flock(slot, fcntl.LOCK_EX | fcntl.LOCK_NB)
        remember_stack(slot, *sys.argv[1:])
