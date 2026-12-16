import { createComponentRenderer } from '@/__tests__/render';
import { type MockedStore, mockedStore } from '@/__tests__/utils';
import DeleteUserModal from './DeleteUserModal.vue';
import { createTestingPinia } from '@pinia/testing';
import { getDropdownItems } from '@/__tests__/utils';
import { createProjectListItem } from '@/features/collaboration/projects/__tests__/utils';
import { DELETE_USER_MODAL_KEY } from '../users.constants';
import { STORES } from '@n8n/stores';
import { ProjectTypes } from '@/features/collaboration/projects/projects.types';
import userEvent from '@testing-library/user-event';
import { useUsersStore } from '@n8n/stores/users.store';
import { useProjectsStore } from '@/features/collaboration/projects/projects.store';
import { ROLE, type UsersList, type User } from '@n8n/api-types';
import { useSettingsStore } from '@n8n/stores/settings.store';

const collections = vi.hoisted(() => ({ enabled: false }));
vi.mock('@/features/shared/knowledge/useCollectionsAvailability', async () => {
	const { computed } = await import('vue');
	return { useIsCollectionsEnabled: () => computed(() => collections.enabled) };
});

const DialogStub = {
	props: ['header', 'description'],
	template: `
		<div role="dialog">
			<h2 v-if="header">{{ header }}</h2>
			<p v-if="description">{{ description }}</p>
			<slot />
		</div>
	`,
};

const dialogPartStub = { template: '<div><slot /></div>' };

const loggedInUser: User = {
	id: '1',
	email: 'admin@example.com',
	firstName: 'Admin',
	lastName: 'User',
	role: ROLE.Admin,
	isOwner: true,
	isPending: false,
	settings: {},
};
const invitedUser: User = {
	id: '3',
	email: 'pending@example.com',
	firstName: '',
	lastName: '',
	role: ROLE.Member,
	isOwner: false,
	isPending: true,
	settings: {},
	inviteAcceptUrl: 'https://example.com/invite/123',
};
const user: User = {
	id: '2',
	email: 'member@example.com',
	firstName: 'Member',
	lastName: 'User',
	role: ROLE.Member,
	isOwner: false,
	isPending: false,
	settings: {},
};

const mockUsersList: UsersList = {
	items: [loggedInUser, user, invitedUser],
	count: 3,
};

const initialState = {
	[STORES.UI]: {
		modalStateById: {
			[DELETE_USER_MODAL_KEY]: {
				open: true,
			},
		},
		modalStack: [DELETE_USER_MODAL_KEY],
	},
	[STORES.PROJECTS]: {
		projects: [
			ProjectTypes.Personal,
			ProjectTypes.Personal,
			ProjectTypes.Team,
			ProjectTypes.Team,
		].map(createProjectListItem),
	},
};

const global = {
	stubs: {
		Dialog: DialogStub,
		DialogHeader: dialogPartStub,
		DialogTitle: dialogPartStub,
		DialogFooter: dialogPartStub,
		DialogDescription: dialogPartStub,
	},
};

const renderModal = createComponentRenderer(DeleteUserModal);
let pinia: ReturnType<typeof createTestingPinia>;
let usersStore: MockedStore<typeof useUsersStore>;

