import { Router } from 'express';
import sponsorDocumentController from '../controllers/sponsor.document.controller.js';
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
  sponsorDocumentController.createDocument
);
router.get('/', authenticate, sponsorDocumentController.getDocumentsBySponsor);
router.get('/:id', authenticate, sponsorDocumentController.getDocumentById);
router.put('/:id', authenticate, sponsorDocumentController.updateDocument);
router.delete('/:id', authenticate, sponsorDocumentController.deleteDocument);

export default router;
