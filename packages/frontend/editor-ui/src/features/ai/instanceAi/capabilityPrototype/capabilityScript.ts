// Prototype only. A fixed script that plays the "give this agent more tools" flow
// through the real Assistant thread runtime. Nothing here talks to the backend.
import { AI_GATEWAY_MANAGED_TAG, type InstanceAiEvent } from '@n8n/api-types';
import type { IconName } from '@n8n/design-system';
import { sleep } from '@n8n/utils/sleep';
import type { INodeTypeDescription } from 'n8n-workflow';

import type { AgentJsonConfig } from '@/features/agents/types';
import braveSearchLogo from '@/features/ai/gateway/assets/service-icons/brave-search.svg?url';
import browserbaseLogo from '@/features/ai/gateway/assets/service-icons/browserbase.svg?url';
import firecrawlLogo from '@/features/ai/gateway/assets/service-icons/firecrawl.svg?url';
import llamaIndexLogoSvg from '@/features/ai/gateway/assets/service-icons/llamaindex.svg?raw';
import pdfCoLogo from '@/features/ai/gateway/assets/service-icons/pdfco.svg?url';

// The LlamaIndex file is a small mark in a large black square, so at icon size only the
// square shows. The same file with a tighter view box shows the mark.
const llamaIndexLogo = `data:image/svg+xml,${encodeURIComponent(
	llamaIndexLogoSvg.replace('viewBox="0 0 282 282"', 'viewBox="91 94 100 100"'),
)}`;

/** The logos the Gateway credits screens already use for these providers. */
const SERVICE_LOGOS: Record<string, string> = {
	'Brave Search': braveSearchLogo,
	Firecrawl: firecrawlLogo,
	Browserbase: browserbaseLogo,
	'PDF.co': pdfCoLogo,
	LlamaParse: llamaIndexLogo,
};

export const GATEWAY_CREDITS_LABEL = 'Gateway credits';

export interface Capability {
	id: string;
	/** The tool name the user sees. */
	name: string;
	/** The provider that runs the tool. Gateway credits pay for it. */
	service: string;
	/** The provider action the tool calls. */
	action: string;
	category: 'Web' | 'Documents' | 'Barcodes';
	/** The URL of the provider's logo. */
	logo: string;
	/** Shown when the logo cannot load. */
	icon: IconName;
	/** What the tool does, for its settings dialog. */
	about: string;
	/** A job-based tool has a call that starts the job and a call that reads it. */
	runsAsJob: boolean;
	nodeType: string;
	typeVersion: number;
}

/** Stand-in node types use this prefix. The agent builder highlights their tools. */
export const CAPABILITY_NODE_TYPE_PREFIX = 'n8n-prototype.';

function capability(
	slug: string,
	name: string,
	service: string,
	action: string,
	category: Capability['category'],
	icon: IconName,
	about: string,
	runsAsJob: boolean,
): Capability {
	return {
		id: `capability:${slug}`,
		name,
		service,
		action,
		category,
		logo: SERVICE_LOGOS[service],
		icon,
		about: `${about} Runs on ${GATEWAY_CREDITS_LABEL}, so you don't need an account.`,
		runsAsJob,
		nodeType: `${CAPABILITY_NODE_TYPE_PREFIX}${slug}`,
		typeVersion: 1,
	};
}

