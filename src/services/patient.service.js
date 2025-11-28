import { AppEntityType, PrismaClient } from '@prisma/client';
import { SYSTEM_ROLES, ROLE_ORGANIZATION_ADMIN, ROLE_SITE_MANAGER, ROLE_PROVIDER } from '../constants/roles.js';

const prisma = new PrismaClient();

const isSystemRole = (roleName) => SYSTEM_ROLES.includes(roleName);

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
 * Create a new patient
 */
export const createPatient = async (patientData, user) => {
  return prisma.$transaction(async (tx) => {
    const { patient_id, first_name, last_name, dob, gender, site_id, enrollment_date, status } = patientData;
    const creatorId = user.userId;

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
export const getPatientById = async (patientId) => {
    const patient = await prisma.patient.findUnique({
        where: { id: patientId },
    });

    if (!patient) {
        throw new Error('Patient not found');
    }

    return patient;
};

/**
 * Update patient
 */
export const updatePatient = async (patientId, updateData) => {
  return prisma.$transaction(async (tx) => {
    const patient = await tx.patient.findUnique({
        where: { id: patientId },
    });

    if (!patient) {
        throw new Error('Patient not found');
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
export const deletePatient = async (patientId) => {
    const patient = await prisma.patient.findUnique({
        where: { id: patientId },
    });

    if (!patient) {
        throw new Error('Patient not found');
    }

    await prisma.patient.delete({
      where: { id: patientId },
    });
};