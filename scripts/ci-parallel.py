#!/usr/bin/env python3
"""Join independent workers within one CI phase, failing closed."""
import os
from pathlib import Path
import signal
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from ci_signals import LaunchGuard

GATES = ('security', 'php-matrix', 'integration')

GROUPS = {
    'gates': GATES,
    'php-runtime': ('php-matrix', 'integration'),
    'catalogs': ('php-matrix', 'integration'),
    'php-tests': ('php-matrix',),
    'quick': ('security', 'php-matrix'),
    'contracts': ('release-contracts', 'ui-contracts', 'offline-contracts'),
    'dependencies': ('composer', 'npm'),
}
GROUPS['full'] = GATES + GROUPS['contracts']

def run_gates(jobs, environment, command=None, gates=GATES):
    if jobs not in (1, 3):
        raise ValueError('SUPERPOWERS_GATE_JOBS must be 1 or 3')
    command = command or ['bash', 'scripts/ci', '_worker']
    running = []
    results = []
    previous = {}

    @LaunchGuard
    def interrupted(signum):
        raise SystemExit(128 + signum)
    try:
        for sig in (signal.SIGINT, signal.SIGTERM):
            previous[sig] = signal.signal(sig, interrupted)

        def join_one():
            # Even after the last launch, don't hide a failed contract behind
            # integration. Wait for any exit, leaving reaping to Popen so its
            # return code and process-group cleanup remain authoritative.
            if len(running) == 1:
                running[0][1].wait()
            elif hasattr(os, 'waitid') and hasattr(os, 'WNOWAIT'):
                os.waitid(os.P_ALL, 0, os.WEXITED | os.WNOWAIT)
            while True:
                for entry in running:
                    gate, process, stream = entry
                    result = process.poll()
                    if result is not None:
                        results.append(result)
                        detail = f' (see {stream.name})' if result and stream else ''
                        print(f'CI gate {gate}: exit {result}{detail}', flush=True)
                        if stream:
                            stream.close()
                        running.remove(entry)
                        return
                time.sleep(0.05)

        for gate in gates:
            if len(running) == jobs:
                join_one()
            stream = None
            if environment.get('SUPERPOWERS_EVIDENCE_DIR'):
                stream = (Path(environment['SUPERPOWERS_EVIDENCE_DIR']) / ('gate-' + gate + '.log')).open('w')
            print('Starting CI gate ' + gate, flush=True)
            try:
                with interrupted.registering():
                    process = subprocess.Popen([*command, gate], cwd=ROOT, env=environment,
                                               stdout=stream, stderr=subprocess.STDOUT, start_new_session=True)
                    running.append((gate, process, stream))
            except BaseException:
                if stream:
                    stream.close()
                raise
        while running:
            join_one()
        return 1 if any(results) else 0
    finally:
        for gate, process, stream in running:
            if process.poll() is None:
                try:
                    os.killpg(process.pid, signal.SIGTERM)
                except ProcessLookupError:
                    pass
        for gate, process, stream in running:
            try:
                process.wait(timeout=60)
            except subprocess.TimeoutExpired:
                try:
                    os.killpg(process.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
                process.wait()
            if stream:
                stream.close()
        for sig, handler in previous.items():
            signal.signal(sig, handler)

def main():
    group = sys.argv[1] if len(sys.argv) > 1 else 'gates'
    return run_gates(int(os.environ.get('SUPERPOWERS_GATE_JOBS', '3')), dict(os.environ), gates=GROUPS[group])

if __name__ == '__main__':
    try:
        sys.exit(main())
    except ValueError as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
