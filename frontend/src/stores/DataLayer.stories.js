// The data layer as Storybook provides it (spec AC-15): the actor from the persona toolbar (or
// `parameters.persona`), the fixed clock and the mock transport with `parameters.scenario`. The probe reads them
// exactly as a screen store does; it takes no persona prop.
import { expect, within } from '@storybook/test';
import { defineComponent, h } from 'vue';
import { useActor, useClock, todayOf } from '../access/actor.js';
import { useBuyerCabinet } from './useBuyerCabinet.js';

const ActorProbe = defineComponent({
    name: 'ActorProbe',
    setup() {
        const actor = useActor();
        const today = todayOf(useClock());
        const cabinet = actor.persona === 'buyer' ? useBuyerCabinet() : null;
        return () => h('main', { style: 'font-family: Archivo, sans-serif; padding: 24px' }, [
            h('h1', 'Data layer'),
            h('dl', [
                h('dt', 'Persona'), h('dd', { attrs: { 'data-testid': 'persona' } }, actor.persona),
                h('dt', 'Company'), h('dd', { attrs: { 'data-testid': 'company' } }, actor.company ? actor.company.name : 'None (exchange)'),
                h('dt', 'Today'), h('dd', { attrs: { 'data-testid': 'today' } }, today),
                ...(cabinet ? [h('dt', 'My purchases'), h('dd', { attrs: { 'data-testid': 'state' } }, cabinet.model.value.status.state)] : []),
            ]),
        ]);
    },
});

export default {
    title: 'Data layer/Actor',
    component: ActorProbe,
};

export const Exchange = {
    parameters: { persona: 'exchange' },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByTestId('persona')).toHaveTextContent('exchange');
        await expect(canvas.getByTestId('company')).toHaveTextContent('None (exchange)');
        await expect(canvas.getByTestId('today')).toHaveTextContent('2026-12-02');
    },
};

export const BuyerApexDemand = {
    name: 'Buyer · Apex Demand',
    parameters: { persona: 'buyer-apex' },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByTestId('company')).toHaveTextContent('Apex Demand');
        await expect(await canvas.findByText('ready')).toBeInTheDocument();
    },
};

export const BuyerLoading = {
    name: 'Buyer · Apex Demand, loading scenario',
    parameters: { persona: 'buyer-apex', scenario: 'loading' },
    play: async ({ canvasElement }) => {
        await expect(within(canvasElement).getByTestId('state')).toHaveTextContent('loading');
    },
};

export const BothBrightBid = {
    name: 'Both · BrightBid',
    parameters: { persona: 'both-brightbid' },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement);
        await expect(canvas.getByTestId('persona')).toHaveTextContent('both');
        await expect(canvas.getByTestId('company')).toHaveTextContent('BrightBid');
    },
};
