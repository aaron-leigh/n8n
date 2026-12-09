<script setup lang="ts">
// Prototype only. Plays a scripted "give this workflow more tools" flow in the
// real Assistant thread UI. Open it at /tools-prototype/assistant.
// It needs no connected model: the script answers, and nothing goes to the backend.
import {
	computed,
	nextTick,
	onMounted,
	onUnmounted,
	provide,
	ref,
	useTemplateRef,
	watch,
} from 'vue';

import { useDocumentTitle } from '@/app/composables/useDocumentTitle';
import { useUIStore } from '@/app/stores/ui.store';
import type { ToolPickerMode } from '@/features/agents/components/AgentCapabilitiesSection.types';
import { AGENT_TOOLS_MODAL_KEY } from '@/features/agents/constants';
import type { ToolCategoryKey } from '@/features/shared/toolsConnection/types';
import { useNodeTypesStore } from '@/app/stores/nodeTypes.store';
import { useSettingsStore } from '@n8n/stores/settings.store';

import InstanceAiConversation from '../components/InstanceAiConversation.vue';
import InstanceAiViewHeader from '../components/InstanceAiViewHeader.vue';
import { ThinkingWordKey } from '../composables/useThinkingWords';
import { provideThread, useInstanceAiStore } from '../instanceAi.store';
import { setScriptedResponder } from '../instanceAi.threadRuntime';
import type { AgentJsonConfig } from '@/features/agents/types';
import { useProjectsStore } from '@/features/collaboration/projects/projects.store';
import CapabilityAgentPanel from './CapabilityAgentPanel.vue';
import CapabilityOfferCard from './CapabilityOfferCard.vue';
import CapabilityToolModal from './CapabilityToolModal.vue';
import {
	type AgentMcpServer,
	type AgentTool,
	gatewayCreditsItems,
	isOnAgent,
	otherCapabilityCount,
	toolKey,
} from './capabilityTools';
import {
	CapabilityToolsOfferKey,
	MentionExtraGroupKey,
	closeOffer,
	isOfferOpen,
	openOffer,
} from './capabilityOffer';
import {
	AGENT_NAME,
	SUGGESTED_CAPABILITIES,
	CAPABILITY_CATALOG,
	GATEWAY_CREDITS_LABEL,
	CAPABILITY_NODE_TYPES,
	OPENING_PROMPT,
	type Capability,
	createCapabilityScript,
} from './capabilityScript';

const THREAD_ID = 'capability-prototype-thread';
const TITLE = AGENT_NAME;

const store = useInstanceAiStore();
const uiStore = useUIStore();

// The composer locks when the instance reports no workflow builder, which is the
// case with no model connected. The script needs no builder, so unlock it here.
const appSettingsStore = useSettingsStore();
const moduleSettings = appSettingsStore.moduleSettings['instance-ai'];
const previousBuilderAvailable = moduleSettings?.workflowBuilderAvailable;
if (moduleSettings) moduleSettings.workflowBuilderAvailable = true;
// A reload of the route starts the script again.
store.disposeRuntime(THREAD_ID);
const thread = provideThread(THREAD_ID);
useDocumentTitle().set(TITLE);

// The real thread view provides these. The script has no artifacts to open.
provide('openWorkflowPreview', () => {});
provide(ThinkingWordKey, ref(undefined));

// The agent as the script builds it.
const scriptConfig = ref<AgentJsonConfig | null>(null);

// Tools and MCP servers the user added through the real "Add tool" dialog. The script
// does not know them, so they ride on top of what it builds.
const extraTools = ref<AgentTool[]>([]);
const extraMcpServers = ref<AgentMcpServer[]>([]);

const agentConfig = computed<AgentJsonConfig | null>(() => {
	const config = scriptConfig.value;
	if (!config) return null;
	return {
		...config,
		tools: [...(config.tools ?? []), ...extraTools.value],
		mcpServers: [...(config.mcpServers ?? []), ...extraMcpServers.value],
	};
});

/**
 * The "+" of the Tools row opens the agent builder's own "Add tool" dialog. From the
 * offer's "More tools", picking a Gateway credits tool counts as taking the offer.
 */
