import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

import { useKnowledgeFileContent } from '@/features/agents/composables/useKnowledgeFileContent';
import type { KnowledgeFileSummary } from '@/features/agents/utils/knowledgeFile';

const readme: KnowledgeFileSummary = {
	id: 'file-1',
	fileName: 'README.md',
	mimeType: 'text/markdown',
	fileSizeBytes: 12,
};
const guide: KnowledgeFileSummary = { ...readme, id: 'file-2', fileName: 'Guide.pdf' };

describe('useKnowledgeFileContent', () => {
	it('reads the text of the file and reports the first read', async () => {
		const loadContent = vi.fn().mockResolvedValue({ content: 'Hello', truncated: false });
		const onFirstLoad = vi.fn();

		const state = useKnowledgeFileContent({ file: ref(readme), loadContent, onFirstLoad });
		expect(state.loading.value).toBe(true);
		await flushPromises();

		expect(state.content.value).toEqual({ content: 'Hello', truncated: false });
		expect(state.loading.value).toBe(false);
		expect(state.kind.value).toBe('markdown');
		expect(onFirstLoad).toHaveBeenCalledExactlyOnceWith({ content: 'Hello', truncated: false });
	});

	it('reads again for another file, and reports that read too', async () => {
		const loadContent = vi.fn(async ({ id }: KnowledgeFileSummary) => ({
			content: id,
			truncated: false,
		}));
		const onFirstLoad = vi.fn();
		const file = ref(readme);
		const state = useKnowledgeFileContent({ file, loadContent, onFirstLoad });
		await flushPromises();

		file.value = guide;
		await flushPromises();

		expect(state.content.value?.content).toBe('file-2');
		expect(state.kind.value).toBe('pdf');
		expect(onFirstLoad).toHaveBeenCalledTimes(2);
	});

	it('does not report a retry of the same file as a first read', async () => {
		const loadContent = vi.fn().mockResolvedValue({ content: 'Hello', truncated: false });
		const onFirstLoad = vi.fn();
		const state = useKnowledgeFileContent({ file: ref(readme), loadContent, onFirstLoad });
		await flushPromises();

		await state.load();

		expect(loadContent).toHaveBeenCalledTimes(2);
		expect(onFirstLoad).toHaveBeenCalledTimes(1);
	});

	it('marks a failed read, and recovers on a retry', async () => {
		const loadContent = vi
			.fn()
			.mockRejectedValueOnce(new Error('nope'))
			.mockResolvedValue({ content: 'Hello', truncated: false });
		const state = useKnowledgeFileContent({ file: ref(readme), loadContent });
		await flushPromises();
		expect(state.loadFailed.value).toBe(true);

		await state.load();

		expect(state.loadFailed.value).toBe(false);
		expect(state.content.value?.content).toBe('Hello');
	});

	it('does not read while nothing shows the file', async () => {
		const loadContent = vi.fn().mockResolvedValue({ content: 'Hello', truncated: false });
		const active = ref(false);
		useKnowledgeFileContent({ file: ref(readme), active, loadContent });
		await flushPromises();
		expect(loadContent).not.toHaveBeenCalled();

		active.value = true;
		await flushPromises();

		expect(loadContent).toHaveBeenCalledTimes(1);
	});

	it('drops the result of a read that a newer file replaced', async () => {
		let resolveFirst!: (value: { content: string; truncated: boolean }) => void;
		const loadContent = vi
			.fn()
			.mockImplementationOnce(async () => await new Promise((resolve) => (resolveFirst = resolve)))
			.mockResolvedValue({ content: 'Second', truncated: false });
		const file = ref(readme);
		const state = useKnowledgeFileContent({ file, loadContent });

		file.value = guide;
		await flushPromises();
		resolveFirst({ content: 'First', truncated: false });
		await flushPromises();

		expect(state.content.value?.content).toBe('Second');
	});

	it.each([
		['  \n', false, true],
		['  \n', true, false],
		['Text', false, false],
	])('says whether the text %j (cut: %s) is empty', async (content, truncated, empty) => {
		const loadContent = vi.fn().mockResolvedValue({ content, truncated });

		const state = useKnowledgeFileContent({ file: ref(readme), loadContent });
		await flushPromises();

		expect(state.isEmpty.value).toBe(empty);
	});
});
