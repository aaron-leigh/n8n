<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue';
import { useElementSize } from '@vueuse/core';
import {
	KNOWLEDGE_FILE_CONTENT_MAX_BYTES,
	type KnowledgeCollectionFileDto,
	type KnowledgeFileContentDto,
} from '@n8n/api-types';
import {
	N8nButton,
	N8nCallout,
	N8nEmptyState,
	N8nIcon,
	N8nListbox,
	N8nListboxItem,
	N8nLoading2,
	N8nSidebar,
	N8nText,
	N8nVisuallyHidden,
} from '@n8n/design-system';
import type { IconName } from '@n8n/design-system';
import { useLatestFetch } from '@n8n/composables/useLatestFetch';
import { useI18n } from '@n8n/i18n';
import { useRootStore } from '@n8n/stores/useRootStore';
import { formatMbOrGb } from '@n8n/utils/number/bytes';

import TimeAgo from '@/app/components/TimeAgo.vue';
import AgentKnowledgeFileMeta from '@/features/agents/components/AgentKnowledgeFileMeta.vue';
import {
	getKnowledgeFileKind,
	type KnowledgeFileKind,
} from '@/features/agents/utils/knowledgeFile';
import {
	getCollectionFileContent,
	listCollectionFiles,
} from '@/features/shared/knowledge/collections.api';

/**
 * Shows the files of a collection and the text of one file, so a user can look inside a
 * collection before the agent gets it. Read-only: the collection page changes the files.
 */
const props = defineProps<{
	projectId: string;
	collectionId: string;
	description?: string;
}>();

const FILE_ICONS: Record<KnowledgeFileKind, IconName> = {
	csv: 'file-code',
	pdf: 'file',
	markdown: 'scroll-text',
	txt: 'file-text',
	other: 'file',
};

/** Under this width in pixels, the file list sits above the text and not beside it. */
const STACKED_MAX_WIDTH = 560;

const i18n = useI18n();
const rootStore = useRootStore();
const root = useTemplateRef('root');
const { width: rootWidth } = useElementSize(root);
// A resizable sidebar has no use above the text, so the list is then a plain block.
const stacked = computed(() => rootWidth.value > 0 && rootWidth.value < STACKED_MAX_WIDTH);
const sidebarProps = computed(() => ({
	label: i18n.baseText('agents.builder.collections.preview.filesLabel'),
	minWidth: 200,
	maxWidth: 400,
	widthStorageId: 'n8n-collection-preview-sidebar-width',
}));

const files = ref<KnowledgeCollectionFileDto[]>([]);
const filesLoading = ref(false);
const filesFailed = ref(false);
const selectedFileId = ref<string>();
const content = ref<KnowledgeFileContentDto | null>(null);
const contentLoading = ref(false);
const contentFailed = ref(false);
const { next: nextFilesRead } = useLatestFetch();
const { next: nextContentRead } = useLatestFetch();

const selectedFile = computed(() => files.value.find(({ id }) => id === selectedFileId.value));
const selectedKind = computed(() =>
	selectedFile.value ? getKnowledgeFileKind(selectedFile.value) : 'other',
);
// A cut text that starts with blank lines still has text after the cut.
const isContentEmpty = computed(
	() => content.value !== null && !content.value.truncated && content.value.content.trim() === '',
);

function iconFor(file: KnowledgeCollectionFileDto) {
	return FILE_ICONS[getKnowledgeFileKind(file)];
}

async function loadFiles() {
	const { projectId, collectionId } = props;
	const isLatest = nextFilesRead();
	filesLoading.value = true;
	filesFailed.value = false;
	files.value = [];
	selectedFileId.value = undefined;
	try {
		const { data } = await listCollectionFiles(rootStore.restApiContext, projectId, collectionId);
		if (!isLatest()) return;
		files.value = data;
		// The first file opens, so the user sees text without a second click.
		selectedFileId.value = data[0]?.id;
	} catch {
		if (isLatest()) filesFailed.value = true;
	} finally {
		if (isLatest()) filesLoading.value = false;
	}
}

async function loadContent() {
	const fileId = selectedFileId.value;
	const isLatest = nextContentRead();
	content.value = null;
	contentFailed.value = false;
	if (!fileId) {
		contentLoading.value = false;
		return;
	}
	contentLoading.value = true;
	try {
		const loaded = await getCollectionFileContent(
			rootStore.restApiContext,
			props.projectId,
			props.collectionId,
			fileId,
		);
		if (isLatest()) content.value = loaded;
	} catch {
		if (isLatest()) contentFailed.value = true;
	} finally {
		if (isLatest()) contentLoading.value = false;
	}
}

watch(() => [props.projectId, props.collectionId], loadFiles, { immediate: true });
watch(selectedFileId, loadContent);

function onSelect(fileId: unknown) {
	if (typeof fileId === 'string') selectedFileId.value = fileId;
}
</script>

