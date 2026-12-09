<script setup lang="ts">
// Prototype only. A new agent in the standalone agent builder, built by hand with
// no Assistant. The Gateway credits offer under Tools adds the starter set in one click,
// and nothing calls a model. Open it at /tools-prototype/manual.
import { computed, onMounted, onUnmounted, provide, ref } from 'vue';

import { useDocumentTitle } from '@/app/composables/useDocumentTitle';
import { useNodeTypesStore } from '@/app/stores/nodeTypes.store';
import { useUIStore } from '@/app/stores/ui.store';
import AgentBuilderEditorColumn from '@/features/agents/components/AgentBuilderEditorColumn.vue';
import AgentBuilderHeader from '@/features/agents/components/AgentBuilderHeader.vue';
import type { ToolPickerMode } from '@/features/agents/components/AgentCapabilitiesSection.types';
import { useAgentBuilderMainTabs } from '@/features/agents/composables/useAgentBuilderMainTabs';
import { useAgentProjectBreadcrumb } from '@/features/agents/composables/useAgentProjectBreadcrumb';
import { AGENT_TOOLS_MODAL_KEY } from '@/features/agents/constants';
import type { AgentJsonConfig, AgentResource } from '@/features/agents/types';
import { useProjectsStore } from '@/features/collaboration/projects/projects.store';
import type { ToolCategoryKey } from '@/features/shared/toolsConnection/types';

import CapabilityToolModal from './CapabilityToolModal.vue';
import { CapabilityToolsOfferKey } from './capabilityOffer';
import {
	NEW_AGENT_NAME,
	DEFAULT_CAPABILITIES,
	CAPABILITY_CATALOG,
	CAPABILITY_NODE_TYPES,
	buildNewAgentConfig,
	type Capability,
} from './capabilityScript';
import {
	type AgentMcpServer,
	type AgentTool,
	gatewayCreditsItems,
	isOnAgent,
	otherCapabilityCount,
	toolKey,
} from './capabilityTools';

const AGENT_ID = 'capability-prototype-manual-agent';

const uiStore = useUIStore();
const projectsStore = useProjectsStore();
useDocumentTitle().set(NEW_AGENT_NAME);

const projectId = computed(() => projectsStore.personalProject?.id ?? '');
const { projectName, projectIcon } = useAgentProjectBreadcrumb(projectId);
const { activeMainTab, mainTabOptions, executionsDescription } = useAgentBuilderMainTabs({
	executionsCount: computed(() => 0),
	routeBacked: computed(() => false),
});

// A new agent, as the builder makes it. It has the Gateway credits tools the user added,
// the tools from the "Add tool" dialog, and whatever they typed into the fields.
// Adding a tool by hand leaves the instructions as they are.
const added = ref<Capability[]>([]);
const extraTools = ref<AgentTool[]>([]);
const extraMcpServers = ref<AgentMcpServer[]>([]);

const edits = ref<Partial<AgentJsonConfig>>({});
const baseConfig = computed(() => buildNewAgentConfig(added.value));
const config = computed<AgentJsonConfig>(() => ({
	...baseConfig.value,
	...edits.value,
	tools: [...(baseConfig.value.tools ?? []), ...extraTools.value],
	mcpServers: extraMcpServers.value,
}));

// The agent row the real view would load. It exists only in this page.
const agent = computed(
	() =>
		({
			id: AGENT_ID,
			name: config.value.name,
			description: config.value.description,
			projectId: projectId.value,
			resourceType: 'agent',
			config: config.value,
			tools: {},
			isRunnable: true,
			isArchived: false,
			activeVersionId: null,
		}) as unknown as AgentResource,
);

/** Field edits stick for the session. Nothing is saved. Tools change only through the page. */
function onConfigUpdate(changes: Partial<AgentJsonConfig>) {
	const { tools: _tools, mcpServers: _mcpServers, ...fields } = changes;
	edits.value = { ...edits.value, ...fields };
}

function addCapabilities(capabilities: Capability[]) {
	added.value = CAPABILITY_CATALOG.filter(
		(entry) => capabilities.includes(entry) || added.value.includes(entry),
	);
}

function removeCapability(capability: Capability) {
	added.value = added.value.filter((entry) => entry !== capability);
}

function removeTool(index: number) {
	const tools = config.value.tools ?? [];
	const tool = tools[index];
	if (!tool) return;
	const capability = CAPABILITY_CATALOG.find(
		(entry) => tool.type === 'node' && tool.node.nodeType === entry.nodeType,
	);
	if (capability) {
		removeCapability(capability);
		return;
	}
	extraTools.value = extraTools.value.filter((entry) => toolKey(entry) !== toolKey(tool));
}

