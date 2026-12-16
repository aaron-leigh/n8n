import type { KnowledgeFileContentDto } from '@n8n/api-types';
import { computed, ref, toValue, watch, type MaybeRefOrGetter } from 'vue';

import {
	getKnowledgeFileKind,
	type KnowledgeFileSummary,
} from '@/features/agents/utils/knowledgeFile';

/**
 * Reads the text of a knowledge file, for the file viewer and the collection preview.
 * Each new file and each retry reads again. A newer read, or a close, drops an older result.
 */
export function useKnowledgeFileContent(options: {
	file: MaybeRefOrGetter<KnowledgeFileSummary | null | undefined>;
	/** False while nothing shows the file, such as a closed dialog. Defaults to true. */
	active?: MaybeRefOrGetter<boolean>;
	loadContent: (file: KnowledgeFileSummary) => Promise<KnowledgeFileContentDto>;
	/** Runs after the first read of a file that works, and not after a retry of the same view. */
	onFirstLoad?: (content: KnowledgeFileContentDto) => void;
}) {
	const content = ref<KnowledgeFileContentDto | null>(null);
	const loading = ref(false);
	const loadFailed = ref(false);
	let loadId = 0;
	let firstLoadDone = false;

	const kind = computed(() => {
		const file = toValue(options.file);
		return file ? getKnowledgeFileKind(file) : 'other';
	});
	// A cut text that starts with blank lines still has text after the cut.
	const isEmpty = computed(
		() => content.value !== null && !content.value.truncated && content.value.content.trim() === '',
	);

	async function load() {
		const file = toValue(options.file);
		if (!file) return;

		const id = ++loadId;
		loading.value = true;
		loadFailed.value = false;
		content.value = null;
		try {
			const loaded = await options.loadContent(file);
			if (id !== loadId) return;
			content.value = loaded;
			if (!firstLoadDone) {
				firstLoadDone = true;
				options.onFirstLoad?.(loaded);
			}
		} catch {
			if (id === loadId) loadFailed.value = true;
		} finally {
			if (id === loadId) loading.value = false;
		}
	}

	watch(
		() => [toValue(options.active) ?? true, toValue(options.file)?.id] as const,
		([active, fileId]) => {
			if (!active || !fileId) {
				loadId++;
				loading.value = false;
				return;
			}
			firstLoadDone = false;
			void load();
		},
		{ immediate: true },
	);

	return { content, loading, loadFailed, isEmpty, kind, load };
}
