<script setup lang="ts">
// Prototype only. The offer under the Assistant's message: one click adds every
// capability tool to the agent. The tools are listed, so the user sees what they get.
import { N8nButton, N8nText } from '@n8n/design-system';

import { GATEWAY_CREDITS_LABEL, type Capability } from './capabilityScript';

defineProps<{
	capabilities: Capability[];
	/** How many other Gateway credits tools the "Add tool" dialog has for this agent. */
	moreCount: number;
	/** Fills its container, as under the agent's Tools row. The chat keeps it narrow. */
	fullWidth?: boolean;
}>();

const emit = defineEmits<{ 'add-all': []; dismiss: []; 'see-all': [] }>();
</script>

<template>
	<section
		:class="[$style.card, { [$style.fullWidth]: fullWidth }]"
		data-test-id="capability-offer-card"
	>
		<N8nText tag="h3" size="large" bold color="text-dark" :class="$style.headline">
			Give your agent superpowers
		</N8nText>
		<N8nText tag="p" size="small" color="text-base" :class="$style.body">
			Included with your {{ GATEWAY_CREDITS_LABEL }}, with nothing to set up.
		</N8nText>
		<ul :class="$style.tools">
			<li v-for="capability in capabilities" :key="capability.id" :class="$style.tool">
				<img :src="capability.logo" :alt="capability.service" :class="$style.logo" />
				{{ capability.name }}
			</li>
			<!-- The rest of the Gateway credits tools are one click away, in the "Add tool" dialog. -->
			<li v-if="moreCount > 0">
				<button
					type="button"
					:class="$style.more"
					data-test-id="capability-offer-see-all"
					@click="emit('see-all')"
				>
					More tools
				</button>
			</li>
		</ul>
		<!-- The pattern of the Assistant's "Test your agent" offer: the action, then an outline
		     "Maybe later". The same in the chat and under the agent's Tools. -->
		<div :class="$style.actions">
			<N8nButton
				variant="solid"
				size="small"
				:label="capabilities.length === 1 ? 'Add 1 tool' : `Add ${capabilities.length} tools`"
				data-test-id="capability-offer-add-all"
				@click="emit('add-all')"
			/>
			<N8nButton
				variant="outline"
				size="small"
				label="Maybe later"
				data-test-id="capability-offer-dismiss"
				@click="emit('dismiss')"
			/>
		</div>
	</section>
</template>

<style lang="scss" module>
@use './capabilityShimmer' as capability;

@include capability.shimmer-keyframes;

.card {
	@include capability.surface;
	@include capability.shimmer;

	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: var(--spacing--2xs);
	max-width: 440px;
	padding: var(--spacing--sm);
	border-radius: var(--radius--lg);
	animation: capability-offer-in var(--duration--snappy) var(--easing--ease-out-quart) both;
}

.fullWidth {
	max-width: none;
	align-self: stretch;
}

.headline,
.body {
	margin: 0;
}

.tools {
	display: flex;
	flex-wrap: wrap;
	gap: var(--spacing--3xs);
	margin: var(--spacing--4xs) 0;
	padding: 0;
	list-style: none;
}

// Display only: the tools are named, and one button adds them all.
.tool {
	display: inline-flex;
	align-items: center;
	gap: var(--spacing--4xs);
	padding: var(--spacing--4xs) var(--spacing--2xs);
	border: var(--border);
	border-radius: var(--radius--full);
	background: var(--background--surface);
	color: var(--text-color);
	font-size: var(--font-size--2xs);
	line-height: var(--line-height--sm);
	white-space: nowrap;
}

.logo {
	width: var(--spacing--sm);
	height: var(--spacing--sm);
	border-radius: var(--radius--3xs);
	object-fit: contain;
	flex-shrink: 0;
}

// A plain text link, so it does not read as one more tool to add.
.more {
	position: relative;
	z-index: 1;
	display: inline-flex;
	align-items: center;
	height: 100%;
	padding: var(--spacing--4xs) var(--spacing--3xs);
	border: none;
	background: none;
	color: var(--text-color--subtle);
	font-family: var(--font-family);
	font-size: var(--font-size--2xs);
	line-height: var(--line-height--sm);
	text-decoration: underline;
	text-underline-offset: 2px;
	cursor: pointer;

	&:hover,
	&:focus-visible {
		color: var(--text-color);
	}
}

// Above the shimmer, so the buttons stay crisp while the band passes.
.actions {
	display: flex;
	gap: var(--spacing--2xs);
	// Apart from the tool chips, so the buttons read as the card's actions.
	margin-top: var(--spacing--xs);
	position: relative;
	z-index: 1;
}

@keyframes capability-offer-in {
	from {
		opacity: 0;
		transform: translateY(var(--spacing--4xs));
	}

	to {
		opacity: 1;
		transform: translateY(0);
	}
}

@media (prefers-reduced-motion: reduce) {
	.card {
		animation: none;
	}
}
</style>