<template>
	<div ref="root" :class="$style.preview" data-testid="agent-collection-preview">
		<N8nText
			v-if="props.description"
			tag="p"
			size="small"
			color="text-light"
			:class="$style.description"
			data-testid="agent-collection-preview-description"
		>
			{{ props.description }}
		</N8nText>

		<div v-if="filesLoading" role="status" :class="$style.state">
			<N8nVisuallyHidden>
				{{ i18n.baseText('agents.builder.collections.preview.loading') }}
			</N8nVisuallyHidden>
			<N8nLoading2 :rows="6" :class="$style.skeleton" />
		</div>
		<div v-else-if="filesFailed" :class="$style.state">
			<N8nText role="alert" size="small">
				{{ i18n.baseText('agents.builder.collections.preview.loadError') }}
			</N8nText>
			<N8nButton variant="outline" data-testid="agent-collection-preview-retry" @click="loadFiles">
				{{ i18n.baseText('generic.retry') }}
			</N8nButton>
		</div>
		<N8nEmptyState
			v-else-if="files.length === 0"
			:icon="{ type: 'icon', value: 'file' }"
			:heading="i18n.baseText('settings.context.collections.files.empty')"
			:description="i18n.baseText('agents.builder.collections.preview.empty')"
			:class="$style.empty"
			data-testid="agent-collection-preview-empty"
		/>
		<div v-else :class="[$style.columns, { [$style.columnsStacked]: stacked }]">
			<component
				:is="stacked ? 'div' : N8nSidebar"
				v-bind="stacked ? {} : sidebarProps"
				:class="stacked ? $style.fileListStacked : $style.sidebar"
			>
				<N8nListbox
					:model-value="selectedFileId"
					:label="i18n.baseText('agents.builder.collections.preview.filesLabel')"
					@update:model-value="onSelect"
				>
					<N8nListboxItem
						v-for="file in files"
						:key="file.id"
						:value="file.id"
						:title="file.fileName"
						data-testid="agent-collection-preview-file"
					>
						<template #leading>
							<N8nIcon :icon="iconFor(file)" />
						</template>
						<span :class="$style.fileRowName" data-testid="agent-collection-preview-file-name">{{
							file.fileName
						}}</span>
						<N8nText
							tag="span"
							size="xsmall"
							color="text-light"
							:class="$style.fileRowAge"
							data-testid="agent-collection-preview-file-age"
						>
							<TimeAgo :date="file.createdAt" />
						</N8nText>
					</N8nListboxItem>
				</N8nListbox>
			</component>

			<div :class="$style.content" data-testid="agent-collection-preview-content">
				<div v-if="selectedFile" :class="$style.fileHeader">
					<N8nText bold :class="$style.fileName">{{ selectedFile.fileName }}</N8nText>
					<AgentKnowledgeFileMeta :file="selectedFile" />
				</div>

				<div :class="$style.fileBody">
					<div v-if="contentLoading" role="status" :class="$style.state">
						<N8nVisuallyHidden>
							{{
								i18n.baseText('agents.builder.files.viewer.loading', {
									interpolate: { name: selectedFile?.fileName ?? '' },
								})
							}}
						</N8nVisuallyHidden>
						<N8nLoading2 :rows="6" :class="$style.skeleton" />
					</div>
					<div v-else-if="contentFailed" :class="$style.state">
						<N8nText role="alert" size="small">
							{{
								i18n.baseText('agents.builder.files.viewer.loadError', {
									interpolate: { name: selectedFile?.fileName ?? '' },
								})
							}}
						</N8nText>
						<N8nButton
							variant="outline"
							data-testid="agent-collection-preview-file-retry"
							@click="loadContent"
						>
							{{ i18n.baseText('generic.retry') }}
						</N8nButton>
					</div>
					<template v-else-if="content">
						<!-- A note, not the callout's default alert: the text is not an error. -->
						<N8nCallout v-if="selectedKind === 'pdf'" theme="info" role="note">
							{{ i18n.baseText('agents.builder.files.viewer.pdfNote') }}
						</N8nCallout>
						<N8nCallout v-if="content.truncated" theme="info" role="note">
							{{
								i18n.baseText('agents.builder.files.viewer.truncated', {
									interpolate: { size: formatMbOrGb(KNOWLEDGE_FILE_CONTENT_MAX_BYTES) },
								})
							}}
						</N8nCallout>
						<N8nText v-if="isContentEmpty" size="small">
							{{ i18n.baseText('agents.builder.files.viewer.empty') }}
						</N8nText>
						<pre v-else :class="$style.text" data-testid="agent-collection-preview-text">{{
							content.content
						}}</pre>
					</template>
				</div>
			</div>
		</div>
	</div>
</template>

<style module lang="scss">
.preview {
	display: flex;
	flex-direction: column;
	height: 100%;
	min-height: 0;
}

.description {
	margin: 0;
	padding: var(--spacing--xs) var(--spacing--lg);
	border-bottom: var(--border);
}

.columns {
	display: flex;
	flex: 1 1 auto;
	min-height: 0;
}

.sidebar {
	flex-shrink: 0;
}

.content {
	display: flex;
	flex: 1 1 0;
	flex-direction: column;
	min-width: 0;
	min-height: 0;
}

/** The text scrolls under the name and the details of the file, which stay in view. */
.fileBody {
	display: flex;
	flex: 1 1 auto;
	flex-direction: column;
	gap: var(--spacing--xs);
	min-height: 0;
	padding: var(--spacing--xs) var(--spacing--lg) var(--spacing--sm);
	overflow-y: auto;
}

.fileRowName,
.fileRowAge {
	display: block;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.fileHeader {
	display: flex;
	flex-direction: column;
	flex-shrink: 0;
	gap: var(--spacing--4xs);
	min-width: 0;
	padding: var(--spacing--sm) var(--spacing--lg) var(--spacing--xs);
	border-bottom: var(--border);
}

.fileName {
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.state {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: var(--spacing--xs);
	padding: var(--spacing--sm) var(--spacing--lg);
}

.fileBody > .state {
	padding: 0;
}

.skeleton {
	width: 100%;
}

.empty {
	margin: auto;
}

.text {
	margin: 0;
	color: var(--text-color);
	font-family: var(--font-family--monospace);
	font-size: var(--font-size--xs);
	line-height: var(--line-height--xl);
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}

.columnsStacked {
	flex-direction: column;
}

.fileListStacked {
	flex-shrink: 0;
	max-height: 30%;
	padding: var(--spacing--2xs);
	overflow-y: auto;
	border-block-end: var(--border);
	background-color: var(--background--subtle);
}
</style>
