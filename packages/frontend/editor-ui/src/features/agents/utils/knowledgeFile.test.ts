import { useI18n } from '@n8n/i18n';

import {
	formatKnowledgeFileDate,
	formatKnowledgeFileFullDate,
	formatKnowledgeFileSize,
	getKnowledgeFileKind,
	getKnowledgeFileTypeLabel,
} from './knowledgeFile';

describe('getKnowledgeFileKind', () => {
	it.each([
		['rows.csv', '', 'csv'],
		['export', 'text/csv', 'csv'],
		['Guide.PDF', '', 'pdf'],
		['scan', 'application/pdf', 'pdf'],
		['README.md', '', 'markdown'],
		['notes.markdown', '', 'markdown'],
		['notes', 'text/markdown', 'markdown'],
		['notes.txt', '', 'txt'],
		['notes', 'text/plain', 'txt'],
		['archive.zip', 'application/zip', 'other'],
	])('reads %s with the type "%s" as %s', (fileName, mimeType, kind) => {
		expect(getKnowledgeFileKind({ fileName, mimeType })).toBe(kind);
	});
});

describe('formatKnowledgeFileSize', () => {
	it.each([
		[1023, '1023 B'],
		[1024, '1.0 KB'],
		[1331, '1.3 KB'],
		[1_048_576, '1.0 MB'],
		[2_621_440, '2.5 MB'],
	])('shows %i bytes as %s', (bytes, text) => {
		expect(formatKnowledgeFileSize(bytes, useI18n())).toBe(text);
	});
});

describe('formatKnowledgeFileFullDate', () => {
	it('gives the year and the time zone', () => {
		const formatted = formatKnowledgeFileFullDate('2025-06-15T12:00:00.000Z', 'en');

		expect(formatted).toContain('Jun 15, 2025');
		expect(formatted).toMatch(/\d{1,2}:00:00/);
		expect(formatted).toMatch(/(GMT|UTC|[A-Z]{2,5})/);
	});
});

describe('formatKnowledgeFileDate', () => {
	it('gives the date and the time that the file list shows', () => {
		expect(formatKnowledgeFileDate('2025-06-15T12:00:00.000Z')).toMatch(
			/^Jun 15, 2025 \d{2}:00:00$/,
		);
	});
});

describe('getKnowledgeFileTypeLabel', () => {
	it.each([
		['notes.md', 'text/markdown', 'Markdown'],
		['table.csv', 'text/csv', 'CSV'],
		['archive.bin', 'application/octet-stream', 'File'],
	])('names the type of %s', (fileName, mimeType, label) => {
		expect(getKnowledgeFileTypeLabel({ fileName, mimeType }, useI18n())).toBe(label);
	});
});
