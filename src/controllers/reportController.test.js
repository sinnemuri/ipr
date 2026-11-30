const assert = require('node:assert/strict');
const { test } = require('node:test');

process.env.DATABASE_URL ||= 'postgres://test:test@localhost:5432/test';
process.env.JWT_ACCESS_SECRET ||= 'test-access-secret';
process.env.JWT_REFRESH_SECRET ||= 'test-refresh-secret';

const { Meme, MemeReport } = require('../models');
const reportController = require('./reportController');

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('create stores an authenticated report for another users published meme', async () => {
  const originalFindByPk = Meme.findByPk;
  const originalCreate = MemeReport.create;
  const meme = { id: 8, authorId: 2, status: 'published' };
  const report = { id: 17, memeId: 8, reporterId: 42, reason: 'spam' };
  let createInput;
  Meme.findByPk = async () => meme;
  MemeReport.create = async (input) => {
    createInput = input;
    return report;
  };

  try {
    const response = createResponse();
    await reportController.create(
      { params: { id: '8' }, body: { reason: 'spam', details: '  repeated ad  ' }, user: { id: 42 } },
      response,
      (error) => { throw error; }
    );
    assert.equal(response.statusCode, 201);
    assert.equal(response.body.report, report);
    assert.deepEqual(createInput, {
      reporterId: 42,
      memeId: 8,
      reason: 'spam',
      details: 'repeated ad',
    });
  } finally {
    Meme.findByPk = originalFindByPk;
    MemeReport.create = originalCreate;
  }
});

test('create rejects self-reports and unpublished memes', async () => {
  const originalFindByPk = Meme.findByPk;
  const originalCreate = MemeReport.create;
  MemeReport.create = async () => assert.fail('Report must not be created');

  try {
    Meme.findByPk = async () => ({ id: 8, authorId: 42, status: 'published' });
    const selfResponse = createResponse();
    await reportController.create(
      { params: { id: '8' }, body: { reason: 'spam' }, user: { id: 42 } },
      selfResponse,
      (error) => { throw error; }
    );
    assert.equal(selfResponse.statusCode, 400);

    Meme.findByPk = async () => ({ id: 8, authorId: 2, status: 'hidden' });
    const hiddenResponse = createResponse();
    await reportController.create(
      { params: { id: '8' }, body: { reason: 'spam' }, user: { id: 42 } },
      hiddenResponse,
      (error) => { throw error; }
    );
    assert.equal(hiddenResponse.statusCode, 404);
  } finally {
    Meme.findByPk = originalFindByPk;
    MemeReport.create = originalCreate;
  }
});
