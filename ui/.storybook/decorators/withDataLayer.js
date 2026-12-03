// Provides the data layer to every story: the actor (persona toolbar, or `parameters.persona` for a story that
// must open as one persona, e.g. a forbidden state), the fixed clock and the mock transport with the scenario of
// `parameters.scenario` ('ready', 'loading', 'empty', 'no-data', 'error'). Screens never get these as args.
import { fixedClock, provideActor } from '../../src/access/actor.js';
import { provideTransport } from '../../src/api/reportClient.js';
import { createMockTransport } from '../../src/mocks/mockTransport.js';
import { DEFAULT_PERSONA, PERSONAS, STORY_TODAY } from './personas.js';

/** The toolbar key a story runs as: a story parameter wins over the toolbar. */
export function personaKeyOf(context) {
    const key = (context.parameters && context.parameters.persona) || (context.globals && context.globals.persona) || DEFAULT_PERSONA;
    if (!PERSONAS[key]) throw new Error(`Unknown persona "${key}" (${Object.keys(PERSONAS).join(', ')})`);
    return key;
}

export function withDataLayer(storyFn, context) {
    const Story = storyFn();
    const actor = PERSONAS[personaKeyOf(context)].actor;
    const transport = createMockTransport({ scenario: (context.parameters && context.parameters.scenario) || 'ready' });
    return {
        name: 'WithDataLayer',
        setup() {
            provideActor(actor, fixedClock(STORY_TODAY));
            provideTransport(transport);
        },
        render(h) {
            return h(Story);
        },
    };
}
