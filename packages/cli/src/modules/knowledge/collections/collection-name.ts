const NAME_MAX_LENGTH = 128;

/**
 * Makes a collection name that the project does not have yet. A taken name gets
 * a counter: "Handbook" becomes "Handbook (2)". The name is cut to keep the
 * counter in the length limit of the column.
 */
export function uniqueCollectionName(name: string, takenNames: ReadonlySet<string>): string {
	if (!takenNames.has(name)) return name;

	for (let counter = 2; ; counter++) {
		const suffix = ` (${counter})`;
		const candidate = `${name.slice(0, NAME_MAX_LENGTH - suffix.length).trimEnd()}${suffix}`;
		if (!takenNames.has(candidate)) return candidate;
	}
}