/** Every Gateway credits tool and the provider action behind it. */
export const CAPABILITY_CATALOG: Capability[] = [
	capability(
		'search-web',
		'Search the web',
		'Brave Search',
		'web',
		'Web',
		'search',
		'Search the web with Brave Search and get titles, links and short summaries of the results.',
		false,
	),
	capability(
		'find-images',
		'Find images',
		'Brave Search',
		'images',
		'Web',
		'search',
		'Search for images with Brave Search and get image links with their source pages.',
		false,
	),
	capability(
		'find-videos',
		'Find videos',
		'Brave Search',
		'videos',
		'Web',
		'search',
		'Search for videos with Brave Search and get video links, titles and durations.',
		false,
	),
	capability(
		'read-web-page',
		'Read web page',
		'Firecrawl',
		'scrape',
		'Web',
		'globe',
		'Read one web page with Firecrawl, from its URL, as clean markdown.',
		false,
	),
	capability(
		'read-website',
		'Read entire website',
		'Firecrawl',
		'crawl',
		'Web',
		'globe',
		'Read many pages of one website with Firecrawl, from a starting URL, as clean markdown. Runs as a job: start it, then check it for the pages.',
		true,
	),
	capability(
		'collect-web-data',
		'Collect data across web',
		'Firecrawl',
		'agent',
		'Web',
		'database',
		'Collect structured data from several websites with Firecrawl, from a description of what to find. Runs as a job: start it, then check it for the data.',
		true,
	),
	capability(
		'complete-website-task',
		'Complete task on website',
		'Browserbase',
		'Run an Agent',
		'Web',
		'globe',
		'Complete a task on a website with Browserbase, in a cloud browser that clicks and types as a person does. Runs as a job: start it, then check it for the result.',
		true,
	),
	capability(
		'convert-to-pdf',
		'Convert file to PDF',
		'PDF.co',
		'convert-to-pdf',
		'Documents',
		'file-text',
		'Convert a document, a spreadsheet or an image to a PDF with PDF.co.',
		false,
	),
	capability(
		'web-page-to-pdf',
		'Save web page as PDF',
		'PDF.co',
		'html-to-pdf',
		'Documents',
		'file-text',
		'Save a web page as a PDF with PDF.co, from its URL or its HTML.',
		false,
	),
	capability(
		'search-pdf',
		'Search a PDF',
		'PDF.co',
		'search-pdf',
		'Documents',
		'file-text',
		'Search the text of a PDF with PDF.co and get each match with its page.',
		false,
	),
	capability(
		'extract-document-text',
		'Extract text from document',
		'LlamaParse',
		'parse',
		'Documents',
		'file-text',
		'Extract the text and tables of a PDF, a scan or an office document with LlamaParse, as clean markdown. Runs as a job: start it, then check it for the text.',
		true,
	),
	capability(
		'create-barcode',
		'Create barcode or QR code',
		'PDF.co',
		'barcode-generator',
		'Barcodes',
		'file-text',
		'Create a barcode or a QR code image with PDF.co, from a text or a link.',
		false,
	),
	capability(
		'read-barcode',
		'Read barcode or QR code',
		'PDF.co',
		'barcode-reader',
		'Barcodes',
		'file-text',
		'Read the barcodes and QR codes in an image or a PDF with PDF.co, and get the value of each one.',
		false,
	),
];

const pick = (slugs: string[]): Capability[] =>
	slugs.flatMap(
		(slug) => CAPABILITY_CATALOG.find((entry) => entry.id === `capability:${slug}`) ?? [],
	);

/**
 * Building with the Assistant: it knows what the agent is for, so it suggests the tools
 * that fit. For the invoice checker, those are the four that read and check an invoice.
 */
export const SUGGESTED_CAPABILITIES: Capability[] = pick([
	'extract-document-text',
	'read-barcode',
	'search-web',
	'read-web-page',
]);

/**
 * Building by hand: nothing knows what the agent is for, so every agent gets the same
 * four tools that most agents can use.
 */
export const DEFAULT_CAPABILITIES: Capability[] = pick([
	'search-web',
	'read-web-page',
	'extract-document-text',
	'collect-web-data',
]);

/**
 * Stand-in node types for the capabilities, so each tool has its own icon in the
 * agent builder. The prototype view adds them to the node types store while it is open.
 */
export const CAPABILITY_NODE_TYPES = CAPABILITY_CATALOG.map(
	(capability) =>
		({
			displayName: capability.name,
			name: capability.nodeType,
			group: ['transform'],
			version: capability.typeVersion,
			description: `${capability.name} with ${capability.service}, paid with ${GATEWAY_CREDITS_LABEL}`,
			icon: `fa:${capability.icon}`,
			// The node icon reads this before `icon`, so the tool shows the provider's logo.
			iconData: { type: 'file', fileBuffer: capability.logo },
			defaults: { name: capability.name },
			inputs: [],
			outputs: ['ai_tool'],
			outputNames: ['Tool'],
			properties: [],
		}) as INodeTypeDescription,
);

