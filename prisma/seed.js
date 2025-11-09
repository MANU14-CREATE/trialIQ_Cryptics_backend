import { PrismaClient, AppEntityType } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...\n');

  // Step 1: Create modules (only the ones we actually use)
  console.log('📋 Step 1: Seeding modules...');
  const modules = [
    { name: 'Users', description: 'User management module' },
    { name: 'Roles', description: 'Role management module' },
    { name: 'Modules', description: 'Module management module' },
    { name: 'Organizations', description: 'Organization management module' },
    { name: 'Sponsors', description: 'Sponsor management module' },
    { name: 'Sites', description: 'Site management module' },
    { name: 'Providers', description: 'Provider management module' },
  ];

  const moduleMap = {};

  for (const moduleData of modules) {
    let module = await prisma.module.findUnique({
      where: { name: moduleData.name },
    });
    if (!module) {
      module = await prisma.module.create({ data: moduleData });
      console.log(`  ✅ Created module: ${moduleData.name}`);
    } else {
      console.log(`  ⏭️  Module ${moduleData.name} already exists, skipping...`);
    }
    moduleMap[moduleData.name] = module.id;
  }

  // Step 2: Create roles
  console.log('\n👥 Step 2: Creating roles...');
  const roleData = [
    { name: 'super_admin', description: 'Super Admin', entity_type: AppEntityType.none },
    { name: 'user', description: 'Regular User', entity_type: AppEntityType.none },
    { name: 'organization_admin', description: 'Organization Admin', entity_type: AppEntityType.organization },
    { name: 'sponsor_admin', description: 'Sponsor Admin', entity_type: AppEntityType.sponsor },
    { name: 'site_manager', description: 'Site Manager', entity_type: AppEntityType.site },
    { name: 'provider', description: 'Provider', entity_type: AppEntityType.provider }
  ];
  const roleMap = {};
  for (const role of roleData) {
    let dbRole = await prisma.role.findFirst({
      where: { name: role.name, entity_type: role.entity_type, entity_id: null },
    });
    if (!dbRole) {
      dbRole = await prisma.role.create({ data: { ...role, entity_id: null } });
      console.log(`  ✅ Created role: ${role.name}`);
    } else {
      console.log(`  ⏭️  Role ${role.name} already exists, skipping...`);
    }
    roleMap[role.name] = dbRole;
  }

  // Step 3: Grant super_admin all permissions
  console.log('\n🔐 Step 3: Setting up super_admin permissions...');
  for (const moduleId of Object.values(moduleMap)) {
    await prisma.rolePermission.upsert({
      where: {
        role_id_module_id: {
          role_id: roleMap['super_admin'].id,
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
        role_id: roleMap['super_admin'].id,
        module_id: moduleId,
        can_view: true,
        can_create: true,
        can_edit: true,
        can_delete: true,
      },
    });
  }

  // Optionally: Grant basic view on main module for other roles
  for (const r of Object.values(roleMap)) {
    if (r.name === 'super_admin') continue;
    for (const moduleId of Object.values(moduleMap)) {
      await prisma.rolePermission.upsert({
        where: {
          role_id_module_id: {
            role_id: r.id,
            module_id: moduleId,
          },
        },
        update: {
          can_view: true,
        },
        create: {
          role_id: r.id,
          module_id: moduleId,
          can_view: true,
          can_create: false,
          can_edit: false,
          can_delete: false,
        },
      });
    }
  }

  // Step 4: Create users -- every user has email, phone, and a proper role
  console.log('\n👤 Step 4: Seeding test users...');
  const usersToSeed = [
    { email: 'admin@test.com', password: 'admin123', phone: '+1234567890', role: roleMap['super_admin'], created_by: null },
    { email: 'user@test.com', password: 'user123', phone: '+1234567891', role: roleMap['user'] },
    { email: 'org@test.com', password: 'org123', phone: '+1234567893', role: roleMap['organization_admin'] },
    { email: 'sponsor@test.com', password: 'sponsor123', phone: '+1234567894', role: roleMap['sponsor_admin'] },
    { email: 'site@test.com', password: 'site123', phone: '+1234567895', role: roleMap['site_manager'] },
    { email: 'provider@test.com', password: 'provider123', phone: '+1234567896', role: roleMap['provider'] }
  ];
  const createdUsers = {};
  for (const userSeed of usersToSeed) {
    let user = await prisma.user.findUnique({ where: { email: userSeed.email } });
    if (!user) {
      const hashedPassword = await argon2.hash(userSeed.password);
      user = await prisma.user.create({
        data: {
          email: userSeed.email,
          password: hashedPassword,
          phone: userSeed.phone,
          role_id: userSeed.role.id,
          created_by: userSeed.created_by || undefined,
        },
      });
      console.log(`  ✅ Created user: ${userSeed.email}`);
    } else {
      console.log(`  ⏭️  User ${userSeed.email} already exists, skipping...`);
    }
    createdUsers[userSeed.email] = user;
    // Set created_by for users other than admin to admin's id
    if (!userSeed.created_by && user.email !== 'admin@test.com') {
      await prisma.user.update({ where: { id: user.id }, data: { created_by: createdUsers['admin@test.com'].id } });
    }
  }

  // Step 5: Seed organization, sponsor, site, and provider entities
  console.log('\n🏢 Step 5: Creating entities...');

  // Organization
  if (!(await prisma.organization.findUnique({ where: { user_id: createdUsers['org@test.com'].id } }))) {
    await prisma.organization.create({ data: { user_id: createdUsers['org@test.com'].id, created_by: createdUsers['admin@test.com'].id } });
    console.log(`  ✅ Created organization for user: org@test.com`);
  } else { console.log('  ⏭️  Organization already exists, skipping...'); }
  // Sponsor
  if (!(await prisma.sponsor.findUnique({ where: { user_id: createdUsers['sponsor@test.com'].id } }))) {
    await prisma.sponsor.create({ data: { user_id: createdUsers['sponsor@test.com'].id, created_by: createdUsers['admin@test.com'].id } });
    console.log(`  ✅ Created sponsor for user: sponsor@test.com`);
  } else { console.log('  ⏭️  Sponsor already exists, skipping...'); }
  // Site
  const org = await prisma.organization.findUnique({ where: { user_id: createdUsers['org@test.com'].id } });
  if (!(await prisma.site.findUnique({ where: { user_id: createdUsers['site@test.com'].id } }))) {
    await prisma.site.create({ data: { user_id: createdUsers['site@test.com'].id, organization_id: org.id, created_by: createdUsers['admin@test.com'].id } });
    console.log(`  ✅ Created site for user: site@test.com`);
  } else { console.log('  ⏭️  Site already exists, skipping...'); }
  // Provider
  const site = await prisma.site.findUnique({ where: { user_id: createdUsers['site@test.com'].id } });
  if (!(await prisma.provider.findUnique({ where: { user_id: createdUsers['provider@test.com'].id } }))) {
    await prisma.provider.create({ data: { user_id: createdUsers['provider@test.com'].id, site_id: site.id, created_by: createdUsers['admin@test.com'].id } });
    console.log(`  ✅ Created provider for user: provider@test.com`);
  } else { console.log('  ⏭️  Provider already exists, skipping...'); }

  // Summary
  console.log('\n✨ Seeding completed!');
  console.log('\n📝 Test Users:');
  usersToSeed.forEach(u => console.log(`   - ${u.email} / ${u.password} (${u.role.name})`));
  console.log('\n💡 All users now have emails, phones, and matching roles.\n');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
