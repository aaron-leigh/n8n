<script lang="ts" setup>
import { ref, computed, useId } from 'vue';
import { useToast } from '@n8n/composables/useToast';
import ProjectSharing from '@/features/collaboration/projects/components/ProjectSharing.vue';
import { useUsersStore } from '@n8n/stores/users.store';
import { useUIStore } from '@/app/stores/ui.store';
import type { ProjectSharingData } from '@/features/collaboration/projects/projects.types';
import type { ProjectListItem } from '@/features/collaboration/projects/projects.types';
import { useRemoteProjectSearch } from '@/features/collaboration/projects/projects.utils';
import { useI18n } from '@n8n/i18n';
import { useSettingsStore } from '@n8n/stores/settings.store';
import { useIsCollectionsEnabled } from '@/features/shared/knowledge/useCollectionsAvailability';

import {
	N8nButton,
	N8nDialog,
	N8nDialogBody,
	N8nDialogFooter,
	N8nIcon,
	N8nInput,
	N8nInputLabel,
	N8nRadioGroup,
	N8nRadioGroupItem,
	N8nText,
} from '@n8n/design-system';

defineOptions({ inheritAttrs: false });

const props = defineProps<{
	modalName: string;
	data: {
		userId: string;
		afterDelete?: () => Promise<void>;
	};
}>();

const uiStore = useUIStore();
const modalOpen = computed(() => uiStore.modalsById[props.modalName]?.open === true);
const loading = ref(false);
const operation = ref('');
const deleteConfirmText = ref('');
const selectedProject = ref<ProjectSharingData | null>(null);

const i18n = useI18n();
const usersStore = useUsersStore();
const settingsStore = useSettingsStore();
// Ties the text under each option to the option, so a screen reader reads both.
const transferDetailsId = useId();
const deleteDetailsId = useId();
const isCollectionsEnabled = useIsCollectionsEnabled();

// Each option lists what it moves or deletes. The list names only what the instance has.
const transferIncludes = computed(() =>
	i18n.baseText(
		isCollectionsEnabled.value
			? 'settings.users.transferData.includes.withCollections'
			: 'settings.users.transferData.includes',
	),
);
const deleteIncludes = computed(() => {
	const hasAgents = settingsStore.isAgentsEnabled;
	if (isCollectionsEnabled.value) {
		return i18n.baseText(
			hasAgents
				? 'settings.users.deleteData.includes.withCollectionsAndAgents'
				: 'settings.users.deleteData.includes.withCollections',
		);
	}
	return i18n.baseText(
		hasAgents
			? 'settings.users.deleteData.includes.withAgents'
			: 'settings.users.deleteData.includes',
	);
});
// A transfer does not move agents, so the admin must know that they go.
const agentsWarning = computed(() => {
	if (!settingsStore.isAgentsEnabled) return undefined;
	return i18n.baseText(
		isCollectionsEnabled.value
			? 'settings.users.transferData.agentsWarning.withCollections'
			: 'settings.users.transferData.agentsWarning',
	);
});

const userToDelete = computed(() => {
	if (!props.data?.userId) return null;

	return usersStore.usersList.state.items.find((user) => user.id === props.data.userId);
});

const isPending = computed(() => !userToDelete.value?.firstName);

const title = computed(() => {
	const user =
		userToDelete.value?.firstName && userToDelete.value.lastName
			? `${userToDelete.value.firstName} ${userToDelete.value.lastName}`
			: (userToDelete.value?.email ?? '');

	return i18n.baseText('settings.users.deleteUser', { interpolate: { user } });
});

const enabled = computed(() => {
	if (isPending.value) {
		return true;
	}

	if (
		operation.value === 'delete' &&
		deleteConfirmText.value === i18n.baseText('settings.users.deleteConfirmationText')
	) {
		return true;
	}

	return !!(operation.value === 'transfer' && selectedProject.value);
});

const searchFn = useRemoteProjectSearch();
const filterFn = (project: ProjectListItem) =>
	project.name !==
	`${userToDelete.value?.firstName} ${userToDelete.value?.lastName} <${userToDelete.value?.email}>`;

const { showMessage, showError } = useToast();

async function onSubmit() {
	if (loading.value || !enabled.value) {
		return;
	}

	try {
		loading.value = true;

		const params = { id: props.data.userId } as { id: string; transferId?: string };
		if (operation.value === 'transfer' && selectedProject.value) {
			params.transferId = selectedProject.value.id;
		}

		await usersStore.deleteUser(params);

		let message = '';
		if (params.transferId && selectedProject.value) {
			message = i18n.baseText('settings.users.transferredToUser', {
				interpolate: { projectName: selectedProject.value.name ?? '' },
			});
		}

		showMessage({
			type: 'success',
			title: i18n.baseText('settings.users.userDeleted'),
			message,
		});

		await props.data.afterDelete?.();
		closeDialog();
	} catch (error) {
		showError(error, i18n.baseText('settings.users.userDeletedError'));
	} finally {
		loading.value = false;
	}
}