export const OPENING_PROMPT =
	"When I drop a supplier invoice in Slack, log it in my sheet and tell me if it's OK to pay.";

export const AGENT_NAME = 'Invoice checker';
/** The channel that starts the agent. Slack is a real trigger of a first-class agent. */
export const AGENT_TRIGGERS = ['slack'];
const ROOT_AGENT = 'agent-001';

type AgentTool = NonNullable<AgentJsonConfig['tools']>[number];

function nodeTool(
	name: string,
	description: string,
	nodeType: string,
	nodeTypeVersion: number,
	nodeParameters: Record<string, unknown> = {},
): AgentTool {
	return {
		type: 'node',
		name,
		description,
		node: { nodeType, nodeTypeVersion, nodeParameters },
	};
}

const SHEETS_TOOL = nodeTool(
	'add_invoice_to_sheet',
	'Adds an invoice as a new row in the invoices sheet',
	'n8n-nodes-base.googleSheetsTool',
	4.5,
	{ resource: 'sheet', operation: 'append' },
);
const SLACK_TOOL = nodeTool(
	'send_slack_message',
	'Replies to the owner in Slack',
	'n8n-nodes-base.slackTool',
	2.3,
	{ resource: 'message', operation: 'post' },
);

const capabilityTool = (capability: Capability) =>
	nodeTool(
		capability.name,
		`${capability.name} with ${capability.service}, paid with ${GATEWAY_CREDITS_LABEL}`,
		capability.nodeType,
		capability.typeVersion,
	);

const EXTRACT = 'capability:extract-document-text';
const BARCODE = 'capability:read-barcode';
const SEARCH = 'capability:search-web';
const READ_PAGE = 'capability:read-web-page';

const INTRO =
	'You are an accounts assistant for the owner of a small business. Your job is to handle each supplier invoice the owner drops in Slack, so every invoice is logged and the owner knows if it is safe to pay. You advise; you never pay an invoice yourself.';

const CAPABILITY_TOOL_NOTES: Record<string, string> = {
	[EXTRACT]:
		'Extract text from document: reads the invoice file. Use it to get the supplier, the invoice number, the amount and the due date.',
	[BARCODE]:
		'Read barcode or QR code: reads the payment QR code on the invoice. Use it to get the bank account and the amount the supplier asks for.',
	[SEARCH]:
		'Search the web: finds facts about the supplier. Use it to check that the supplier is a real, registered company. Run 1-3 focused queries.',
	[READ_PAGE]:
		"Read web page: reads one page. Use it on the supplier's own website to compare the bank details with the invoice.",
};

const CAPABILITY_STEPS: Record<string, string> = {
	[EXTRACT]:
		'Read the invoice and get the supplier, the invoice number, the amount and the due date.',
	[BARCODE]:
		'Read the payment QR code. Check that its amount is the same as the amount on the invoice.',
	[SEARCH]: 'Check that the supplier is a real, registered company.',
	[READ_PAGE]: "Compare the bank details on the invoice with the supplier's website.",
};

function instructionsWith(capabilities: Capability[]): string {
	const steps = [
		// A tool from outside this scenario has no step: the agent uses it when it helps.
		...capabilities.flatMap((capability) => CAPABILITY_STEPS[capability.id] ?? []),
		'Add the invoice as a new row with add_invoice_to_sheet.',
		capabilities.length > 0
			? 'Reply in Slack with what you found and a clear verdict: OK to pay, or what the owner must check first.'
			: 'Reply in Slack to confirm that the invoice is logged.',
	];
	return [
		INTRO,
		'',
		'## Your tools',
		'',
		'- add_invoice_to_sheet: adds a row to the "Invoices" Google Sheet. This is your only write action in Sheets.',
		'- send_slack_message: replies to the owner in the Slack thread of the invoice.',
		...capabilities.map(
			(capability) =>
				`- ${CAPABILITY_TOOL_NOTES[capability.id] ?? `${capability.name}: ${capability.about}`}`,
		),
		'',
		'## When the owner drops an invoice in Slack',
		'',
		...steps.map((step, index) => `${index + 1}. ${step}`),
		'',
		'## Rules',
		'',
		'- Say "OK to pay" only when every check you can run has passed.',
		'- If you cannot check something, say which check is missing. Do not guess.',
		'- If the bank details or the amount do not match, tell the owner not to pay and say why.',
	].join('\n');
}

