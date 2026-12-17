<script setup lang="ts" generic="T extends { id: string; name: string }">
import { N8nTooltip } from '@n8n/design-system';

import AgentChipButton from './AgentChipButton.vue';

/**
 * Names what an empty row can add, for the `suggestions` slot of `AgentChipRow`. A click on a
 * chip adds the item. The chips follow the add button of the row, after a divider.
 */
const props = defineProps<{
	items: T[];
	/** Names the list for assistive technology, such as "Collections you can add". */
	label: string;
	/** Names the action of a chip, such as "Add Handbook". */
	addAriaLabel: (item: T) => string;
	/** Set on each chip. The list gets `<testId>s`. */
	testId: string;
}>();

const emit = defineEmits<{
	add: [item: T];
}>();

defineSlots<{
	/** More about one item, such as its description. */
	tooltip?: (props: { item: T }) => unknown;
}>();
</script>

<template>
	<span :class="$style.divider" aria-hidden="true" />
	<ul role="list" :class="$style.list" :aria-label="props.label" :data-testid="`${props.testId}s`">
		<li v-for="item in props.items" :key="item.id" :class="$style.item">
			<N8nTooltip placement="top" as-child :disabled="!$slots.tooltip">
				<AgentChipButton
					variant="suggestion"
					icon="plus"
					:aria-label="props.addAriaLabel(item)"
					:data-testid="props.testId"
					@click="emit('add', item)"
				>
					{{ item.name }}
				</AgentChipButton>
				<template #content>
					<!-- One block, so the tooltip does not center a short line above a long one. -->
					<div :class="$style.tooltip">
						<slot name="tooltip" :item="item" />
					</div>
				</template>
			</N8nTooltip>
		</li>
	</ul>
</template>

<style module lang="scss">
.divider {
	flex-shrink: 0;
	align-self: center;
	width: 1px;
	height: var(--spacing--md);
	background-color: var(--border-color--subtle);
}

.tooltip {
	text-align: start;
}

/** The chips wrap with the add button, as items of the row. */
.list {
	display: contents;
	list-style: none;
}

.item {
	display: inline-flex;
	min-width: 0;
	/** Truncates a long name, as the chips of added items do. */
	max-width: min(var(--spacing--5xl), 100%);

	> * {
		max-width: 100%;
	}
}
</style>
