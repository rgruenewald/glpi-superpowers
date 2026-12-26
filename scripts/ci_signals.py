"""Keep a newly spawned CI process group reachable by scheduler cleanup."""
from contextlib import contextmanager


class LaunchGuard:
    def __init__(self, interrupt):
        self.interrupt = interrupt
        self.launching = False
        self.pending = None

    def __call__(self, signum, frame):
        if not self.launching:
            self.interrupt(signum)
        elif self.pending is None:
            self.pending = signum

    @contextmanager
    def registering(self):
        # Do not mask signals at OS level: workers would inherit the mask.
        self.launching = True
        try:
            yield
        finally:
            self.launching = False
        if self.pending is not None:
            self.interrupt(self.pending)