// The settings dialog of a Gateway credits tool.
const openCapability = ref<Capability | null>(null);
function openTool(name: string) {
	openCapability.value = CAPABILITY_CATALOG.find((entry) => entry.name === name) ?? null;
}

/** The "+" of the Tools row opens the agent builder's own "Add tool" dialog. */
function openAddTool(mode: ToolPickerMode, initialCategory?: ToolCategoryKey, fromOffer = false) {
	uiStore.openModalWithData({
		name: AGENT_TOOLS_MODAL_KEY,
		data: {
			mode,
			tools: config.value.tools ?? [],
			mcpServers: config.value.mcpServers ?? [],
			projectId: projectId.value,
			agentId: AGENT_ID,
			supportsToolApproval: true,
			initialCategory,
			prototypeItems: gatewayCreditsItems(config.value),
			onPrototypeItem: (id: string) => {
				const capability = CAPABILITY_CATALOG.find((entry) => entry.id === id);
				if (!capability) return;
				if (isOnAgent(config.value, capability)) {
					openCapability.value = capability;
					return;
				}
				// From the offer's "More tools", picking a tool counts as taking the offer.
				if (fromOffer) isOfferDismissed.value = true;
				addCapabilities([capability]);
			},
			onConfirm: (payload: { tools?: AgentTool[]; mcpServers?: AgentMcpServer[] }) => {
				const baseKeys = new Set((baseConfig.value.tools ?? []).map(toolKey));
				if (payload.tools) {
					extraTools.value = payload.tools.filter((tool) => !baseKeys.has(toolKey(tool)));
				}
				if (payload.mcpServers) extraMcpServers.value = payload.mcpServers;
			},
		},
	});
}

// The offer under Tools: the default set, the same for every agent built by hand, while one of it is missing.
const isOfferDismissed = ref(false);
const missingStarter = computed(() =>
	isOfferDismissed.value
		? []
		: DEFAULT_CAPABILITIES.filter((capability) => !isOnAgent(config.value, capability)),
);
provide(CapabilityToolsOfferKey, {
	missing: missingStarter,
	addAll: () => addCapabilities(DEFAULT_CAPABILITIES),
	moreCount: computed(() => otherCapabilityCount(config.value, DEFAULT_CAPABILITIES)),
	dismiss: () => {
		isOfferDismissed.value = true;
	},
	seeAll: () => openAddTool('tools', 'n8n-connect', true),
});

onMounted(() => {
	const nodeTypesStore = useNodeTypesStore();
	const addStandInNodeTypes = () => nodeTypesStore.setNodeTypes(CAPABILITY_NODE_TYPES);
	addStandInNodeTypes();
	void nodeTypesStore.loadNodeTypesIfNotLoaded().then(addStandInNodeTypes);
	if (!projectsStore.personalProject) void projectsStore.getPersonalProject();
});

onUnmounted(() => {
	useNodeTypesStore().removeNodeTypes(CAPABILITY_NODE_TYPES);
});
</script>

<template>
	<div :class="$style.root" data-test-id="capability-manual-builder">
		<!-- The header and the editor get the props the real standalone agent page gives them. -->
		<AgentBuilderHeader
			:agent="agent"
			:project-id="projectId"
			:agent-id="AGENT_ID"
			:project-name="projectName"
			:project-icon="projectIcon"
			:header-actions="[]"
			save-status="idle"
		/>
		<AgentBuilderEditorColumn
			v-model:active-main-tab="activeMainTab"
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
			:connected-triggers="[]"
			:can-edit-agent="true"
			:executions-description="executionsDescription"
			:class="$style.editor"
			@update:config="onConfigUpdate"
			@remove-tool="removeTool"
			@open-tool="(target) => target.kind === 'tool' && openTool(target.id)"
			@add-tool="openAddTool"
		/>
		<CapabilityToolModal
			:capability="openCapability"
			@close="openCapability = null"
			@remove="removeCapability"
		/>
	</div>
</template>

<style lang="scss" module>
.root {
	--n8n--agent-builder-header-height: var(--height--4xl);

	display: flex;
	flex-direction: column;
	width: 100%;
	height: 100%;
	min-height: 0;
}

.editor {
	flex: 1;
	min-height: 0;
}
</style>
