require('dotenv').config();
const bcrypt = require('bcrypt');
const Joi = require('joi');
const { sequelize, connectDb } = require('../src/config/database');
require('../src/models');
const { User } = require('../src/models');
const { logger } = require('../src/utils/logger');

const emailSchema = Joi.string().email({ tlds: { allow: false } }).required();
const passwordSchema = Joi.string()
  .min(12)
  .max(72)
  .pattern(/[0-9]/)
  .pattern(/[^A-Za-z0-9]/)
  .required();

async function main() {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const { error: emailError } = emailSchema.validate(email);
  const { error: passwordError } = passwordSchema.validate(password);
  if (emailError || passwordError) {
    throw new Error('Задайте корректные BOOTSTRAP_ADMIN_EMAIL и BOOTSTRAP_ADMIN_PASSWORD (12+ символов, цифра и спецсимвол).');
  }

  await connectDb();
  try {
    await sequelize.transaction(async (transaction) => {
      await sequelize.query('SELECT pg_advisory_xact_lock(734921084)', { transaction });
      if (await User.count({ where: { role: 'admin' }, transaction })) {
        throw new Error('Администратор уже существует; bootstrap можно выполнить только один раз.');
      }

      const passwordHash = await bcrypt.hash(password, 12);
      await User.create({
        email,
        username: process.env.BOOTSTRAP_ADMIN_USERNAME?.trim() || 'admin',
        passwordHash,
        role: 'admin',
        isActive: true,
      }, { transaction });
    });
    logger.info('Первый администратор создан', { email });
  } finally {
    await sequelize.close();
  }
}

main().catch((error) => {
  logger.error('Не удалось создать администратора', { message: error.message });
  process.exitCode = 1;
});