const BASE_INSTRUCTIONS = instructionsWith([]);

function agentConfig(tools: AgentTool[], instructions: string): AgentJsonConfig {
	// The script fills only the fields the builder shows.
	return {
		name: AGENT_NAME,
		description: 'Logs each supplier invoice and tells you if it is OK to pay.',
		model: 'anthropic/claude-sonnet-5-5',
		// Gateway credits pay for the model, so the agent needs no provider credential.
		credential: AI_GATEWAY_MANAGED_TAG,
		instructions,
		tools,
	} as AgentJsonConfig;
}

const INVOICE = {
	file: 'invoice-0412.pdf',
	supplier: 'Halden Print Co.',
	number: 'INV-0412',
	amount: '€1,840.00',
	due: '22 December',
	iban: 'DE89 3704 0044 0532 0130 00',
	site: 'haldenprint.example',
};

/** What the agent panel does for the script. */
export interface ScriptHost {
	showAgent: (config: AgentJsonConfig) => void;
	setBuilding: (building: boolean) => void;
	offerCapabilities: () => void;
}

let sequence = 0;
const nextId = (prefix: string) => `${prefix}-${++sequence}`;

function createTurn(applyEvent: (event: InstanceAiEvent) => void) {
	const runId = nextId('proto-run');
	const emit = (type: string, payload: Record<string, unknown>) =>
		// The script builds events by hand, so the union type is asserted here.
		applyEvent({ type, runId, agentId: ROOT_AGENT, payload } as InstanceAiEvent);

	return {
		start: () => emit('run-start', { messageId: nextId('proto-msg'), messageGroupId: runId }),
		finish: () => emit('run-finish', { status: 'completed' }),
		async say(text: string) {
			for (const word of text.split(/(?<=\s)/)) {
				emit('text-delta', { text: word });
				await sleep(28);
			}
		},
		async tool(toolName: string, args: Record<string, unknown>, work: () => Promise<unknown>) {
			const toolCallId = nextId('proto-tool');
			emit('tool-call', { toolCallId, toolName, args });
			const result = await work();
			emit('tool-result', { toolCallId, result });
		},
	};
}

/** Shows the agent with its tools, all at once, after a pause for the build. */
async function addTools(
	host: ScriptHost,
	existing: AgentTool[],
	added: AgentTool[],
	instructions: string,
) {
	await sleep(1200);
	host.showAgent(agentConfig([...existing, ...added], instructions));
	await sleep(700);
}

async function testAgent() {
	await sleep(2400);
	return { success: true };
}

async function playFirstBuild(applyEvent: (event: InstanceAiEvent) => void, host: ScriptHost) {
	const turn = createTurn(applyEvent);
	turn.start();
	await sleep(700);
	await turn.say(
		"I'll build an agent for this. Slack starts it when you drop an invoice, and it gets two tools: Google Sheets to log the invoice, and Slack to reply to you.",
	);
	await turn.tool('agent_builder_write_config', { name: AGENT_NAME }, async () => {
		host.setBuilding(true);
		await sleep(600);
		await addTools(host, [], [SHEETS_TOOL, SLACK_TOOL], BASE_INSTRUCTIONS);
		host.setBuilding(false);
		return { success: true };
	});
	await turn.tool('agent_builder_call_agent', { name: AGENT_NAME }, testAgent);
	await turn.say(
		[
			'The agent is ready, and a test with a sample invoice worked. The invoice is in your sheet, and this is the reply you got in Slack:',
			'',
			'> **Invoice logged**',
			`> I added ${INVOICE.file} to your sheet. I cannot open the file, so I cannot tell you if it is OK to pay.`,
			'',
			'The agent can log an invoice, but it has no way to read one or check the supplier yet.',
		].join('\n'),
	);
	turn.finish();
	host.offerCapabilities();
}

