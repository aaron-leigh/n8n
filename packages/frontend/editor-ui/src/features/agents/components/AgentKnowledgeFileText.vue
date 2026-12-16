<script setup lang="ts">
import type { KnowledgeFileContentDto } from '@n8n/api-types';
import { N8nButton, N8nLoading2, N8nText, N8nVisuallyHidden } from '@n8n/design-system';
import { useI18n } from '@n8n/i18n';

/**
 * The text of a knowledge file, with its loading, failed and empty states. The file viewer
 * and the collection preview show the same states, so both use this component.
 */
const props = defineProps<{
	fileName: string;
	content: KnowledgeFileContentDto | null;
	loading: boolean;
	loadFailed: boolean;
	/** The file has no text. */
	empty: boolean;
}>();

const emit = defineEmits<{ retry: [] }>();

const i18n = useI18n();
</script>

<template>
	<div v-if="props.loading" role="status" :class="$style.state">
		<N8nVisuallyHidden>
			{{
				i18n.baseText('agents.builder.files.viewer.loading', {
					interpolate: { name: props.fileName },
				})
			}}
		</N8nVisuallyHidden>
		<N8nLoading2 :rows="6" :class="$style.skeleton" />
	</div>
	<div v-else-if="props.loadFailed" :class="$style.state">
		<N8nText role="alert" step="sm">
			{{
				i18n.baseText('agents.builder.files.viewer.loadError', {
					interpolate: { name: props.fileName },
				})
			}}
		</N8nText>
		<N8nButton variant="outline" data-testid="agent-knowledge-file-retry" @click="emit('retry')">
			{{ i18n.baseText('generic.retry') }}
		</N8nButton>
	</div>
	<div v-else-if="props.content" :class="$style.content">
		<N8nText v-if="props.empty" step="sm">
			{{ i18n.baseText('agents.builder.files.viewer.empty') }}
		</N8nText>
		<pre v-else :class="$style.text" data-testid="agent-knowledge-file-content">{{
			props.content.content
		}}</pre>
	</div>
</template>

<style module lang="scss">
.state,
.content {
	display: flex;
	flex-direction: column;
	gap: var(--spacing--xs);
}

.state {
	align-items: flex-start;
}

.skeleton {
	width: 100%;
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
</style>
