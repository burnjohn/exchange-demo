// Storybook preview (L2): design tokens and base styles, the persona toolbar and the data layer decorator.
import { withDataLayer } from './decorators/withDataLayer.js';
import { DEFAULT_PERSONA, PERSONAS } from './decorators/personas.js';

// Tokens and base styles (src/design/tokens.css, base.css: L3 T16). Globbed, so the preview builds before they
// exist and picks them up, in name order (base after tokens is not guaranteed: base.css must not need order).
import.meta.glob('../src/design/*.css', { eager: true });

/** @type { import('@storybook/vue').Preview } */
const preview = {
    globalTypes: {
        persona: {
            description: 'Who opens the screen (the actor given to the data layer)',
            defaultValue: DEFAULT_PERSONA,
            toolbar: {
                title: 'Persona',
                icon: 'user',
                items: Object.entries(PERSONAS).map(([value, p]) => ({ value, title: p.title })),
                dynamicTitle: true,
            },
        },
    },
    decorators: [withDataLayer],
    parameters: {
        controls: { expanded: true },
    },
};

export default preview;
