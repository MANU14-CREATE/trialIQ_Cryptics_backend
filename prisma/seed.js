import { PrismaClient, AppRole, EntityType } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...\n');

  // Step 1: Create modules
  console.log('📋 Step 1: Seeding modules...');
  const modules = [
    { name: 'Users', description: 'User management module' },
    { name: 'Organizations', description: 'Organization management module' },
    { name: 'Sponsors', description: 'Sponsor management module' },
    { name: 'Sites', description: 'Site management module' },
    { name: 'Providers', description: 'Provider management module' },
    { name: 'Patients', description: 'Patient management module' },
    { name: 'Trials', description: 'Trial management module' },
    { name: 'Reports', description: 'Reports module' },
    { name: 'Settings', description: 'System settings module' },
  ];

  const moduleMap = {};

  for (const moduleData of modules) {
    let module = await prisma.module.findUnique({
      where: { name: moduleData.name },
    });

    if (!module) {
      module = await prisma.module.create({
        data: moduleData,
      });
      console.log(`  ✅ Created module: ${moduleData.name}`);
    } else {
      console.log(`  ⏭️  Module ${moduleData.name} already exists, skipping...`);
    }
    moduleMap[moduleData.name] = module.id;
  }

  // Step 2: Set up role permissions for app roles
  console.log('\n👥 Step 2: Setting up app role permissions...');

  // SUPER_ADMIN gets all permissions for all modules
  for (const moduleId of Object.values(moduleMap)) {
    await prisma.rolePermission.upsert({
      where: {
        role_moduleId: {
          role: AppRole.SUPER_ADMIN,
          moduleId,
        },
      },
      update: {
        canView: true,
        canCreate: true,
        canEdit: true,
        canDelete: true,
      },
      create: {
        role: AppRole.SUPER_ADMIN,
        moduleId,
        canView: true,
        canCreate: true,
        canEdit: true,
        canDelete: true,
      },
    });
  }
  console.log(`  ✅ SUPER_ADMIN has full access to all ${modules.length} modules`);

  // APP_MANAGER gets view and edit permissions for most modules
  const appManagerModules = [
    'Users',
    'Organizations',
    'Sponsors',
    'Sites',
    'Providers',
    'Patients',
    'Trials',
    'Reports',
  ];

  for (const moduleName of appManagerModules) {
    const moduleId = moduleMap[moduleName];
    if (moduleId) {
      await prisma.rolePermission.upsert({
        where: {
          role_moduleId: {
            role: AppRole.APP_MANAGER,
            moduleId,
          },
        },
        update: {
          canView: true,
          canCreate: false,
          canEdit: true,
          canDelete: false,
        },
        create: {
          role: AppRole.APP_MANAGER,
          moduleId,
          canView: true,
          canCreate: false,
          canEdit: true,
          canDelete: false,
        },
      });
    }
  }
  console.log(`  ✅ APP_MANAGER has view/edit access to ${appManagerModules.length} modules`);

  // Step 3: Create test users
  console.log('\n👤 Step 3: Seeding test users...');
  const testUsers = [
    {
      email: 'admin@test.com',
      password: 'admin123',
      appRole: AppRole.SUPER_ADMIN,
    },
    {
      email: 'manager@test.com',
      password: 'manager123',
      appRole: AppRole.APP_MANAGER,
    },
    {
      email: 'user@test.com',
      password: 'user123',
      appRole: null, // Regular user with no app role
    },
  ];

  for (const userData of testUsers) {
    // Check if user already exists
    let user = await prisma.user.findUnique({
      where: { email: userData.email },
    });

    if (!user) {
      // Hash password
      const hashedPassword = await argon2.hash(userData.password);

      // Create user
      user = await prisma.user.create({
        data: {
          email: userData.email,
          password: hashedPassword,
        },
      });
      console.log(`  ✅ Created user: ${user.email}`);

      // Assign app role if provided
      if (userData.appRole) {
        await prisma.userAppRole.create({
          data: {
            userId: user.id,
            role: userData.appRole,
          },
        });
        console.log(`     Assigned app role: ${userData.appRole}`);
      }
      console.log(`     Password: ${userData.password}`);
    } else {
      console.log(`  ⏭️  User ${userData.email} already exists, skipping...`);
    }
  }

  // Step 4: Create example custom roles
  console.log('\n🎭 Step 4: Creating example custom roles...');

  // Find a user to use as createdBy
  const adminUser = await prisma.user.findUnique({
    where: { email: 'admin@test.com' },
  });

  if (adminUser) {
    const exampleCustomRoles = [
      {
        name: 'Organization Admin',
        description: 'Full administrative access to organization',
        entityType: EntityType.ORGANIZATION,
        entityId: null, // Would be set to actual organization ID in real scenario
        permissions: ['manage_users', 'manage_sites', 'view_reports', 'manage_settings'],
      },
      {
        name: 'Site Manager',
        description: 'Manages site operations',
        entityType: EntityType.SITE,
        entityId: null,
        permissions: ['manage_patients', 'manage_providers', 'view_reports'],
      },
    ];

    for (const roleData of exampleCustomRoles) {
      const existing = await prisma.customRole.findFirst({
        where: {
          name: roleData.name,
          entityType: roleData.entityType,
        },
      });

      if (!existing) {
        await prisma.customRole.create({
          data: {
            ...roleData,
            createdBy: adminUser.id,
          },
        });
        console.log(`  ✅ Created custom role: ${roleData.name} (${roleData.entityType})`);
      } else {
        console.log(`  ⏭️  Custom role ${roleData.name} already exists, skipping...`);
      }
    }
  }

  console.log('\n✨ Seeding completed!');
  console.log('\n📝 Summary:');
  console.log(`   - ${modules.length} modules seeded`);
  console.log(`   - 2 app roles configured (SUPER_ADMIN, APP_MANAGER)`);
  console.log(`   - ${testUsers.length} test users seeded`);
  console.log('\n📝 Test Users:');
  console.log('   Super Admin: admin@test.com / admin123');
  console.log('   App Manager: manager@test.com / manager123');
  console.log('   Regular User: user@test.com / user123');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
