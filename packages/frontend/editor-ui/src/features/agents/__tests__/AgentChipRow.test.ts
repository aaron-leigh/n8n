import { createComponentRenderer } from '@/__tests__/render';
import userEvent from '@testing-library/user-event';
import { waitFor } from '@testing-library/vue';
import AgentChipRow from '../components/AgentChipRow.vue';

const renderComponent = createComponentRenderer(AgentChipRow, {
	props: { label: 'Tools', itemCount: 1, addLabel: 'Add tool', disabled: true },
});

describe('AgentChipRow', () => {
	it('keeps the disabled add action reachable while existing controls stay inert', async () => {
		const user = userEvent.setup();
		const { getByRole, getByTestId, emitted, rerender } = renderComponent({
			slots: {
				default: '<button>Existing tool</button>',
				extra: '<button>Extra action</button>',
			},
		});
		const add = getByRole('button', { name: 'Add tool' });
		expect(add.closest('[inert]')).toBeNull();
		expect(add).not.toBeDisabled();
		expect(add).toHaveAttribute('aria-disabled', 'true');
		for (const name of ['Existing tool', 'Extra action']) {
			expect(getByRole('button', { name }).closest('[inert]')).not.toBeNull();
		}

		add.focus();
		expect(add).toHaveFocus();
		await waitFor(() => expect(getByTestId('tooltip-content')).toHaveTextContent('Add tool'));
		await user.keyboard('{Escape}');
		expect(add).toHaveFocus();
		await user.click(add);
		await user.keyboard('{Enter} ');
		expect(emitted('add')).toBeUndefined();

		await rerender({ disabled: false });
		expect(add).not.toHaveAttribute('aria-disabled');
		expect(getByRole('button', { name: 'Existing tool' }).closest('[inert]')).toBeNull();
		expect(getByRole('button', { name: 'Extra action' }).closest('[inert]')).toBeNull();
		await user.click(add);
		expect(emitted('add')).toEqual([[]]);
	});

	it('shows the hint as plain text after the icon-only add button of a row with items', async () => {
		const { getByRole, getByText, queryByText, emitted, rerender } = renderComponent({
			props: { disabled: false, addHint: '6 more available' },
		});
		const add = getByRole('button', { name: 'Add tool' });
		const hint = getByText('6 more available');

		expect(add).toHaveTextContent('');
		expect(add).toHaveAccessibleDescription('6 more available');
		expect(hint.closest('button')).toBeNull();
		expect(add.compareDocumentPosition(hint) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		await userEvent.click(add);
		expect(emitted('add')).toEqual([[]]);

		await rerender({ addHint: undefined });
		expect(queryByText('6 more available')).toBeNull();
	});

	it('puts the labelled add button before the suggestions and the hint of an empty row', () => {
		const { getAllByRole, getByRole, getByText } = renderComponent({
			props: { itemCount: 0, disabled: false, addHint: '4 more available' },
			slots: { suggestions: '<button>Suggested tool</button>' },
		});
		const add = getByRole('button', { name: 'Add tool' });
		const suggestion = getByRole('button', { name: 'Suggested tool' });

		expect(add).toHaveTextContent('Add tool');
		expect(getAllByRole('button')).toEqual([add, suggestion]);
		expect(
			suggestion.compareDocumentPosition(getByText('4 more available')) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
	});
});
