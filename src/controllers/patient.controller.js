import { z } from 'zod';
import {
  createPatient,
  getAllPatients,
  getPatientById,
  updatePatient,
  deletePatient,
} from '../services/patient.service.js';
import { catchAsync } from '../middleware/errorHandler.js';
import PatientPolicy from '../policies/patient.policy.js';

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
 * Get all patients
 */
export const getAll = catchAsync(async (req, res, next) => {
  const patients = await getAllPatients(req.user);

  res.json({
    success: true,
    data: { patients }
  });
});

/**
 * Get patient by ID
 */
export const getById = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const patient = await getPatientById(id);

  if (!(await PatientPolicy.can(req.user, 'show', patient))) {
    throw new Error('Forbidden: insufficient permissions');
  }

  res.json({
    success: true,
    data: { patient }
  });
});

/**
 * Create a new patient
 */
export const create = catchAsync(async (req, res, next) => {
  const { user } = req;
  const validatedData = createPatientSchema.parse(req.body);

  if (!(await PatientPolicy.can(user, 'create', validatedData))) {
    throw new Error('Forbidden: insufficient permissions');
  }

  const patient = await createPatient(validatedData, user);

  res.status(201).json({
    success: true,
    message: 'Patient created successfully',
    data: { patient }
  });
});

/**
 * Update patient
 */
export const update = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const validatedData = updatePatientSchema.parse(req.body);

  const patientToUpdate = await getPatientById(id);
  if (!(await PatientPolicy.can(req.user, 'update', patientToUpdate))) {
    throw new Error('Forbidden: insufficient permissions');
  }

  const patient = await updatePatient(id, validatedData);

  res.json({
    success: true,
    message: 'Patient updated successfully',
    data: { patient }
  });
});

/**
 * Delete patient
 */
export const remove = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  const patientToDelete = await getPatientById(id);
  if (!(await PatientPolicy.can(req.user, 'delete', patientToDelete))) {
    throw new Error('Forbidden: insufficient permissions');
  }

  await deletePatient(id);

  res.json({
    success: true,
    message: 'Patient deleted successfully',
  });
});
