import { configure } from '@testing-library/vue';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { createComponentRenderer } from '@/__tests__/render';
import AgentMoreAvailableLink from '@/features/agents/components/AgentMoreAvailableLink.vue';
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
const renderLink = createComponentRenderer(AgentMoreAvailableLink);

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
		expect(emitted('more')).toBeUndefined();
	});

	it('counts the items that the row does not name, and asks for them', async () => {
		const { getByTestId, emitted } = renderChips({ props: { moreCount: 4 } });
		const more = getByTestId('suggestions-more');

		expect(more).toHaveTextContent('agents.builder.suggestions.more 4');
		await userEvent.click(more);

		expect(emitted('more')).toHaveLength(1);
		expect(emitted('add')).toBeUndefined();
	});

	it('shows no count when the row names every item', () => {
		const { queryByTestId } = renderChips();

		expect(queryByTestId('suggestions-more')).not.toBeInTheDocument();
	});
});

describe('AgentMoreAvailableLink', () => {
	it('counts what the row can still add, and reports the click', async () => {
		const { getByTestId, emitted } = renderLink({ props: { count: 6, testId: 'more' } });
		const link = getByTestId('more');

		expect(link).toHaveTextContent('agents.builder.suggestions.moreAvailable 6');
		await userEvent.click(link);

		expect(emitted('click')).toHaveLength(1);
	});
});
