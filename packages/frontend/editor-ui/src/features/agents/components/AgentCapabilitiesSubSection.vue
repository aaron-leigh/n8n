<script setup lang="ts">
import { useId } from 'vue';

import { N8nButton, N8nItem, N8nText } from '@n8n/design-system';
import { useI18n } from '@n8n/i18n';

import AgentChipRow from './AgentChipRow.vue';

const props = withDefaults(
	defineProps<{
		title: string;
		description: string;
		itemCount: number;
		/** Accessible label and tooltip for the add button when the group has items. */
		addLabel: string;
		addButtonTestId?: string;
		/** Plain text after the add button, such as "6 more available". */
		addHint?: string;
		disabled?: boolean;
	}>(),
	{
		addButtonTestId: undefined,
		addHint: undefined,
		disabled: false,
	},
);

defineSlots<{
	default?: () => unknown;
	/** Shows only while the list is empty. */
	suggestions?: () => unknown;
}>();

const emit = defineEmits<{
	add: [];
}>();

const i18n = useI18n();
const hintId = useId();
</script>

<template>
	<N8nItem
		:title="props.title"
		:description="props.description"
		:orientation="props.itemCount > 0 ? 'vertical' : 'auto'"
		stack-below="compact"
	>
		<template #actions>
			<AgentChipRow
				v-if="props.itemCount > 0"
				:class="$style.chips"
				:label="props.title"
				:show-label="false"
				:item-count="props.itemCount"
				:add-label="props.addLabel"
				:add-button-test-id="props.addButtonTestId"
				:add-hint="props.addHint"
				:disabled="props.disabled"
				@add="emit('add')"
			>
				<slot />
			</AgentChipRow>
			<div v-else :class="$style.emptyActions">
				<N8nButton
					variant="ghost"
					size="medium"
					icon="plus"
					:disabled="props.disabled"
					focusable-when-disabled
					:data-testid="props.addButtonTestId"
					:aria-label="props.addLabel"
					:aria-describedby="props.addHint ? hintId : undefined"
					@click="emit('add')"
				>
					{{ i18n.baseText('generic.add') }}
				</N8nButton>
				<slot name="suggestions" />
				<N8nText
					v-if="props.addHint"
					:id="hintId"
					:class="$style.hint"
					size="small"
					color="text-light"
					:data-testid="props.addButtonTestId ? `${props.addButtonTestId}-hint` : undefined"
				>
					{{ props.addHint }}
				</N8nText>
			</div>
		</template>
	</N8nItem>
</template>

<style module lang="scss">
.chips {
	flex: 1 1 auto;
	min-width: 0;
}

.emptyActions {
	display: flex;
	align-items: center;
	gap: var(--spacing--3xs);
}

.hint {
	white-space: nowrap;
}

@container n8n-item (width < 25rem) {
	.emptyActions {
		margin-inline-start: calc(-1 * var(--spacing--xs));
	}
}
</style>
