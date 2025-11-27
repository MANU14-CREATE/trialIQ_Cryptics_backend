import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

/**
 * A generic service for creating documents for different entities (e.g., Organization, Sponsor).
 * @param {string} entityId - The ID of the parent entity (e.g., organizationId).
 * @param {'organization' | 'sponsor'} entityType - The type of the parent entity.
 * @param {object} documentData - The body of the request containing document names and tags.
 * @param {Array<object>} files - The array of uploaded file objects from multer.
 */
const createDocuments = async (entityId, entityType, documentData, files) => {
  return prisma.$transaction(async (tx) => {
    let { document_names, document_tags } = documentData;

    // Handle stringified arrays from form-data
    if (document_names && typeof document_names === 'string') {
      try {
        document_names = JSON.parse(document_names);
      } catch (e) {
        throw new Error('document_names is not a valid JSON array string.');
      }
    }
    if (document_tags && typeof document_tags === 'string') {
      try {
        document_tags = JSON.parse(document_tags);
      } catch (e) {
        throw new Error('document_tags is not a valid JSON array string.');
      }
    }

    if (!document_names || !Array.isArray(document_names)) {
      throw new Error('document_names is required and must be an array.');
    }

    const createdDocuments = [];
    const model = tx[`${entityType}Document`];
    const connectKey = `${entityType}_id`;

    for (let i = 0; i < document_names.length; i++) {
      const document_name = document_names[i];
      if (!document_name) {
        continue; // Skip if name is missing
      }

      const file = files && files[i];
      const document_tag = document_tags && document_tags[i];

      const data = {
        [connectKey]: entityId,
        document_name,
        document_tags: document_tag || null,
        document_url: null,
        document_type: null,
      };

      if (file) {
        const newDir = `uploads/${entityType}-documents`;
        if (!fs.existsSync(newDir)) {
          fs.mkdirSync(newDir, { recursive: true });
        }

        const newPath = path.join(newDir, file.filename);
        fs.renameSync(file.path, newPath);

        data.document_url = newPath.replace(/\\/g, '/');
        let fileType = file.mimetype.split('/')[1].toUpperCase();
        if (fileType === 'JPEG') {
          fileType = 'JPG';
        }
        data.document_type = fileType;
      }

      const createdDocument = await model.create({ data });
      createdDocuments.push(createdDocument);
    }

    if (createdDocuments.length === 0) {
      return [];
    }

    return createdDocuments;
  });
};

/**
 * A generic service for deleting a document.
 * @param {string} id - The ID of the document to delete.
 * @param {'organization' | 'sponsor'} entityType - The type of the entity.
 */
const deleteDocument = async (id, entityType) => {
  return prisma.$transaction(async (tx) => {
    const model = tx[`${entityType}Document`];

    const document = await model.findUnique({
      where: { id },
    });

    if (document) {
      // First, delete the database record.
      await model.delete({
        where: { id },
      });

      // Then, delete the file from the filesystem.
      if (document.document_url) {
        try {
          fs.unlinkSync(path.resolve(document.document_url));
        } catch (err) {
          // Log the error, but don't throw, to avoid rolling back the transaction
          // if only the file deletion fails. The database record is already gone.
          console.error(`Failed to delete file: ${document.document_url}`, err);
        }
      }
    }
  });
};

export default {
  createDocuments,
  deleteDocument,
};