/** What the agent still cannot check without a tool, in the words of the verdict. */
const MISSING_CHECKS: Record<string, string> = {
	[EXTRACT]: 'the invoice text',
	[BARCODE]: 'the payment QR code',
	[SEARCH]: 'the supplier',
	[READ_PAGE]: "the bank details on the supplier's website",
};

function betterSlackMessage(capabilities: Capability[]): string[] {
	const has = (id: string) => capabilities.some((capability) => capability.id === id);
	const lines = [`> **Invoice checked: ${INVOICE.file}**`];
	if (has(EXTRACT)) {
		lines.push(
			`> **Invoice:** ${INVOICE.supplier}, ${INVOICE.number}, ${INVOICE.amount}, due ${INVOICE.due}. *(read from the PDF)*`,
		);
	}
	if (has(BARCODE)) {
		lines.push(
			`> **Payment QR code:** IBAN ${INVOICE.iban}, ${INVOICE.amount}.${has(EXTRACT) ? ' The amount matches the invoice.' : ''}`,
		);
	}
	if (has(SEARCH)) {
		lines.push(
			`> **Supplier:** ${INVOICE.supplier} is a registered company in Hamburg, trading since 2011. *(2 sources)*`,
		);
	}
	if (has(READ_PAGE)) {
		lines.push(
			has(BARCODE)
				? `> **Bank details:** The IBAN matches the one on the payment page of ${INVOICE.site}.`
				: `> **Bank details:** The payment page of ${INVOICE.site} lists IBAN ${INVOICE.iban}. Compare it with the invoice before you pay.`,
		);
	}
	const missing = SUGGESTED_CAPABILITIES.filter(({ id }) => !has(id)).map(
		({ id }) => MISSING_CHECKS[id],
	);
	lines.push(
		missing.length === 0
			? '> **Verdict: OK to pay.** The amount, the supplier and the bank details all check out.'
			: `> **Verdict: not confirmed yet.** I could not check ${listWords(missing)}.`,
	);
	return lines;
}

function listWords(words: string[]): string {
	if (words.length <= 1) return words.join('');
	return `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}

const listNames = (capabilities: Capability[]) =>
	listWords(capabilities.map((capability) => capability.name));

/** Google Sheets and Slack. The user cannot remove them in this prototype. */
const BASE_TOOL_COUNT = 2;

/** The agent's tools in the order the builder shows them. */
const agentTools = (capabilities: Capability[]) => [
	SHEETS_TOOL,
	SLACK_TOOL,
	...capabilities.map(capabilityTool),
];

/**
 * The Assistant's turn after the user added or removed tools on the agent. The tools
 * are already there, so the Assistant makes them useful: it updates the instructions
 * and tests the agent again.
 */
async function playToolsChanged(
	applyEvent: (event: InstanceAiEvent) => void,
	host: ScriptHost,
	capabilities: Capability[],
) {
	const turn = createTurn(applyEvent);
	const names = listNames(capabilities);
	const plural = capabilities.length > 1;
	turn.start();
	await turn.say(
		capabilities.length > 0
			? `You added ${names} to the agent. Your included ${GATEWAY_CREDITS_LABEL} cover ${plural ? 'them' : 'it'}. I'll update the instructions so the agent uses ${plural ? 'them' : 'it'} on each invoice, then test it again.`
			: "You removed the extra tools. I'll set the instructions back so the agent does not look for them.",
	);
	await turn.tool('agent_builder_patch_config', { name: AGENT_NAME }, async () => {
		host.setBuilding(true);
		await sleep(900);
		host.showAgent(agentConfig(agentTools(capabilities), instructionsWith(capabilities)));
		await sleep(900);
		host.setBuilding(false);
		return { success: true };
	});
	if (capabilities.length === 0) {
		await turn.say('Done. The agent logs each invoice again and no more.');
		turn.finish();
		return;
	}
	await turn.tool('agent_builder_call_agent', { name: AGENT_NAME }, testAgent);
	await turn.say(
		[
			'Done. I tested it with the same invoice, and this is the new reply in Slack:',
			'',
			...betterSlackMessage(capabilities),
		].join('\n'),
	);
	turn.finish();
}

