export class FrameClock {
  constructor(now) { this.reset(now); }

  reset(now) {
    if (!Number.isFinite(now)) throw new RangeError('Frame timestamp must be finite.');
    this.previous = now;
  }

  sample(now) {
    if (!Number.isFinite(now)) throw new RangeError('Frame timestamp must be finite.');
    const dt = Math.max(0, Math.min(0.1, (now - this.previous) / 1000));
    // A queued RAF can predate a deliberate resume/reset.
    this.previous = Math.max(this.previous, now);
    return dt;
  }
}
