const path = require('node:path');
const { Umzug, SequelizeStorage } = require('umzug');
const { sequelize, migrationSequelize, migrationDatabaseUrl } = require('../config/database');

const migrator = new Umzug({
  migrations: {
    glob: path.join(__dirname, '0*.js'),
    resolve: ({ name, path: migrationPath, context }) => {
      const migration = require(migrationPath);
      return {
        name,
        up: async () => migration.up({ context }),
        down: async () => migration.down({ context }),
      };
    },
  },
  context: migrationSequelize.getQueryInterface(),
  storage: new SequelizeStorage({ sequelize: migrationSequelize, tableName: 'SequelizeMeta' }),
  logger: console,
});

async function runMigrations() {
  const migrationUrl = new URL(migrationDatabaseUrl);
  if (process.env.NODE_ENV === 'production' && migrationUrl.hostname.includes('-pooler')) {
    throw new Error(
      'Миграциям требуется прямое подключение PostgreSQL. Укажите непулируемый URL в MIGRATION_DATABASE_URL.'
    );
  }

  try {
    return await migrator.up();
  } finally {
    if (migrationSequelize !== sequelize) await migrationSequelize.close();
  }
}

module.exports = { migrator, runMigrations };