async function closeDialog() {
	uiStore.closeModal(props.modalName);
}

function onDialogOpenUpdate(open: boolean) {
	if (!open) void closeDialog();
}
</script>

<template>
	<N8nDialog :open="modalOpen" size="medium" :header="title" @update:open="onDialogOpenUpdate">
		<N8nDialogBody>
			<form id="delete-user-form" data-test-id="delete-user-modal" @submit.prevent="onSubmit">
				<div v-if="isPending">
					<N8nText color="text-base">{{
						i18n.baseText('settings.users.confirmUserDeletion')
					}}</N8nText>
				</div>
				<div v-else :class="$style.content">
					<div>
						<N8nText color="text-base">{{
							i18n.baseText('settings.users.confirmDataHandlingAfterDeletion')
						}}</N8nText>
					</div>
					<N8nRadioGroup v-model="operation">
						<N8nRadioGroupItem value="transfer" :aria-describedby="transferDetailsId">
							<template #label>
								<N8nText color="text-dark">{{
									i18n.baseText('settings.users.transferData')
								}}</N8nText>
							</template>
							<template #content>
								<!-- Always shown, so the admin knows what each option does before the choice. -->
								<div :id="transferDetailsId">
									<N8nText
										tag="p"
										step="2xs"
										color="text-light"
										:class="$style.includes"
										data-test-id="delete-user-transfer-includes"
									>
										{{ transferIncludes }}
									</N8nText>
									<N8nText
										v-if="agentsWarning"
										tag="p"
										step="2xs"
										color="warning"
										:class="$style.warning"
										data-test-id="delete-user-agents-warning"
									>
										<N8nIcon icon="triangle-alert" :size="14" :class="$style.warningIcon" />
										<span>{{ agentsWarning }}</span>
									</N8nText>
								</div>
								<div v-if="operation === 'transfer'" class="pt-2xs">
									<N8nText color="text-dark">{{
										i18n.baseText('settings.users.transferWorkflowsAndCredentials.user')
									}}</N8nText>
									<ProjectSharing
										v-model="selectedProject"
										class="pt-2xs"
										:search-fn="searchFn"
										:filter-fn="filterFn"
										:placeholder="
											i18n.baseText('settings.users.transferWorkflowsAndCredentials.placeholder')
										"
									/>
								</div>
							</template>
						</N8nRadioGroupItem>
						<N8nRadioGroupItem value="delete" :aria-describedby="deleteDetailsId">
							<template #label>
								<N8nText color="text-dark">{{
									i18n.baseText('settings.users.deleteData')
								}}</N8nText>
							</template>
							<template #content>
								<N8nText
									:id="deleteDetailsId"
									tag="p"
									step="2xs"
									color="text-light"
									:class="$style.includes"
									data-test-id="delete-user-delete-includes"
								>
									{{ deleteIncludes }}
								</N8nText>
								<div v-if="operation === 'delete'" class="pt-2xs" data-test-id="delete-data-input">
									<N8nInputLabel :label="i18n.baseText('settings.users.deleteConfirmationMessage')">
										<N8nInput
											v-model="deleteConfirmText"
											:placeholder="i18n.baseText('settings.users.deleteConfirmationText')"
										/>
									</N8nInputLabel>
								</div>
							</template>
						</N8nRadioGroupItem>
					</N8nRadioGroup>
				</div>
			</form>
		</N8nDialogBody>
		<N8nDialogFooter>
			<N8nButton
				type="submit"
				form="delete-user-form"
				variant="destructive"
				:loading="loading"
				:disabled="!enabled"
				:label="i18n.baseText('settings.users.delete')"
				data-test-id="confirm-delete-user-button"
			/>
		</N8nDialogFooter>
	</N8nDialog>
</template>

<style lang="scss" module>
.content {
	> *:not(:last-child) {
		margin-bottom: var(--spacing--sm);
	}
}

.includes {
	margin: 0;
	padding-top: var(--spacing--4xs);
}

.warning {
	display: flex;
	align-items: flex-start;
	gap: var(--spacing--3xs);
	margin: 0;
	padding-top: var(--spacing--3xs);
}

.warningIcon {
	flex-shrink: 0;
	margin-top: var(--spacing--5xs);
}

.innerContent {
	> * {
		margin-bottom: var(--spacing--2xs);
	}
}
</style>
