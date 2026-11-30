const Sentry = require('@sentry/node');
const env = require('./config/env');

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./docs/swagger');
const { globalLimiter } = require('./middleware/rateLimiters');
const { requireJson } = require('./middleware/contentType');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { logger } = require('./utils/logger');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const categoryRoutes = require('./routes/categories');
const memeRoutes = require('./routes/memes');
const reportRoutes = require('./routes/reports');

const app = express();
const { sequelize } = require('./models');
let totalRequests = 0;

app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use((req, res, next) => {
  totalRequests += 1;
  next();
});

app.use(
  helmet({
    frameguard: { action: 'deny' },
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    referrerPolicy: { policy: 'no-referrer' },
  })
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      const error = new Error('Origin не входит в CORS white list');
      error.status = 403;
      return callback(error);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: env.jsonBodyLimit }));
app.use(cookieParser());
app.use(globalLimiter);
app.use(requireJson);

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'meme-exchange-api',
    timestamp: new Date().toISOString(),
  });
});

app.get('/ready', async (req, res) => {
  try {
    await sequelize.authenticate();
    return res.status(200).json({
      status: 'ready',
      database: 'ok',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.warn('readiness_check_failed', { errorName: error.name });
    return res.status(503).json({
      status: 'not_ready',
      database: 'unavailable',
      timestamp: new Date().toISOString(),
    });
  }
});

app.get('/metrics', (req, res) => {
  res.json({
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    totalRequests,
  });
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, { explorer: true }));
app.get('/api-docs.json', (req, res) => res.json(swaggerSpec));

app.use('/auth', authRoutes);
app.use('/users', userRoutes);
app.use('/categories', categoryRoutes);
app.use('/memes', memeRoutes);
app.use('/reports', reportRoutes);

app.use(notFound);
Sentry.setupExpressErrorHandler(app);
app.use(errorHandler);

module.exports = app;
