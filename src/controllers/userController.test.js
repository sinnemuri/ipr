const assert = require('node:assert/strict');
const { test } = require('node:test');

process.env.DATABASE_URL ||= 'postgres://test:test@localhost:5432/test';
process.env.JWT_ACCESS_SECRET ||= 'test-access-secret';
process.env.JWT_REFRESH_SECRET ||= 'test-refresh-secret';

const { Meme, User } = require('../models');
const userController = require('./userController');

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
    send() {
      return this;
    },
  };
}

test('getById includes published meme and received-like totals', async () => {
  const originalFindByPk = User.findByPk;
  const originalMemeCount = Meme.count;
  const originalMemeSum = Meme.sum;
  const user = {
    id: 21,
    toPublicJSON: () => ({ id: 21, username: 'memeuser' }),
  };
  const queries = [];
  User.findByPk = async () => user;
  Meme.count = async (query) => {
    queries.push(query);
    return 4;
  };
  Meme.sum = async (field, query) => {
    queries.push({ field, ...query });
    return '96';
  };

  try {
    const response = {
      statusCode: 200,
      status(statusCode) {
        this.statusCode = statusCode;
        return this;
      },
      json(body) {
        this.body = body;
        return this;
      },
    };

    await userController.getById({ params: { id: '21' } }, response, (error) => { throw error; });

    assert.deepEqual(response.body, {
      user: { id: 21, username: 'memeuser' },
      stats: { memesCount: 4, likesReceived: 96 },
    });
    assert.deepEqual(queries[0].where, { authorId: 21, status: 'published' });
    assert.deepEqual(queries[1], {
      field: 'likesCount',
      where: { authorId: 21, status: 'published' },
    });
  } finally {
    User.findByPk = originalFindByPk;
    Meme.count = originalMemeCount;
    Meme.sum = originalMemeSum;
  }
});

test('updateRole refuses to demote the last administrator', async () => {
  const originalFindByPk = User.findByPk;
  const originalCount = User.count;
  const target = {
    id: 2,
    role: 'admin',
    isActive: true,
    update: async () => assert.fail('Must not demote last admin'),
  };
  User.findByPk = async () => target;
  User.count = async () => 1;

  try {
    const response = createResponse();
    await userController.updateRole(
      { params: { id: '2' }, body: { role: 'user' }, user: { id: 1, role: 'admin' } },
      response,
      (error) => { throw error; }
    );
    assert.equal(response.statusCode, 409);
    assert.equal(response.body.error, 'Нельзя изменить роль последнего администратора');
  } finally {
    User.findByPk = originalFindByPk;
    User.count = originalCount;
  }
});

test('remove refuses to delete the last administrator', async () => {
  const originalFindByPk = User.findByPk;
  const originalCount = User.count;
  const target = {
    id: 2,
    role: 'admin',
    isActive: true,
    destroy: async () => assert.fail('Must not delete last admin'),
  };
  User.findByPk = async () => target;
  User.count = async () => 1;

  try {
    const response = createResponse();
    await userController.remove(
      { params: { id: '2' }, user: { id: 1, role: 'admin' } },
      response,
      (error) => { throw error; }
    );
    assert.equal(response.statusCode, 409);
    assert.equal(response.body.error, 'Нельзя удалить последнего администратора');
  } finally {
    User.findByPk = originalFindByPk;
    User.count = originalCount;
  }
});

test('updateStatus refuses to suspend the last active administrator', async () => {
  const originalFindByPk = User.findByPk;
  const originalCount = User.count;
  const target = {
    id: 2,
    role: 'admin',
    isActive: true,
    update: async () => assert.fail('Must not suspend last active admin'),
  };
  User.findByPk = async () => target;
  User.count = async () => 1;

  try {
    const response = createResponse();
    await userController.updateStatus(
      { params: { id: '2' }, body: { isActive: false }, user: { id: 1, role: 'admin' }, ip: '127.0.0.1' },
      response,
      (error) => { throw error; }
    );
    assert.equal(response.statusCode, 409);
    assert.equal(response.body.error, 'Нельзя приостановить последнего активного администратора');
  } finally {
    User.findByPk = originalFindByPk;
    User.count = originalCount;
  }
});
