const prisma = require('./src/lib/prisma');

async function main() {
  console.log('Seeding restaurant floors and tables...');

  // 1. Create Floors
  const groundFloor = await prisma.floor.upsert({
    where: { id: '77d7ea89-8d77-4cbe-bfa9-83bcad38bbd1' },
    update: {},
    create: {
      id: '77d7ea89-8d77-4cbe-bfa9-83bcad38bbd1',
      name: 'Ground Floor',
      level: 1
    }
  });

  const rooftop = await prisma.floor.upsert({
    where: { id: '3beee6df-e337-4d76-8056-2db1cb0e4c62' },
    update: {},
    create: {
      id: '3beee6df-e337-4d76-8056-2db1cb0e4c62',
      name: 'Rooftop',
      level: 2
    }
  });

  console.log('Created Floors:', [groundFloor.name, rooftop.name]);

  // 2. Create Tables for Ground Floor
  const groundTables = [
    { number: 'Table 1', capacity: 2, status: 'AVAILABLE' },
    { number: 'Table 2', capacity: 4, status: 'OCCUPIED' },
    { number: 'Table 3', capacity: 4, status: 'AVAILABLE' },
    { number: 'Table 4', capacity: 6, status: 'RESERVED' },
    { number: 'Table 5', capacity: 2, status: 'MAINTENANCE' }
  ];

  for (let i = 0; i < groundTables.length; i++) {
    const t = groundTables[i];
    const uuidSuffix = String(i + 1).padStart(12, '0');
    await prisma.table.upsert({
      where: { id: `a1a1a1a1-1111-1111-1111-${uuidSuffix}` },
      update: { status: t.status },
      create: {
        id: `a1a1a1a1-1111-1111-1111-${uuidSuffix}`,
        number: t.number,
        capacity: t.capacity,
        status: t.status,
        floorId: groundFloor.id
      }
    });
  }

  // 3. Create Tables for Rooftop
  const rooftopTables = [
    { number: 'Table 11', capacity: 4, status: 'AVAILABLE' },
    { number: 'Table 12', capacity: 2, status: 'AVAILABLE' },
    { number: 'Table 13', capacity: 6, status: 'OCCUPIED' },
    { number: 'Table 14', capacity: 4, status: 'RESERVED' }
  ];

  for (let i = 0; i < rooftopTables.length; i++) {
    const t = rooftopTables[i];
    const uuidSuffix = String(i + 11).padStart(12, '0');
    await prisma.table.upsert({
      where: { id: `b2b2b2b2-2222-2222-2222-${uuidSuffix}` },
      update: { status: t.status },
      create: {
        id: `b2b2b2b2-2222-2222-2222-${uuidSuffix}`,
        number: t.number,
        capacity: t.capacity,
        status: t.status,
        floorId: rooftop.id
      }
    });
  }

  console.log('Seeded floor tables.');

  // 4. Create Menu Categories
  const starters = await prisma.menuCategory.upsert({
    where: { name: 'Starters' },
    update: {},
    create: { name: 'Starters' }
  });

  const mainCourse = await prisma.menuCategory.upsert({
    where: { name: 'Main Course' },
    update: {},
    create: { name: 'Main Course' }
  });

  console.log('Created Menu Categories:', [starters.name, mainCourse.name]);

  // 5. Create Menu Items
  const items = [
    { name: 'Garlic Bread', price: 6.99, description: 'Toasted baguette with fresh garlic butter and herbs', categoryId: starters.id },
    { name: 'Caesar Salad', price: 9.99, description: 'Crisp romaine lettuce, croutons, parmesan, and Caesar dressing', categoryId: starters.id },
    { name: 'Margherita Pizza', price: 14.99, description: 'Tomato sauce, fresh mozzarella, basil, and olive oil', categoryId: mainCourse.id },
    { name: 'Grilled Salmon', price: 24.99, description: 'Atlantic salmon served with steamed vegetables and lemon butter sauce', categoryId: mainCourse.id }
  ];

  for (const item of items) {
    const existing = await prisma.menuItem.findFirst({ where: { name: item.name } });
    if (!existing) {
      await prisma.menuItem.create({
        data: item
      });
    }
  }

  console.log('Seeded menu items.');
  console.log('Restaurant seeding completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
