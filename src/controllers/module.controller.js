import { z } from 'zod';
import {
  getAllModules,
  getModuleById,
  createModule,
  updateModule,
  deleteModule,
} from '../services/module.service.js';

const createModuleSchema = z.object({
  name: z.string().min(1, 'Module name is required'),
  description: z.string().optional().nullable(),
});

const updateModuleSchema = z.object({
  name: z.string().min(1, 'Module name is required').optional(),
  description: z.string().optional().nullable(),
});

export const getAll = async (req, res, next) => {
  try {
    const modules = await getAllModules();
    res.status(200).json({
      success: true,
      data: { modules },
    });
  } catch (error) {
    next(error);
  }
};

export const getById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const module = await getModuleById(id);
    res.status(200).json({
      success: true,
      data: { module },
    });
  } catch (error) {
    if (error.message === 'Module not found') {
      return res.status(404).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
};

export const create = async (req, res, next) => {
  try {
    const validatedData = createModuleSchema.parse(req.body);
    const module = await createModule(validatedData.name, validatedData.description);

    res.status(201).json({
      success: true,
      message: 'Module created successfully',
      data: { module },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: { message: 'Validation error', details: error.errors },
      });
    }
    if (error.message === 'Module with this name already exists') {
      return res.status(409).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
};

export const update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updateModuleSchema.parse(req.body);
    const module = await updateModule(id, validatedData);

    res.status(200).json({
      success: true,
      message: 'Module updated successfully',
      data: { module },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: { message: 'Validation error', details: error.errors },
      });
    }
    if (error.message === 'Module not found') {
      return res.status(404).json({
        success: false,
        error: { message: error.message },
      });
    }
    if (error.message === 'Module with this name already exists') {
      return res.status(409).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
};

export const remove = async (req, res, next) => {
  try {
    const { id } = req.params;
    await deleteModule(id);

    res.status(200).json({
      success: true,
      message: 'Module deleted successfully',
    });
  } catch (error) {
    if (error.message === 'Module not found') {
      return res.status(404).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
};

