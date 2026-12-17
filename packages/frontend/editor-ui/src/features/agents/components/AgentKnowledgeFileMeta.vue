<script setup lang="ts">
import { N8nText } from '@n8n/design-system';
import { useI18n } from '@n8n/i18n';
import { computed } from 'vue';

import TimeAgo from '@/app/components/TimeAgo.vue';
import {
	formatKnowledgeFileSize,
	getKnowledgeFileTypeLabel,
	type KnowledgeFileSummary,
} from '@/features/agents/utils/knowledgeFile';

/**
 * The type, the size and the last change of a file, on one line. A replace stores a new file,
 * so the date of the file is the date of its last change.
 */
const props = defineProps<{
	file: KnowledgeFileSummary & { createdAt?: string };
}>();

const i18n = useI18n();

const type = computed(() => getKnowledgeFileTypeLabel(props.file, i18n));
const size = computed(() => formatKnowledgeFileSize(props.file.fileSizeBytes, i18n));
</script>

<template>
	<N8nText
		tag="p"
		step="2xs"
		color="text-light"
		:class="$style.meta"
		data-testid="knowledge-file-meta"
	>
		<!-- The clipped inset hides the dot of an item that starts a line. -->
		<span :class="$style.items">
			<span :class="$style.item" data-testid="knowledge-file-meta-type">{{ type }}</span>
			<span :class="$style.item" data-testid="knowledge-file-meta-size">{{ size }}</span>
			<span
				v-if="props.file.createdAt"
				:class="$style.item"
				data-testid="knowledge-file-meta-updated"
			>
				{{ i18n.baseText('agents.builder.files.updatedLabel') }}
				<!-- The age answers "is this file old?". The component gives the exact time on hover. -->
				<TimeAgo :date="props.file.createdAt" />
			</span>
		</span>
	</N8nText>
</template>

<style module lang="scss">
.meta {
	margin: 0;
	overflow: hidden;
}

.items {
	--knowledge-file-meta--gap: var(--spacing--sm);

	display: flex;
	flex-wrap: wrap;
	margin-inline-start: calc(-1 * var(--knowledge-file-meta--gap));
}

.item {
	position: relative;
	padding-inline-start: var(--knowledge-file-meta--gap);
	white-space: nowrap;

	&::before {
		content: '·';
		position: absolute;
		inset-inline-start: 0;
		width: var(--knowledge-file-meta--gap);
		text-align: center;
	}
}
</style>
