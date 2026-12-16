import { OwnershipTransferHandlerRegistry } from '@n8n/backend-services';
import { Container } from '@n8n/di';

import { KnowledgeProjectDeletionService } from './collections/knowledge-project-deletion.service';
import { KnowledgeCollectionRepository } from './repositories/knowledge-collection.repository';

/** The transaction handle that core gives to `transferAll`. */
type TransferTransaction = Parameters<
	KnowledgeCollectionRepository['transferAllSharedToProject']
>[2];

/**
 * Moves the collections of the personal project to the transferee when a user is
 * deleted, with their files. Without a transferee, the account transaction deletes
 * the collections with the personal project, and this handler deletes the stored
 * content of their files.
 */
export function registerUserDeletionHandler() {
	Container.get<OwnershipTransferHandlerRegistry<TransferTransaction>>(
		OwnershipTransferHandlerRegistry,
	).register({
		resource: 'knowledge-collections',
		// Moves the collections to the transferee project. Their files follow, so `finalizeUserDeletion` finds none to delete.
		transferAll: async (fromProjectId, toProjectId, trx) =>
			await Container.get(KnowledgeCollectionRepository).transferAllSharedToProject(
				fromProjectId,
				toProjectId,
				trx,
			),
		// Deletes the rows of a project with no transferee. Empty: `finalizeUserDeletion` does it, except on an LDAP reset.
		deleteAll: async () => {},
		// Runs in the account transaction, so a failed delete keeps the files.
		finalizeUserDeletion: async (_userId, personalProjectId, ctx) =>
			await Container.get(KnowledgeProjectDeletionService).deleteFilesInUserDeletion(
				personalProjectId,
				ctx,
			),
	});
}
