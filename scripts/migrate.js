require('dotenv').config();
const { sequelize, connectDb } = require('../src/config/database');
const { runMigrations } = require('../src/migrations/runMigrations');
require('../src/models');
const { logger } = require('../src/utils/logger');

async function main() {
  try {
    await connectDb();
    await runMigrations();
  } finally {
    await sequelize.close();
  }
}

main().catch((error) => {
  logger.error('Миграции завершились с ошибкой', { message: error.message, stack: error.stack });
  process.exitCode = 1;
});
