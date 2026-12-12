const express = require('express');
const router = express.Router();
const prisma = require('../lib/prisma');
const bcrypt = require('bcryptjs');

// ── 1. GET TABLES STATUS (Specific floor or all floors) ──
router.get('/tables', async (req, res, next) => {
  try {
    const { floor_name } = req.query;

    if (floor_name) {
      const floor = await prisma.floor.findFirst({
        where: {
          name: {
            equals: floor_name.trim(),
            mode: 'insensitive'
          }
        },
        include: {
          tables: {
            orderBy: { number: 'asc' }
          }
        }
      });

      if (!floor) {
        return res.status(404).json({ error: `Floor '${floor_name}' not found.` });
      }

      return res.status(200).json({
        floor: floor.name,
        tables: floor.tables.map(t => ({
          number: t.number,
          capacity: t.capacity,
          status: t.status
        }))
      });
    }

    // Get all floors
    const floors = await prisma.floor.findMany({
      include: {
        tables: {
          orderBy: { number: 'asc' }
        }
      },
      orderBy: { level: 'asc' }
    });

    const result = {};
    floors.forEach(f => {
      result[f.name] = f.tables.map(t => ({
        number: t.number,
        capacity: t.capacity,
        status: t.status
      }));
    });

    return res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

// ── 1.5. GET MENU (All items grouped by category) ──
router.get('/menu', async (req, res, next) => {
  try {
    const categories = await prisma.menuCategory.findMany({
      include: {
        items: {
          orderBy: { name: 'asc' }
        }
      },
      orderBy: { name: 'asc' }
    });
    return res.status(200).json(categories);
  } catch (err) {
    next(err);
  }
});

// ── 2. CREATE MENU ITEM ──
router.post('/menu', async (req, res, next) => {
  try {
    const { item_name, price, category_name, description } = req.body;

    if (!item_name?.trim() || price === undefined || !category_name?.trim()) {
      return res.status(400).json({ error: 'item_name, price, and category_name are required.' });
    }

    // Find or create category
    let category = await prisma.menuCategory.findFirst({
      where: {
        name: {
          equals: category_name.trim(),
          mode: 'insensitive'
        }
      }
    });

    if (!category) {
      category = await prisma.menuCategory.create({
        data: { name: category_name.trim() }
      });
    }

    const menuItem = await prisma.menuItem.create({
      data: {
        name: item_name.trim(),
        price: parseFloat(price),
        description: description || '',
        categoryId: category.id
      }
    });

    return res.status(201).json({
      message: `Menu item '${menuItem.name}' created successfully under '${category.name}'.`,
      item: {
        id: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        description: menuItem.description
      }
    });
  } catch (err) {
    next(err);
  }
});

// ── 3. UPDATE MENU ITEM STOCK AVAILABILITY ──
router.patch('/menu/stock', async (req, res, next) => {
  try {
    const { item_name, is_available } = req.body;

    if (!item_name?.trim() || is_available === undefined) {
      return res.status(400).json({ error: 'item_name and is_available are required.' });
    }

    const isAvail = String(is_available).toLowerCase() === 'true' || is_available === true;

    // Find menu item
    const item = await prisma.menuItem.findFirst({
      where: {
        name: {
          equals: item_name.trim(),
          mode: 'insensitive'
        }
      }
    });

    if (!item) {
      return res.status(404).json({ error: `Menu item '${item_name}' not found.` });
    }

    const updated = await prisma.menuItem.update({
      where: { id: item.id },
      data: { isAvailable: isAvail }
    });

    return res.status(200).json({
      message: `Menu item '${updated.name}' is now ${updated.isAvailable ? 'available' : 'out of stock'}.`,
      item: {
        id: updated.id,
        name: updated.name,
        isAvailable: updated.isAvailable
      }
    });
  } catch (err) {
    next(err);
  }
});

// ── 4. CREATE STAFF ──
router.post('/staff', async (req, res, next) => {
  try {
    const { username, email, displayName, role } = req.body;

    if (!username?.trim() || !email?.trim()) {
      return res.status(400).json({ error: 'username and email are required.' });
    }

    // Check if staff already exists
    const existing = await prisma.liveChatStaff.findFirst({
      where: {
        OR: [
          { username: username.trim() },
          { email: email.trim() }
        ]
      }
    });

    if (existing) {
      return res.status(400).json({ error: 'Staff with that username or email already exists.' });
    }

    // Generate a default temporary password
    const salt = await bcrypt.genSalt(10);
    const tempPassword = 'TemporaryPassword123!';
    const passwordHash = await bcrypt.hash(tempPassword, salt);

    const staff = await prisma.liveChatStaff.create({
      data: {
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        passwordHash,
        displayName: displayName?.trim() || username.trim(),
        role: role?.trim() || 'staff'
      }
    });

    return res.status(201).json({
      message: `Staff account '${staff.username}' created successfully with role '${staff.role}'.`,
      staff: {
        id: staff.id,
        username: staff.username,
        email: staff.email,
        displayName: staff.displayName,
        role: staff.role
      }
    });
  } catch (err) {
    next(err);
  }
});

// ── 5. ASSIGN ROLE TO STAFF ──
router.put('/staff/role', async (req, res, next) => {
  try {
    const { staff_name, role_name } = req.body;

    if (!staff_name?.trim() || !role_name?.trim()) {
      return res.status(400).json({ error: 'staff_name and role_name are required.' });
    }

    // Find staff member by display name or username
    const staff = await prisma.liveChatStaff.findFirst({
      where: {
        OR: [
          { displayName: { equals: staff_name.trim(), mode: 'insensitive' } },
          { username: { equals: staff_name.trim(), mode: 'insensitive' } }
        ]
      }
    });

    if (!staff) {
      return res.status(404).json({ error: `Staff member '${staff_name}' not found.` });
    }

    const updated = await prisma.liveChatStaff.update({
      where: { id: staff.id },
      data: { role: role_name.trim() }
    });

    return res.status(200).json({
      message: `Successfully updated ${updated.displayName || updated.username}'s role to '${updated.role}'.`,
      staff: {
        username: updated.username,
        displayName: updated.displayName,
        role: updated.role
      }
    });
  } catch (err) {
    next(err);
  }
});

// ── 6. CREATE CATEGORY ──
router.post('/category', async (req, res, next) => {
  try {
    const { category_name } = req.body;

    if (!category_name?.trim()) {
      return res.status(400).json({ error: 'category_name is required.' });
    }

    const category = await prisma.menuCategory.upsert({
      where: { name: category_name.trim() },
      update: {},
      create: { name: category_name.trim() }
    });

    return res.status(201).json({
      message: `Menu category '${category.name}' created successfully.`,
      category
    });
  } catch (err) {
    next(err);
  }
});

// ── 7. GET MENU REMOVE CHOICES ──
router.get('/menu/remove-choices', async (req, res, next) => {
  try {
    const items = await prisma.menuItem.findMany({
      select: { name: true },
      take: 10
    });
    const names = items.map(i => i.name);
    return res.status(200).json(names);
  } catch (err) {
    next(err);
  }
});

// ── 8. DELETE MENU ITEM ──
router.delete('/menu', async (req, res, next) => {
  try {
    const { item_name } = req.body;

    if (!item_name?.trim()) {
      return res.status(400).json({ error: 'item_name is required.' });
    }

    const item = await prisma.menuItem.findFirst({
      where: {
        name: {
          equals: item_name.trim(),
          mode: 'insensitive'
        }
      }
    });

    if (!item) {
      return res.status(404).json({ error: `Menu item '${item_name}' not found.` });
    }

    await prisma.menuItem.delete({
      where: { id: item.id }
    });

    return res.status(200).json({
      message: `Menu item '${item.name}' deleted successfully.`
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

