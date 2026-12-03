// The few strings a view model carries (sentences, notes). Everything else is formatted by components.
const MINUS = '−';

/** $167.2K, $1.31M, $940 (compact, for sentences). */
export function compactMoney(value) {
    const a = Math.abs(value);
    const body = a >= 1e6 ? `${(a / 1e6).toFixed(2)}M` : a >= 1e3 ? `${(a / 1e3).toFixed(1)}K` : `${Math.round(a)}`;
    return `${value < 0 ? MINUS : ''}$${body}`;
}
