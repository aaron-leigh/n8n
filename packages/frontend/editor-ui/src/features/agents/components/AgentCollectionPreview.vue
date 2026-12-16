<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue';
import { useElementSize } from '@vueuse/core';
import type { KnowledgeCollectionFileDto } from '@n8n/api-types';
import {
	N8nButton,
	N8nIcon,
	N8nListbox,
	N8nListboxItem,
	N8nLoading2,
	N8nSidebar,
	N8nText,
	N8nVisuallyHidden,
} from '@n8n/design-system';
import { useLatestFetch } from '@n8n/composables/useLatestFetch';
import { useI18n } from '@n8n/i18n';
import { useRootStore } from '@n8n/stores/useRootStore';

import TimeAgo from '@/app/components/TimeAgo.vue';
import AgentKnowledgeFileMeta from '@/features/agents/components/AgentKnowledgeFileMeta.vue';
import AgentKnowledgeFileNotes from '@/features/agents/components/AgentKnowledgeFileNotes.vue';
import AgentKnowledgeFileText from '@/features/agents/components/AgentKnowledgeFileText.vue';
import { useKnowledgeFileContent } from '@/features/agents/composables/useKnowledgeFileContent';
import { getKnowledgeFileIcon } from '@/features/agents/utils/knowledgeFile';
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

/**
 * Under this width in pixels, the file list sits above the text and not beside it. A container
 * query cannot do this: the wide layout is a resizable sidebar and the narrow one a plain block,
 * as in `AgentSkillFileNav`.
 */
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
const { next: nextFilesRead } = useLatestFetch();

const selectedFile = computed(() => files.value.find(({ id }) => id === selectedFileId.value));

const {
	content,
	loading: contentLoading,
	loadFailed: contentFailed,
	isEmpty: isContentEmpty,
	kind: selectedKind,
	load: loadContent,
} = useKnowledgeFileContent({
	file: selectedFile,
	loadContent: async (file) =>
		await getCollectionFileContent(
			rootStore.restApiContext,
			props.projectId,
			props.collectionId,
			file.id,
		),
});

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

watch(() => [props.projectId, props.collectionId], loadFiles, { immediate: true });

function onSelect(fileId: unknown) {
	if (typeof fileId === 'string') selectedFileId.value = fileId;
}
</script>

<template>
	<div ref="root" :class="$style.preview" data-testid="agent-collection-preview">
		<N8nText
			v-if="props.description"
			tag="p"
			step="2xs"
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
			<N8nText role="alert" step="sm">
				{{ i18n.baseText('agents.builder.collections.preview.loadError') }}
			</N8nText>
			<N8nButton variant="outline" data-testid="agent-collection-preview-retry" @click="loadFiles">
				{{ i18n.baseText('generic.retry') }}
			</N8nButton>
		</div>
		<!-- A line of text, as in the picker: no drop zone, because files are not added here. -->
		<N8nText
			v-else-if="files.length === 0"
			tag="p"
			step="sm"
			color="text-light"
			:class="$style.empty"
			data-testid="agent-collection-preview-empty"
		>
			{{ i18n.baseText('agents.builder.collections.preview.empty') }}
		</N8nText>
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
							<N8nIcon :icon="getKnowledgeFileIcon(file)" />
						</template>
						<span :class="$style.fileRowName" data-testid="agent-collection-preview-file-name">{{
							file.fileName
						}}</span>
						<N8nText
							tag="span"
							step="2xs"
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
					<AgentKnowledgeFileNotes
						v-if="content"
						:kind="selectedKind"
						:truncated="content.truncated"
					/>
					<AgentKnowledgeFileText
						:file-name="selectedFile?.fileName ?? ''"
						:content="content"
						:loading="contentLoading"
						:load-failed="contentFailed"
						:empty="isContentEmpty"
						@retry="loadContent"
					/>
				</div>
			</div>
		</div>
	</div>
</template>

<style module lang="scss">
@use '@n8n/design-system/css/mixins/mixins' as mixins;
@use '@n8n/design-system/css/mixins/utils' as utils;

.preview {
	display: flex;
	flex-direction: column;
	height: 100%;
	min-height: 0;
}

.description {
	margin: 0;
	padding: var(--spacing--xs) var(--spacing--lg);
	border-block-end: var(--border);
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
	@include mixins.scroll-bar;

	display: flex;
	flex: 1 1 auto;
	flex-direction: column;
	gap: var(--spacing--xs);
	min-height: 0;
	padding: var(--spacing--xs) var(--spacing--lg) var(--spacing--sm);
	overflow-y: auto;
	overscroll-behavior: contain;
	scrollbar-gutter: stable;
}

.fileRowName,
.fileRowAge {
	@include utils.utils-ellipsis;

	display: block;
}

.fileHeader {
	display: flex;
	flex-direction: column;
	flex-shrink: 0;
	gap: var(--spacing--4xs);
	min-width: 0;
	padding: var(--spacing--sm) var(--spacing--lg) var(--spacing--xs);
	border-block-end: var(--border);
}

.fileName {
	@include utils.utils-ellipsis;

	min-width: 0;
}

.state {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: var(--spacing--xs);
	padding: var(--spacing--sm) var(--spacing--lg);
}

.skeleton {
	width: 100%;
}

.empty {
	display: flex;
	flex: 1 1 auto;
	align-items: center;
	justify-content: center;
	margin: 0;
	padding: var(--spacing--lg);
	text-align: center;
}

.columnsStacked {
	flex-direction: column;
}

.fileListStacked {
	@include mixins.scroll-bar;

	flex-shrink: 0;
	max-height: 30%;
	padding: var(--spacing--2xs);
	overflow-y: auto;
	overscroll-behavior: contain;
	border-block-end: var(--border);
	background-color: var(--background--subtle);
}
</style>
