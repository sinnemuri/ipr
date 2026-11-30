const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticate } = require('../middleware/auth');
const { roleGuard } = require('../middleware/roleGuard');
const { validate } = require('../middleware/validate');
const { perUserLimiter } = require('../middleware/rateLimiters');
const { idParamSchema, reportListQuerySchema, reportResolveSchema } = require('../validators/schemas');

const router = express.Router();
router.use(authenticate, perUserLimiter, roleGuard('moderator'));

router.get('/', validate(reportListQuerySchema, 'query'), reportController.list);
router.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(reportResolveSchema),
  reportController.resolve
);

module.exports = router;
