/**
 * Seeded PRNG (Mulberry32) so 1P matches and future 1v1 DO rooms
 * can reproduce deterministic sequences from a single seed.
 */
export function createRng(seed = Date.now()) {
  let a = (Number(seed) >>> 0) || 1;
  return {
    next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    pick(arr) {
      if (!arr || arr.length === 0) return undefined;
      return arr[Math.floor(this.next() * arr.length)];
    },
    gaussian() {
      // Box-Muller transform
      const u1 = Math.max(1e-6, this.next());
      const u2 = this.next();
      return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    },
  };
}
