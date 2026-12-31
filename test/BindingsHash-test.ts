import { BindingsHash } from '../lib/BindingsHash';

function hash(values: string[]): string {
  const bindingsHash = new BindingsHash();
  for (const value of values) {
    bindingsHash.add(value);
  }
  return bindingsHash.digest();
}

describe('BindingsHash', () => {
  it('is zero without strings', () => {
    expect(hash([])).toBe('0000000000000000');
  });

  it('is the hash of a single string', () => {
    expect(hash([ 'a' ])).toBe('501c2ba782c97901');
  });

  it('does not depend on the order of strings', () => {
    expect(hash([ 'a', 'b', 'c' ])).toBe(hash([ 'c', 'a', 'b' ]));
  });

  it('differs for different strings', () => {
    expect(hash([ 'a', 'b' ])).not.toBe(hash([ 'a', 'c' ]));
  });

  it('counts strings that occur multiple times', () => {
    expect(hash([ 'a', 'a' ])).not.toBe(hash([ 'a' ]));
    expect(hash([ 'a', 'a', 'b' ])).not.toBe(hash([ 'a', 'b', 'b' ]));
  });

  it('carries from the low to the high 32 bits', () => {
    expect(hash([ 'a', 'a' ])).toBe('a038574f0592f202');
  });
});
