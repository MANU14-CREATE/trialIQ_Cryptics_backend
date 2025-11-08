import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Get all modules
 */
export const getAllModules = async () => {
  return await prisma.module.findMany({
    orderBy: { name: 'asc' },
  });
};

/**
 * Get module by ID
 */
export const getModuleById = async (id) => {
  const module = await prisma.module.findUnique({
    where: { id },
    include: {
      permissions: {
        include: {
          role: true,
        },
      },
    },
  });

  if (!module) {
    throw new Error('Module not found');
  }

  return module;
};

/**
 * Get module by name
 */
export const getModuleByName = async (name) => {
  return await prisma.module.findUnique({
    where: { name },
  });
};

/**
 * Create a new module
 */
export const createModule = async (name, description = null) => {
  // Check if module already exists
  const existingModule = await getModuleByName(name);
  if (existingModule) {
    throw new Error('Module with this name already exists');
  }

  return await prisma.module.create({
    data: {
      name,
      description,
    },
  });
};

/**
 * Update a module
 */
export const updateModule = async (id, data) => {
  // Check if module exists
  await getModuleById(id);

  // If name is being updated, check for duplicates
  if (data.name) {
    const existingModule = await getModuleByName(data.name);
    if (existingModule && existingModule.id !== id) {
      throw new Error('Module with this name already exists');
    }
  }

  return await prisma.module.update({
    where: { id },
    data: {
      ...data,
    },
  });
};

/**
 * Delete a module
 */
export const deleteModule = async (id) => {
  // Check if module exists
  await getModuleById(id);

  return await prisma.module.delete({
    where: { id },
  });
};
