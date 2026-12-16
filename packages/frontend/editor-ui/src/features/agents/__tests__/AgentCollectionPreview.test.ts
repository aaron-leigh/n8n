import { configure, waitFor } from '@testing-library/vue';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { KnowledgeCollectionFileDto } from '@n8n/api-types';

import { createComponentRenderer } from '@/__tests__/render';
import AgentCollectionPreview from '@/features/agents/components/AgentCollectionPreview.vue';

configure({ testIdAttribute: 'data-testid' });

const listCollectionFiles = vi.fn();
const getCollectionFileContent = vi.fn();
vi.mock('@/features/shared/knowledge/collections.api', () => ({
	listCollectionFiles: async (...args: unknown[]) => await listCollectionFiles(...args),
	getCollectionFileContent: async (...args: unknown[]) => await getCollectionFileContent(...args),
}));
vi.mock('@n8n/stores/useRootStore', () => ({ useRootStore: () => ({ restApiContext: {} }) }));
vi.mock('@n8n/i18n', () => {
	const i18n = {
		baseText: (key: string, options?: { interpolate?: Record<string, string> }) =>
			options?.interpolate ? `${key} ${Object.values(options.interpolate).join(',')}` : key,
	};
	return { useI18n: () => i18n, i18n, i18nInstance: { install: vi.fn() } };
});

const renderPreview = createComponentRenderer(AgentCollectionPreview, {
	props: { projectId: 'project-1', collectionId: 'collection-1' },
});

function file(id: string, fileName: string): KnowledgeCollectionFileDto {
	return {
		id,
		collectionId: 'collection-1',
		fileName,
		mimeType: 'text/markdown',
		fileSizeBytes: 336,
		createdAt: '2025-06-15T12:00:00.000Z',
	};
}

function fileNames(result: ReturnType<typeof renderPreview>) {
	return result
		.queryAllByTestId('agent-collection-preview-file-name')
		.map((row) => row.textContent?.trim());
}

describe('AgentCollectionPreview', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		listCollectionFiles.mockResolvedValue({
			count: 2,
			totalSizeBytes: 672,
			data: [file('leave', 'annual-leave.md'), file('expenses', 'expenses.md')],
		});
		getCollectionFileContent.mockImplementation(
			async (_context, _projectId, _collectionId, fileId: string) => ({
				content: `Text of ${fileId}`,
				truncated: false,
			}),
		);
	});

	it('lists the files and shows the text of the first file', async () => {
		const result = renderPreview({ props: { description: 'Company policies' } });

		await waitFor(() => expect(fileNames(result)).toEqual(['annual-leave.md', 'expenses.md']));
		expect(listCollectionFiles).toHaveBeenCalledWith({}, 'project-1', 'collection-1');
		expect(await result.findByTestId('agent-collection-preview-text')).toHaveTextContent(
			'Text of leave',
		);
		expect(result.getByTestId('agent-collection-preview-description')).toHaveTextContent(
			'Company policies',
		);
	});

	it('shows the type, the size and the last change of the selected file', async () => {
		const result = renderPreview();
		await result.findByTestId('agent-collection-preview-text');

		expect(result.getByTestId('knowledge-file-meta-type')).toHaveTextContent(
			'agents.builder.files.type.markdown',
		);
		expect(result.getByTestId('knowledge-file-meta-size')).toHaveTextContent(
			'agents.builder.files.size.bytes 336',
		);
		expect(result.getByTestId('knowledge-file-meta-updated')).toHaveTextContent(
			/^agents\.builder\.files\.updatedLabel .+ ago$/,
		);
	});

	it('shows the age of each file in the list', async () => {
		const result = renderPreview();
		await result.findByTestId('agent-collection-preview-text');

		const ages = result.getAllByTestId('agent-collection-preview-file-age');
		expect(ages).toHaveLength(2);
		for (const age of ages) expect(age).toHaveTextContent(/ ago$/);
	});

	it('shows the text of the file that the user selects', async () => {
		const result = renderPreview();
		await result.findByTestId('agent-collection-preview-text');

		await userEvent.click(result.getAllByTestId('agent-collection-preview-file')[1]);

		await waitFor(() =>
			expect(result.getByTestId('agent-collection-preview-text')).toHaveTextContent(
				'Text of expenses',
			),
		);
		expect(getCollectionFileContent).toHaveBeenLastCalledWith(
			{},
			'project-1',
			'collection-1',
			'expenses',
		);
	});

	it('says that a collection has no files', async () => {
		listCollectionFiles.mockResolvedValue({ count: 0, totalSizeBytes: 0, data: [] });

		const result = renderPreview();

		expect(await result.findByTestId('agent-collection-preview-empty')).toBeInTheDocument();
		expect(getCollectionFileContent).not.toHaveBeenCalled();
	});

	it('reads the files again after a failed read', async () => {
		listCollectionFiles.mockRejectedValueOnce(new Error('nope'));
		const result = renderPreview();

		await userEvent.click(await result.findByTestId('agent-collection-preview-retry'));

		await waitFor(() => expect(fileNames(result)).toHaveLength(2));
	});

	it('reads the text again after a failed read and keeps the file list', async () => {
		getCollectionFileContent.mockRejectedValueOnce(new Error('nope'));
		const result = renderPreview();

		await userEvent.click(await result.findByTestId('agent-collection-preview-file-retry'));

		expect(await result.findByTestId('agent-collection-preview-text')).toHaveTextContent(
			'Text of leave',
		);
		expect(fileNames(result)).toHaveLength(2);
	});

	it('says that a file has no text', async () => {
		getCollectionFileContent.mockResolvedValue({ content: '  \n', truncated: false });

		const result = renderPreview();

		expect(await result.findByText('agents.builder.files.viewer.empty')).toBeInTheDocument();
		expect(result.queryByTestId('agent-collection-preview-text')).not.toBeInTheDocument();
	});

	it('says that a long file is cut', async () => {
		getCollectionFileContent.mockResolvedValue({ content: 'Start', truncated: true });

		const result = renderPreview();

		expect(
			await result.findByText(/agents\.builder\.files\.viewer\.truncated/),
		).toBeInTheDocument();
	});

	it('reads the files of another collection when the collection changes', async () => {
		const result = renderPreview();
		await result.findByTestId('agent-collection-preview-text');

		await result.rerender({ collectionId: 'collection-2' });

		await waitFor(() =>
			expect(listCollectionFiles).toHaveBeenLastCalledWith({}, 'project-1', 'collection-2'),
		);
	});
});
