import { Router } from 'express';
import organizationDocumentController from '../controllers/organization.document.controller.js';
import upload from '../middleware/upload.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { parseIndexedFiles } from '../middleware/parseFiles.middleware.js';

const router = Router({ mergeParams: true });

const maxDocuments = 10;
const documentFields = Array.from({ length: maxDocuments }, (_, i) => ({
  name: `documents[${i}]`,
  maxCount: 1,
}));

router.post(
  '/',
  authenticate,
  upload.fields(documentFields),
  parseIndexedFiles,
  organizationDocumentController.createDocument
);
router.get('/', authenticate, organizationDocumentController.getDocumentsByOrganization);
router.get('/:id', authenticate, organizationDocumentController.getDocumentById);
router.put('/:id', authenticate, organizationDocumentController.updateDocument);
router.delete('/:id', authenticate, organizationDocumentController.deleteDocument);

export default router;