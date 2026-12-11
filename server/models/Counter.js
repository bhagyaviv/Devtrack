import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({
  _id: {
    type: String,
    required: true,
  },
  seq: {
    type: Number,
    required: true,
    default: 0,
    min: [0, 'Counter sequence must be nonnegative'],
    validate: {
      validator: Number.isInteger,
      message: 'Counter sequence must be an integer',
    },
  },
});

const Counter = mongoose.model('Counter', counterSchema);

/**
 * Atomically increments and returns the next human-readable issue ID (e.g. DEV-101).
 * Safe under concurrent issue creation requests because findOneAndUpdate with $inc
 * is atomic in MongoDB.
 */
export async function getNextIssueId() {
  const counter = await Counter.findByIdAndUpdate(
    'issueId',
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  return `DEV-${100 + counter.seq}`;
}

export default Counter;
