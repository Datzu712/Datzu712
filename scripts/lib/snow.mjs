// Snow for a card, at Christmas: flakes that fall all over it and go on into
// the next one, and others that land on its top edge and pile up there into
// mounds. A README image runs no JavaScript, so where each flake falls and what
// the pile looks like along the way is decided here, once, and written out as
// animations: the flakes on a loop, the pile only once, and then it stays.
import { seeded } from "./random.mjs";

// --- knobs: the flakes ---------------------------------------------------------
const FLAKES = 1.1; // falling all over, in every 100 × 100 px
const LANDING = 14; // more of them on their way to the pile, at any moment
const COLOUR = "#b8c4cf"; // it has to show on the dark card and off it...
const COLOUR_ON_LIGHT = "#9fb0c0"; // ...and the page may well be white
// How far away a flake is, far to near: the nearer, the more it `shows`, the
// faster it falls and the wider it sways. `share` is how many of every ten are
// that far.
const DEPTHS = [
    { flake: "dot", shows: 0.45, speed: 20, sway: 5, share: 5 },
    { flake: "dot", shows: 0.8, speed: 29, sway: 9, share: 3 },
    { flake: "star", shows: 0.5, speed: 34, sway: 11, share: 1 },
    { flake: "star", shows: 1, speed: 44, sway: 15, share: 1 },
];
// The flakes at one depth fall in three sheets, each at its own pace, so they
// do not keep their distances. It is the sheets that move and not each flake:
// a dozen things to animate and draw instead of hundreds, on every frame.
const PACES = [0.85, 1, 1.15];
const SWAY_S = 3.7; // from one side to the other
const COMES_IN_S = 2.5; // from the first flake showing to all of them
const SIDE = 14; // no flake closer than this to the sides, in pixels
const FALLS = 1200; // how far they fall before it all repeats, or more if an image is taller
const SEED = 24;

// --- knobs: the pile -----------------------------------------------------------
/** how much room the pile needs above the card, in pixels */
export const HEADROOM = 46;
const PILES_S = 24; // from the first flake that lands to the last that counts
const STAGES = 8; // the shapes it goes through in that time
const LAYER_H = 7; // how deep it is where there is no mound...
const LAYER_BY = 0.4; // ...and how far into the pile-up it is that deep
const LATEST = 0.4; // how far into it the last mound starts
const HANGS = 5.5; // how far it hangs over the card's edge
const CAP_W = 20; // how far in from each side it takes to reach its height
const STEP = 4; // between two points of its outline

/** `1.2345` as `1.23`, without trailing zeros */
const short = (n) => +n.toFixed(2);
/** `1.2345` as `1.2`: enough for the pile, which has a lot of them */
const shorter = (n) => +n.toFixed(1);

// A flake is a `.` or a `*`, drawn with a round pen from its top: shapes glide,
// where a character would jump from pixel to pixel.
const FLAKE = {
    dot: { pen: 2.4, strokes: "h.01" },
    star: { pen: 1.2, strokes: "v8m-3.5-6 7 4m0-4-7 4" },
};

/**
 * Snow falling behind a window: what is outside of it does not show.
 * @param {object} window
 * @param {number} window.top its top, in pixels from the card's
 * @param {number} window.width in pixels
 * @param {number} window.height in pixels
 * @param {number} [window.after] how far down the snowfall it is, in pixels: two
 *   windows onto the same one, each this much after the other, share its flakes
 * @param {number} window.falls how far the flakes fall before it all repeats
 * @param {number} window.count how many flakes there are along that way
 * @param {(i: number, of: number, sway: number) => number} window.place where
 *   to put the i-th flake of a sheet, in pixels from the left
 * @param {() => number} window.random
 * @returns {string} an `<svg>` element; it needs the CSS of `snowOn`
 */
