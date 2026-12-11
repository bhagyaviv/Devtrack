import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import Issue from '../models/Issue.js';
import Activity from '../models/Activity.js';
import { getNextIssueId } from '../models/Counter.js';

const SAMPLE_ISSUES = [
  {
    title: 'OAuth callback fails with 500 when state parameter contains URL-encoded characters',
    description:
      'Users signing in via GitHub OAuth receive an HTTP 500 error when the redirect URL includes encoded query parameters. Observed in production logs after the v2.4.1 gateway update.',
    category: 'Bug',
    priority: 'Critical',
    status: 'Open',
    reporter: 'Aarav Mehta',
    assignee: 'Priya Sharma',
  },
  {
    title: 'Add keyboard shortcuts for quick issue status transitions',
    description:
      'Allow developers to press S on an issue detail view to cycle status between Open, In Progress, and Resolved without reaching for the mouse.',
    category: 'Feature Request',
    priority: 'Medium',
    status: 'In Progress',
    reporter: 'Neha Kulkarni',
    assignee: 'Rohan Verma',
  },
  {
    title: 'Database connection pool exhaustion under concurrent webhook bursts',
    description:
      'Under sustained >150 req/s webhook traffic, Mongoose connection pool waits exceed 10 seconds and trigger timeout errors. Need to tune maxPoolSize and add connection metrics.',
    category: 'Bug',
    priority: 'Critical',
    status: 'In Progress',
    reporter: 'Siddharth Rao',
    assignee: 'Aarav Mehta',
  },
  {
    title: 'Optimize dashboard aggregation query with compound index',
    description:
      'Dashboard load time increases linearly beyond 20k issues. Adding a compound index on status and priority reduces aggregation latency from 180ms to under 15ms.',
    category: 'Improvement',
    priority: 'High',
    status: 'Resolved',
    reporter: 'Priya Sharma',
    assignee: 'Siddharth Rao',
  },
  {
    title: 'Export filtered issue list to CSV',
    description:
      'Engineering leads need a one-click CSV export of the currently filtered issue table for weekly triage meetings.',
    category: 'Feature Request',
    priority: 'Low',
    status: 'Open',
    reporter: 'Kavya Nair',
    assignee: 'Unassigned',
  },
  {
    title: 'Dark mode contrast ratio below WCAG AA on secondary badge text',
    description:
      'The muted slate text on Low priority badges in dark mode has a 3.4:1 contrast ratio. Adjust text shade to slate-300 for >= 4.5:1 compliance.',
    category: 'Improvement',
    priority: 'Medium',
    status: 'Resolved',
    reporter: 'Rohan Verma',
    assignee: 'Neha Kulkarni',
  },
  {
    title: 'Configure automated weekly dependency audit in CI pipeline',
    description:
      'Add a GitHub Actions workflow running npm audit --audit-level=high every Monday morning and opening a summary report.',
    category: 'Task',
    priority: 'Low',
    status: 'Resolved',
    reporter: 'Vikram Joshi',
    assignee: 'Vikram Joshi',
  },
  {
    title: 'Pagination resets to page 1 when updating issue status inline',
    description:
      'When viewing page 2 of All Issues and changing an issue status via the inline dropdown, the table refetches and resets the page state back to 1.',
    category: 'Bug',
    priority: 'High',
    status: 'Open',
    reporter: 'Ananya Iyer',
    assignee: 'Rohan Verma',
  },
  {
    title: 'Support filtering issues by assignee in REST API',
    description:
      'Extend GET /api/issues to accept an optional assignee query parameter so team members can view their personal queue.',
    category: 'Feature Request',
    priority: 'Medium',
    status: 'Open',
    reporter: 'Devika Menon',
    assignee: 'Priya Sharma',
  },
  {
    title: 'Memory leak in chart resize observer on rapid route navigation',
    description:
      'Navigating rapidly between Overview and All Issues leaves detached ResizeObserver callbacks in Recharts ResponsiveContainer.',
    category: 'Bug',
    priority: 'High',
    status: 'In Progress',
    reporter: 'Siddharth Rao',
    assignee: 'Neha Kulkarni',
  },
  {
    title: 'Document local MongoDB Atlas setup steps for new interns',
    description:
      'Update onboarding documentation with IP allowlist and SRV connection string troubleshooting tips.',
    category: 'Task',
    priority: 'Low',
    status: 'Open',
    reporter: 'Kavya Nair',
    assignee: 'Ananya Iyer',
  },
  {
    title: 'Rate limiter returns HTML instead of JSON on 429 responses',
    description:
      'Ensure express-rate-limit returns a consistent JSON payload matching the API error format when clients exceed 300 requests per 15 minutes.',
    category: 'Bug',
    priority: 'High',
    status: 'Resolved',
    reporter: 'Aarav Mehta',
    assignee: 'Aarav Mehta',
  },
  {
    title: 'Add empty state illustration and quick reset button for filtered views',
    description:
      'When search and filter combinations return zero results, show a clear empty state with a single-click Clear all filters action.',
    category: 'Improvement',
    priority: 'Medium',
    status: 'Resolved',
    reporter: 'Neha Kulkarni',
    assignee: 'Rohan Verma',
  },
  {
    title: 'API returns 500 instead of 400 when malformed JSON body is sent',
    description:
      'SyntaxError thrown by express.json() should be caught in centralized error middleware and return HTTP 400 with a clear error message.',
    category: 'Bug',
    priority: 'Critical',
    status: 'Open',
    reporter: 'Vikram Joshi',
    assignee: 'Siddharth Rao',
  },
];

async function seedDatabase() {
  try {
    await connectDB();

    const existingCount = await Issue.countDocuments();
    if (existingCount > 0) {
      console.log(
        `Database already contains ${existingCount} issue(s). Seed skipped to avoid overwriting existing data.`
      );
      return;
    }

    for (const item of SAMPLE_ISSUES) {
      const issueId = await getNextIssueId();
      const created = await Issue.create({
        ...item,
        issueId,
      });

      await Activity.create({
        issue: created._id,
        issueId: created.issueId,
        action: 'created',
        actor: item.reporter,
        description: `Issue ${created.issueId} created by ${item.reporter}`,
      });

      if (item.status !== 'Open') {
        await Activity.create({
          issue: created._id,
          issueId: created.issueId,
          action: 'status_changed',
          field: 'status',
          oldValue: 'Open',
          newValue: item.status,
          actor: item.assignee !== 'Unassigned' ? item.assignee : 'System',
          description: `Status changed from Open to ${item.status}`,
        });
      }
    }

    console.log(`Successfully seeded ${SAMPLE_ISSUES.length} sample issues.`);
  } catch (error) {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedDatabase();
