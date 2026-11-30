const { test } = require('node:test');

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl) {
  test('PostgreSQL API integration tests require TEST_DATABASE_URL', { skip: true }, () => {});
} else {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = testDatabaseUrl;
  process.env.JWT_ACCESS_SECRET ||= 'integration-access-secret';
  process.env.JWT_REFRESH_SECRET ||= 'integration-refresh-secret';

  const request = require('supertest');
  const { sequelize, User, Category, Meme } = require('../../src/models');
  const { runMigrations } = require('../../src/migrations/runMigrations');
  const { signAccessToken } = require('../../src/utils/tokens');
  const app = require('../../src/app');

  test('migrations, readiness, reports and suspended-user access work against PostgreSQL', async (t) => {
    t.after(async () => sequelize.close());
    await sequelize.sync({ force: true });

    const tables = (await sequelize.getQueryInterface().showAllTables()).map((table) => (
      typeof table === 'string' ? table : table.tableName
    ));
    if (tables.includes('SequelizeMeta')) {
      await sequelize.getQueryInterface().dropTable('SequelizeMeta');
    }
    await sequelize.getQueryInterface().dropTable('meme_reports');
    await runMigrations();

    const moderator = await User.create({
      email: 'moderator@example.test',
      username: 'testmoderator',
      passwordHash: 'not-used-by-token-test',
      role: 'moderator',
    });
    const reporter = await User.create({
      email: 'reporter@example.test',
      username: 'testreporter',
      passwordHash: 'not-used-by-token-test',
      role: 'user',
    });
    const category = await Category.create({ name: 'Тесты', slug: 'integration-tests' });
    const meme = await Meme.create({
      title: 'Integration meme',
      imageUrl: 'https://example.test/meme.jpg',
      authorId: moderator.id,
      categoryId: category.id,
    });
    const moderatorToken = signAccessToken(moderator);
    const reporterToken = signAccessToken(reporter);

    const readiness = await request(app).get('/ready');
    if (readiness.status !== 200 || readiness.body.database !== 'ok') {
      throw new Error('Readiness endpoint did not verify PostgreSQL');
    }

    const createdReport = await request(app)
      .post(`/memes/${meme.id}/reports`)
      .set('Authorization', `Bearer ${reporterToken}`)
      .send({ reason: 'spam', details: 'Repeated advertisement' });
    if (createdReport.status !== 201) {
      throw new Error(`Could not create report: ${createdReport.status} ${JSON.stringify(createdReport.body)}`);
    }

    const forbiddenList = await request(app)
      .get('/reports')
      .set('Authorization', `Bearer ${reporterToken}`);
    if (forbiddenList.status !== 403) throw new Error('Regular user unexpectedly accessed moderation reports');

    const reportList = await request(app)
      .get('/reports')
      .set('Authorization', `Bearer ${moderatorToken}`);
    if (reportList.status !== 200 || reportList.body.reports.length !== 1) {
      throw new Error('Moderator could not retrieve submitted report');
    }

    const resolved = await request(app)
      .patch(`/reports/${createdReport.body.report.id}`)
      .set('Authorization', `Bearer ${moderatorToken}`)
      .send({ status: 'dismissed', resolutionNote: 'Reviewed' });
    if (resolved.status !== 200 || resolved.body.report.status !== 'dismissed') {
      throw new Error('Moderator could not resolve report');
    }

    const actionableMeme = await Meme.create({
      title: 'Reported meme',
      imageUrl: 'https://example.test/reported.jpg',
      authorId: moderator.id,
      categoryId: category.id,
    });
    const actionableReport = await request(app)
      .post(`/memes/${actionableMeme.id}/reports`)
      .set('Authorization', `Bearer ${reporterToken}`)
      .send({ reason: 'abuse' });
    const actioned = await request(app)
      .patch(`/reports/${actionableReport.body.report.id}`)
      .set('Authorization', `Bearer ${moderatorToken}`)
      .send({ status: 'actioned' });
    await actionableMeme.reload();
    if (actioned.status !== 200 || actionableMeme.status !== 'hidden') {
      throw new Error('Actioned report did not atomically hide the reported meme');
    }

    await reporter.update({ isActive: false });
    const suspendedAccess = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${reporterToken}`);
    if (suspendedAccess.status !== 403) throw new Error('Suspended account retained API access');
  });
}
