const { Sequelize } = require('sequelize');
const env = require('./env');
const { logger } = require('../utils/logger');

const localDatabaseHosts = ['localhost', '127.0.0.1', 'postgres'];

function createSequelize(connectionString) {
  const parsedUrl = new URL(connectionString);
  const useSsl =
    parsedUrl.searchParams.get('sslmode') === 'require' ||
    (env.isProd && !localDatabaseHosts.includes(parsedUrl.hostname));

  return new Sequelize(connectionString, {
    dialect: 'postgres',
    logging: env.isProd ? false : (msg) => logger.debug(msg),
    dialectOptions: useSsl
      ? { ssl: { require: true, rejectUnauthorized: false } }
      : {},
  });
}

const sequelize = createSequelize(env.databaseUrl);
const migrationSequelize = env.migrationDatabaseUrl === env.databaseUrl
  ? sequelize
  : createSequelize(env.migrationDatabaseUrl);

async function connectDb() {
  await sequelize.authenticate();
  logger.info('Подключение к PostgreSQL установлено');
  if (!env.isProd) {
    await sequelize.sync({ alter: true });
    logger.info('Модели синхронизированы для локальной разработки');
  }
}

module.exports = {
  sequelize,
  migrationSequelize,
  migrationDatabaseUrl: env.migrationDatabaseUrl,
  connectDb,
};
