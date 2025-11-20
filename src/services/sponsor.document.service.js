import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

const createDocument = async (sponsorId, documentData, files) => {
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

  const documentsToCreate = [];
  for (let i = 0; i < document_names.length; i++) {
    const document_name = document_names[i];
    if (!document_name) {
      continue; // Skip if name is missing
    }

    const file = files && files[i];
    const document_tag = document_tags && document_tags[i];

    const data = {
      sponsor: {
        connect: {
          id: sponsorId,
        },
      },
      document_name,
      document_tags: document_tag || null,
      document_url: null,
      document_type: null,
    };

    if (file) {
      const newDir = 'uploads/sponsor-documents';
      // Ensure the new directory exists
      if (!fs.existsSync(newDir)) {
        fs.mkdirSync(newDir, { recursive: true });
      }

      const newPath = path.join(newDir, file.filename);

      // Move the file from its original upload location to the new directory
      fs.renameSync(file.path, newPath);

      data.document_url = newPath.replace(/\\/g, '/');
      let fileType = file.mimetype.split('/')[1].toUpperCase();
      if (fileType === 'JPEG') {
        fileType = 'JPG';
      }
      data.document_type = fileType;
    }


    documentsToCreate.push(prisma.sponsorDocument.create({ data }));
  }

  if (documentsToCreate.length === 0) {
    return [];
  }

  return prisma.$transaction(documentsToCreate);
};

const getDocumentsBySponsor = async (sponsorId) => {
  const documents = await prisma.sponsorDocument.findMany({
    where: { sponsor_id: sponsorId },
  });
  return documents;
};

const getDocumentById = async (id) => {
  const document = await prisma.sponsorDocument.findUnique({
    where: { id },
  });
  return document;
};

const updateDocument = async (id, documentData) => {
  const { document_name, document_tags } = documentData;
  const document = await prisma.sponsorDocument.update({
    where: { id },
    data: {
      document_name,
      document_tags,
    },
  });
  return document;
};

const deleteDocument = async (id) => {
  const document = await prisma.sponsorDocument.findUnique({
    where: { id },
  });

  if (document && document.document_url) {
    fs.unlink(path.resolve(document.document_url), (err) => {
      if (err) {
        // Handle error, e.g., log it, but don't block deletion
        console.error(`Failed to delete file: ${document.document_url}`, err);
      }
    });
  }

  await prisma.sponsorDocument.delete({
    where: { id },
  });
};

export default {
  createDocument,
  getDocumentsBySponsor,
  getDocumentById,
  updateDocument,
  deleteDocument,
};
