import organizationDocumentService from '../services/organization.document.service.js'; // This will be updated
import documentService from '../services/document.service.js';
import { catchAsync } from '../middleware/errorHandler.js';

const createDocument = catchAsync(async (req, res, next) => {
  const { organizationId } = req.params;
  const documents = await documentService.createDocuments(organizationId, 'organization', req.body, req.filesArray);
  res.status(201).json(documents);
});

const getDocumentsByOrganization = catchAsync(async (req, res, next) => {
  const { organizationId } = req.params;
  const documents = await organizationDocumentService.getDocumentsByOrganization(organizationId);
  res.status(200).json(documents);
});

const getDocumentById = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const document = await organizationDocumentService.getDocumentById(id);
  if (!document) throw new Error('Document not found');
  res.status(200).json(document);
});

const updateDocument = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const document = await organizationDocumentService.updateDocument(id, req.body);
  res.status(200).json(document);
});

const deleteDocument = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  await documentService.deleteDocument(id, 'organization');
  res.status(204).json({
    success: true,
    message: 'Organization document deleted successfully',
  });
});

export default {
  createDocument,
  getDocumentsByOrganization,
  getDocumentById,
  updateDocument,
  deleteDocument,
};