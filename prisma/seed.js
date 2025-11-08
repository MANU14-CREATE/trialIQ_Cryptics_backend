import { PrismaClient, AppEntityType } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...\n');

  // Step 1: Create modules
  console.log('📋 Step 1: Seeding modules...');
  const modules = [
    { name: 'Users', description: 'User management module' },
    { name: 'Roles', description: 'Role management module' },
    { name: 'Modules', description: 'Module management module' },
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

  // Step 2: Create roles
  console.log('\n👥 Step 2: Creating roles...');

  // Create super_admin role
  let superAdminRole = await prisma.role.findFirst({
    where: {
      name: 'super_admin',
      entity_type: AppEntityType.none,
      entity_id: null,
    },
  });

  if (!superAdminRole) {
    superAdminRole = await prisma.role.create({
      data: {
        name: 'super_admin',
        description: 'Super administrator with full access to all modules',
        entity_type: AppEntityType.none,
        entity_id: null,
      },
    });
    console.log('  ✅ Created role: super_admin');
  } else {
    console.log('  ⏭️  Role super_admin already exists, skipping...');
  }

  // Create app_manager role
  let appManagerRole = await prisma.role.findFirst({
    where: {
      name: 'app_manager',
      entity_type: AppEntityType.none,
      entity_id: null,
    },
  });

  if (!appManagerRole) {
    appManagerRole = await prisma.role.create({
      data: {
        name: 'app_manager',
        description: 'Application manager with limited administrative access',
        entity_type: AppEntityType.none,
        entity_id: null,
      },
    });
    console.log('  ✅ Created role: app_manager');
  } else {
    console.log('  ⏭️  Role app_manager already exists, skipping...');
  }

  // Step 3: Set up role permissions
  console.log('\n🔐 Step 3: Setting up role permissions...');

  // SUPER_ADMIN gets all permissions for all modules
  for (const [moduleName, moduleId] of Object.entries(moduleMap)) {
    await prisma.rolePermission.upsert({
      where: {
        role_id_module_id: {
          role_id: superAdminRole.id,
          module_id: moduleId,
        },
      },
      update: {
        can_view: true,
        can_create: true,
        can_edit: true,
        can_delete: true,
      },
      create: {
        role_id: superAdminRole.id,
        module_id: moduleId,
        can_view: true,
        can_create: true,
        can_edit: true,
        can_delete: true,
      },
    });
  }
  console.log(`  ✅ SUPER_ADMIN has full access to all ${modules.length} modules`);

  // APP_MANAGER gets view and edit permissions for most modules (not Settings)
  const appManagerModules = [
    'Users',
    'Roles',
    'Modules',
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
          role_id_module_id: {
            role_id: appManagerRole.id,
            module_id: moduleId,
          },
        },
        update: {
          can_view: true,
          can_create: true,
          can_edit: true,
          can_delete: false,
        },
        create: {
          role_id: appManagerRole.id,
          module_id: moduleId,
          can_view: true,
          can_create: true,
          can_edit: true,
          can_delete: false,
        },
      });
    }
  }
  console.log(`  ✅ APP_MANAGER has view/create/edit access to ${appManagerModules.length} modules`);

  // Step 4: Create test users
  console.log('\n👤 Step 4: Seeding test users...');
  const testUsers = [
    {
      email: 'admin@test.com',
      password: 'admin123',
      phone: '+1234567890',
      role: superAdminRole,
    },
    {
      email: 'manager@test.com',
      password: 'manager123',
      phone: '+1234567891',
      role: appManagerRole,
    },
    {
      email: 'user@test.com',
      password: 'user123',
      phone: '+1234567892',
      role: null,
    },
    {
      email: null,
      password: 'org123',
      phone: '+1234567893',
      role: null,
    },
  ];

  const createdUsers = [];
  let adminUser = null;

  for (const userData of testUsers) {
    // Check if user already exists (by email or phone)
    let user = null;
    if (userData.email) {
      user = await prisma.user.findUnique({
        where: { email: userData.email },
      });
    }
    if (!user && userData.phone) {
      user = await prisma.user.findFirst({
        where: { phone: userData.phone },
      });
    }

    if (!user) {
      // Hash password
      const hashedPassword = await argon2.hash(userData.password);

      // First user (admin) should have created_by as null, others should reference admin
      const createdBy = adminUser ? adminUser.id : null;

      // Create user
      user = await prisma.user.create({
        data: {
          email: userData.email,
          password: hashedPassword,
          phone: userData.phone,
          role_id: userData.role?.id || null,
          created_by: createdBy,
        },
      });
      console.log(`  ✅ Created user: ${userData.email || userData.phone}`);
      if (userData.role) {
        console.log(`     Assigned role: ${userData.role.name}`);
      }
      console.log(`     Password: ${userData.password}`);
    } else {
      console.log(`  ⏭️  User ${userData.email || userData.phone} already exists, skipping...`);
      // If user exists, check if they have super_admin role
      if (user.role_id === superAdminRole.id) {
        // This is the admin user
        if (!adminUser) {
          adminUser = user;
        }
      }
    }
    
    createdUsers.push(user);
    
    // Store admin user for future references (check by role assignment)
    if (!adminUser && userData.role?.name === 'super_admin') {
      // If this is a new user with super_admin role, or existing user's role_id matches
      if (!user.role_id || user.role_id === superAdminRole.id) {
        adminUser = user;
      }
    }
  }

  // Ensure we have an admin user - query for user with super_admin role
  if (!adminUser) {
    const adminUserFromDb = await prisma.user.findFirst({
      where: {
        role: {
          name: 'super_admin',
          entity_type: AppEntityType.none,
        },
      },
    });
    adminUser = adminUserFromDb || createdUsers.find(u => u.email === 'admin@test.com') || createdUsers[0];
  }

  if (!adminUser) {
    throw new Error('Failed to find or create admin user');
  }

  // Step 5: Create organizations, sponsors, sites, and providers
  console.log('\n🏢 Step 5: Creating entities...');

  // Create an organization
  const orgUser = createdUsers[3] || createdUsers[0]; // Use the phone-only user or first user
  let organization = await prisma.organization.findUnique({
    where: { user_id: orgUser.id },
  });

  if (!organization) {
    // Create organization role
    const orgRole = await prisma.role.create({
      data: {
        name: 'organization_admin',
        description: 'Organization administrator',
        entity_type: AppEntityType.organization,
        entity_id: null, // Would be set to actual organization ID in real scenario
        created_by: adminUser.id,
      },
    });

    // Assign role to org user
    await prisma.user.update({
      where: { id: orgUser.id },
      data: { role_id: orgRole.id },
    });

    // Create organization permissions
    const orgModules = ['Patients', 'Trials', 'Reports', 'Sites'];
    for (const moduleName of orgModules) {
      const moduleId = moduleMap[moduleName];
      if (moduleId) {
        await prisma.rolePermission.create({
          data: {
            role_id: orgRole.id,
            module_id: moduleId,
            can_view: true,
            can_create: true,
            can_edit: true,
            can_delete: false,
          },
        });
      }
    }

    organization = await prisma.organization.create({
      data: {
        user_id: orgUser.id,
        created_by: adminUser.id,
      },
    });
    console.log(`  ✅ Created organization for user: ${orgUser.email || orgUser.phone}`);
  } else {
    console.log(`  ⏭️  Organization already exists for user, skipping...`);
  }

  // Create a sponsor
  const sponsorUserData = {
    email: 'sponsor@test.com',
    password: 'sponsor123',
    phone: '+1234567894',
  };

  let sponsorUser = await prisma.user.findUnique({
    where: { email: sponsorUserData.email },
  });

  if (!sponsorUser) {
    const hashedPassword = await argon2.hash(sponsorUserData.password);
    sponsorUser = await prisma.user.create({
      data: {
        email: sponsorUserData.email,
        password: hashedPassword,
        phone: sponsorUserData.phone,
        created_by: adminUser.id,
      },
    });
    console.log(`  ✅ Created sponsor user: ${sponsorUserData.email}`);
  }

  let sponsor = await prisma.sponsor.findUnique({
    where: { user_id: sponsorUser.id },
  });

  if (!sponsor) {
    // Create sponsor role
    const sponsorRole = await prisma.role.create({
      data: {
        name: 'sponsor_admin',
        description: 'Sponsor administrator',
        entity_type: AppEntityType.sponsor,
        entity_id: null,
        created_by: adminUser.id,
      },
    });

    // Assign role to sponsor user
    await prisma.user.update({
      where: { id: sponsorUser.id },
      data: { role_id: sponsorRole.id },
    });

    // Create sponsor permissions
    const sponsorModules = ['Trials', 'Reports', 'Sites'];
    for (const moduleName of sponsorModules) {
      const moduleId = moduleMap[moduleName];
      if (moduleId) {
        await prisma.rolePermission.create({
          data: {
            role_id: sponsorRole.id,
            module_id: moduleId,
            can_view: true,
            can_create: true,
            can_edit: true,
            can_delete: false,
          },
        });
      }
    }

    sponsor = await prisma.sponsor.create({
      data: {
        user_id: sponsorUser.id,
        created_by: adminUser.id,
      },
    });
    console.log(`  ✅ Created sponsor for user: ${sponsorUserData.email}`);
  } else {
    console.log(`  ⏭️  Sponsor already exists, skipping...`);
  }

  // Create a site (belongs to organization)
  const siteUserData = {
    email: 'site@test.com',
    password: 'site123',
    phone: '+1234567895',
  };

  let siteUser = await prisma.user.findUnique({
    where: { email: siteUserData.email },
  });

  if (!siteUser) {
    const hashedPassword = await argon2.hash(siteUserData.password);
    siteUser = await prisma.user.create({
      data: {
        email: siteUserData.email,
        password: hashedPassword,
        phone: siteUserData.phone,
        created_by: adminUser.id,
      },
    });
    console.log(`  ✅ Created site user: ${siteUserData.email}`);
  }

  let site = await prisma.site.findUnique({
    where: { user_id: siteUser.id },
  });

  if (!site) {
    // Create site role
    const siteRole = await prisma.role.create({
      data: {
        name: 'site_manager',
        description: 'Site manager',
        entity_type: AppEntityType.site,
        entity_id: null,
        created_by: adminUser.id,
      },
    });

    // Assign role to site user
    await prisma.user.update({
      where: { id: siteUser.id },
      data: { role_id: siteRole.id },
    });

    // Create site permissions
    const siteModules = ['Patients', 'Providers', 'Reports'];
    for (const moduleName of siteModules) {
      const moduleId = moduleMap[moduleName];
      if (moduleId) {
        await prisma.rolePermission.create({
          data: {
            role_id: siteRole.id,
            module_id: moduleId,
            can_view: true,
            can_create: true,
            can_edit: true,
            can_delete: false,
          },
        });
      }
    }

    site = await prisma.site.create({
      data: {
        user_id: siteUser.id,
        organization_id: organization.id,
        created_by: adminUser.id,
      },
    });
    console.log(`  ✅ Created site for user: ${siteUserData.email}`);
  } else {
    console.log(`  ⏭️  Site already exists, skipping...`);
  }

  // Create a provider (belongs to site)
  const providerUserData = {
    email: 'provider@test.com',
    password: 'provider123',
    phone: '+1234567896',
  };

  let providerUser = await prisma.user.findUnique({
    where: { email: providerUserData.email },
  });

  if (!providerUser) {
    const hashedPassword = await argon2.hash(providerUserData.password);
    providerUser = await prisma.user.create({
      data: {
        email: providerUserData.email,
        password: hashedPassword,
        phone: providerUserData.phone,
        created_by: adminUser.id,
      },
    });
    console.log(`  ✅ Created provider user: ${providerUserData.email}`);
  }

  let provider = await prisma.provider.findUnique({
    where: { user_id: providerUser.id },
  });

  if (!provider) {
    // Create provider role
    const providerRole = await prisma.role.create({
      data: {
        name: 'provider',
        description: 'Healthcare provider',
        entity_type: AppEntityType.provider,
        entity_id: null,
        created_by: adminUser.id,
      },
    });

    // Assign role to provider user
    await prisma.user.update({
      where: { id: providerUser.id },
      data: { role_id: providerRole.id },
    });

    // Create provider permissions
    const providerModules = ['Patients', 'Reports'];
    for (const moduleName of providerModules) {
      const moduleId = moduleMap[moduleName];
      if (moduleId) {
        await prisma.rolePermission.create({
          data: {
            role_id: providerRole.id,
            module_id: moduleId,
            can_view: true,
            can_create: true,
            can_edit: true,
            can_delete: false,
          },
        });
      }
    }

    provider = await prisma.provider.create({
      data: {
        user_id: providerUser.id,
        site_id: site.id,
        created_by: adminUser.id,
      },
    });
    console.log(`  ✅ Created provider for user: ${providerUserData.email}`);
  } else {
    console.log(`  ⏭️  Provider already exists, skipping...`);
  }

  console.log('\n✨ Seeding completed!');
  console.log('\n📝 Summary:');
  console.log(`   - ${modules.length} modules seeded`);
  console.log(`   - Multiple roles created (super_admin, app_manager, entity-scoped roles)`);
  console.log(`   - ${createdUsers.length + 4} test users seeded`);
  console.log('   - 1 Organization created');
  console.log('   - 1 Sponsor created');
  console.log('   - 1 Site created');
  console.log('   - 1 Provider created');
  console.log('\n📝 Test Users:');
  console.log('   Super Admin: admin@test.com / admin123');
  console.log('   App Manager: manager@test.com / manager123');
  console.log('   Regular User: user@test.com / user123');
  console.log('   Organization User: (phone: +1234567893) / org123');
  console.log('   Sponsor: sponsor@test.com / sponsor123');
  console.log('   Site: site@test.com / site123');
  console.log('   Provider: provider@test.com / provider123');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
