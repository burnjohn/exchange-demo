<script>
// The app shell's data layer: provides the actor (from /me), the clock and the HTTP transport to the screens
// below it (the same provider the Storybook decorator fills with the mock transport). The shell re-creates it when
// the persona or company changes (the key), so a screen never sees a stale actor.
import { defineComponent } from 'vue';
import { provideActor, systemClock } from '../access/actor.js';
import { createHttpTransport } from '../api/httpTransport.js';
import { provideTransport } from '../api/reportClient.js';

export default defineComponent({
    name: 'DataLayer',
    props: {
        actor: { type: Object, required: true },
    },
    setup(props, { slots }) {
        provideActor(props.actor, systemClock);
        provideTransport(createHttpTransport());
        return () => slots.default && slots.default()[0];
    },
});
</script>