function openAddTool(mode: ToolPickerMode, initialCategory?: ToolCategoryKey, fromOffer = false) {
	const config = agentConfig.value;
	if (!config) return;
	uiStore.openModalWithData({
		name: AGENT_TOOLS_MODAL_KEY,
		data: {
			mode,
			tools: config.tools ?? [],
			mcpServers: config.mcpServers ?? [],
			projectId: projectsStore.personalProject?.id ?? '',
			agentId: 'capability-prototype-agent',
			supportsToolApproval: true,
			initialCategory,
			// The Gateway credits actions come first, each with the Gateway credits badge.
			prototypeItems: gatewayCreditsItems(config),
			onPrototypeItem: (id: string) => {
				const capability = CAPABILITY_CATALOG.find((entry) => entry.id === id);
				if (!capability) return;
				// A connected one opens its settings. Any other goes on the agent.
				if (isOnAgent(agentConfig.value, capability)) {
					openCapability.value = capability;
					return;
				}
				if (fromOffer) resolveOffer();
				else closeOffer();
				script.addCapability(id);
			},
			onConfirm: (payload: { tools?: AgentTool[]; mcpServers?: AgentMcpServer[] }) => {
				const scriptKeys = new Set((scriptConfig.value?.tools ?? []).map(toolKey));
				if (payload.tools) {
					extraTools.value = payload.tools.filter((tool) => !scriptKeys.has(toolKey(tool)));
				}
				if (payload.mcpServers) extraMcpServers.value = payload.mcpServers;
			},
		},
	});
}
const building = ref(false);
closeOffer();

// The capability tools that are not on the agent. Both offer cards list these.
const missingCapabilities = computed(() => {
	const tools = agentConfig.value?.tools ?? [];
	return SUGGESTED_CAPABILITIES.filter(
		(capability) =>
			!tools.some((tool) => tool.type === 'node' && tool.node.nodeType === capability.nodeType),
	);
});
// The other Gateway credits tools, behind the card's "more" link.
const moreCapabilityCount = computed(() =>
	otherCapabilityCount(agentConfig.value, SUGGESTED_CAPABILITIES),
);

// The agent editor shows the same offer under Tools, so the user can take it at any time.
// The two cards are one offer: once the user adds the tools or dismisses either card,
// both go away.
const isOfferResolved = ref(false);
function resolveOffer() {
	isOfferResolved.value = true;
	closeOffer();
}
provide(CapabilityToolsOfferKey, {
	missing: computed(() => (isOfferResolved.value ? [] : missingCapabilities.value)),
	addAll: addAllCapabilities,
	moreCount: moreCapabilityCount,
	seeAll: () => openAddTool('tools', 'n8n-connect', true),
	dismiss: () => {
		resolveOffer();
	},
});

// The @-mention picker lists the resources of the thread's project. A real thread gets its
// project from the backend. This one has no backend thread, so it uses the personal project.
// The picker is on for the prototype, whatever the rollout flag of the instance says.
const projectsStore = useProjectsStore();
watch(
	() => projectsStore.personalProject?.id,
	(projectId) => {
		if (projectId) thread.projectId = projectId;
	},
	{ immediate: true },
);

// The @ menu of the prompt input gets a "Gateway credits actions" group. An action puts
// its tool on the agent, and the Assistant follows up as it does for the offer card.
// The order of the actions menu.
const MENTION_ACTION_ORDER = [
	'read-website',
	'read-web-page',
	'search-web',
	'collect-web-data',
	'convert-to-pdf',
	'create-barcode',
	'extract-document-text',
	'find-images',
	'find-videos',
	'read-barcode',
	'web-page-to-pdf',
	'search-pdf',
];
const mentionActions = computed(() => {
	const tools = agentConfig.value?.tools ?? [];
	return MENTION_ACTION_ORDER.flatMap((slug) => {
		const capability = CAPABILITY_CATALOG.find(({ id }) => id === `capability:${slug}`);
		if (!capability) return [];
		// A tool that is on the agent already has nothing to add.
		const onAgent = tools.some(
			(tool) => tool.type === 'node' && tool.node.nodeType === capability.nodeType,
		);
		return onAgent
			? []
			: [
					{
						id: capability.id,
						label: capability.name,
						logo: capability.logo,
						about: capability.about,
					},
				];
	});
});
provide(MentionExtraGroupKey, {
	label: `${GATEWAY_CREDITS_LABEL} actions`,
	items: mentionActions,
	// The menu opens from the @ button at this width, as a menu of actions does.
	menuWidth: '360px',
	select: (id) => {
		closeOffer();
		script.addCapability(id);
	},
});

const conversation = useTemplateRef<InstanceType<typeof InstanceAiConversation>>('conversation');

const script = createCapabilityScript(
	{
		showAgent: (next) => {
			scriptConfig.value = next;
		},
		setBuilding: (value) => {
			building.value = value;
		},
		offerCapabilities: () => {
			openOffer();
		},
	},
	(event) => thread.applyEvent(event),
);
setScriptedResponder(THREAD_ID, () => script.respond());

