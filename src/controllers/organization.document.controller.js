import organizationDocumentService from '../services/organization.document.service.js'; // This will be updated
import documentService from '../services/document.service.js';

const createDocument = async (req, res, next) => {
  try {
    const { organizationId } = req.params;
    const documents = await documentService.createDocuments(organizationId, 'organization', req.body, req.filesArray);
    res.status(201).json(documents);
  } catch (error) {
    next(error);
  }
};

const getDocumentsByOrganization = async (req, res, next) => {
  try {
    const { organizationId } = req.params;
    const documents = await organizationDocumentService.getDocumentsByOrganization(organizationId);
    res.status(200).json(documents);
  } catch (error) {
    next(error);
  }
};

const getDocumentById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const document = await organizationDocumentService.getDocumentById(id);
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
    const document = await organizationDocumentService.updateDocument(id, req.body);
    res.status(200).json(document);
  } catch (error) {
    next(error);
  }
};

const deleteDocument = async (req, res, next) => {
  try {
    const { id } = req.params;
    await documentService.deleteDocument(id, 'organization');
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

export default {
  createDocument,
  getDocumentsByOrganization,
  getDocumentById,
  updateDocument,
  deleteDocument,
};