const { sequelize } = require('../config/database');
const { Meme, MemeReport, User } = require('../models');
const { logModerationAction } = require('../utils/logger');

exports.create = async (req, res, next) => {
  try {
    const meme = await Meme.findByPk(req.params.id);
    if (!meme || meme.status !== 'published') {
      return res.status(404).json({ error: 'Мем не найден' });
    }
    if (Number(meme.authorId) === Number(req.user.id)) {
      return res.status(400).json({ error: 'Нельзя пожаловаться на собственную публикацию' });
    }

    const report = await MemeReport.create({
      reporterId: req.user.id,
      memeId: meme.id,
      reason: req.body.reason,
      details: req.body.details?.trim() || null,
    });
    return res.status(201).json({ report });
  } catch (error) {
    return next(error);
  }
};

exports.list = async (req, res, next) => {
  try {
    const { page, limit, status } = req.query;
    const where = {};
    if (status && status !== 'all') where.status = status;
    const { rows, count } = await MemeReport.findAndCountAll({
      where,
      include: [
        {
          model: Meme,
          as: 'meme',
          attributes: ['id', 'title', 'imageUrl', 'description', 'status', 'authorId'],
          include: [{ model: User, as: 'author', attributes: ['id', 'username'] }],
        },
        { model: User, as: 'reporter', attributes: ['id', 'username'] },
        { model: User, as: 'reviewer', attributes: ['id', 'username'], required: false },
      ],
      order: [['createdAt', 'DESC']],
      limit,
      offset: (page - 1) * limit,
      distinct: true,
    });
    return res.json({
      reports: rows,
      pagination: { page, limit, total: count, pages: Math.ceil(count / limit) },
    });
  } catch (error) {
    return next(error);
  }
};

exports.resolve = async (req, res, next) => {
  try {
    const result = await sequelize.transaction(async (transaction) => {
      const report = await MemeReport.findByPk(req.params.id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!report) return { status: 404, error: 'Жалоба не найдена' };
      if (report.status !== 'open') {
        return { status: 409, error: 'Эта жалоба уже обработана' };
      }

      if (req.body.status === 'actioned') {
        const meme = await Meme.findByPk(report.memeId, {
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        if (meme?.status === 'published') {
          await meme.update({ status: 'hidden' }, { transaction });
        }
      }

      await report.update({
        status: req.body.status,
        resolutionNote: req.body.resolutionNote?.trim() || null,
        reviewedById: req.user.id,
        reviewedAt: new Date(),
      }, { transaction });
      return { status: 200, report };
    });

    if (result.status !== 200) return res.status(result.status).json({ error: result.error });

    logModerationAction('meme_report_resolved', {
      actorId: req.user.id,
      actorRole: req.user.role,
      reportId: result.report.id,
      memeId: result.report.memeId,
      status: result.report.status,
      ip: req.ip,
    });
    return res.json({ report: result.report });
  } catch (error) {
    return next(error);
  }
};