onMounted(() => {
	// The Assistant shell loads these for the real thread view. The agent's tools need them.
	const nodeTypesStore = useNodeTypesStore();
	// Added again after the load, in case the load replaces the list.
	const addStandInNodeTypes = () => nodeTypesStore.setNodeTypes(CAPABILITY_NODE_TYPES);
	addStandInNodeTypes();
	// The agent editor reads the personal project for its project lookups.
	if (!projectsStore.personalProject) void projectsStore.getPersonalProject();
	void nodeTypesStore.loadNodeTypesIfNotLoaded().then(addStandInNodeTypes);
	void nextTick(() =>
		conversation.value?.setPrefill({ text: OPENING_PROMPT, prefillType: 'suggestion_catalog' }),
	);
});

onUnmounted(() => {
	useNodeTypesStore().removeNodeTypes(CAPABILITY_NODE_TYPES);
	if (moduleSettings) moduleSettings.workflowBuilderAvailable = previousBuilderAvailable;
	script.dispose();
	setScriptedResponder(THREAD_ID, null);
	store.disposeRuntime(THREAD_ID);
});

/** One click puts every missing capability tool on the agent. The Assistant follows up after a pause. */
function addAllCapabilities() {
	resolveOffer();
	script.addAllCapabilities();
}

// The capability tool whose settings dialog is open.
const openCapability = ref<Capability | null>(null);

/** A click on a capability tool opens its settings. Google Sheets and Slack have none here. */
function openTool(name: string) {
	openCapability.value = CAPABILITY_CATALOG.find((capability) => capability.name === name) ?? null;
}

function removeCapability(capability: Capability) {
	const tools = agentConfig.value?.tools ?? [];
	const index = tools.findIndex(
		(tool) => tool.type === 'node' && tool.node.nodeType === capability.nodeType,
	);
	if (index >= 0) removeTool(index);
}

/** The user can still remove a tool on the agent. The Assistant follows up for the rest. */
function removeTool(index: number) {
	const scriptToolCount = scriptConfig.value?.tools?.length ?? 0;
	if (index >= scriptToolCount) {
		// A tool from the "Add tool" dialog: the script does not know it.
		extraTools.value = extraTools.value.filter((_, at) => at !== index - scriptToolCount);
		return;
	}
	script.removeToolAt(index);
}
</script>

<template>
	<div :class="$style.threadArea" data-test-id="capability-prototype">
		<div :class="$style.chatArea">
			<div :class="$style.header">
				<InstanceAiViewHeader :title="thread.hasMessages ? TITLE : undefined" />
			</div>
			<div :class="$style.contentArea">
				<InstanceAiConversation
					ref="conversation"
					:key="THREAD_ID"
					new-thread
					autofocus
					mentions-enabled
				>
					<template #inline-offers>
						<div
							v-if="
								isOfferOpen &&
								!isOfferResolved &&
								missingCapabilities.length > 0 &&
								!thread.isStreaming
							"
							:class="$style.capabilities"
							data-test-id="capability-prototype-offer"
						>
							<CapabilityOfferCard
								:capabilities="missingCapabilities"
								:more-count="moreCapabilityCount"
								@add-all="addAllCapabilities"
								@dismiss="resolveOffer"
								@see-all="openAddTool('tools', 'n8n-connect', true)"
							/>
						</div>
					</template>
				</InstanceAiConversation>
			</div>
		</div>
		<Transition name="capability-canvas">
			<div v-if="agentConfig" :class="$style.canvasArea">
				<CapabilityAgentPanel
					:config="agentConfig"
					:building="building"
					@remove-tool="removeTool"
					@open-tool="openTool"
					@add-tool="openAddTool"
				/>
			</div>
		</Transition>
		<CapabilityToolModal
			:capability="openCapability"
			@close="openCapability = null"
			@remove="removeCapability"
		/>
	</div>
</template>

<style lang="scss" module>
.threadArea {
	flex: 1;
	display: flex;
	width: 100%;
	height: 100%;
	min-width: 0;
	overflow: hidden;
}

.chatArea {
	flex: 1;
	display: flex;
	flex-direction: column;
	min-width: 0;
	overflow: hidden;
	position: relative;
	background-color: var(--color--background--light-2);
}

.header {
	flex-shrink: 0;
}

.contentArea {
	display: flex;
	flex: 1;
	min-height: 0;
	position: relative;
}

.canvasArea {
	flex-shrink: 0;
	width: 58%;
	min-width: 0;
	border-left: var(--border);
}

.capabilities {
	display: flex;
	flex-wrap: wrap;
	gap: var(--spacing--2xs);
	width: 100%;
	// The same inline padding as the assistant's text, so the pills line up with the question.
	padding-inline: var(--spacing--sm);
	margin-top: var(--spacing--2xs);
	margin-bottom: var(--spacing--sm);
}
</style>

<style lang="scss">
.capability-canvas-enter-active {
	transition:
		width var(--duration--snappy) var(--easing--ease-in-out),
		opacity var(--duration--snappy) var(--easing--ease-in-out);
}

.capability-canvas-enter-from {
	width: 0 !important;
	opacity: 0;
}
</style>
