<script setup lang="ts" generic="T extends { id: string; name: string }">
import { N8nTooltip } from '@n8n/design-system';
import { useI18n } from '@n8n/i18n';

import AgentChipButton from './AgentChipButton.vue';

/**
 * Names what an empty row can add, for the `suggestions` slot of `AgentChipRow`. A click on a
 * chip adds the item. The last chip counts the items that the row does not name.
 */
const props = withDefaults(
	defineProps<{
		items: T[];
		/** The items that the row does not name. */
		moreCount?: number;
		/** Names the list for assistive technology, such as "Collections you can add". */
		label: string;
		/** Names the action of a chip, such as "Add Handbook". */
		addAriaLabel: (item: T) => string;
		/** Set on each chip. The list gets `<testId>s` and the last chip `<testId>s-more`. */
		testId: string;
	}>(),
	{ moreCount: 0 },
);

const emit = defineEmits<{
	add: [item: T];
	/** The user asks for the items that the row does not name. */
	more: [];
}>();

defineSlots<{
	/** More about one item, such as its description. */
	tooltip?: (props: { item: T }) => unknown;
}>();

const i18n = useI18n();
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
					<slot name="tooltip" :item="item" />
				</template>
			</N8nTooltip>
		</li>
		<li v-if="props.moreCount > 0" :class="$style.item">
			<AgentChipButton
				variant="suggestion"
				:data-testid="`${props.testId}s-more`"
				@click="emit('more')"
			>
				{{
					i18n.baseText('agents.builder.suggestions.more', {
						interpolate: { count: props.moreCount },
					})
				}}
			</AgentChipButton>
		</li>
	</ul>
</template>

<style module lang="scss">
.divider {
	flex-shrink: 0;
	align-self: center;
	width: var(--border-width);
	height: var(--spacing--md);
	background-color: var(--border-color--subtle);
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
