const { DataTypes } = require('sequelize');

const CORE_TABLES = ['users', 'categories', 'memes', 'likes'];

async function createCoreSchema(queryInterface) {
  await queryInterface.createTable('users', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
    email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
    username: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    passwordHash: { type: DataTypes.STRING, allowNull: false },
    role: {
      type: DataTypes.ENUM('user', 'moderator', 'admin'),
      allowNull: false,
      defaultValue: 'user',
    },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    suspensionReason: { type: DataTypes.STRING(500), allowNull: true },
    failedLoginAttempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    lockUntil: { type: DataTypes.DATE, allowNull: true },
    refreshTokenHash: { type: DataTypes.STRING, allowNull: true },
    passwordResetTokenHash: { type: DataTypes.STRING, allowNull: true },
    passwordResetExpires: { type: DataTypes.DATE, allowNull: true },
    createdAt: { type: DataTypes.DATE, allowNull: false },
    updatedAt: { type: DataTypes.DATE, allowNull: false },
  });

  await queryInterface.createTable('categories', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
    name: { type: DataTypes.STRING(80), allowNull: false, unique: true },
    slug: { type: DataTypes.STRING(80), allowNull: false, unique: true },
    description: { type: DataTypes.STRING(300), allowNull: true },
    createdAt: { type: DataTypes.DATE, allowNull: false },
    updatedAt: { type: DataTypes.DATE, allowNull: false },
  });

  await queryInterface.createTable('memes', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
    title: { type: DataTypes.STRING(120), allowNull: false },
    imageUrl: { type: DataTypes.STRING(500), allowNull: false },
    description: { type: DataTypes.STRING(500), allowNull: true },
    status: {
      type: DataTypes.ENUM('published', 'hidden'),
      allowNull: false,
      defaultValue: 'published',
    },
    likesCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    rating: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    authorId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    },
    categoryId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'categories', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    },
    createdAt: { type: DataTypes.DATE, allowNull: false },
    updatedAt: { type: DataTypes.DATE, allowNull: false },
  });

  await queryInterface.createTable('likes', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    },
    memeId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'memes', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    },
    createdAt: { type: DataTypes.DATE, allowNull: false },
  });
  await queryInterface.addIndex('likes', ['userId', 'memeId'], { unique: true });
}

module.exports = {
  async up({ context: queryInterface }) {
    const tables = (await queryInterface.showAllTables()).map((table) => (
      typeof table === 'string' ? table : table.tableName
    ));
    const existing = CORE_TABLES.filter((table) => tables.includes(table));
    if (existing.length === CORE_TABLES.length) return;
    if (existing.length > 0) {
      throw new Error(`Найден неполный набор таблиц MemeHub: ${existing.join(', ')}. Сначала восстановите схему.`);
    }
    await createCoreSchema(queryInterface);
  },

  async down() {
    throw new Error('Начальную схему нельзя автоматически удалить: это может уничтожить пользовательские данные.');
  },
};
