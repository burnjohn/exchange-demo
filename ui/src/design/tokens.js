// Design tokens of the report UI (redesign spec AC-1). Values are copied one to one from the canvas
// (docs/design/canvas/Main.dc.html and the cabinet canvases). `tokens.css` declares the same values as CSS custom
// properties (`--<group>-<name>`); `tokens.test.js` keeps the two files equal. Components use the CSS variables;
// this module is for tests, stories and the rare JS that needs a value (SVG geometry, contrast checks).

export const color = Object.freeze({
    // AC-1 core palette
    ground: '#EEF0F4',
    surface: '#FFFFFF',
    ink: '#16182A',
    secondary: '#555B6E',
    bought: '#3B2FE3',
    'bought-tint': '#C9C5F8',
    sold: '#E8970C',
    'sold-tint': '#F6D9A3',
    loss: '#B3261E',

    // Text and links
    'ink-soft': '#454B5F', // body copy under the hero, Net column, seg labels
    'link-hover': '#251BA8',

    // Lines
    line: '#E1E4EB', // row borders, section rules
    'line-strong': '#C5CAD6', // control borders, table header rule
    'line-header': '#D5D9E2', // app header bottom border
    'line-grid': '#DADDE5', // dashed chart gridlines
    'line-axis': '#B4B9C6', // centre axis of the company table
    'line-soft': '#E6E8EE', // panel month table
    'line-hover': '#8F96A8', // button hover border
    'line-seg': '#CDD2DC', // ring of the selected segment

    // Quiet surfaces
    'surface-hover': '#F6F7FA', // row hover
    'surface-muted': '#F3F4F8', // total row, panel box, chart column hover
    'surface-sub': '#F7F8FB', // endpoint rows
    'surface-sub-hover': '#F1F2F7',
    'surface-selected': '#ECEAFF', // selected company row
    'surface-seg': '#E1E4EB', // segmented control track

    // Side pills and badges (tint background + dark text, AA contrast)
    'bought-pill': '#E3E0FF',
    'bought-pill-ink': '#2A20B8',
    'sold-pill': '#FCE6BC',
    'sold-pill-ink': '#6E4300',
    'loss-pill': '#FBE0DA',
    'loss-pill-ink': '#9E2410',

    // Charts
    'chart-muted': '#9AA0B4', // sparkline outside the selected period
    gain: '#1B7A43', // positive change and "at or above" marks in the S6 report tables (AA on white)
    'highlight-row': '#E9F7F8', // new-company rows of the financial overview (S6)
    // Line chart series of the S6 reports (trend of the top 20): ten hues, drawn solid then dashed
    'series-1': '#3B2FE3',
    'series-2': '#E8970C',
    'series-3': '#1B7A43',
    'series-4': '#B3261E',
    'series-5': '#0E7490',
    'series-6': '#8A5400',
    'series-7': '#7C3AED',
    'series-8': '#4A4CB5',
    'series-9': '#BE185D',
    'series-10': '#555B6E',
    // Share donut: six named slices per side, darkest first (canvas Share.dc.html --b1…--b6, --s1…--s6)
    'share-b1': '#2A20B8',
    'share-b2': '#3B2FE3',
    'share-b3': '#5B51EA',
    'share-b4': '#5D5FD6',
    'share-b5': '#4A4CB5',
    'share-b6': '#3A3C8F',
    'share-s1': '#8A5400',
    'share-s2': '#B06C00',
    'share-s3': '#E8970C',
    'share-s4': '#C98420',
    'share-s5': '#9C6718',
    'share-s6': '#714B12',
});

export const font = Object.freeze({
    family: "'Archivo', system-ui, sans-serif",
    // Archivo is variable in width: headline numbers use the expanded cut (wdth 125), body text the normal one.
    'width-normal': "'wdth' 100",
    'width-wide': "'wdth' 125",
    // Tabular figures in tables and every number (AC-1).
    numeric: 'tabular-nums lining-nums',
});

// Type scale in px, as on the canvas.
export const size = Object.freeze({
    '2xs': '11px', // panel chart month labels
    xs: '11.5px', // pills
    sm: '12px', // axis labels, Demo tag
    'sm-plus': '12.5px', // column headers, footnotes
    md: '13px', // field labels, secondary copy
    'md-plus': '13.5px', // cabinet supporting labels
    base: '14px', // controls, table cells
    'base-plus': '14.5px', // nav, row names
    lg: '15px', // hero label, calculation lines
    xl: '16px', // hero delta line
    '2xl': '17px', // chart titles
    '3xl': '18px', // brand, panel figures
    '4xl': '20px', // panel profit
    '5xl': '24px', // section titles
    '6xl': '26px', // panel title
    '7xl': '30px', // cabinet supporting figures
    hero: 'clamp(56px, 5.8vw, 92px)', // exchange hero
    'hero-cabinet': 'clamp(52px, 5.4vw, 84px)', // cabinet hero
    'hero-both': 'clamp(46px, 4.6vw, 72px)', // both-sides cabinet hero (Sold − bought)
});

export const weight = Object.freeze({
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
    heavy: '800',
});

export const space = Object.freeze({
    1: '2px',
    2: '4px',
    3: '6px',
    4: '8px',
    5: '10px',
    6: '12px',
    7: '14px',
    8: '16px',
    9: '20px',
    10: '24px',
    11: '28px',
    12: '32px',
    13: '44px',
    14: '64px',
});

export const radius = Object.freeze({
    xs: '2px', // swatches, small bars
    sm: '3px', // table bars
    md: '4px', // chart bars, chart columns, Demo tag
    seg: '5px', // segment
    control: '6px', // select, button
    track: '7px', // segmented control track
    card: '10px', // hero, table, panel cards
    pill: '999px',
});

export const focus = Object.freeze({
    color: color.bought,
    width: '2px',
    offset: '2px',
});

export const layout = Object.freeze({
    'max-exchange': '1392px',
    'max-cabinet': '1240px',
    gutter: '24px',
    'control-height': '40px',
    'seg-height': '38px',
    'header-height': '64px',
});

export const motion = Object.freeze({
    fast: '.18s ease-out',
});

/** All groups, keyed the way tokens.css names its variables: `--${group}-${name}`. */
export const tokens = Object.freeze({ color, font, size, weight, space, radius, focus, layout, motion });

/** `var(--color-bought)` for a token, for inline SVG styles. */
export function cssVar(group, name) {
    return `var(--${group}-${name})`;
}
