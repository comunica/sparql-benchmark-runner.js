/**
 * An order-independent hash of a multiset of strings, such as the serialized bindings of a query result.
 * It sums a 64-bit hash of each string, so it takes constant memory, and counts strings that occur multiple times.
 * Each string is hashed with all 64 bits of cyrb53 (by bryc, public domain), which is fast in JavaScript.
 */
export class BindingsHash {
  private low = 0;
  private high = 0;

  /**
   * Add a string to the hash.
   * @param value A string.
   */
  public add(value: string): void {
    let h1 = 0xDE_AD_BE_EF;
    let h2 = 0x41_C6_CE_57;
    for (let i = 0; i < value.length; i++) {
      // UTF-16 code units are faster to read than code points, and hash just as well
      // eslint-disable-next-line unicorn/prefer-code-point
      const char = value.charCodeAt(i);
      h1 = Math.imul(h1 ^ char, 2_654_435_761);
      h2 = Math.imul(h2 ^ char, 1_597_334_677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2_246_822_507);
    h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3_266_489_909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2_246_822_507);
    h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3_266_489_909);
    const low = this.low + (h1 >>> 0);
    this.low = low >>> 0;
    this.high = (this.high + (h2 >>> 0) + (low > 0xFF_FF_FF_FF ? 1 : 0)) >>> 0;
  }

  /**
   * The hash of all added strings, as 16 hexadecimal characters.
   */
  public digest(): string {
    return `${this.high.toString(16).padStart(8, '0')}${this.low.toString(16).padStart(8, '0')}`;
  }
}
