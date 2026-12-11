import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Edit3, History, Trash2, User } from 'lucide-react';
import {
  deleteIssue,
  fetchIssueActivity,
  fetchIssueById,
  updateIssue,
  updateIssueStatus,
} from '../services/issueService';
import { ISSUE_STATUSES } from '../utils/constants';
import { CategoryBadge, PriorityBadge, StatusBadge } from '../components/Badge';
import { IssueForm } from '../components/IssueForm';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ErrorState } from '../components/ErrorState';
import { useToast } from '../context/toastContextValue';
import { formatDateTime, formatRelativeTime } from '../utils/formatters';

export function IssueDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [issue, setIssue] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [issueData, activityData] = await Promise.all([
        fetchIssueById(id),
        fetchIssueActivity(id),
      ]);
      setIssue(issueData);
      setActivities(activityData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleUpdate = async (payload) => {
    setSaving(true);
    try {
      const updated = await updateIssue(issue._id, payload);
      setIssue(updated);
      const freshActivities = await fetchIssueActivity(issue._id);
      setActivities(freshActivities);
      setIsEditing(false);
      addToast(`Issue ${updated.issueId} updated`);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!issue || issue.status === newStatus) return;
    setStatusUpdating(true);
    try {
      const updated = await updateIssueStatus(issue._id, newStatus);
      setIssue(updated);
      const freshActivities = await fetchIssueActivity(issue._id);
      setActivities(freshActivities);
      addToast(`Status updated to ${newStatus}`);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteIssue(issue._id);
      addToast(`Issue ${issue.issueId} deleted`);
      navigate('/issues');
    } catch (err) {
      addToast(err.message, 'error');
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="h-6 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link
          to="/issues"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to All Issues
        </Link>
        <ErrorState title="Unable to load issue" message={error} onRetry={loadData} />
      </div>
    );
  }

  if (!issue) return null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          to="/issues"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to All Issues
        </Link>

        {!isEditing ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Edit3 className="h-4 w-4" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/40"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          </div>
        ) : null}
      </div>

      {isEditing ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h1 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
            Edit {issue.issueId}
          </h1>
          <IssueForm
            initialValues={issue}
            onSubmit={handleUpdate}
            submitLabel="Save Changes"
            isSubmitting={saving}
            onCancel={() => setIsEditing(false)}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Main Issue Content */}
          <div className="space-y-6 lg:col-span-2">
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  {issue.issueId}
                </span>
                <CategoryBadge category={issue.category} />
                <PriorityBadge priority={issue.priority} />
                <StatusBadge status={issue.status} />
              </div>

              <h1 className="mt-3 text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                {issue.title}
              </h1>

              <div className="mt-5 border-t border-slate-100 pt-5 dark:border-slate-800">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Description
                </h2>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {issue.description}
                </p>
              </div>
            </div>

            {/* Activity History */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Activity History
                </h2>
              </div>

              {activities.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                  No activity recorded yet.
                </p>
              ) : (
                <ol className="mt-4 space-y-4 border-l border-slate-200 pl-4 dark:border-slate-800">
                  {activities.map((item) => (
                    <li key={item._id} className="relative">
                      <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-indigo-500 dark:border-slate-900" />
                      <p className="text-sm text-slate-800 dark:text-slate-200">
                        {item.description}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {formatDateTime(item.createdAt)} ({formatRelativeTime(item.createdAt)})
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>

          {/* Metadata Sidebar */}
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Details
              </h2>

              <dl className="mt-4 space-y-4 text-sm">
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Status</dt>
                  <dd className="mt-1">
                    <select
                      aria-label="Update issue status"
                      value={issue.status}
                      disabled={statusUpdating}
                      onChange={(e) => handleStatusChange(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      {ISSUE_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Assignee</dt>
                  <dd className="mt-1 flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    {issue.assignee || 'Unassigned'}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Reporter</dt>
                  <dd className="mt-1 flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    {issue.reporter}
                  </dd>
                </div>

                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Created</dt>
                  <dd className="mt-1 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    {formatDateTime(issue.createdAt)}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Last Updated</dt>
                  <dd className="mt-1 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    {formatDateTime(issue.updatedAt)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        title={`Delete ${issue.issueId}?`}
        message="This will permanently remove the issue and all associated activity history."
        isLoading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
