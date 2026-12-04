import 'dotenv/config';
import argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const adminHash = await argon2.hash('Admin123!', { type: argon2.argon2id });
  const userHash = await argon2.hash('User123!', { type: argon2.argon2id });

  await prisma.user.upsert({ where: { email: 'admin@catalog.local' }, update: { passwordHash: adminHash, role: 'admin' }, create: { name: 'Catalog Admin', email: 'admin@catalog.local', passwordHash: adminHash, role: 'admin' } });
  await prisma.user.upsert({ where: { email: 'user@catalog.local' }, update: { passwordHash: userHash, role: 'user' }, create: { name: 'Demo User', email: 'user@catalog.local', passwordHash: userHash, role: 'user' } });

  const phones = await prisma.category.upsert({ where: { slug: 'smartphones' }, update: {}, create: { name: 'Смартфоны', slug: 'smartphones', description: 'Мобильные устройства и аксессуары' } });
  const laptops = await prisma.category.upsert({ where: { slug: 'laptops' }, update: {}, create: { name: 'Ноутбуки', slug: 'laptops', description: 'Ноутбуки для работы и учёбы' } });

  const seedProducts = [
    { name: 'Nova X1', slug: 'nova-x1', sku: 'NOVA-X1-256', price: 249990, categoryId: phones.id, description: 'Смартфон с OLED-дисплеем и камерой 50 Мп.', characteristics: { color: 'Graphite', memory: '256 GB', display: '6.5 inch' }, quantity: 24 },
    { name: 'Orbit Book 14', slug: 'orbit-book-14', sku: 'ORBIT-14-I5', price: 419990, categoryId: laptops.id, description: 'Универсальный ноутбук для работы и разработки.', characteristics: { color: 'Silver', memory: '16 GB RAM', processor: 'Intel Core i5' }, quantity: 8 }
  ];
  for (const item of seedProducts) {
    const product = await prisma.product.upsert({ where: { slug: item.slug }, update: { price: item.price, categoryId: item.categoryId }, create: { name: item.name, slug: item.slug, sku: item.sku, price: item.price, categoryId: item.categoryId, description: item.description } });
    for (const [name, value] of Object.entries(item.characteristics)) await prisma.productCharacteristic.upsert({ where: { productId_name: { productId: product.id, name } }, update: { value }, create: { productId: product.id, name, value } });
    await prisma.stock.upsert({ where: { productId: product.id }, update: { quantity: item.quantity }, create: { productId: product.id, quantity: item.quantity } });
  }
  console.log('Seed completed. Demo admin: admin@catalog.local / Admin123!');
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
