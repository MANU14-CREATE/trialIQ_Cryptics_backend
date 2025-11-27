import { AppEntityType, PrismaClient } from '@prisma/client';
import { SYSTEM_ROLES, ROLE_ORGANIZATION_ADMIN, ROLE_SITE_MANAGER, ROLE_PROVIDER } from '../constants/roles.js';

const prisma = new PrismaClient();

const isSystemRole = (roleName) => SYSTEM_ROLES.includes(roleName);

const PATIENT_ACCESS_ERROR = 'Patient not found or you do not have permission to access this patient';

const _getAllowedSites = async (user, tx = prisma) => {
  const userWithRole = await tx.user.findUnique({
    where: { id: user.userId },
    include: {
      role: true,
    },
  });

  if (!userWithRole || !userWithRole.role) {
    return { allowedSites: [], userRole: null };
  }

  const { role } = userWithRole;

  if (isSystemRole(role.name)) {
    const sites = await tx.site.findMany({select: { id: true }});
    return { allowedSites: sites.map((site) => site.id), userRole: role };
  }

  if (role.entity_type === AppEntityType.organization || role.name === ROLE_ORGANIZATION_ADMIN) {
    const orConditions = [];

    if (role.entity_id) {
      orConditions.push({ id: role.entity_id });
    }

    if (user.userId) {
      orConditions.push({ user_id: user.userId });
    }

    const organization = await tx.organization.findFirst({
      where: { 
        OR: orConditions,
      },
      include: {
        sites: {
          select: { id: true },
        },
      },
    });
    const allowedSites = organization ? organization.sites.map((site) => site.id) : [];
    return { allowedSites, userRole: role };
  }

  if (role.entity_type === AppEntityType.site || role.name === ROLE_SITE_MANAGER) {
    const site = await tx.site.findUnique({
      where: { user_id: user.userId },
      select: {
        id: true,       // This is the site_id you are looking for
        user_id: true,
        // You can include other site details here if needed
      },
    });
    
    if (!site && !role.entity_id) {
      return { allowedSites: [], userRole: null };
    }

    return { allowedSites: [role.entity_id || site.id], userRole: role };
  }

  if (role.entity_type === AppEntityType.provider || role.name === ROLE_PROVIDER) {
    const orConditions = [];

    if (role.entity_id) {
      orConditions.push({ id: role.entity_id });
    }

    if (user.userId) {
      orConditions.push({ user_id: user.userId });
    }

    const provider = await tx.provider.findFirst({
      where: { OR: orConditions },
      select: { site_id: true },
    });
    const allowedSites = provider ? [provider.site_id] : [];
    return { allowedSites, userRole: role };
  }

  return { allowedSites: [], userRole: role };
};

/**
 * Internal helper to authorize user access to a patient.
 * It fetches the patient and checks if the user has rights to access it.
 * @returns {Promise<{patient: object, allowedSites: string[], userRole: object}>}
 */
const _authorizePatientAccess = async (patientId, user, tx = prisma) => {
  const patient = await tx.patient.findUnique({
    where: { id: patientId },
  });

  if (!patient) {
    throw new Error(PATIENT_ACCESS_ERROR);
  }

  const { allowedSites, userRole } = await _getAllowedSites(user, tx);

  if (!userRole) {
    throw new Error('User not found or role not assigned');
  }

  // System roles, creators, and users with access to the patient's site are allowed.
  if (!isSystemRole(userRole.name) && patient.created_by !== user.userId && !allowedSites.includes(patient.site_id)) {
    throw new Error(PATIENT_ACCESS_ERROR);
  }

  return { patient, allowedSites, userRole };
};
/**
 * Create a new patient
 */
export const createPatient = async (patientData, user) => {
  return prisma.$transaction(async (tx) => {
    const { patient_id, name, first_name, last_name, dob, gender, enrollment_date, status } = patientData;
    let { site_id } = patientData;
    const creatorId = user.userId;

    // Site ID validation
    if (site_id) {
      const { allowedSites, userRole } = await _getAllowedSites(user, tx);
      if (!userRole) {
        throw new Error('User not found or role not assigned');
      }
      
      if (!isSystemRole(userRole.name)) {
        if (!allowedSites.includes(site_id)) {
          throw new Error('You are not authorized to assign a patient to this site.');
        }
      }
    }

    // Check if patient with the same patient_id already exists
    const existingPatient = await tx.patient.findUnique({
      where: { patient_id },
    });

    if (existingPatient) {
      throw new Error('Patient with this ID already exists');
    }

    const patient = await tx.patient.create({
      data: {
        patient_id,
        name,
        first_name,
        last_name,
        dob,
        gender,
        site_id,
        enrollment_date,
        status,
        created_by: creatorId,
      },
    });

    return patient;
  });
};

/**
 * Get all patients
 */
export const getAllPatients = async (user) => {
  const { allowedSites, userRole } = await _getAllowedSites(user);

  if (!userRole) {
    throw new Error('User not found or role not assigned');
  }

  if (isSystemRole(userRole.name)) {
    return await prisma.patient.findMany({
      orderBy: { created_at: 'desc' },
    });
  }

  return await prisma.patient.findMany({
    where: {
      OR: [
        { created_by: user.userId },
        {
          site_id: {
            in: allowedSites,
          },
        },
      ],
    },
    orderBy: { created_at: 'desc' },
  });
};

/**
 * Get patient by ID
 */
export const getPatientById = async (patientId, user) => {
  const { patient } = await _authorizePatientAccess(patientId, user);
  return patient;
};

/**
 * Update patient
 */
export const updatePatient = async (patientId, updateData, user) => {
  return prisma.$transaction(async (tx) => {
    // Authorize and get patient, allowed sites, and user role in one go
    const { patient, allowedSites, userRole } = await _authorizePatientAccess(patientId, user, tx);

    // Site ID validation
    if (updateData.site_id && updateData.site_id !== patient.site_id) {
      if (!isSystemRole(userRole.name)) {
        if (!allowedSites.includes(updateData.site_id)) {
          throw new Error('You are not authorized to assign a patient to this site.');
        }
      }
    }

    // Check for patient_id uniqueness if it's being changed
    if (updateData.patient_id && updateData.patient_id !== patient.patient_id) {
      const existingPatient = await tx.patient.findUnique({
          where: { patient_id: updateData.patient_id },
      });

      if (existingPatient) {
          throw new Error('Patient with this ID already exists');
      }
    }

    const updatedPatient = await tx.patient.update({
      where: { id: patientId },
      data: {
        ...updateData,
        updated_at: new Date(),
      },
    });

    return updatedPatient;
  });
};

/**
 * Delete patient
 */
export const deletePatient = async (patientId, user) => {
  return prisma.$transaction(async (tx) => {
    // Authorize access before deleting
    await _authorizePatientAccess(patientId, user, tx);

    await tx.patient.delete({
      where: { id: patientId },
    });
  });
};