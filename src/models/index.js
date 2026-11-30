const { sequelize } = require('../config/database');
const User = require('./User');
const Category = require('./Category');
const Meme = require('./Meme');
const Like = require('./Like');
const MemeReport = require('./MemeReport');

User.hasMany(Meme, { foreignKey: 'authorId', as: 'memes' });
Meme.belongsTo(User, { foreignKey: 'authorId', as: 'author' });

Category.hasMany(Meme, { foreignKey: 'categoryId', as: 'memes' });
Meme.belongsTo(Category, { foreignKey: 'categoryId', as: 'category' });

User.belongsToMany(Meme, { through: Like, foreignKey: 'userId', as: 'likedMemes' });
Meme.belongsToMany(User, { through: Like, foreignKey: 'memeId', as: 'likedBy' });
Like.belongsTo(User, { foreignKey: 'userId' });
Like.belongsTo(Meme, { foreignKey: 'memeId' });
User.hasMany(Like, { foreignKey: 'userId' });
Meme.hasMany(Like, { foreignKey: 'memeId' });
User.hasMany(MemeReport, { foreignKey: 'reporterId', as: 'submittedReports' });
MemeReport.belongsTo(User, { foreignKey: 'reporterId', as: 'reporter' });
Meme.hasMany(MemeReport, { foreignKey: 'memeId', as: 'reports' });
MemeReport.belongsTo(Meme, { foreignKey: 'memeId', as: 'meme' });
User.hasMany(MemeReport, { foreignKey: 'reviewedById', as: 'reviewedReports' });
MemeReport.belongsTo(User, { foreignKey: 'reviewedById', as: 'reviewer' });

module.exports = { sequelize, User, Category, Meme, Like, MemeReport };
