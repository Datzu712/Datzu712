/**
 * A random number generator that gives the same numbers every time
 * (mulberry32): the dice are loaded, so rendering a card again does not
 * change it.
 * @param {number} seed
 * @returns {() => number} the next number, from 0 up to 1
 */
export function seeded(seed) {
    let a = seed;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
