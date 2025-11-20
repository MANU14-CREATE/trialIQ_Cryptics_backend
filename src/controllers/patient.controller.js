import { z } from 'zod';
import {
  createPatient,
  getAllPatients,
  getPatientById,
  updatePatient,
  deletePatient,
} from '../services/patient.service.js';

// Validation schemas
const createPatientSchema = z.object({
  patient_id: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  dob: z.string().datetime().optional().nullable(),
  gender: z.enum(['Male', 'Female', 'Other']).optional().nullable(),
  site_id: z.string().uuid().optional().nullable(),
  enrollment_date: z.string().datetime().optional().nullable(),
  status: z.enum(['Active', 'Inactive', 'Completed']).default('Active'),
});

const updatePatientSchema = z.object({
  patient_id: z.string().optional(),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  dob: z.string().datetime().optional().nullable(),
  gender: z.enum(['Male', 'Female', 'Other']).optional().nullable(),
  site_id: z.string().uuid().optional().nullable(),
  enrollment_date: z.string().datetime().optional().nullable(),
  status: z.enum(['Active', 'Inactive', 'Completed']).optional(),
});

/**
 * Create a new patient
 */
export const create = async (req, res, next) => {
  try {
    const { user } = req;
    const validatedData = createPatientSchema.parse(req.body);

    const patient = await createPatient(validatedData, user);

    res.status(201).json({
      success: true,
      message: 'Patient created successfully',
      data: {
        patient,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Validation error',
          details: error.errors,
        },
      });
    }
    if (error.message.includes('already exists')) {
      return res.status(400).json({
        success: false,
        error: {
          message: error.message,
        },
      });
    }
    next(error);
  }
};

/**
 * Get all patients
 */
export const getAll = async (req, res, next) => {
  try {
    const patients = await getAllPatients(req.user);

    res.json({
      success: true,
      data: {
        patients,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get patient by ID
 */
export const getById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const patient = await getPatientById(id, req.user);

    res.json({
      success: true,
      data: {
        patient,
      },
    });
  } catch (error) {
    if (error.message === 'Patient not found') {
      return res.status(404).json({
        success: false,
        error: {
          message: error.message,
        },
      });
    }
    next(error);
  }
};

/**
 * Update patient
 */
export const update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updatePatientSchema.parse(req.body);

    const patient = await updatePatient(id, validatedData, req.user);

    res.json({
      success: true,
      message: 'Patient updated successfully',
      data: {
        patient,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Validation error',
          details: error.errors,
        },
      });
    }
    if (error.message === 'Patient not found') {
      return res.status(404).json({
        success: false,
        error: {
          message: error.message,
        },
      });
    }
    next(error);
  }
};

/**
 * Delete patient
 */
export const remove = async (req, res, next) => {
  try {
    const { id } = req.params;
    await deletePatient(id, req.user);

    res.json({
      success: true,
      message: 'Patient deleted successfully',
    });
  } catch (error) {
    if (error.message === 'Patient not found') {
      return res.status(404).json({
        success: false,
        error: {
          message: error.message,
        },
      });
    }
    next(error);
  }
};
