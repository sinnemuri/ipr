const assert = require('node:assert/strict');
const { test } = require('node:test');

process.env.DATABASE_URL ||= 'postgres://test:test@localhost:5432/test';
process.env.JWT_ACCESS_SECRET ||= 'test-access-secret';
process.env.JWT_REFRESH_SECRET ||= 'test-refresh-secret';

const { Meme, Like } = require('../models');
const memeController = require('./memeController');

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

test('getById returns the authenticated user like state', async () => {
  const originalFindByPk = Meme.findByPk;
  const originalFindOne = Like.findOne;
  const meme = { id: 7, status: 'published', authorId: 2 };
  let likeQuery;

  Meme.findByPk = async () => meme;
  Like.findOne = async (query) => {
    likeQuery = query;
    return { userId: 42, memeId: 7 };
  };

  try {
    const response = createResponse();
    await memeController.getById(
      { params: { id: '7' }, user: { id: 42, role: 'user' } },
      response,
      (error) => { throw error; }
    );

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.meme, meme);
    assert.equal(response.body.liked, true);
    assert.deepEqual(likeQuery, { where: { userId: 42, memeId: 7 } });
  } finally {
    Meme.findByPk = originalFindByPk;
    Like.findOne = originalFindOne;
  }
});

test('getById reports an unliked state without querying likes anonymously', async () => {
  const originalFindByPk = Meme.findByPk;
  const originalFindOne = Like.findOne;
  const meme = { id: 7, status: 'published', authorId: 2 };

  Meme.findByPk = async () => meme;
  Like.findOne = async () => {
    throw new Error('Anonymous requests must not query user likes');
  };

  try {
    const response = createResponse();
    await memeController.getById({ params: { id: '7' } }, response, (error) => { throw error; });

    assert.equal(response.body.meme, meme);
    assert.equal(response.body.liked, false);
  } finally {
    Meme.findByPk = originalFindByPk;
    Like.findOne = originalFindOne;
  }
});
