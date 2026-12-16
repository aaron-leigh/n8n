<script setup lang="ts">
import type { KnowledgeFileContentDto } from '@n8n/api-types';
import { N8nButton, N8nIcon } from '@n8n/design-system';
import { useI18n } from '@n8n/i18n';
import { computed } from 'vue';

import AgentKnowledgeFileMeta from '@/features/agents/components/AgentKnowledgeFileMeta.vue';
import AgentKnowledgeFileNotes from '@/features/agents/components/AgentKnowledgeFileNotes.vue';
import AgentKnowledgeFileText from '@/features/agents/components/AgentKnowledgeFileText.vue';
import AgentModal from '@/features/agents/components/modals/AgentModal.vue';
import { useAgentTelemetry } from '@/features/agents/composables/useAgentTelemetry';
import { useKnowledgeFileContent } from '@/features/agents/composables/useKnowledgeFileContent';
import type { KnowledgeFileSummary } from '@/features/agents/utils/knowledgeFile';

const props = withDefaults(
	defineProps<{
		open: boolean;
		/** With `createdAt`, the viewer shows when the file last changed. */
		file: (KnowledgeFileSummary & { createdAt?: string }) | null;
		/** Each open and each retry calls it. */
		loadContent: (file: KnowledgeFileSummary) => Promise<KnowledgeFileContentDto>;
		source: 'agent' | 'collection';
		canDelete?: boolean;
		deleting?: boolean;
	}>(),
	{
		canDelete: false,
		deleting: false,
	},
);

const emit = defineEmits<{
	'update:open': [value: boolean];
	/** The host asks for the confirmation. */
	delete: [];
}>();

const i18n = useI18n();
const agentTelemetry = useAgentTelemetry();

const fileName = computed(() => props.file?.fileName ?? '');

const { content, loading, loadFailed, isEmpty, kind, load } = useKnowledgeFileContent({
	file: () => props.file,
	active: () => props.open,
	loadContent: async (file) => await props.loadContent(file),
	onFirstLoad: (loaded) =>
		agentTelemetry.trackOpenedKnowledgeFile({
			source: props.source,
			fileType: kind.value,
			truncated: loaded.truncated,
		}),
});
</script>

<template>
	<AgentModal
		:open="props.open"
		:title="fileName"
		:show-cancel="false"
		:busy="props.deleting"
		body-tone="subtle"
		body-max-height="calc(var(--spacing--5xl) * 2)"
		data-testid="agent-knowledge-file-modal"
		@update:open="emit('update:open', $event)"
	>
		<!-- Above the body and not beside the title: a long file name leaves no room there. -->
		<template v-if="props.file" #headerNotice>
			<AgentKnowledgeFileMeta :file="props.file" />
			<AgentKnowledgeFileNotes v-if="content" :kind="kind" :truncated="content.truncated" />
		</template>

		<AgentKnowledgeFileText
			:file-name="fileName"
			:content="content"
			:loading="loading"
			:load-failed="loadFailed"
			:empty="isEmpty"
			@retry="load"
		/>

		<template v-if="props.canDelete" #footerLeft>
			<N8nButton
				variant="ghost"
				:class="$style.deleteButton"
				:loading="props.deleting"
				data-testid="agent-knowledge-file-delete"
				@click="emit('delete')"
			>
				<template #icon><N8nIcon icon="trash-2" :size="16" /></template>
				{{ i18n.baseText('agents.builder.files.delete') }}
			</N8nButton>
		</template>
	</AgentModal>
</template>

<style module lang="scss">
.deleteButton {
	--button--color: var(--text-color--danger);
}
</style>
