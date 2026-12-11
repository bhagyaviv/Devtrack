import mongoose from 'mongoose';
import Issue, {
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
} from '../models/Issue.js';
import Activity from '../models/Activity.js';
import { getNextIssueId } from '../models/Counter.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import {
  validateCreateIssue,
  validateStatusUpdate,
  validateUpdateIssue,
} from '../validators/issueValidator.js';

const ISSUE_CODE_REGEX = /^DEV-\d+$/i;
const MAX_SKIP = 100_000;
const ISSUE_LIST_QUERY_FIELDS = new Set([
  'search',
  'status',
  'priority',
  'category',
  'sort',
  'page',
  'limit',
]);

function validateIssueListQuery(query) {
  const errors = [];
  for (const [field, value] of Object.entries(query)) {
    if (!ISSUE_LIST_QUERY_FIELDS.has(field)) {
      errors.push({ field, message: `Unknown query parameter: ${field}` });
    } else if (typeof value !== 'string') {
      errors.push({ field, message: `${field} must be a single value` });
    }
  }
  if (errors.length > 0) {
    throw new AppError('Invalid query parameters', 400, errors);
  }
}

function parsePositiveSafeInteger(value, field) {
  if (!/^\d+$/.test(value)) {
    throw new AppError('Invalid query parameters', 400, [
      { field, message: `${field} must be a positive safe integer` },
    ]);
  }

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new AppError('Invalid query parameters', 400, [
      { field, message: `${field} must be a positive safe integer` },
    ]);
  }
  return parsed;
}

/**
 * Resolves an issue by either MongoDB ObjectId or human-readable issueId (e.g. DEV-101).
 * Throws 400 for malformed IDs and 404 when no matching issue exists.
 */
async function findIssueOrFail(id) {
  const isObjectId = mongoose.Types.ObjectId.isValid(id);
  const isIssueCode = ISSUE_CODE_REGEX.test(id);

  if (!isObjectId && !isIssueCode) {
    throw new AppError(`Invalid issue ID format: ${id}`, 400);
  }

  const query = isObjectId ? { _id: id } : { issueId: id.toUpperCase() };
  const issue = await Issue.findOne(query);

  if (!issue) {
    throw new AppError('Issue not found', 404);
  }

  return issue;
}

/**
 * GET /api/issues
 * Supports search, status, priority, category, sort (newest|oldest|priority), page, limit.
 */