describe('DeleteUserModal', () => {
	beforeEach(() => {
		collections.enabled = false;
		pinia = createTestingPinia({ initialState });
		usersStore = mockedStore(useUsersStore);

		const projectsStore = mockedStore(useProjectsStore);
		projectsStore.searchShareableProjects.mockResolvedValue({
			count: initialState[STORES.PROJECTS].projects.length,
			data: initialState[STORES.PROJECTS].projects,
		});

		usersStore.usersList = {
			state: mockUsersList,
			isLoading: false,
			execute: vi.fn(),
			executeImmediate: vi.fn(),
			isReady: true,
			error: null,
			then: vi.fn(),
		};
	});

	it('should delete invited users', async () => {
		const { getByTestId } = renderModal({
			props: {
				modalName: DELETE_USER_MODAL_KEY,
				data: {
					userId: invitedUser.id,
				},
			},
			global,
			pinia,
		});

		await userEvent.click(getByTestId('confirm-delete-user-button'));

		expect(usersStore.deleteUser).toHaveBeenCalledWith({ id: invitedUser.id });
	});

	it('should delete user and transfer workflows and credentials', async () => {
		const { getByTestId, getAllByRole } = renderModal({
			props: {
				modalName: DELETE_USER_MODAL_KEY,
				data: {
					userId: user.id,
				},
			},
			global,
			pinia,
		});

		const confirmButton = getByTestId('confirm-delete-user-button');
		expect(confirmButton).toBeDisabled();

		await userEvent.click(getAllByRole('radio')[0]);

		const projectSelect = getByTestId('project-sharing-select');
		expect(projectSelect).toBeVisible();

		const projectSelectDropdownItems = await getDropdownItems(projectSelect);
		await userEvent.click(projectSelectDropdownItems[0]);

		expect(confirmButton).toBeEnabled();
		await userEvent.click(confirmButton);

		expect(usersStore.deleteUser).toHaveBeenCalledWith({
			id: user.id,
			transferId: expect.any(String),
		});
	});

	it('should delete user without transfer', async () => {
		const { getByTestId, getAllByRole, getByRole } = renderModal({
			props: {
				modalName: DELETE_USER_MODAL_KEY,
				data: {
					userId: user.id,
				},
			},
			global,
			pinia,
		});

		const confirmButton = getByTestId('confirm-delete-user-button');
		expect(confirmButton).toBeDisabled();

		await userEvent.click(getAllByRole('radio')[1]);

		const input = getByRole('textbox');

		await userEvent.type(input, 'delete all ');
		expect(confirmButton).toBeDisabled();

		await userEvent.type(input, 'data');
		expect(confirmButton).toBeEnabled();

		await userEvent.click(confirmButton);
		expect(usersStore.deleteUser).toHaveBeenCalledWith({
			id: user.id,
		});
	});

	describe('what the options say', () => {
		const renderForUser = () =>
			renderModal({
				props: { modalName: DELETE_USER_MODAL_KEY, data: { userId: user.id } },
				global,
				pinia,
			});

		it('has short option names and lists what each option does before the choice', () => {
			const { getByText, getByTestId } = renderForUser();

			expect(getByText('Transfer their data to another user or project')).toBeInTheDocument();
			expect(getByText('Delete their data')).toBeInTheDocument();
			expect(getByTestId('delete-user-transfer-includes')).toHaveTextContent(
				'Moves their workflows, credentials and data tables.',
			);
			expect(getByTestId('delete-user-delete-includes')).toHaveTextContent(
				'Deletes their workflows, credentials and data tables.',
			);
		});

		it.each([
			{
				collectionsOn: true,
				agentsOn: true,
				moves: 'Moves their workflows, credentials, data tables and collections.',
				deletes: 'Deletes their workflows, credentials, data tables, collections and agents.',
			},
			{
				collectionsOn: true,
				agentsOn: false,
				moves: 'Moves their workflows, credentials, data tables and collections.',
				deletes: 'Deletes their workflows, credentials, data tables and collections.',
			},
			{
				collectionsOn: false,
				agentsOn: true,
				moves: 'Moves their workflows, credentials and data tables.',
				deletes: 'Deletes their workflows, credentials, data tables and agents.',
			},
		])(
			'names only what the instance has (collections: $collectionsOn, agents: $agentsOn)',
			({ collectionsOn, agentsOn, moves, deletes }) => {
				collections.enabled = collectionsOn;
				mockedStore(useSettingsStore).isAgentsEnabled = agentsOn;

				const { getByTestId } = renderForUser();

				expect(getByTestId('delete-user-transfer-includes')).toHaveTextContent(moves);
				expect(getByTestId('delete-user-delete-includes')).toHaveTextContent(deletes);
			},
		);

		it('ties the text under each option to the option', () => {
			mockedStore(useSettingsStore).isAgentsEnabled = true;

			const { getAllByRole, getByTestId } = renderForUser();
			const [transfer, remove] = getAllByRole('radio');

			const transferDetails = document.getElementById(
				transfer.getAttribute('aria-describedby') ?? '',
			);
			expect(transferDetails).toContainElement(getByTestId('delete-user-transfer-includes'));
			expect(transferDetails).toContainElement(getByTestId('delete-user-agents-warning'));
			expect(remove).toHaveAttribute(
				'aria-describedby',
				getByTestId('delete-user-delete-includes').id,
			);
		});

		it('warns before the choice that a transfer deletes the agents', () => {
			collections.enabled = true;
			mockedStore(useSettingsStore).isAgentsEnabled = true;

			const { getByTestId } = renderForUser();

			expect(getByTestId('delete-user-agents-warning')).toHaveTextContent(
				'Their agents are deleted, not moved. Collections move to the new project. Add them to an agent there to use them.',
			);
		});

		it('warns only about the agents when the instance has no collections', () => {
			mockedStore(useSettingsStore).isAgentsEnabled = true;

			const { getByTestId } = renderForUser();

			expect(getByTestId('delete-user-agents-warning')).toHaveTextContent(
				/^Their agents are deleted, not moved\.$/,
			);
		});

		it('shows no warning when the instance has no agents', () => {
			mockedStore(useSettingsStore).isAgentsEnabled = false;

			const { queryByTestId } = renderForUser();

			expect(queryByTestId('delete-user-agents-warning')).not.toBeInTheDocument();
		});
	});
});
