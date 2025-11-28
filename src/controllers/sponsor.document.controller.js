import sponsorDocumentService from '../services/sponsor.document.service.js'; // This will be updated
import documentService from '../services/document.service.js';
import { catchAsync } from '../middleware/errorHandler.js';

const createDocument = catchAsync(async (req, res, next) => {
  const { sponsorId } = req.params;
  const documents = await documentService.createDocuments(sponsorId, 'sponsor', req.body, req.filesArray);
  res.status(201).json(documents);
});

const getDocumentsBySponsor = catchAsync(async (req, res, next) => {
  const { sponsorId } = req.params;
  const documents = await sponsorDocumentService.getDocumentsBySponsor(sponsorId);
  res.status(200).json(documents);
});

const getDocumentById = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const document = await sponsorDocumentService.getDocumentById(id);
  if (!document) throw new Error('Document not found');
  res.status(200).json(document);
});

const updateDocument = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const document = await sponsorDocumentService.updateDocument(id, req.body);
  res.status(200).json(document);
});

const deleteDocument = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  await documentService.deleteDocument(id, 'sponsor');
  
  res.status(204).json({
    success: true,
    message: 'Sponsor document deleted successfully',
  });
});

export default {
  createDocument,
  getDocumentsBySponsor,
  getDocumentById,
  updateDocument,
  deleteDocument,
};
