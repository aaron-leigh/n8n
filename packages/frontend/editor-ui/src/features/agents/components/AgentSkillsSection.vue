<script setup lang="ts">
import type { AgentConfigValidationIssue } from '@n8n/api-types';
import { N8nTooltip } from '@n8n/design-system';
import { useI18n } from '@n8n/i18n';
import { computed, inject } from 'vue';

import { WORKFLOWS_IN_SKILLS_EXPERIMENT } from '@/app/constants/experiments';
import { usePostHog } from '@/app/stores/posthog.store';
import { useAgentCapabilityIssueMessages } from '../composables/useAgentCapabilityIssueMessages';
import type { AgentJsonToolRef, AgentSkill } from '../types';
import { findDirectlyAttachedMentions } from '@/features/agents/utils/skillWorkflows';
import { AGENT_SKILL_SUGGESTIONS_KEY } from '@/features/agents/components/agentBuilderInjectionKeys';
import AgentCapabilitiesSubSection from './AgentCapabilitiesSubSection.vue';
import AgentChipRow from './AgentChipRow.vue';
import AgentMoreAvailableLink from './AgentMoreAvailableLink.vue';
import type { AgentCapabilityRowVariant } from './AgentCapabilitiesSection.vue';
import AgentRemovableChip from './AgentRemovableChip.vue';
import AgentSuggestedChips from './AgentSuggestedChips.vue';

const props = withDefaults(
	defineProps<{
		/** In ref order. A skill has no on/off toggle: a ref is attached or it is not. */
		skills: Array<{ id: string; skill: AgentSkill }>;
		disabled?: boolean;
		/** Shows the row label. Applies to the `chipRow` variant only. */
		showLabel?: boolean;
		validationIssues?: AgentConfigValidationIssue[];
		outdatedSkillIds?: string[];
		tools?: AgentJsonToolRef[];
		rowVariant?: AgentCapabilityRowVariant;
	}>(),
	{
		disabled: false,
		showLabel: true,
		validationIssues: () => [],
		outdatedSkillIds: () => [],
		tools: () => [],
		rowVariant: 'subSection',
	},
);

const emit = defineEmits<{
	'open-skill': [id: string];
	'add-skill': [];
	'remove-skill': [id: string];
}>();

const i18n = useI18n();
const suggestions = inject(AGENT_SKILL_SUGGESTIONS_KEY, null);
function suggestionAriaLabel(skill: { name: string }) {
	return i18n.baseText('agents.builder.skills.suggestions.addAriaLabel', {
		interpolate: { name: skill.name },
	});
}
const suggestedSkills = computed(() =>
	props.skills.length === 0 && !props.disabled ? (suggestions?.skills.value ?? []) : [],
);
const moreAvailableCount = computed(() =>
	props.skills.length > 0 && !props.disabled ? (suggestions?.moreAvailableCount.value ?? 0) : 0,
);
const { groupIssueMessages } = useAgentCapabilityIssueMessages(() => props.validationIssues);
const skillIssueMessages = computed(() =>
	groupIssueMessages('skill', (issue) => issue.capability.id),
);
const outdatedSkillIds = computed(() => new Set(props.outdatedSkillIds));
const outdatedWarning = computed(() => [i18n.baseText('agents.builder.skills.outdated.warning')]);
const posthogStore = usePostHog();
const alreadyAttachedNotes = computed(() => {
	const notes = new Map<string, string>();
	if (
		!posthogStore.isVariantEnabled(
			WORKFLOWS_IN_SKILLS_EXPERIMENT.name,
			WORKFLOWS_IN_SKILLS_EXPERIMENT.variant,
		)
	)
		return notes;
	for (const { id, skill } of props.skills) {
		const attached = findDirectlyAttachedMentions(skill, props.tools);
		if (attached.length === 0) continue;
		notes.set(
			id,
			i18n.baseText('agents.builder.skills.workflowsAlreadyAttached', {
				interpolate: {
					workflows: attached.map(({ name, workflowId }) => name || workflowId).join(', '),
				},
				adjustToNumber: attached.length,
			}),
		);
	}
	return notes;
});
</script>

<template>
	<component
		:is="props.rowVariant === 'chipRow' ? AgentChipRow : AgentCapabilitiesSubSection"
		v-bind="
			props.rowVariant === 'chipRow'
				? { label: i18n.baseText('agents.builder.skills.title'), showLabel: props.showLabel }
				: {
						title: i18n.baseText('agents.builder.skills.title'),
						description: i18n.baseText('agents.builder.skills.description'),
					}
		"
		:item-count="skills.length"
		:add-label="i18n.baseText('agents.builder.skills.add')"
		add-button-test-id="agent-capabilities-add-skill"
		:disabled="props.disabled"
		@add="emit('add-skill')"
	>
		<template v-if="moreAvailableCount > 0" #afterAdd>
			<AgentMoreAvailableLink
				:count="moreAvailableCount"
				test-id="agent-skills-more-available"
				@click="emit('add-skill')"
			/>
		</template>
		<template v-if="suggestedSkills.length > 0" #suggestions>
			<AgentSuggestedChips
				:items="suggestedSkills"
				:more-count="suggestions?.moreCount.value ?? 0"
				:label="i18n.baseText('agents.builder.skills.suggestions.label')"
				:add-aria-label="suggestionAriaLabel"
				test-id="agent-skills-suggestion"
				@add="suggestions?.attach($event.id)"
				@more="emit('add-skill')"
			>
				<template #tooltip="{ item }">
					<div>{{ item.name }}</div>
					<div v-if="item.description">{{ item.description }}</div>
				</template>
			</AgentSuggestedChips>
		</template>
		<div v-for="{ id, skill } in skills" :key="id" :class="$style.chipGroup">
			<N8nTooltip :disabled="!alreadyAttachedNotes.has(id)" placement="bottom" as-child>
				<AgentRemovableChip
					icon="book-open"
					:name="skill.name || id"
					:action-label="i18n.baseText('agents.builder.skills.detach')"
					:action-aria-label="
						i18n.baseText('agents.pillField.remove', { interpolate: { name: skill.name || id } })
					"
					:invalid="(skillIssueMessages.get(id) ?? []).length > 0"
					:invalid-reasons="skillIssueMessages.get(id) ?? []"
					:warning="outdatedSkillIds.has(id)"
					:warning-reasons="outdatedSkillIds.has(id) ? outdatedWarning : []"
					:disabled="props.disabled"
					:class="$style.skillChip"
					test-id="agent-capabilities-skill-row"
					@open="emit('open-skill', id)"
					@remove="emit('remove-skill', id)"
				/>
				<template #content>{{ alreadyAttachedNotes.get(id) }}</template>
			</N8nTooltip>
		</div>
	</component>
</template>

<style module lang="scss">
.chipGroup {
	display: inline-flex;
	align-items: center;
	flex-wrap: nowrap;
	gap: var(--spacing--3xs);
	min-width: 0;
	max-width: min(var(--spacing--5xl), 100%);

	> .skillChip {
		width: 100%;
	}
}
</style>
