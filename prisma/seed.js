import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database with test users...');

  // Test users data
  const testUsers = [
    {
      email: 'admin@test.com',
      password: 'admin123',
      role: 'admin',
    },
    {
      email: 'user@test.com',
      password: 'user123',
      role: 'user',
    },
    {
      email: 'john.doe@example.com',
      password: 'password123',
      role: 'user',
    },
  ];

  for (const userData of testUsers) {
    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: userData.email },
    });

    if (existingUser) {
      console.log(`⏭️  User ${userData.email} already exists, skipping...`);
      continue;
    }

    // Hash password
    const hashedPassword = await argon2.hash(userData.password);

    // Create user
    const user = await prisma.user.create({
      data: {
        email: userData.email,
        password: hashedPassword,
        role: userData.role,
      },
    });

    console.log(`✅ Created user: ${user.email} (${user.role})`);
    console.log(`   Password: ${userData.password}`);
  }

  console.log('\n✨ Seeding completed!');
  console.log('\n📝 Test Users:');
  console.log('   Admin: admin@test.com / admin123');
  console.log('   User:  user@test.com / user123');
  console.log('   User:  john.doe@example.com / password123');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