export async function getIssues(req, res, next) {
  try {
    validateIssueListQuery(req.query);
    const {
      search = '',
      status = '',
      priority = '',
      category = '',
      sort = 'newest',
      page = '1',
      limit = '50',
    } = req.query;

    const filter = {};

    if (status && status !== 'All' && !ISSUE_STATUSES.includes(status)) {
      throw new AppError('Invalid query parameters', 400, [
        { field: 'status', message: `status must be one of: ${ISSUE_STATUSES.join(', ')}` },
      ]);
    }
    if (priority && priority !== 'All' && !ISSUE_PRIORITIES.includes(priority)) {
      throw new AppError('Invalid query parameters', 400, [
        {
          field: 'priority',
          message: `priority must be one of: ${ISSUE_PRIORITIES.join(', ')}`,
        },
      ]);
    }
    if (category && category !== 'All' && !ISSUE_CATEGORIES.includes(category)) {
      throw new AppError('Invalid query parameters', 400, [
        {
          field: 'category',
          message: `category must be one of: ${ISSUE_CATEGORIES.join(', ')}`,
        },
      ]);
    }
    if (status && status !== 'All') {
      filter.status = status;
    }
    if (priority && priority !== 'All') {
      filter.priority = priority;
    }
    if (category && category !== 'All') {
      filter.category = category;
    }

    const trimmedSearch = typeof search === 'string' ? search.trim() : '';
    if (trimmedSearch) {
      const safeRegex = new RegExp(escapeRegex(trimmedSearch), 'i');
      filter.$or = [
        { title: safeRegex },
        { description: safeRegex },
        { issueId: safeRegex },
        { assignee: safeRegex },
        { reporter: safeRegex },
      ];
    }

    if (!['newest', 'oldest', 'priority'].includes(sort)) {
      throw new AppError('Invalid query parameters', 400, [
        { field: 'sort', message: 'sort must be one of: newest, oldest, priority' },
      ]);
    }

    const pageNum = page === undefined ? 1 : parsePositiveSafeInteger(page, 'page');
    const requestedLimit = limit === undefined ? 50 : parsePositiveSafeInteger(limit, 'limit');
    const limitNum = Math.min(100, requestedLimit);
    const skip = (pageNum - 1) * limitNum;
    if (!Number.isSafeInteger(skip) || skip > MAX_SKIP) {
      throw new AppError('Invalid query parameters', 400, [
        { field: 'page', message: `page and limit cannot exceed an offset of ${MAX_SKIP}` },
      ]);
    }

    let issues;
    let total;

    if (sort === 'priority') {
      const [result] = await Issue.aggregate([
        { $match: filter },
        {
          $addFields: {
            priorityRank: {
              $switch: {
                branches: [
                  { case: { $eq: ['$priority', 'Critical'] }, then: 4 },
                  { case: { $eq: ['$priority', 'High'] }, then: 3 },
                  { case: { $eq: ['$priority', 'Medium'] }, then: 2 },
                  { case: { $eq: ['$priority', 'Low'] }, then: 1 },
                ],
                default: 0,
              },
            },
          },
        },
        { $sort: { priorityRank: -1, createdAt: -1, _id: -1 } },
        {
          $facet: {
            metadata: [{ $count: 'total' }],
            data: [{ $skip: skip }, { $limit: limitNum }, { $project: { priorityRank: 0 } }],
          },
        },
      ]);

      issues = result?.data || [];
      total = result?.metadata?.[0]?.total || 0;
    } else {
      const sortOption =
        sort === 'oldest' ? { createdAt: 1, _id: 1 } : { createdAt: -1, _id: -1 };
      [issues, total] = await Promise.all([
        Issue.find(filter).sort(sortOption).skip(skip).limit(limitNum).lean(),
        Issue.countDocuments(filter),
      ]);
    }

    res.status(200).json({
      success: true,
      data: issues,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/issues/:id
 */
export async function getIssueById(req, res, next) {
  try {
    const issue = await findIssueOrFail(req.params.id);
    res.status(200).json({
      success: true,
      data: issue,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/issues
 */
export async function createIssue(req, res, next) {
  try {
    const payload = validateCreateIssue(req.body);
    const issueId = await getNextIssueId();

    const issue = await Issue.create({
      ...payload,
      issueId,
    });

    await Activity.create({
      issue: issue._id,
      issueId: issue.issueId,
      action: 'created',
      actor: payload.reporter,
      description: `Issue ${issue.issueId} created by ${payload.reporter}`,
    });

    res.status(201).json({
      success: true,
      message: 'Issue created successfully',
      data: issue,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/issues/:id
 */
export async function updateIssue(req, res, next) {
  try {
    const issue = await findIssueOrFail(req.params.id);
    const updates = validateUpdateIssue(req.body);

    const activityEntries = [];

    if ('status' in updates && updates.status !== issue.status) {
      activityEntries.push({
        issue: issue._id,
        issueId: issue.issueId,
        action: 'status_changed',
        field: 'status',
        oldValue: issue.status,
        newValue: updates.status,
        actor: 'System',
        description: `Status changed from ${issue.status} to ${updates.status}`,
      });
    }

    if ('priority' in updates && updates.priority !== issue.priority) {
      activityEntries.push({
        issue: issue._id,
        issueId: issue.issueId,
        action: 'priority_changed',
        field: 'priority',
        oldValue: issue.priority,
        newValue: updates.priority,
        actor: 'System',
        description: `Priority changed from ${issue.priority} to ${updates.priority}`,
      });
    }

    if ('assignee' in updates && updates.assignee !== issue.assignee) {
      activityEntries.push({
        issue: issue._id,
        issueId: issue.issueId,
        action: 'assignee_changed',
        field: 'assignee',
        oldValue: issue.assignee || 'Unassigned',
        newValue: updates.assignee || 'Unassigned',
        actor: 'System',
        description: `Assignee changed from ${issue.assignee || 'Unassigned'} to ${
          updates.assignee || 'Unassigned'
        }`,
      });
    }

    const otherFieldChanged =
      ('title' in updates && updates.title !== issue.title) ||
      ('description' in updates && updates.description !== issue.description) ||
      ('category' in updates && updates.category !== issue.category) ||
      ('reporter' in updates && updates.reporter !== issue.reporter);

    if (activityEntries.length === 0 && otherFieldChanged) {
      activityEntries.push({
        issue: issue._id,
        issueId: issue.issueId,
        action: 'updated',
        actor: 'System',
        description: `Issue ${issue.issueId} details updated`,
      });
    }

    Object.assign(issue, updates);
    await issue.save();

    if (activityEntries.length > 0) {
      await Activity.insertMany(activityEntries);
    }

    res.status(200).json({
      success: true,
      message: 'Issue updated successfully',
      data: issue,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/issues/:id/status
 */
export async function updateIssueStatus(req, res, next) {
  try {
    const issue = await findIssueOrFail(req.params.id);
    const { status } = validateStatusUpdate(req.body);

    const previousStatus = issue.status;
    if (previousStatus !== status) {
      issue.status = status;
      await issue.save();

      await Activity.create({
        issue: issue._id,
        issueId: issue.issueId,
        action: 'status_changed',
        field: 'status',
        oldValue: previousStatus,
        newValue: status,
        actor: 'System',
        description: `Status changed from ${previousStatus} to ${status}`,
      });
    }

    res.status(200).json({
      success: true,
      message: 'Issue status updated successfully',
      data: issue,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/issues/:id
 */
export async function deleteIssue(req, res, next) {
  try {
    const issue = await findIssueOrFail(req.params.id);

    const deletion = await Issue.deleteOne({ _id: issue._id });
    if (deletion.deletedCount === 0) {
      throw new AppError('Issue not found', 404);
    }
    await Activity.deleteMany({ issue: issue._id });

    res.status(200).json({
      success: true,
      message: `Issue ${issue.issueId} deleted successfully`,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/issues/:id/activity
 */
export async function getIssueActivity(req, res, next) {
  try {
    const issue = await findIssueOrFail(req.params.id);
    const activities = await Activity.find({ issue: issue._id })
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: activities,
    });
  } catch (error) {
    next(error);
  }
}
