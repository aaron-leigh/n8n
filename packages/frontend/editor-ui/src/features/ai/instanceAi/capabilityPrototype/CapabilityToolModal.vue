<script setup lang="ts">
// Prototype only. The settings dialog of a capability tool. It is the dialog the agent
// builder shows for an MCP server that Gateway credits pay for, built from the same
// parts and fed by the script. Nothing is saved.
import { AI_GATEWAY_MANAGED_TAG, type McpToolPermissions } from '@n8n/api-types';
import { N8nButton, N8nIcon, N8nInput, N8nText } from '@n8n/design-system';
import { useI18n } from '@n8n/i18n';
import { computed, ref, watch } from 'vue';

import NodeIcon from '@/app/components/NodeIcon.vue';
import { useNodeTypesStore } from '@/app/stores/nodeTypes.store';
import AgentModal from '@/features/agents/components/modals/AgentModal.vue';
import McpToolPermissionsEditor from '@/features/shared/toolsConnection/McpToolPermissionsEditor.vue';
import ToolCredentialPicker from '@/features/shared/toolsConnection/ToolCredentialPicker.vue';
import type { McpServerConnectionItem } from '@/features/shared/toolsConnection/types';

import { GATEWAY_CREDITS_LABEL, type Capability } from './capabilityScript';

const props = defineProps<{
	/** The tool to show. The dialog is closed while this is null. */
	capability: Capability | null;
}>();

const emit = defineEmits<{ close: []; remove: [capability: Capability] }>();

const i18n = useI18n();
const nodeTypesStore = useNodeTypesStore();

const nodeType = computed(() =>
	props.capability ? nodeTypesStore.getNodeType(props.capability.nodeType) : null,
);

// The server as the real dialog gets it from the MCP registry.
const item = computed<McpServerConnectionItem | null>(() => {
	const capability = props.capability;
	if (!capability) return null;
	return {
		id: capability.id,
		kind: 'mcp-server',
		title: capability.name,
		status: 'connected',
		version: '1.0.4',
		longDescription: capability.about,
		credentials: [
			{
				authType: 'gatewayCredits',
				displayName: GATEWAY_CREDITS_LABEL,
				credentialId: AI_GATEWAY_MANAGED_TAG,
				aiGateway: true,
			},
		],
		availableTools: [
			{
				id: `${capability.id}:read`,
				name: capability.runsAsJob ? `${capability.action}-status` : capability.action,
				description: capability.runsAsJob ? 'Reads the result of a job' : capability.about,
				category: 'read',
			},
			...(capability.runsAsJob
				? [
						{
							id: `${capability.id}:write`,
							name: capability.action,
							description: 'Starts a job',
							category: 'write' as const,
						},
					]
				: []),
		],
	};
});

const DEFAULT_TIMEOUT_SECONDS = '60';
const permissions = ref<McpToolPermissions>({
	categories: { read: 'always_allow', write: 'always_allow' },
});
const timeoutSeconds = ref(DEFAULT_TIMEOUT_SECONDS);

// Each tool opens with the default settings, as nothing is saved.
watch(
	() => props.capability?.id,
	() => {
		permissions.value = { categories: { read: 'always_allow', write: 'always_allow' } };
		timeoutSeconds.value = DEFAULT_TIMEOUT_SECONDS;
	},
);

function remove() {
	if (props.capability) emit('remove', props.capability);
	emit('close');
}
</script>

<template>
	<AgentModal
		v-if="capability && item"
		:open="true"
		:title="capability.name"
		stable-height
		data-testid="capability-tool-modal"
		@update:open="(open: boolean) => !open && emit('close')"
	>
		<template #titlePrefix>
			<NodeIcon v-if="nodeType" :node-type="nodeType" :size="20" />
		</template>
		<template #headerActions>
			<ToolCredentialPicker
				:item="item"
				:credentials="item.credentials ?? []"
				:adapter="null"
				show-connected-icon
			/>
		</template>

		<div :class="$style.content">
			<!-- The layout of `McpDetailBody.vue`, with the provider named in place of Gateway credits. -->
			<div :class="$style.detail">
				<div :class="$style.identity">
					<N8nText :class="$style.serverName" tag="h3">
						{{ capability.name }} via {{ capability.service }}
					</N8nText>
					<p :class="$style.metadata">
						<span :class="$style.publisher">Maintained by {{ capability.service }}</span>
						<span aria-hidden="true">&nbsp;·&nbsp;</span>
						<span :class="$style.version">
							{{
								i18n.baseText('tools.connection.detail.versionValue', {
									interpolate: { version: item.version ?? '' },
								})
							}}
						</span>
					</p>
				</div>
				<p :class="$style.description">{{ capability.about }}</p>
			</div>
			<div :class="$style.settings">
				<McpToolPermissionsEditor
					:key="capability.id"
					v-model="permissions"
					actor="agent"
					:available-tools="item.availableTools"
					:server-title="capability.name"
					:status="item.status"
				/>
				<div :class="$style.timeoutSection">
					<N8nText tag="label" for="capability-tool-timeout" size="medium" bold>
						{{ i18n.baseText('agents.toolConfig.mcp.timeout.label') }}
					</N8nText>
					<N8nInput id="capability-tool-timeout" v-model="timeoutSeconds" type="number" :step="1">
						<template #suffix>
							<N8nText size="small" color="text-light">
								{{ i18n.baseText('agents.toolConfig.mcp.timeout.unit') }}
							</N8nText>
						</template>
					</N8nInput>
					<N8nText size="small" color="text-light">
						{{ i18n.baseText('agents.toolConfig.mcp.timeout.help') }}
					</N8nText>
				</div>
			</div>
		</div>

		<template #footerLeft>
			<N8nButton variant="ghost" data-testid="capability-tool-remove" @click="remove">
				<template #icon><N8nIcon icon="trash-2" :size="16" /></template>
				{{ i18n.baseText('agents.builder.tools.remove') }}
			</N8nButton>
		</template>
		<template #footerActions>
			<N8nButton variant="solid" data-testid="capability-tool-save" @click="emit('close')">
				{{ i18n.baseText('generic.save') }}
			</N8nButton>
		</template>
	</AgentModal>
</template>

<style lang="scss" module>
// The styles of `McpDetailBody.vue`.
.detail {
	display: flex;
	flex-direction: column;
	gap: var(--spacing--sm);
}

.identity {
	display: flex;
	flex-direction: column;
	gap: var(--spacing--4xs);
	min-width: 0;
}

.serverName {
	margin: 0;
	color: var(--text-color);
	font-size: var(--font-size--md);
	font-weight: var(--font-weight--medium);
	line-height: var(--line-height--md);
}

.metadata {
	display: flex;
	align-items: center;
	min-width: 0;
	margin: 0;
	color: var(--text-color--subtler);
	font-size: var(--font-size--2xs);
	line-height: var(--line-height--md);
	white-space: nowrap;
}

.publisher {
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
}

.version {
	flex-shrink: 0;
}

.description {
	margin: 0;
	color: var(--text-color--subtler);
	font-size: var(--font-size--sm);
	line-height: var(--line-height--md);
}

// The same layout as `AgentRegistryMcpConfigForm.vue`.
.content {
	display: flex;
	flex-direction: column;
	gap: var(--spacing--sm);
	min-height: 0;
	overflow-x: hidden;
}

.settings,
.timeoutSection {
	display: flex;
	flex-direction: column;
}

.settings {
	gap: var(--spacing--lg);
}

.timeoutSection {
	gap: var(--spacing--2xs);
}
</style>