async function playFallback(applyEvent: (event: InstanceAiEvent) => void) {
	const turn = createTurn(applyEvent);
	turn.start();
	await sleep(500);
	await turn.say('This prototype follows one script. Use the offer above to add the tools.');
	turn.finish();
}

/** How often the script looks again when a tool changes while a turn still runs. */
const BUSY_RETRY_MS = 300;

/**
 * The script of the prototype thread. The first message builds the agent. After
 * that, the user adds tools to the agent directly, and the Assistant follows up.
 */
export function createCapabilityScript(
	host: ScriptHost,
	applyEvent: (event: InstanceAiEvent) => void,
) {
	let built = false;
	let playing = false;
	/** True once the first build has put the agent in the panel. */
	let agentShown = false;
	let instructions = BASE_INSTRUCTIONS;
	/** The capability tools on the agent, in the order of the offer. */
	let added: Capability[] = [];
	/** The tools the Assistant last updated the agent for. */
	let settledKey = '';
	let retryTimer: ReturnType<typeof setTimeout> | undefined;

	const keyOf = (capabilities: Capability[]) => capabilities.map(({ id }) => id).join(',');

	async function play(turn: () => Promise<void>) {
		playing = true;
		try {
			await turn();
		} finally {
			playing = false;
		}
	}

	/** Starts the Assistant's turn for the tools on the agent, with no pause. */
	function followUp() {
		clearTimeout(retryTimer);
		// A turn still runs: start when it has finished.
		if (playing) {
			retryTimer = setTimeout(followUp, BUSY_RETRY_MS);
			return;
		}
		if (keyOf(added) === settledKey) return;
		const capabilities = [...added];
		settledKey = keyOf(capabilities);
		void play(async () => {
			await playToolsChanged(applyEvent, host, capabilities);
			// The turn wrote these instructions to the agent, so later tool changes keep them.
			instructions = instructionsWith(capabilities);
		});
	}

	/** Shows the tools on the agent at once. The instructions wait for the Assistant. */
	function showTools() {
		host.showAgent(agentConfig(agentTools(added), instructions));
		followUp();
	}

	return {
		/** Answers a message the user sent. */
		respond() {
			if (built) {
				void play(async () => await playFallback(applyEvent));
				return;
			}
			built = true;
			void play(async () => {
				await playFirstBuild(applyEvent, host);
				agentShown = true;
			});
		},
		/** The user clicked a pill: the tool goes on the agent. */
		addCapability(id: string) {
			if (added.some((capability) => capability.id === id)) return;
			// The agent must exist first. The first build makes it.
			if (!built || !agentShown) return;
			added = CAPABILITY_CATALOG.filter(
				(capability) => capability.id === id || added.includes(capability),
			);
			showTools();
		},
		/** The user took the offer: every capability tool goes on the agent, one after the other. */
		addAllCapabilities() {
			const before = added;
			added = CAPABILITY_CATALOG.filter(
				(entry) => SUGGESTED_CAPABILITIES.includes(entry) || before.includes(entry),
			);
			// All the tools land on the agent together, and the Assistant answers at once.
			showTools();
		},
		/** The user removed a tool on the agent. Returns the capability that left, if it was one. */
		removeToolAt(index: number): Capability | undefined {
			const removed = added[index - BASE_TOOL_COUNT];
			if (!removed) return undefined;
			added = added.filter((capability) => capability !== removed);
			showTools();
			return removed;
		},
		dispose() {
			clearTimeout(retryTimer);
		},
	};
}

/**
 * The agent with these capability tools, and the instructions of the first build.
 * Manual building uses it: adding a tool by hand does not change the instructions.
 */
/**
 * A new agent, as the agent builder makes it: no model, no instructions, and only the
 * capability tools the user added.
 */
export function buildNewAgentConfig(capabilities: Capability[]): AgentJsonConfig {
	return {
		name: NEW_AGENT_NAME,
		description: '',
		model: '',
		instructions: '',
		tools: capabilities.map(capabilityTool),
	} as AgentJsonConfig;
}

export const NEW_AGENT_NAME = 'Untitled';

export function buildAgentConfig(capabilities: Capability[]): AgentJsonConfig {
	return agentConfig(agentTools(capabilities), BASE_INSTRUCTIONS);
}
