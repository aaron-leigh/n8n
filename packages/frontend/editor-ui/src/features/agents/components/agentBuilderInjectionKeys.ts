import type { ComputedRef, InjectionKey } from 'vue';
import type { AgentConfigValidationIssue } from '@n8n/api-types';
import type { AgentTestHandoffParams } from '@/features/ai/instanceAi/composables/useInstanceAiAgentTestHandoff';

/**
 * Provided by `AgentBuilderView`. Runs a write that changes the agent's saved config on the
 * server, such as applying an eval suggestion. The builder saves its pending edits first and
 * locks editing while the write runs. It always reloads the config afterwards, even if the
 * write threw: the server may have saved before a later step failed, and the editor must not
 * keep the old config hash.
 */
export type AgentConfigWrite = <T>(write: () => Promise<T>) => Promise<T>;

export const AGENT_CONFIG_WRITE_KEY: InjectionKey<AgentConfigWrite> = Symbol('agentConfigWrite');

/** Scope standalone builder controls to the Agents UI. */
export const AGENT_BUILDER_STANDALONE_KEY: InjectionKey<boolean> = Symbol('agentBuilderStandalone');

export const OPEN_AGENT_PREVIEW_KEY: InjectionKey<{
	open: (sessionId?: string) => Promise<boolean>;
	canOpen: ComputedRef<boolean>;
	isRunnable: ComputedRef<boolean>;
	validationIssues: ComputedRef<AgentConfigValidationIssue[]>;
}> = Symbol('openAgentPreview');

export const AGENT_SESSION_ASSISTANT_KEY: InjectionKey<{
	isAvailable: ComputedRef<boolean>;
	handoff: (params: AgentTestHandoffParams) => Promise<boolean>;
}> = Symbol('agentSessionAssistant');

/**
 * Provided by `AgentBuilderView`. Skills that the agent can use and does not use yet. The empty
 * Skills row shows them. A host that does not provide the key shows no suggestions.
 */
export const AGENT_SKILL_SUGGESTIONS_KEY: InjectionKey<{
	skills: ComputedRef<Array<{ id: string; name: string; description?: string }>>;
	/** Skills that the empty row does not name. */
	moreCount: ComputedRef<number>;
	/** Skills that the agent can still add. Zero while the row is empty. */
	moreAvailableCount: ComputedRef<number>;
	attach: (skillId: string) => Promise<void>;
}> = Symbol('agentSkillSuggestions');
