require('dotenv').config();
const bcrypt = require('bcrypt');
const env = require('./config/env');
const { connectDb } = require('./config/database');
const { User, Category, Meme } = require('./models');
const { logger } = require('./utils/logger');

async function seed() {
  if (env.isProd) {
    throw new Error('Demo seed запрещён в production. Создайте первую учётную запись отдельной защищённой процедурой.');
  }
  if (!env.adminEmail || !env.adminPassword) {
    throw new Error('Для seed задайте ADMIN_EMAIL и уникальный ADMIN_PASSWORD в .env.');
  }

  await connectDb();

  const passwordHash = await bcrypt.hash(env.adminPassword, 12);

  const [admin] = await User.findOrCreate({
    where: { email: env.adminEmail.toLowerCase() },
    defaults: {
      email: env.adminEmail.toLowerCase(),
      username: 'admin',
      passwordHash,
      role: 'admin',
    },
  });

  async function createOptionalAccount(email, password, username, role) {
    if (Boolean(email) !== Boolean(password)) {
      throw new Error(`Для seed роли ${role} нужно задать и email, и пароль.`);
    }
    if (!email) return null;
    const hash = await bcrypt.hash(password, 12);
    const [account] = await User.findOrCreate({
      where: { email: email.toLowerCase() },
      defaults: { email: email.toLowerCase(), username, passwordHash: hash, role },
    });
    return account;
  }

  const moderator = await createOptionalAccount(
    env.moderatorEmail,
    env.moderatorPassword,
    'moderator',
    'moderator'
  );
  const user = await createOptionalAccount(
    env.demoUserEmail,
    env.demoUserPassword,
    'memeuser',
    'user'
  );

  const cats = [
    { name: 'Коты', slug: 'cats', description: 'Кошачьи мемы' },
    { name: 'Программирование', slug: 'it', description: 'IT-юмор' },
    { name: 'Учёба', slug: 'study', description: 'Сессия и дедлайны' },
  ];

  const createdCats = [];
  for (const cat of cats) {
    const [row] = await Category.findOrCreate({ where: { slug: cat.slug }, defaults: cat });
    createdCats.push(row);
  }

  if (user) {
    await Meme.findOrCreate({
      where: { title: 'Когда дедлайн уже завтра' },
      defaults: {
        title: 'Когда дедлайн уже завтра',
        imageUrl: 'https://placehold.co/600x400/png?text=Deadline',
        description: 'Классика студенческой жизни',
        categoryId: createdCats[2].id,
        authorId: user.id,
      },
    });
  }

  logger.info('Seed выполнен', {
    admin: admin.email,
    moderator: moderator?.email,
    user: user?.email,
  });
  process.exit(0);
}

seed().catch((err) => {
  logger.error(err.message, { stack: err.stack });
  process.exit(1);
});
