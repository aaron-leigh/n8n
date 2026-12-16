import { uniqueCollectionName } from '../collection-name';

describe('uniqueCollectionName', () => {
	it('keeps a name that the project does not have', () => {
		expect(uniqueCollectionName('Handbook', new Set(['Notes']))).toBe('Handbook');
	});

	it('adds a counter to a name that the project has', () => {
		expect(uniqueCollectionName('Handbook', new Set(['Handbook']))).toBe('Handbook (2)');
	});

	it('uses the next counter that is free', () => {
		const taken = new Set(['Handbook', 'Handbook (2)', 'Handbook (3)']);

		expect(uniqueCollectionName('Handbook', taken)).toBe('Handbook (4)');
	});

	it('cuts a long name to keep the counter in 128 characters', () => {
		const name = 'a'.repeat(128);

		const unique = uniqueCollectionName(name, new Set([name]));

		expect(unique).toBe(`${'a'.repeat(124)} (2)`);
		expect(unique).toHaveLength(128);
	});

	it('leaves no space before the counter of a cut name', () => {
		const name = `${'a'.repeat(123)} ${'b'.repeat(4)}`;

		expect(uniqueCollectionName(name, new Set([name]))).toBe(`${'a'.repeat(123)} (2)`);
	});
});
