require('dotenv').config();

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Отсутствует обязательная переменная окружения: ${name}`);
  }
  return value;
}

const clientUrl = process.env.CLIENT_URL || '';

const env = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  logtailToken: process.env.LOGTAIL_TOKEN || '',
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
  telegramChatId: process.env.TELEGRAM_CHAT_ID || '',
  clientUrl,
  databaseUrl: required('DATABASE_URL'),
  migrationDatabaseUrl: process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL,
  jwtAccessSecret: required('JWT_ACCESS_SECRET'),
  jwtRefreshSecret: required('JWT_REFRESH_SECRET'),
  jwtAccessExpires: process.env.JWT_ACCESS_EXPIRES || '15m',
  jwtRefreshExpires: process.env.JWT_REFRESH_EXPIRES || '7d',
  corsOrigins: [
    'http://localhost:5173',
    ...(process.env.CORS_ORIGINS || 'http://localhost:3000')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    ...clientUrl.split(',').map((origin) => origin.trim()).filter(Boolean),
  ].filter((origin, index, origins) => origins.indexOf(origin) === index),
  jsonBodyLimit: process.env.JSON_BODY_LIMIT || '100kb',
  adminEmail: process.env.ADMIN_EMAIL || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  moderatorEmail: process.env.MODERATOR_EMAIL || '',
  moderatorPassword: process.env.MODERATOR_PASSWORD || '',
  demoUserEmail: process.env.DEMO_USER_EMAIL || '',
  demoUserPassword: process.env.DEMO_USER_PASSWORD || '',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: process.env.SMTP_USER || '',
  smtpPassword: process.env.SMTP_PASSWORD || '',
  smtpFrom: process.env.SMTP_FROM || '',
  clientBaseUrl: (clientUrl.split(',')[0] || 'http://localhost:5173').trim(),
};

module.exports = env;
