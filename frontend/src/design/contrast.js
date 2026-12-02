// WCAG 2.x contrast ratio of two #RRGGBB colours (redesign AC-34). Used by the token test and the Tokens story.

function channel(c) {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex) {
    const n = parseInt(hex.slice(1), 16);
    return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function contrast(a, b) {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

/** Text-on-background pairs the kit uses; each must reach WCAG AA (4.5:1). */
export const TEXT_PAIRS = Object.freeze([
    ['ink', 'surface'],
    ['ink', 'ground'],
    ['ink', 'surface-muted'],
    ['ink', 'surface-selected'],
    ['ink', 'surface-seg'],
    ['secondary', 'surface'],
    ['secondary', 'ground'],
    ['secondary', 'surface-muted'],
    ['secondary', 'surface-sub'],
    ['ink-soft', 'surface'],
    ['ink-soft', 'surface-seg'],
    ['bought', 'surface'],
    ['loss', 'surface'],
    ['loss', 'surface-selected'],
    ['bought-pill-ink', 'bought-pill'],
    ['sold-pill-ink', 'sold-pill'],
    ['loss-pill-ink', 'loss-pill'],
]);
