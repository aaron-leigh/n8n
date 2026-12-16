<script setup lang="ts">
import { KNOWLEDGE_FILE_CONTENT_MAX_BYTES } from '@n8n/api-types';
import { N8nCallout } from '@n8n/design-system';
import { useI18n } from '@n8n/i18n';
import { formatMbOrGb } from '@n8n/utils/number/bytes';

import type { KnowledgeFileKind } from '@/features/agents/utils/knowledgeFile';

/** Notes about the text of a knowledge file: a PDF shows as text, and a long file is cut. */
const props = defineProps<{
	kind: KnowledgeFileKind;
	truncated: boolean;
}>();

const i18n = useI18n();
</script>

<template>
	<!-- A note, not the callout's default alert: the text is not an error. -->
	<N8nCallout
		v-if="props.kind === 'pdf'"
		theme="info"
		role="note"
		data-testid="agent-knowledge-file-pdf-note"
	>
		{{ i18n.baseText('agents.builder.files.viewer.pdfNote') }}
	</N8nCallout>
	<N8nCallout
		v-if="props.truncated"
		theme="info"
		role="note"
		data-testid="agent-knowledge-file-truncated-note"
	>
		{{
			i18n.baseText('agents.builder.files.viewer.truncated', {
				interpolate: { size: formatMbOrGb(KNOWLEDGE_FILE_CONTENT_MAX_BYTES) },
			})
		}}
	</N8nCallout>
</template>
