import mongoose from 'mongoose';

export const ISSUE_CATEGORIES = ['Bug', 'Feature Request', 'Improvement', 'Task'];
export const ISSUE_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
export const ISSUE_STATUSES = ['Open', 'In Progress', 'Resolved'];

const issueSchema = new mongoose.Schema(
  {
    issueId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      match: [/^DEV-\d+$/, 'Issue ID must use the DEV-<number> format'],
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [150, 'Title must be at most 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [5, 'Description must be at least 5 characters'],
      maxlength: [5000, 'Description must be at most 5000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: ISSUE_CATEGORIES,
        message: `Category must be one of: ${ISSUE_CATEGORIES.join(', ')}`,
      },
      default: 'Bug',
    },
    priority: {
      type: String,
      required: [true, 'Priority is required'],
      enum: {
        values: ISSUE_PRIORITIES,
        message: `Priority must be one of: ${ISSUE_PRIORITIES.join(', ')}`,
      },
      default: 'Medium',
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: {
        values: ISSUE_STATUSES,
        message: `Status must be one of: ${ISSUE_STATUSES.join(', ')}`,
      },
      default: 'Open',
    },
    reporter: {
      type: String,
      required: [true, 'Reporter name is required'],
      trim: true,
      minlength: [2, 'Reporter name must be at least 2 characters'],
      maxlength: [80, 'Reporter name must be at most 80 characters'],
    },
    assignee: {
      type: String,
      trim: true,
      maxlength: [80, 'Assignee name must be at most 80 characters'],
      default: 'Unassigned',
    },
  },
  {
    timestamps: true,
  }
);

issueSchema.index({ status: 1, priority: 1, category: 1 });
issueSchema.index({ createdAt: -1 });
issueSchema.index({ title: 'text', description: 'text', issueId: 'text' });

const Issue = mongoose.model('Issue', issueSchema);

export default Issue;
