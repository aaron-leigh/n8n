<script setup lang="ts">
// Prototype only. Shows the scripted agent in the real agent builder editor.
// Nothing is saved: the editor's change events go nowhere.
import { N8nTabsRoot } from '@n8n/design-system';
import { computed } from 'vue';

import type { ToolPickerMode } from '@/features/agents/components/AgentCapabilitiesSection.types';
import AgentBuilderEditorColumn from '@/features/agents/components/AgentBuilderEditorColumn.vue';
import AgentBuilderHeader from '@/features/agents/components/AgentBuilderHeader.vue';
import { useAgentBuilderMainTabs } from '@/features/agents/composables/useAgentBuilderMainTabs';
import type { AgentJsonConfig, AgentResource } from '@/features/agents/types';
import { useProjectsStore } from '@/features/collaboration/projects/projects.store';

import AgentBuildingIndicator from '../components/AgentBuildingIndicator.vue';
import InstanceAiPreviewTabBar from '../components/InstanceAiPreviewTabBar.vue';
import { AGENT_TRIGGERS } from './capabilityScript';
import type { PreviewTab } from '../useCanvasPreview';

const props = defineProps<{
	config: AgentJsonConfig;
	building: boolean;
}>();

const emit = defineEmits<{
	/** The user removed the tool at this index of the agent's tool list. */
	'remove-tool': [index: number];
	/** The user clicked the tool with this name. */
	'open-tool': [name: string];
	/** The user clicked the "+" of the Tools row, or "Add workflow". */
	'add-tool': [mode: ToolPickerMode];
}>();

const projectsStore = useProjectsStore();

const TAB_ID = 'capability-prototype-agent';
const AGENT_ID = 'capability-prototype-agent';

// A real project id, so the editor's project lookups do not fail.
const projectId = computed(() => projectsStore.personalProject?.id ?? '');

const tabs = computed<PreviewTab[]>(() => [
	{
		id: TAB_ID,
		type: 'agent',
		name: props.config.name,
		icon: 'robot',
		building: props.building,
	},
]);

// The real tab list, flags included. Only Build has content here, so the tabs do not switch.
const { mainTabOptions } = useAgentBuilderMainTabs({
	executionsCount: computed(() => 0),
	routeBacked: computed(() => false),
});

// The agent row the real view would load. It exists only in the script.
const agent = computed(
	() =>
		({
			id: AGENT_ID,
			name: props.config.name,
			description: props.config.description,
			projectId: projectId.value,
			resourceType: 'agent',
			config: props.config,
			tools: {},
			isRunnable: true,
			isArchived: false,
			activeVersionId: null,
		}) as unknown as AgentResource,
);
</script>

<template>
	<N8nTabsRoot :model-value="TAB_ID" orientation="horizontal" :class="$style.panel">
		<InstanceAiPreviewTabBar :tabs="tabs" :active-tab-id="TAB_ID" />
		<div :class="$style.content">
			<Transition name="agent-building-indicator">
				<AgentBuildingIndicator v-if="building" :class="$style.building" />
			</Transition>
			<!-- The header and the editor get the props the real agent view gives them in the Assistant. -->
			<AgentBuilderHeader
				:agent="agent"
				:project-id="projectId"
				:agent-id="AGENT_ID"
				:project-name="null"
				:project-icon="{ type: 'icon', value: 'layers' }"
				:header-actions="[]"
				save-status="idle"
				is-unsaved
				artifact-mode
				:editing-locked="building"
			/>
			<AgentBuilderEditorColumn
				active-main-tab="agent"
				:main-tab-options="mainTabOptions"
				:local-config="config"
				:agent="agent"
				:project-id="projectId"
				:agent-id="AGENT_ID"
				:agent-files="[]"
				:agent-files-loading="false"
				:agent-files-uploading="false"
				:knowledge-base-enabled="false"
				:applied-skills="[]"
				:connected-triggers="AGENT_TRIGGERS"
				:can-edit-agent="true"
				executions-description=""
				artifact-mode
				agent-unsaved
				:embedded-ai-building="building"
				:class="$style.editor"
				@remove-tool="emit('remove-tool', $event)"
				@add-tool="emit('add-tool', $event)"
				@open-tool="(target) => target.kind === 'tool' && emit('open-tool', target.id)"
			/>
		</div>
	</N8nTabsRoot>
</template>

<style lang="scss" module>
.panel {
	display: flex;
	flex-direction: column;
	height: 100%;
}

.content {
	flex: 1;
	min-height: 0;
	position: relative;
	display: flex;
	flex-direction: column;
	overflow: hidden;
}

// The editor scrolls inside the panel, so it must fill the space under the tab bar.
.editor {
	flex: 1;
	min-height: 0;
}

.building {
	position: absolute;
	top: var(--spacing--sm);
	left: 50%;
	transform: translateX(-50%);
	z-index: 2;
}
</style>
