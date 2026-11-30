const { DataTypes } = require('sequelize');

module.exports = {
  async up({ context: queryInterface }) {
    const userColumns = await queryInterface.describeTable('users');
    if (!userColumns.isActive) {
      await queryInterface.addColumn('users', 'isActive', {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      });
    }
    if (!userColumns.suspensionReason) {
      await queryInterface.addColumn('users', 'suspensionReason', {
        type: DataTypes.STRING(500),
        allowNull: true,
      });
    }

    const tables = (await queryInterface.showAllTables()).map((table) => (
      typeof table === 'string' ? table : table.tableName
    ));
    if (tables.includes('meme_reports')) return;

    await queryInterface.createTable('meme_reports', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      reporterId: {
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
      reason: { type: DataTypes.STRING(24), allowNull: false },
      details: { type: DataTypes.STRING(500), allowNull: true },
      status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'open' },
      resolutionNote: { type: DataTypes.STRING(500), allowNull: true },
      reviewedById: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      reviewedAt: { type: DataTypes.DATE, allowNull: true },
      createdAt: { type: DataTypes.DATE, allowNull: false },
      updatedAt: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addConstraint('meme_reports', {
      fields: ['reason'],
      type: 'check',
      name: 'meme_reports_reason_check',
      where: { reason: ['spam', 'abuse', 'copyright', 'other'] },
    });
    await queryInterface.addConstraint('meme_reports', {
      fields: ['status'],
      type: 'check',
      name: 'meme_reports_status_check',
      where: { status: ['open', 'dismissed', 'actioned'] },
    });
    await queryInterface.addIndex('meme_reports', ['reporterId', 'memeId'], {
      unique: true,
      name: 'meme_reports_reporter_meme_unique',
    });
    await queryInterface.addIndex('meme_reports', ['status', 'createdAt'], {
      name: 'meme_reports_status_created_idx',
    });
  },

  async down({ context: queryInterface }) {
    const tables = (await queryInterface.showAllTables()).map((table) => (
      typeof table === 'string' ? table : table.tableName
    ));
    if (tables.includes('meme_reports')) {
      const [[{ count }]] = await queryInterface.sequelize.query(
        'SELECT COUNT(*)::integer AS count FROM "meme_reports"'
      );
      if (count > 0) {
        throw new Error('Нельзя удалить таблицу жалоб, пока в ней хранятся записи.');
      }
      await queryInterface.dropTable('meme_reports');
    }
    const userColumns = await queryInterface.describeTable('users');
    if (userColumns.suspensionReason) await queryInterface.removeColumn('users', 'suspensionReason');
    if (userColumns.isActive) await queryInterface.removeColumn('users', 'isActive');
  },
};