function flakes({ top, width, height, after = 0, falls, count, place, random }) {
    const wrapped = (y) => ((y % falls) + falls) % falls;
    const depths = DEPTHS.map(({ flake, shows, speed, sway, share }, depth) => {
        const { pen, strokes } = FLAKE[flake];
        const each = Math.round((count * share) / 10 / PACES.length); // in one sheet
        const sheets = PACES.map((pace) => {
            const line = Array.from({ length: each }, (_, i) => {
                const x = short(place(i, each, sway));
                const y = short(wrapped(random() * falls - after));
                // twice, once more a whole way above: when the sheet has fallen
                // that one is in its place, and the loop has no seam
                return `M${x} ${y}${strokes}M${x} ${short(y - falls)}${strokes}`;
            });
            const lasts = short(falls / (speed * pace));
            return `<path class="fall" style="animation-duration:${lasts}s" d="${line.join("")}"/>`;
        });
        const delay = short((-depth * SWAY_S) / DEPTHS.length); // out of step with the others
        return (
            `<g class="sway" stroke-opacity="${shows}" stroke-width="${pen}" style="--sway:${sway}px;animation-delay:${delay}s">\n` +
            `${sheets.join("\n")}\n</g>`
        );
    });
    return (
        `<svg class="snow" y="${top}" width="${width}" height="${height}" style="--falls:${falls}px" fill="none" stroke-linecap="round">\n` +
        `${depths.join("\n")}\n</svg>`
    );
}

/**
 * A mound of snow on a card's top edge. All in pixels.
 * @typedef {object} Mound
 * @property {number} at its middle, from the card's left side
 * @property {number} spread how far it reaches, to each side
 * @property {number} height how high it is over the rest: 33 at most, or it
 *   runs out of HEADROOM
 */

/**
 * The shape of the pile along a card's top edge, y = 0: a thin layer from side
 * to side, higher where there is a mound, hanging a little over the edge.
 * @param {number} width the card's, in pixels
 * @param {Mound[]} mounds
 * @returns {{ top: (x: number, t: number) => number, outline: (t: number) => string }}
 *   how high it reaches at a point, as a y, and all of it as the `d` of a
 *   `<path>`. `t` is how far into the pile-up it is, from 0, nothing, to 1. The
 *   outlines of any two moments have the same points, so one can turn into the
 *   other.
 */
function pile(width, mounds) {
    // as much snow lands all the time, so what piles up grows fast at first and
    // slower the bigger it is, in height and to the sides alike
    const grown = (t) => Math.sqrt(Math.min(1, Math.max(0, t)));
    const layer = (t) => grown(t / LAYER_BY);
    // each mound starts in its own time: steps of the golden ratio spread them
    const starts = mounds.map((_, i) => ((i * 0.618) % 1) * LATEST);
    // flat on top and steep down the sides, the way snow settles
    const mound = (x, t, { at, spread, height }, i) => {
        const g = grown((t - starts[i]) / (1 - starts[i]));
        return g && height * g * Math.exp(-(Math.abs((x - at) / (spread * g)) ** 2.5));
    };
    // the sines keep any stretch of it from being straight
    const top = (x, t) =>
        -mounds.reduce(
            (h, m, i) => h + mound(x, t, m, i),
            layer(t) * (LAYER_H + Math.sin(x / 47) * 1.2 + Math.sin(x / 19) * 0.7),
        );
    const hem = (x, t) => layer(t) * (HANGS + Math.sin(x / 83) * 2 + Math.sin(x / 31) * 1.2);

    const [left, right] = [1, width - 1];
    const [from, to] = [CAP_W, width - CAP_W];
    const along = Array.from({ length: Math.floor((to - from) / STEP) }, (_, i) => from + i * STEP);
    const back = along.filter((_, i) => i % 4 === 0).reverse(); // the hem is smoother: fewer will do
    const outline = (t) => {
        const point = (y, x) => `${x} ${shorter(y(x, t))}`;
        // a line on from the first of some points, each one told from the one
        // before: half as much to write, and there are ten of these outlines
        const line = (y, xs) => {
            const ys = xs.map((x) => shorter(y(x, t)));
            return `l${xs.slice(1).map((x, i) => `${x - xs[i]} ${shorter(ys[i + 1] - ys[i])}`).join(" ")}`;
        };
        // at each end, a curve that leaves the card's side straight up and is
        // already on the slope of the top when it meets it
        const cap = (side, x, bend) => ({
            rise: `${side} ${shorter(top(x, t) * 0.75)}`,
            meet: `${x + bend} ${shorter(top(x, t) + (top(x + 1, t) - top(x, t)) * bend)}`,
        });
        const [start, end] = [cap(left, from, -CAP_W * 0.6), cap(right, to, CAP_W * 0.6)];
        const foot = shorter(layer(t) * HANGS);
        return (
            `M${left} ${foot}C${start.rise} ${start.meet} ${point(top, from)}${line(top, [...along, to])}` +
            `C${end.meet} ${end.rise} ${right} ${foot}L${point(hem, back[0])}${line(hem, back)}Z`
        );
    };
    return { top, outline };
}

