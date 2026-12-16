import { computed, provide, ref, watch, type Ref } from 'vue';
import { useLatestFetch } from '@n8n/composables/useLatestFetch';
import { useRootStore } from '@n8n/stores/useRootStore';

import { AGENT_SKILL_SUGGESTIONS_KEY } from '@/features/agents/components/agentBuilderInjectionKeys';
import { listAttachableSkills } from '@/features/agents/composables/useAgentApi';

/** The empty row names this many skills. The rest are behind the "more" chip. */
const MAX_SUGGESTED_SKILLS = 3;

/**
 * Provides the skills that the empty Skills row suggests. Without them, a user learns that
 * skills exist only after a click on "Add skill".
 */
export function useAgentSkillSuggestions(options: {
	agentId: Ref<string>;
	/** False while the agent loads. Its skills are not known yet, so the row looks empty. */
	initialized: Ref<boolean>;
	/** A new agent has no database row, so the server cannot list skills for it. */
	isUnsaved: Ref<boolean>;
	canEdit: Ref<boolean>;
	attachedSkillIds: Ref<string[]>;
	attach: (skillId: string) => Promise<void>;
}) {
	const rootStore = useRootStore();
	const attachable = ref<Array<{ id: string; name: string; description: string }>>([]);
	const { next: nextRead } = useLatestFetch();

	const isRowEmpty = computed(() => options.attachedSkillIds.value.length === 0);

	watch(
		[options.agentId, options.initialized, options.isUnsaved, options.canEdit],
		async ([agentId, initialized, isUnsaved, canEdit]) => {
			const isLatest = nextRead();
			attachable.value = [];
			if (!agentId || !initialized || isUnsaved || !canEdit) return;
			try {
				const skills = await listAttachableSkills(rootStore.restApiContext, agentId);
				if (isLatest()) {
					attachable.value = skills.map(({ id, name, description }) => ({ id, name, description }));
				}
			} catch {
				// The suggestions are a hint. The "Add skill" picker reports a failed read.
			}
		},
		{ immediate: true },
	);

	// The list is read once for an agent, so a skill that the user attached later is left out here.
	const available = computed(() => {
		const attached = new Set(options.attachedSkillIds.value);
		return attachable.value.filter(({ id }) => !attached.has(id));
	});
	const suggested = computed(() =>
		isRowEmpty.value ? available.value.slice(0, MAX_SUGGESTED_SKILLS) : [],
	);

	provide(AGENT_SKILL_SUGGESTIONS_KEY, {
		skills: suggested,
		moreCount: computed(() =>
			isRowEmpty.value ? available.value.length - suggested.value.length : 0,
		),
		moreAvailableCount: computed(() => (isRowEmpty.value ? 0 : available.value.length)),
		attach: options.attach,
	});
}
