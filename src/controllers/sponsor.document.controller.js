import sponsorDocumentService from '../services/sponsor.document.service.js'; // This will be updated
import documentService from '../services/document.service.js';

const createDocument = async (req, res, next) => {
  try {
    const { sponsorId } = req.params;
    const documents = await documentService.createDocuments(sponsorId, 'sponsor', req.body, req.filesArray);
    res.status(201).json(documents);
  } catch (error) {
    next(error);
  }
};

const getDocumentsBySponsor = async (req, res, next) => {
  try {
    const { sponsorId } = req.params;
    const documents = await sponsorDocumentService.getDocumentsBySponsor(sponsorId);
    res.status(200).json(documents);
  } catch (error) {
    next(error);
  }
};

const getDocumentById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const document = await sponsorDocumentService.getDocumentById(id);
    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }
    res.status(200).json(document);
  } catch (error) {
    next(error);
  }
};

const updateDocument = async (req, res, next) => {
  try {
    const { id } = req.params;
    const document = await sponsorDocumentService.updateDocument(id, req.body);
    res.status(200).json(document);
  } catch (error) {
    next(error);
  }
};

const deleteDocument = async (req, res, next) => {
  try {
    const { id } = req.params;
    await documentService.deleteDocument(id, 'sponsor');
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

export default {
  createDocument,
  getDocumentsBySponsor,
  getDocumentById,
  updateDocument,
  deleteDocument,
};
