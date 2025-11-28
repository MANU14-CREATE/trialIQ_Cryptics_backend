import { z } from 'zod';
import {
  getAllModules,
  getModuleById,
  createModule,
  updateModule,
  deleteModule,
} from '../services/module.service.js';
import { catchAsync } from '../middleware/errorHandler.js';

const createModuleSchema = z.object({
  name: z.string().min(1, 'Module name is required'),
  description: z.string().optional().nullable(),
});

const updateModuleSchema = z.object({
  name: z.string().min(1, 'Module name is required').optional(),
  description: z.string().optional().nullable(),
});

export const getAll = catchAsync(async (req, res, next) => {
  const modules = await getAllModules();
  res.status(200).json({
    success: true,
    data: { modules },
  });
});

export const getById = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const module = await getModuleById(id);
  res.status(200).json({
    success: true,
    data: { module },
  });
});

export const create = catchAsync(async (req, res, next) => {
  const validatedData = createModuleSchema.parse(req.body);
  const module = await createModule(validatedData.name, validatedData.description);

  res.status(201).json({
    success: true,
    message: 'Module created successfully',
    data: { module },
  });
});

export const update = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const validatedData = updateModuleSchema.parse(req.body);
  const module = await updateModule(id, validatedData);

  res.status(200).json({
    success: true,
    message: 'Module updated successfully',
    data: { module },
  });
});

export const remove = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  await deleteModule(id);

  res.status(200).json({
    success: true,
    message: 'Module deleted successfully',
  });
});
