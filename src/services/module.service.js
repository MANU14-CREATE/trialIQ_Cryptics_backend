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
  return prisma.$transaction(async (tx) => {
    // Check if module already exists
    const existingModule = await tx.module.findUnique({ where: { name } });
    if (existingModule) {
      throw new Error('Module with this name already exists');
    }

    return await tx.module.create({
      data: {
        name,
        description,
      },
    });
  });
};

/**
 * Update a module
 */
export const updateModule = async (id, data) => {
  return prisma.$transaction(async (tx) => {
    // Check if module exists
    const module = await tx.module.findUnique({ where: { id } });
    if (!module) {
      throw new Error('Module not found');
    }

    // If name is being updated, check for duplicates
    if (data.name) {
      const existingModule = await tx.module.findUnique({ where: { name: data.name } });
      if (existingModule && existingModule.id !== id) {
        throw new Error('Module with this name already exists');
      }
    }

    return await tx.module.update({
      where: { id },
      data: {
        ...data,
      },
    });
  });
};

/**
 * Delete a module
 */
export const deleteModule = async (id) => {
  return prisma.$transaction(async (tx) => {
    // Check if module exists
    const module = await tx.module.findUnique({ where: { id } });
    if (!module) {
      throw new Error('Module not found');
    }

    return await tx.module.delete({
      where: { id },
    });
  });
};
