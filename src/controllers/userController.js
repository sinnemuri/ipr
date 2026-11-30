const { Meme, User } = require('../models');
const { pick } = require('../utils/sanitize');
const { logSuspicious, logAdminAction } = require('../utils/logger');

const USER_UPDATE_FIELDS = ['username', 'email'];

exports.list = async (req, res, next) => {
  try {
    const { page, limit } = req.query;
    const { rows, count } = await User.findAndCountAll({
      order: [['id', 'ASC']],
      limit,
      offset: (page - 1) * limit,
    });
    res.json({
      users: rows.map((user) => ({
        ...user.toPublicJSON(),
        suspensionReason: user.suspensionReason,
      })),
      pagination: { page, limit, total: count, pages: Math.ceil(count / limit) },
    });
  } catch (err) {
    next(err);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
    const publishedMemes = { authorId: user.id, status: 'published' };
    const [memesCount, likesReceived] = await Promise.all([
      Meme.count({ where: publishedMemes }),
      Meme.sum('likesCount', { where: publishedMemes }),
    ]);
    return res.json({
      user: user.toPublicJSON(),
      stats: { memesCount, likesReceived: Number(likesReceived || 0) },
    });
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const targetId = Number(req.params.id);
    const isSelf = req.user.id === targetId;
    const isAdmin = req.user.role === 'admin';

    if (!isSelf && !isAdmin) {
      logSuspicious('update_foreign_user_denied', {
        actorId: req.user.id,
        targetId,
        ip: req.ip,
      });
      return res.status(403).json({ error: 'Нельзя изменять чужой профиль' });
    }

    const user = await User.findByPk(targetId);
    if (!user) return res.status(404).json({ error: 'Пользователь не найден' });

    const patch = pick(req.body, USER_UPDATE_FIELDS);
    if (patch.email) patch.email = patch.email.toLowerCase();
    await user.update(patch);

    return res.json({ user: user.toPublicJSON() });
  } catch (err) {
    next(err);
  }
};

exports.updateRole = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ error: 'Пользователь не найден' });

    if (user.id === req.user.id) {
      return res.status(400).json({ error: 'Нельзя изменить собственную роль' });
    }

    if (user.role === 'admin' && user.isActive && req.body.role !== 'admin') {
      const adminCount = await User.count({ where: { role: 'admin', isActive: true } });
      if (adminCount <= 1) {
        return res.status(409).json({ error: 'Нельзя изменить роль последнего администратора' });
      }
    }

    await user.update({ role: req.body.role });
    return res.json({ user: user.toPublicJSON() });
  } catch (err) {
    next(err);
  }
};

exports.updateStatus = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
    if (user.id === req.user.id) {
      return res.status(400).json({ error: 'Нельзя приостанавливать собственную учётную запись' });
    }

    if (!req.body.isActive && user.role === 'admin') {
      const adminCount = await User.count({ where: { role: 'admin', isActive: true } });
      if (adminCount <= 1) {
        return res.status(409).json({ error: 'Нельзя приостановить последнего активного администратора' });
      }
    }

    const previousStatus = user.isActive;
    await user.update({
      isActive: req.body.isActive,
      suspensionReason: req.body.isActive ? null : (req.body.suspensionReason?.trim() || null),
      ...(req.body.isActive ? {} : { refreshTokenHash: null }),
    });
    logAdminAction('user_status_changed', {
      actorId: req.user.id,
      targetId: user.id,
      from: previousStatus ? 'active' : 'suspended',
      to: user.isActive ? 'active' : 'suspended',
      ip: req.ip,
    });
    return res.json({ user: user.toPublicJSON() });
  } catch (err) {
    return next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
    if (user.id === req.user.id) {
      return res.status(400).json({ error: 'Нельзя удалить собственный аккаунт этой командой' });
    }
    if (user.role === 'admin' && user.isActive) {
      const adminCount = await User.count({ where: { role: 'admin', isActive: true } });
      if (adminCount <= 1) {
        return res.status(409).json({ error: 'Нельзя удалить последнего администратора' });
      }
    }
    await user.destroy();
    return res.status(204).send();
  } catch (err) {
    next(err);
  }
};
