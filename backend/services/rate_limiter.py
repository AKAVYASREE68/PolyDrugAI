"""Thread-safe sliding-window in-memory rate limiter for Flask endpoints."""

from __future__ import annotations
from collections import deque
from dataclasses import dataclass
import threading
import time


@dataclass(frozen=True)
class RateLimitDecision:
    allowed: bool
    limit: int
    remaining: int
    retry_after_seconds: int


class SlidingWindowRateLimiter:
    """Bounded per-key sliding-window rate limiter safe for multi-threaded Flask."""

    def __init__(self, max_keys: int = 10_000) -> None:
        self._max_keys = max_keys
        self._lock = threading.Lock()
        self._buckets: dict[tuple[str, str], deque[float]] = {}

    def check(self, scope: str, client_key: str, limit: int, window_seconds: int) -> RateLimitDecision:
        if limit <= 0 or window_seconds <= 0:
            return RateLimitDecision(allowed=True, limit=limit, remaining=limit, retry_after_seconds=0)

        now = time.monotonic()
        cutoff = now - float(window_seconds)
        bucket_key = (scope, client_key)

        with self._lock:
            if len(self._buckets) >= self._max_keys and bucket_key not in self._buckets:
                self._evict_expired(now, float(window_seconds))

            entries = self._buckets.get(bucket_key)
            if entries is None:
                entries = deque()
                self._buckets[bucket_key] = entries

            while entries and entries[0] <= cutoff:
                entries.popleft()

            if len(entries) >= limit:
                retry_after = max(1, int(entries[0] + float(window_seconds) - now) + 1)
                return RateLimitDecision(
                    allowed=False,
                    limit=limit,
                    remaining=0,
                    retry_after_seconds=retry_after,
                )

            entries.append(now)
            remaining = max(0, limit - len(entries))
            return RateLimitDecision(
                allowed=True,
                limit=limit,
                remaining=remaining,
                retry_after_seconds=0,
            )

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()

    def _evict_expired(self, now: float, window_seconds: float) -> None:
        cutoff = now - window_seconds
        stale = [k for k, dq in self._buckets.items() if not dq or dq[-1] <= cutoff]
        for k in stale:
            self._buckets.pop(k, None)
        if len(self._buckets) >= self._max_keys:
            # Drop oldest arbitrary entries as last resort to cap memory growth
            for k in list(self._buckets.keys())[: max(1, len(self._buckets) // 4)]:
                self._buckets.pop(k, None)
