// Prototype only. The state of the offer to add the capability tools. The chat shows
// the offer once, and the agent editor shows it under Tools while a tool is missing.
import { ref, type InjectionKey, type Ref } from 'vue';

import type { Capability } from './capabilityScript';

/** The chat shows the offer card from the end of the first build until the user takes it. */
export const isOfferOpen = ref(false);

export function openOffer(): void {
	isOfferOpen.value = true;
}

export function closeOffer(): void {
	isOfferOpen.value = false;
}

/** What the agent editor needs to show the offer under its Tools row. */
export interface CapabilityToolsOffer {
	/** The capability tools that are not on the agent. */
	missing: Readonly<Ref<Capability[]>>;
	/** How many other Gateway credits tools the "Add tool" dialog has. */
	moreCount: Readonly<Ref<number>>;
	addAll: () => void;
	dismiss: () => void;
	/** Opens the Gateway credits tab of the "Add tool" dialog. */
	seeAll: () => void;
}

/** Only the prototype view provides this. Without it, the agent editor shows no offer. */
export const CapabilityToolsOfferKey: InjectionKey<CapabilityToolsOffer> =
	Symbol('capabilityToolsOffer');

/** A group of extra rows at the top of the Assistant's @ menu, with a submenu of actions. */
export interface MentionExtraGroup {
	label: string;
	/** `about` shows when the pointer rests on the row. */
	items: Readonly<Ref<Array<{ id: string; label: string; logo: string; about: string }>>>;
	select: (id: string) => void;
	/**
	 * A fixed width for the menu. With it, the menu opens from the @ button and not
	 * from the prompt input, so it does not take the width of the input.
	 */
	menuWidth?: string;
}

/** Only the prototype view provides this. Without it, the @ menu has no extra group. */
export const MentionExtraGroupKey: InjectionKey<MentionExtraGroup> = Symbol('mentionExtraGroup');
