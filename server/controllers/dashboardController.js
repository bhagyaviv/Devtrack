import Issue, { ISSUE_PRIORITIES, ISSUE_STATUSES } from '../models/Issue.js';

/**
 * GET /api/dashboard/stats
 * Aggregates live issue counts, status/priority distributions, and recent issues.
 */
export async function getDashboardStats(_req, res, next) {
  try {
    const [statusAgg, priorityAgg, recentIssues] = await Promise.all([
      Issue.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Issue.aggregate([{ $group: { _id: '$priority', count: { $sum: 1 } } }]),
      Issue.find().sort({ createdAt: -1 }).limit(5).lean(),
    ]);

    const statusMap = Object.fromEntries(statusAgg.map((item) => [item._id, item.count]));
    const priorityMap = Object.fromEntries(priorityAgg.map((item) => [item._id, item.count]));

    const openIssues = statusMap['Open'] || 0;
    const inProgressIssues = statusMap['In Progress'] || 0;
    const resolvedIssues = statusMap['Resolved'] || 0;
    const totalIssues = openIssues + inProgressIssues + resolvedIssues;
    const criticalIssues = priorityMap['Critical'] || 0;

    const byStatus = ISSUE_STATUSES.map((status) => ({
      name: status,
      value: statusMap[status] || 0,
    }));

    const byPriority = ISSUE_PRIORITIES.map((priority) => ({
      name: priority,
      count: priorityMap[priority] || 0,
    }));

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalIssues,
          openIssues,
          inProgressIssues,
          resolvedIssues,
          criticalIssues,
        },
        byStatus,
        byPriority,
        recentIssues,
      },
    });
  } catch (error) {
    next(error);
  }
}
