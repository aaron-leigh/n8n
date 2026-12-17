import { configure } from '@testing-library/vue';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { createComponentRenderer } from '@/__tests__/render';
import AgentSuggestedChips from '@/features/agents/components/AgentSuggestedChips.vue';

configure({ testIdAttribute: 'data-testid' });

vi.mock('@n8n/i18n', () => {
	const i18n = {
		baseText: (key: string, options?: { interpolate?: Record<string, string> }) =>
			options?.interpolate ? `${key} ${Object.values(options.interpolate).join(',')}` : key,
	};
	return { useI18n: () => i18n, i18n, i18nInstance: { install: vi.fn() } };
});

const items = [
	{ id: 'a', name: 'Handbook' },
	{ id: 'b', name: 'Refunds' },
];

const renderChips = createComponentRenderer(AgentSuggestedChips, {
	props: {
		items,
		label: 'Collections you can add',
		addAriaLabel: (item: { name: string }) => `Add ${item.name}`,
		testId: 'suggestion',
	},
});

describe('AgentSuggestedChips', () => {
	it('names each item in a labelled list', () => {
		const { getByRole, getAllByTestId } = renderChips();

		expect(getByRole('list', { name: 'Collections you can add' })).toBeInTheDocument();
		expect(getAllByTestId('suggestion').map((chip) => chip.textContent?.trim())).toEqual([
			'Handbook',
			'Refunds',
		]);
	});

	it('adds the item of the chip that the user clicks', async () => {
		const { getByRole, emitted } = renderChips();

		await userEvent.click(getByRole('button', { name: 'Add Refunds' }));

		expect(emitted('add')).toEqual([[items[1]]]);
	});
});
