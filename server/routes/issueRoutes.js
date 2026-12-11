import { Router } from 'express';
import {
  createIssue,
  deleteIssue,
  getIssueActivity,
  getIssueById,
  getIssues,
  updateIssue,
  updateIssueStatus,
} from '../controllers/issueController.js';

const router = Router();

router.route('/').get(getIssues).post(createIssue);
router.route('/:id').get(getIssueById).put(updateIssue).delete(deleteIssue);
router.patch('/:id/status', updateIssueStatus);
router.get('/:id/activity', getIssueActivity);

export default router;
