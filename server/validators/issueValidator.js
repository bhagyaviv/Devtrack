import {
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
} from '../models/Issue.js';
import { AppError } from '../utils/AppError.js';

const CREATE_ALLOWED_FIELDS = new Set([
  'title',
  'description',
  'category',
  'priority',
  'status',
  'reporter',
  'assignee',
]);

const UPDATE_ALLOWED_FIELDS = new Set([
  'title',
  'description',
  'category',
  'priority',
  'status',
  'reporter',
  'assignee',
]);

function ensurePlainObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError('Request body must be a JSON object', 400);
  }
}

function checkUnexpectedFields(body, allowedSet) {
  const unexpected = Object.keys(body).filter((key) => !allowedSet.has(key));
  if (unexpected.length > 0) {
    throw new AppError(
      `Unexpected field(s): ${unexpected.join(', ')}`,
      400,
      unexpected.map((field) => ({
        field,
        message: `Field '${field}' is not allowed`,
      }))
    );
  }
}

function validateEnumField(value, allowed, fieldName, errors) {
  if (value !== undefined && !allowed.includes(value)) {
    errors.push({
      field: fieldName,
      message: `${fieldName} must be one of: ${allowed.join(', ')}`,
    });
  }
}

function validateStringField(value, fieldName, { required = false, min = 1, max = 5000 }, errors) {
  if (value === undefined || value === null || value === '') {
    if (required) {
      errors.push({ field: fieldName, message: `${fieldName} is required` });
    }
    return undefined;
  }

  if (typeof value !== 'string') {
    errors.push({ field: fieldName, message: `${fieldName} must be a string` });
    return undefined;
  }

  const trimmed = value.trim();
  if (required && trimmed.length === 0) {
    errors.push({ field: fieldName, message: `${fieldName} is required` });
    return undefined;
  }

  if (trimmed.length < min) {
    errors.push({
      field: fieldName,
      message: `${fieldName} must be at least ${min} characters`,
    });
  }
  if (trimmed.length > max) {
    errors.push({
      field: fieldName,
      message: `${fieldName} must be at most ${max} characters`,
    });
  }

  return trimmed;
}

export function validateCreateIssue(body) {
  ensurePlainObject(body);
  checkUnexpectedFields(body, CREATE_ALLOWED_FIELDS);

  const errors = [];

  const title = validateStringField(body.title, 'title', { required: true, min: 3, max: 150 }, errors);
  const description = validateStringField(
    body.description,
    'description',
    { required: true, min: 5, max: 5000 },
    errors
  );
  const reporter = validateStringField(
    body.reporter,
    'reporter',
    { required: true, min: 2, max: 80 },
    errors
  );
  const assignee = validateStringField(
    body.assignee,
    'assignee',
    { required: false, min: 1, max: 80 },
    errors
  );

  validateEnumField(body.category, ISSUE_CATEGORIES, 'category', errors);
  validateEnumField(body.priority, ISSUE_PRIORITIES, 'priority', errors);
  validateEnumField(body.status, ISSUE_STATUSES, 'status', errors);

  if (errors.length > 0) {
    throw new AppError('Validation failed', 400, errors);
  }

  return {
    title,
    description,
    reporter,
    assignee: assignee || 'Unassigned',
    category: body.category || 'Bug',
    priority: body.priority || 'Medium',
    status: body.status || 'Open',
  };
}

export function validateUpdateIssue(body) {
  ensurePlainObject(body);
  checkUnexpectedFields(body, UPDATE_ALLOWED_FIELDS);

  const keys = Object.keys(body);
  if (keys.length === 0) {
    throw new AppError('At least one valid field must be provided for update', 400);
  }

  const errors = [];
  const updates = {};

  if ('title' in body) {
    updates.title = validateStringField(
      body.title,
      'title',
      { required: true, min: 3, max: 150 },
      errors
    );
  }
  if ('description' in body) {
    updates.description = validateStringField(
      body.description,
      'description',
      { required: true, min: 5, max: 5000 },
      errors
    );
  }
  if ('reporter' in body) {
    updates.reporter = validateStringField(
      body.reporter,
      'reporter',
      { required: true, min: 2, max: 80 },
      errors
    );
  }
  if ('assignee' in body) {
    const cleaned = validateStringField(
      body.assignee,
      'assignee',
      { required: false, min: 1, max: 80 },
      errors
    );
    updates.assignee = cleaned || 'Unassigned';
  }
  if ('category' in body) {
    validateEnumField(body.category, ISSUE_CATEGORIES, 'category', errors);
    updates.category = body.category;
  }
  if ('priority' in body) {
    validateEnumField(body.priority, ISSUE_PRIORITIES, 'priority', errors);
    updates.priority = body.priority;
  }
  if ('status' in body) {
    validateEnumField(body.status, ISSUE_STATUSES, 'status', errors);
    updates.status = body.status;
  }

  if (errors.length > 0) {
    throw new AppError('Validation failed', 400, errors);
  }

  return updates;
}

export function validateStatusUpdate(body) {
  ensurePlainObject(body);
  checkUnexpectedFields(body, new Set(['status', 'actor']));

  const errors = [];
  if (!body.status) {
    errors.push({ field: 'status', message: 'status is required' });
  } else {
    validateEnumField(body.status, ISSUE_STATUSES, 'status', errors);
  }

  let actor = 'System';
  if (body.actor !== undefined && body.actor !== null && body.actor !== '') {
    actor = validateStringField(body.actor, 'actor', { min: 1, max: 80 }, errors);
  }

  if (errors.length > 0) {
    throw new AppError('Validation failed', 400, errors);
  }

  return {
    status: body.status,
    actor: actor || 'System',
  };
}
