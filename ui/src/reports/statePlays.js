// Play functions of the screen state stories (spec AC-14, redesign AC-3, AC-32): each one waits for the state's
// copy (financial-report-views.md §4, §6, as ReportState renders it) and, when the state has one, its action.
import { expect, waitFor, within } from '@storybook/test';

const TIMEOUT = { timeout: 4000 };

/** Loading: the polite status line read to screen readers while the skeleton shows. */
export const loadingPlay = (text) => async ({ canvasElement }) => {
    await waitFor(() => expect(within(canvasElement).getByRole('status')).toHaveTextContent(text), TIMEOUT);
};

/** Empty / no data / forbidden: the message, and the button or link that gets the user out of it. */
export const messagePlay = (text, action) => async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvasElement).toHaveTextContent(text), TIMEOUT);
    if (action) await expect(canvas.getByRole(action.role, { name: action.name })).toBeInTheDocument();
};

/** Error: an alert with "Try again"; the filters stay on screen. */
export const errorPlay = async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByRole('alert')).toHaveTextContent("Couldn't load the report. Your filters are kept."), TIMEOUT);
    await expect(canvas.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    await expect(canvas.getByRole('combobox', { name: 'Period' })).toBeInTheDocument();
};
