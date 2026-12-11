import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../app.js';
import Issue from '../models/Issue.js';
import Activity from '../models/Activity.js';
import Counter from '../models/Counter.js';

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    Issue.deleteMany({}),
    Activity.deleteMany({}),
    Counter.deleteMany({}),
  ]);
});

const validIssuePayload = {
  title: 'Login button unresponsive on Safari mobile',
  description: 'Tapping the submit button on iOS 17 Safari does not trigger form submission.',
  category: 'Bug',
  priority: 'High',
  status: 'Open',
  reporter: 'Priya Sharma',
  assignee: 'Rohan Verma',
};

describe('DevTrack REST API', () => {
  describe('GET /api/health', () => {
    it('returns health status and connected database state', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.status).toBe('ok');
      expect(res.body.database).toBe('connected');
    });
  });

  describe('POST /api/issues', () => {
    it('creates a new issue with an auto-generated human-readable issueId and initial activity', async () => {
      const res = await request(app).post('/api/issues').send(validIssuePayload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.issueId).toBe('DEV-101');
      expect(res.body.data.title).toBe(validIssuePayload.title);
      expect(res.body.data.status).toBe('Open');

      const activities = await Activity.find({ issue: res.body.data._id });
      expect(activities).toHaveLength(1);
      expect(activities[0].action).toBe('created');
    });

    it.each([
      ['title', 'ab', 400],
      ['title', 'abc', 201],
      ['title', 't'.repeat(150), 201],
      ['title', 't'.repeat(151), 400],
      ['description', 'abcd', 400],
      ['description', 'abcde', 201],
      ['description', 'd'.repeat(5000), 201],
      ['description', 'd'.repeat(5001), 400],
      ['reporter', 'a', 400],
      ['reporter', 'ab', 201],
      ['reporter', 'r'.repeat(80), 201],
      ['reporter', 'r'.repeat(81), 400],
    ])('validates %s length at the boundary', async (field, value, expectedStatus) => {
      const res = await request(app)
        .post('/api/issues')
        .send({ ...validIssuePayload, [field]: value });

      expect(res.status).toBe(expectedStatus);
      expect(res.body.success).toBe(expectedStatus === 201);
      if (expectedStatus === 400) {
        expect(res.body.errors.map((error) => error.field)).toContain(field);
      } else {
        expect(res.body.data[field]).toBe(value);
      }
    });

    it('rejects whitespace-only required fields', async () => {
      const res = await request(app)
        .post('/api/issues')
        .send({ ...validIssuePayload, title: '   ', description: '   ', reporter: '   ' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      const fields = res.body.errors.map((error) => error.field);
      expect(fields).toContain('title');
      expect(fields).toContain('description');
      expect(fields).toContain('reporter');
    });

    it('rejects an invalid category', async () => {
      const res = await request(app)
        .post('/api/issues')
        .send({ ...validIssuePayload, category: 'Incident' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors.map((error) => error.field)).toContain('category');
    });

    it('applies defaults when optional fields are omitted', async () => {
      const res = await request(app).post('/api/issues').send({
        title: validIssuePayload.title,
        description: validIssuePayload.description,
        reporter: validIssuePayload.reporter,
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.category).toBe('Bug');
      expect(res.body.data.priority).toBe('Medium');
      expect(res.body.data.status).toBe('Open');
      expect(res.body.data.assignee).toBe('Unassigned');
    });

    it('validates issue ID format and counter sequence integrity in model documents', async () => {
      const invalidIssue = new Issue({
        ...validIssuePayload,
        issueId: 'ISSUE-101',
      });
      await expect(invalidIssue.validate()).rejects.toHaveProperty(
        'errors.issueId'
      );

      const normalizedIssue = new Issue({
        ...validIssuePayload,
        issueId: 'dev-101',
      });
      await normalizedIssue.validate();
      expect(normalizedIssue.issueId).toBe('DEV-101');

      await expect(new Counter({ _id: 'test-counter', seq: null }).validate()).rejects.toHaveProperty(
        'errors.seq'
      );
      await expect(new Counter({ _id: 'test-counter', seq: -1 }).validate()).rejects.toHaveProperty(
        'errors.seq'
      );
      await expect(new Counter({ _id: 'test-counter', seq: 1.5 }).validate()).rejects.toHaveProperty(
        'errors.seq'
      );
    });

    it('generates unique issueIds when multiple issues are created concurrently', async () => {
      const requests = Array.from({ length: 5 }, (_, idx) =>
        request(app)
          .post('/api/issues')
          .send({
            ...validIssuePayload,
            title: `Concurrent issue ${idx + 1}`,
          })
      );

      const responses = await Promise.all(requests);
      responses.forEach((res) => expect(res.status).toBe(201));

      const ids = responses.map((res) => res.body.data.issueId);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(5);
    });

    it('rejects missing required fields with 400', async () => {
      const res = await request(app).post('/api/issues').send({
        title: 'Only title provided',
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors.length).toBeGreaterThanOrEqual(2);
    });

    it('rejects invalid priority and status enum values with 400', async () => {
      const res = await request(app)
        .post('/api/issues')
        .send({
          ...validIssuePayload,
          priority: 'Urgent',
          status: 'Closed',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      const fields = res.body.errors.map((e) => e.field);
      expect(fields).toContain('priority');
      expect(fields).toContain('status');
    });
  });

  describe('GET /api/issues', () => {
    beforeEach(async () => {
      await request(app).post('/api/issues').send(validIssuePayload);
      await request(app).post('/api/issues').send({
        title: 'Add dark mode toggle',
        description: 'Implement theme persistence across sessions using localStorage.',
        category: 'Feature Request',
        priority: 'Low',
        status: 'In Progress',
        reporter: 'Aarav Mehta',
        assignee: 'Neha Kulkarni',
      });
      await request(app).post('/api/issues').send({
        title: 'API gateway timeout on large exports',
        description: 'Exporting more than 5000 records causes 504 gateway timeout.',
        category: 'Bug',
        priority: 'Critical',
        status: 'Resolved',
        reporter: 'Siddharth Rao',
        assignee: 'Priya Sharma',
      });
    });

    it('retrieves all issues', async () => {
      const res = await request(app).get('/api/issues');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(3);
      expect(res.body.pagination.total).toBe(3);
    });

    it('filters issues by status, priority, category, and search query', async () => {
      const statusRes = await request(app).get('/api/issues?status=In Progress');
      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data).toHaveLength(1);
      expect(statusRes.body.data[0].title).toBe('Add dark mode toggle');

      const priorityRes = await request(app).get('/api/issues?priority=Critical');
      expect(priorityRes.status).toBe(200);
      expect(priorityRes.body.data).toHaveLength(1);

      const categoryRes = await request(app).get('/api/issues?category=Bug');
      expect(categoryRes.status).toBe(200);
      expect(categoryRes.body.data).toHaveLength(2);

      const searchRes = await request(app).get('/api/issues?search=Safari');
      expect(searchRes.status).toBe(200);
      expect(searchRes.body.data).toHaveLength(1);
      expect(searchRes.body.data[0].issueId).toBe('DEV-101');
    });

    it('sorts issues by priority descending (Critical > High > Medium > Low)', async () => {
      const res = await request(app).get('/api/issues?sort=priority');
      expect(res.status).toBe(200);
      const priorities = res.body.data.map((item) => item.priority);
      expect(priorities).toEqual(['Critical', 'High', 'Low']);
    });

    it.each([
      ['status', 'Closed'],
      ['priority', 'Urgent'],
      ['category', 'Incident'],
    ])('rejects invalid %s filters with a consistent 400 response', async (field, value) => {
      const res = await request(app).get(`/api/issues?${field}=${encodeURIComponent(value)}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors.map((error) => error.field)).toContain(field);
    });

    it('rejects unsupported sort values and repeated or non-scalar parameters', async () => {
      const unsupportedSort = await request(app).get('/api/issues?sort=random');
      const repeated = await request(app).get('/api/issues?search=one&search=two');
      const nonScalar = await request(app).get('/api/issues?page%5Bvalue%5D=1');

      for (const response of [unsupportedSort, repeated, nonScalar]) {
        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe('Invalid query parameters');
      }
      expect(unsupportedSort.body.errors.map((error) => error.field)).toContain('sort');
      expect(repeated.body.errors.map((error) => error.field)).toContain('search');
      expect(nonScalar.body.errors.map((error) => error.field)).toContain('page');
    });

    it('preserves empty optional filters used by the React frontend', async () => {
      const res = await request(app).get('/api/issues?search=&status=&priority=&category=');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(3);
    });

    it.each([
      '0',
      '-1',
      '1.5',
      '2abc',
      '9007199254740992',
      '',
    ])('rejects malformed or unsafe page values: %s', async (page) => {
      const res = await request(app).get(`/api/issues?page=${page}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors.map((error) => error.field)).toContain('page');
    });

    it.each(['0', '-1', '1.2', '2abc', '9007199254740992', ''])(
      'rejects malformed or unsafe limit values: %s',
      async (limit) => {
        const res = await request(app).get(`/api/issues?limit=${limit}`);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.errors.map((error) => error.field)).toContain('limit');
      }
    );

    it('rejects offsets beyond the configured maximum and preserves omitted defaults', async () => {
      const tooFar = await request(app).get('/api/issues?page=1002&limit=100');
      const defaults = await request(app).get('/api/issues');
      const maxOffset = await request(app).get('/api/issues?page=1001&limit=100');
      const cappedLimit = await request(app).get('/api/issues?limit=500');

      expect(tooFar.status).toBe(400);
      expect(tooFar.body.errors.map((error) => error.field)).toContain('page');
      expect(defaults.status).toBe(200);
      expect(defaults.body.pagination).toMatchObject({ page: 1, limit: 50 });
      expect(maxOffset.status).toBe(200);
      expect(maxOffset.body.pagination).toMatchObject({ page: 1001, limit: 100 });
      expect(cappedLimit.status).toBe(200);
      expect(cappedLimit.body.pagination.limit).toBe(100);
    });

    it('uses stable _id tie-breakers across pages for each supported sort', async () => {
      const createdAt = new Date('2035-01-01T00:00:00.000Z');
      const documents = Array.from({ length: 3 }, (_, index) => ({
        _id: new mongoose.Types.ObjectId(),
        issueId: `DEV-${9001 + index}`,
        title: 'stable-pagination issue',
        description: 'Issue inserted for deterministic pagination testing.',
        category: 'Bug',
        priority: 'High',
        status: 'Open',
        reporter: 'Test Reporter',
        assignee: 'Unassigned',
        createdAt,
        updatedAt: createdAt,
      }));
      await Issue.collection.insertMany(documents);
      const descendingIds = documents.map(({ _id }) => _id.toString()).reverse();
      const ascendingIds = [...descendingIds].reverse();

      for (const [sort, expectedIds] of [
        ['newest', descendingIds],
        ['oldest', ascendingIds],
        ['priority', descendingIds],
      ]) {
        const pages = await Promise.all(
          [1, 2, 3].map((page) =>
            request(app).get(
              `/api/issues?search=stable-pagination&sort=${sort}&page=${page}&limit=1`
            )
          )
        );
        expect(pages.map((response) => response.body.data[0]._id)).toEqual(expectedIds);
      }
    });
  });

  describe('GET /api/issues/:id', () => {
    it('retrieves a specific issue by MongoDB ObjectId and by issueId', async () => {
      const created = await request(app).post('/api/issues').send(validIssuePayload);
      const { _id, issueId } = created.body.data;

      const byMongoId = await request(app).get(`/api/issues/${_id}`);
      expect(byMongoId.status).toBe(200);
      expect(byMongoId.body.data.issueId).toBe(issueId);

      const byCode = await request(app).get(`/api/issues/${issueId}`);
      expect(byCode.status).toBe(200);
      expect(byCode.body.data._id).toBe(_id);
    });

    it('returns 400 for invalid issue ID format and 404 for nonexistent issue ID', async () => {
      const invalidRes = await request(app).get('/api/issues/not-a-valid-id');
      expect(invalidRes.status).toBe(400);

      const fakeObjectId = new mongoose.Types.ObjectId().toString();
      const missingRes = await request(app).get(`/api/issues/${fakeObjectId}`);
      expect(missingRes.status).toBe(404);
    });
  });

  describe('PUT /api/issues/:id & PATCH /api/issues/:id/status', () => {
    it('edits an issue and records activity history for priority and assignee changes', async () => {
      const created = await request(app).post('/api/issues').send(validIssuePayload);
      const { _id } = created.body.data;

      const updateRes = await request(app).put(`/api/issues/${_id}`).send({
        title: 'Login button unresponsive on iOS Safari',
        priority: 'Critical',
        assignee: 'Siddharth Rao',
      });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.priority).toBe('Critical');
      expect(updateRes.body.data.assignee).toBe('Siddharth Rao');

      const activityRes = await request(app).get(`/api/issues/${_id}/activity`);
      expect(activityRes.status).toBe(200);
      const actions = activityRes.body.data.map((a) => a.action);
      expect(actions).toContain('priority_changed');
      expect(actions).toContain('assignee_changed');
      expect(actions).toContain('created');
    });

    it('rejects unexpected update fields with 400', async () => {
      const created = await request(app).post('/api/issues').send(validIssuePayload);
      const { _id } = created.body.data;

      const res = await request(app).put(`/api/issues/${_id}`).send({
        title: 'Valid title update',
        isAdmin: true,
        issueId: 'DEV-999',
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Unexpected field');
    });

    it('updates issue status via PATCH /api/issues/:id/status and logs activity', async () => {
      const created = await request(app).post('/api/issues').send(validIssuePayload);
      const { _id } = created.body.data;

      const patchRes = await request(app)
        .patch(`/api/issues/${_id}/status`)
        .send({ status: 'Resolved', actor: 'Forged Administrator' });

      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.status).toBe('Resolved');

      const activityRes = await request(app).get(`/api/issues/${_id}/activity`);
      expect(activityRes.status).toBe(200);
      const statusEvent = activityRes.body.data.find((a) => a.action === 'status_changed');
      expect(statusEvent).toBeDefined();
      expect(statusEvent.oldValue).toBe('Open');
      expect(statusEvent.newValue).toBe('Resolved');
      expect(statusEvent.actor).toBe('System');
    });

    it('rejects invalid or oversized actor input before changing status', async () => {
      const created = await request(app).post('/api/issues').send(validIssuePayload);
      const { _id } = created.body.data;

      const tooLong = await request(app)
        .patch(`/api/issues/${_id}/status`)
        .send({ status: 'Resolved', actor: 'a'.repeat(81) });
      const nonString = await request(app)
        .patch(`/api/issues/${_id}/status`)
        .send({ status: 'Resolved', actor: { name: 'Forged Admin' } });

      for (const response of [tooLong, nonString]) {
        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
        expect(response.body.errors.map((error) => error.field)).toContain('actor');
      }

      const issue = await Issue.findById(_id);
      expect(issue.status).toBe('Open');
      const activities = await Activity.find({ issue: _id });
      expect(activities).toHaveLength(1);
    });
  });

  describe('DELETE /api/issues/:id', () => {
    it('deletes an issue and its activity history', async () => {
      const created = await request(app).post('/api/issues').send(validIssuePayload);
      const { _id } = created.body.data;

      const delRes = await request(app).delete(`/api/issues/${_id}`);
      expect(delRes.status).toBe(200);
      expect(delRes.body.success).toBe(true);

      const getRes = await request(app).get(`/api/issues/${_id}`);
      expect(getRes.status).toBe(404);

      const remainingActivities = await Activity.find({ issue: _id });
      expect(remainingActivities).toHaveLength(0);
    });

    it('returns 404 for a concurrent request that loses the deletion race', async () => {
      const created = await request(app).post('/api/issues').send(validIssuePayload);
      const { _id } = created.body.data;

      const responses = await Promise.all([
        request(app).delete(`/api/issues/${_id}`),
        request(app).delete(`/api/issues/${_id}`),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([200, 404]);
      expect(await Issue.exists({ _id })).toBeNull();
      expect(await Activity.countDocuments({ issue: _id })).toBe(0);
    });
  });

  describe('GET /api/dashboard/stats', () => {
    it('computes accurate summary counts, distributions, and recent issues from DB', async () => {
      await request(app).post('/api/issues').send(validIssuePayload);
      await request(app).post('/api/issues').send({
        ...validIssuePayload,
        title: 'Critical DB issue',
        priority: 'Critical',
        status: 'In Progress',
      });
      await request(app).post('/api/issues').send({
        ...validIssuePayload,
        title: 'Resolved low issue',
        priority: 'Low',
        status: 'Resolved',
      });
      await Issue.collection.insertOne({
        _id: new mongoose.Types.ObjectId(),
        issueId: 'DEV-9000',
        title: 'Legacy issue',
        description: 'A record with a status no longer used by the application.',
        category: 'Bug',
        priority: 'Medium',
        status: 'Archived',
        reporter: 'Legacy Reporter',
        assignee: 'Unassigned',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await request(app).get('/api/dashboard/stats');
      expect(res.status).toBe(200);
      expect(res.body.data.summary).toEqual({
        totalIssues: 4,
        openIssues: 1,
        inProgressIssues: 1,
        resolvedIssues: 1,
        criticalIssues: 1,
      });
      expect(res.body.data.recentIssues).toHaveLength(4);
      expect(res.body.data.byStatus).toHaveLength(3);
      expect(res.body.data.byPriority).toHaveLength(4);
    });
  });

  it('does not echo query parameters in route not-found responses', async () => {
    const res = await request(app).get('/api/no-such-route?token=do-not-echo');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('/api/no-such-route');
    expect(res.body.message).not.toContain('do-not-echo');
  });
});