/**
 * Snow for a card: it falls all over, behind what is written, and it falls on
 * top and piles up. Under prefers-reduced-motion nothing falls, and the pile is
 * there from the start.
 * @param {object} card
 * @param {number} card.width in pixels
 * @param {number} card.height in pixels
 * @param {number} card.above how much room there is over it, in pixels: HEADROOM
 *   at least
 * @param {number} card.after how much image there is before this one, in
 *   pixels: the flakes that leave it through the bottom come into this one.
 *   If either is taller than FALLS, that has to be the taller of the two.
 * @param {Mound[]} card.mounds what the snow ends up piled into
 * @param {number} card.from seconds after the card loads that it starts to snow
 * @returns {{ behind: string, over: string, css: string }} what to draw between
 *   the card's background and its text, what to draw over everything else, and
 *   the CSS for the card's `<style>` that both need
 */
export function snowOn({ width, height, above, after, mounds, from }) {
    const { top, outline } = pile(width, mounds);
    const lands = from + COMES_IN_S / 2; // the first flakes, on the bare edge

    // the same dice for every card, whatever its size: it is one snowfall, and
    // it takes both as long to repeat
    const dice = seeded(SEED);
    const repeats = Math.max(FALLS, above + height, after);
    const falling = flakes({
        top: -above,
        width,
        height: above + height,
        after,
        falls: repeats,
        count: ((width * repeats) / 10_000) * FLAKES,
        // one in each strip of the card, anywhere in it: no gaps, no clumps
        place: (i, of, sway) => SIDE + ((i + dice()) / of) * (width - SIDE * 2 - sway),
        random: dice,
    });

    const own = seeded(SEED + 1);
    const falls = above * 5;
    const deepest = Math.max(...Array.from({ length: width }, (_, x) => -top(x, 1)));
    const landing = flakes({
        top: -above,
        width,
        height: above,
        falls,
        count: LANDING * (falls / above),
        // anywhere, but likelier where it ends up deeper: that is why it does
        place: (_, __, sway) => {
            let x;
            do x = SIDE + own() * (width - SIDE * 2 - sway);
            while (own() * deepest > -top(x, 1));
            return x;
        },
        random: own,
    });

    // CSS cannot change the shape of a path in every browser: an <animate> can.
    // It knows nothing of prefers-reduced-motion, so the pile is there twice,
    // one that grows and one that does not, and the CSS shows one of them.
    const stages = Array.from({ length: STAGES + 1 }, (_, i) => outline(i / STAGES));
    const piled = [
        `<linearGradient id="drift" x1="0" y1="${-HEADROOM}" x2="0" y2="${HANGS}" gradientUnits="userSpaceOnUse">` +
            `<stop stop-color="#f6f8fa"/><stop offset="1" stop-color="#c6ced7"/></linearGradient>`,
        `<path class="drift" d="${stages[STAGES]}" fill="url(#drift)"/>`,
        `<path class="drift growing" fill="url(#drift)">` +
            `<animate attributeName="d" begin="${short(lands)}s" dur="${PILES_S}s" fill="freeze" values="${stages.join(";")}"/></path>`,
    ].join("\n");

    return {
        behind: falling,
        over: `${landing}\n${piled}`,
        css: `
  .snow { stroke: ${COLOUR}; }
  .snow, .growing { display: none; }
  @media (prefers-reduced-motion: no-preference) {
    .drift { display: none; }
    .snow, .growing { display: inline; }
    .snow { animation: snow ${COMES_IN_S}s ease-out ${short(from)}s backwards; }
    .fall { animation: fall linear infinite; }
    .sway { animation: sway ${SWAY_S}s ease-in-out infinite alternate; }
    @keyframes snow { from { opacity: 0; } }
    @keyframes fall { to { transform: translateY(var(--falls)); } }
    @keyframes sway { to { transform: translateX(var(--sway)); } }
  }
  @media (prefers-color-scheme: light) {
    .snow, .drift { stroke: ${COLOUR_ON_LIGHT}; }
  }`,
    };
}
