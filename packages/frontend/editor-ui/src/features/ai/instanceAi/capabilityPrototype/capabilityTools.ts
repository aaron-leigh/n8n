// Prototype only. Helpers that both prototype views use for the agent's tools.
import type { AgentJsonConfig } from '@/features/agents/types';
import type { NodeConnectionItem } from '@/features/shared/toolsConnection/types';

import { CAPABILITY_CATALOG, type Capability } from './capabilityScript';

export type AgentTool = NonNullable<AgentJsonConfig['tools']>[number];
export type AgentMcpServer = NonNullable<AgentJsonConfig['mcpServers']>[number];

/** A key that names a tool, whatever its type. */
export function toolKey(tool: AgentTool): string {
	if (tool.type === 'node') return `node:${tool.name}`;
	if (tool.type === 'workflow') return `workflow:${tool.workflow}`;
	return `custom:${tool.id}`;
}

export function isOnAgent(config: AgentJsonConfig | null, capability: Capability): boolean {
	return (config?.tools ?? []).some(
		(tool) => tool.type === 'node' && tool.node.nodeType === capability.nodeType,
	);
}

/** The Gateway credits tools that are neither offered on the card nor on the agent. */
export function otherCapabilityCount(
	config: AgentJsonConfig | null,
	offered: Capability[],
): number {
	return CAPABILITY_CATALOG.filter(
		(capability) => !offered.includes(capability) && !isOnAgent(config, capability),
	).length;
}

/**
 * Every Gateway credits action, as rows of the "Add tool" dialog. One that is on the
 * agent shows as connected, and keeps its Gateway credits badge.
 */
export function gatewayCreditsItems(config: AgentJsonConfig): NodeConnectionItem[] {
	const items = CAPABILITY_CATALOG.map(
		(capability): NodeConnectionItem => ({
			id: capability.id,
			kind: 'node',
			category: 'n8n-connect',
			nodeTypeName: capability.nodeType,
			title: capability.name,
			description: `${capability.service}: ${capability.about}`,
			iconSource: { type: 'file', src: capability.logo },
			status: isOnAgent(config, capability) ? 'connected' : 'none',
			credentials: [],
			freeCredits: true,
			verified: true,
		}),
	);
	// Connected first, as the dialog lists the tools of the agent first.
	return [
		...items.filter(({ status }) => status === 'connected'),
		...items.filter(({ status }) => status !== 'connected'),
	];
}
