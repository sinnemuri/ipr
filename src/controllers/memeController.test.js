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

test('list filters by author and returns the signed-in user like state', async () => {
  const originalFindAndCountAll = Meme.findAndCountAll;
  const originalFindAll = Like.findAll;
  let listQuery;
  let likeQuery;
  const rows = [
    { id: 7, toJSON: () => ({ id: 7, authorId: 42, likesCount: 3 }) },
    { id: 8, toJSON: () => ({ id: 8, authorId: 42, likesCount: 0 }) },
  ];

  Meme.findAndCountAll = async (query) => {
    listQuery = query;
    return { rows, count: 2 };
  };
  Like.findAll = async (query) => {
    likeQuery = query;
    return [{ memeId: 7 }];
  };

  try {
    const response = createResponse();
    await memeController.list(
      { query: { page: 1, limit: 10, authorId: 42, sort: 'top' }, user: { id: 42 } },
      response,
      (error) => { throw error; }
    );

    assert.deepEqual(listQuery.where, { status: 'published', authorId: 42 });
    assert.deepEqual(listQuery.order, [['rating', 'DESC'], ['id', 'DESC']]);
    assert.deepEqual(likeQuery.where, { userId: 42, memeId: { [require('sequelize').Op.in]: [7, 8] } });
    assert.deepEqual(response.body.memes.map(({ liked }) => liked), [true, false]);
    assert.equal(response.body.pagination.total, 2);
  } finally {
    Meme.findAndCountAll = originalFindAndCountAll;
    Like.findAll = originalFindAll;
  }
});

test('listForModeration filters statuses and includes hidden memes', async () => {
  const originalFindAndCountAll = Meme.findAndCountAll;
  const rows = [{ id: 12, status: 'hidden' }];
  let listQuery;
  Meme.findAndCountAll = async (query) => {
    listQuery = query;
    return { rows, count: 1 };
  };

  try {
    const response = createResponse();
    await memeController.listForModeration(
      { query: { page: 2, limit: 12, status: 'hidden', search: 'spam' } },
      response,
      (error) => { throw error; }
    );

    assert.deepEqual(listQuery.where.status, 'hidden');
    assert.equal(listQuery.limit, 12);
    assert.equal(listQuery.offset, 12);
    assert.deepEqual(response.body.memes, rows);
    assert.deepEqual(response.body.pagination, { page: 2, limit: 12, total: 1, pages: 1 });
  } finally {
    Meme.findAndCountAll = originalFindAndCountAll;
  }
});

test('moderator can change a foreign meme status but cannot edit its content', async () => {
  const originalFindByPk = Meme.findByPk;
  const originalUpdate = Meme.prototype.update;
  const meme = { id: 7, authorId: 2 };
  let updatePayload;
  Meme.findByPk = async () => meme;
  meme.update = async (payload) => {
    updatePayload = payload;
    return meme;
  };

  try {
    const response = createResponse();
    await memeController.update(
      { params: { id: '7' }, body: { status: 'hidden' }, user: { id: 42, role: 'moderator' } },
      response,
      (error) => { throw error; }
    );
    assert.equal(response.statusCode, 200);
    assert.deepEqual(updatePayload, { status: 'hidden' });

    const forbiddenResponse = createResponse();
    await memeController.update(
      { params: { id: '7' }, body: { title: 'Changed by moderator' }, user: { id: 42, role: 'moderator' } },
      forbiddenResponse,
      (error) => { throw error; }
    );
    assert.equal(forbiddenResponse.statusCode, 403);
    assert.equal(updatePayload.status, 'hidden');
  } finally {
    Meme.findByPk = originalFindByPk;
    Meme.prototype.update = originalUpdate;
    delete meme.update;
  }
});

test('regular users cannot change meme publication status', async () => {
  const originalFindByPk = Meme.findByPk;
  Meme.findByPk = async () => ({ id: 7, authorId: 42, update: async () => assert.fail('Must not update') });

  try {
    const response = createResponse();
    await memeController.update(
      { params: { id: '7' }, body: { status: 'hidden' }, user: { id: 42, role: 'user' } },
      response,
      (error) => { throw error; }
    );
    assert.equal(response.statusCode, 403);
  } finally {
    Meme.findByPk = originalFindByPk;
  }
});
