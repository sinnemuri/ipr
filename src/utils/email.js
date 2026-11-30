const nodemailer = require('nodemailer');
const env = require('../config/env');

function isSmtpConfigured() {
  return Boolean(env.smtpHost && env.smtpFrom);
}

function unavailableError() {
  const error = new Error('Восстановление пароля временно недоступно: SMTP не настроен.');
  error.status = 503;
  error.publicMessage = 'Сервис восстановления пароля временно недоступен.';
  return error;
}

async function sendPasswordResetEmail(email, token) {
  if (!isSmtpConfigured()) throw unavailableError();
  const clientUrl = new URL(env.clientBaseUrl);
  if (env.isProd && clientUrl.protocol !== 'https:') {
    throw new Error('В production CLIENT_URL для сброса пароля должен использовать HTTPS.');
  }

  const resetUrl = new URL('/reset-password', clientUrl);
  resetUrl.searchParams.set('token', token);
  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    ...(env.smtpUser && env.smtpPassword
      ? { auth: { user: env.smtpUser, pass: env.smtpPassword } }
      : {}),
  });

  await transporter.sendMail({
    from: env.smtpFrom,
    to: email,
    subject: 'Сброс пароля MemeHub',
    text: `Чтобы задать новый пароль, откройте ссылку (она действует один час): ${resetUrl}`,
    html: `<p>Чтобы задать новый пароль, перейдите по ссылке. Она действует один час.</p><p><a href="${resetUrl}">Сбросить пароль</a></p>`,
  });
}

module.exports = { isSmtpConfigured, sendPasswordResetEmail };
