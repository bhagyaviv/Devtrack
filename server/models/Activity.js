import mongoose from 'mongoose';

export const ACTIVITY_ACTIONS = [
  'created',
  'status_changed',
  'priority_changed',
  'assignee_changed',
  'updated',
];

const activitySchema = new mongoose.Schema(
  {
    issue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Issue',
      required: true,
      index: true,
    },
    issueId: {
      type: String,
      required: true,
      trim: true,
    },
    action: {
      type: String,
      required: true,
      enum: ACTIVITY_ACTIONS,
    },
    field: {
      type: String,
      trim: true,
    },
    oldValue: {
      type: String,
      trim: true,
    },
    newValue: {
      type: String,
      trim: true,
    },
    actor: {
      type: String,
      trim: true,
      default: 'System',
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

activitySchema.index({ issue: 1, createdAt: -1 });

const Activity = mongoose.model('Activity', activitySchema);

export default Activity;
