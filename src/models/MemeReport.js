const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const REPORT_REASONS = ['spam', 'abuse', 'copyright', 'other'];
const REPORT_STATUSES = ['open', 'dismissed', 'actioned'];

const MemeReport = sequelize.define(
  'MemeReport',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    reporterId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    memeId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    reason: {
      type: DataTypes.STRING(24),
      allowNull: false,
      validate: { isIn: [REPORT_REASONS] },
    },
    details: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'open',
      validate: { isIn: [REPORT_STATUSES] },
    },
    resolutionNote: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    reviewedById: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    reviewedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    tableName: 'meme_reports',
    timestamps: true,
    indexes: [{ unique: true, fields: ['reporterId', 'memeId'] }],
  }
);

MemeReport.REASONS = REPORT_REASONS;
MemeReport.STATUSES = REPORT_STATUSES;

module.exports = MemeReport;
