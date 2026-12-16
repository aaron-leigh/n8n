<script setup lang="ts">
import { N8nButton } from '@n8n/design-system';
import { useI18n } from '@n8n/i18n';

/**
 * Counts what a row with items can still add, for the `afterAdd` slot of `AgentChipRow`.
 * Without it, a user learns that more items exist only after a click on the add button.
 */
const props = defineProps<{
	count: number;
	testId?: string;
}>();

const emit = defineEmits<{ click: [] }>();

const i18n = useI18n();
</script>

<template>
	<!-- Underlined: a control with the look of the text beside it does not read as a control. -->
	<N8nButton
		variant="ghost"
		size="small"
		:class="$style.link"
		:data-testid="props.testId"
		@click="emit('click')"
	>
		{{
			i18n.baseText('agents.builder.suggestions.moreAvailable', {
				interpolate: { count: props.count },
			})
		}}
	</N8nButton>
</template>

<style module lang="scss">
.link {
	--button--color: var(--text-color--subtler);

	text-decoration: underline;
	text-underline-offset: var(--spacing--5xs);
}
</style>
