// The same request twice within a moment, or while it is still being answered, is a slip of the hand and goes out once.
// Once it has ended, well or badly, the same words may be sent again on purpose.
export class Gate {
  constructor(moment = 600, clock = () => performance.now()) { this.moment = moment; this.clock = clock; this.open(); }
  enter(what) { const now = this.clock(); if (what === this.running || (what === this.last && now - this.at < this.moment)) return false; this.running = this.last = what; this.at = now; return true; }
  leave(what) { if (this.running === what) this.running = null; }
  open() { this.running = this.last = null; this.at = -Infinity; }                       // you pressed Stop: whatever comes next is meant
}
