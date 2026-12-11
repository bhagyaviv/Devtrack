import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Trash2, Eye, RotateCcw } from 'lucide-react';
import {
  deleteIssue,
  fetchIssues,
  updateIssueStatus,
} from '../services/issueService';
import {
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  SORT_OPTIONS,
} from '../utils/constants';
import { CategoryBadge, PriorityBadge } from '../components/Badge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { TableSkeleton } from '../components/Skeleton';
import { useDebounce } from '../hooks/useDebounce';
import { useToast } from '../context/toastContextValue';
import { formatRelativeTime } from '../utils/formatters';

export function IssuesPage() {
  const { addToast } = useToast();

  const [issues, setIssues] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 250);
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);

  const [updatingId, setUpdatingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    Boolean(statusFilter) ||
    Boolean(priorityFilter) ||
    Boolean(categoryFilter) ||
    sortBy !== 'newest';

  const loadIssues = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchIssues({
        search: debouncedSearch,
        status: statusFilter,
        priority: priorityFilter,
        category: categoryFilter,
        sort: sortBy,
        page,
        limit: 20,
      });
      setIssues(res.data || []);
      setPagination(res.pagination || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, priorityFilter, categoryFilter, sortBy, page]);

  useEffect(() => {
    loadIssues();
  }, [loadIssues]);

  const handleClearFilters = () => {
    setSearchInput('');
    setStatusFilter('');
    setPriorityFilter('');
    setCategoryFilter('');
    setSortBy('newest');
    setPage(1);
  };

  const handleInlineStatusChange = async (issue, newStatus) => {
    if (issue.status === newStatus) return;
    setUpdatingId(issue._id);
    try {
      const updated = await updateIssueStatus(issue._id, newStatus);
      setIssues((prev) => prev.map((item) => (item._id === issue._id ? updated : item)));
      addToast(`${issue.issueId} marked as ${newStatus}`);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteIssue(deleteTarget._id);
      addToast(`Issue ${deleteTarget.issueId} deleted`);
      setDeleteTarget(null);
      loadIssues();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const selectClass =
    'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            All Issues
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Search, filter, prioritize, and update issue statuses across your team.
          </p>
        </div>
        <Link
          to="/issues/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          New Issue
        </Link>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Search by issue ID, title, or description..."
              aria-label="Search issues"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="">All Statuses</option>
              {ISSUE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="">All Priorities</option>
              {ISSUE_PRIORITIES.map((prio) => (
                <option key={prio} value={prio}>
                  {prio}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className={selectClass}
            >
              <option value="">All Categories</option>
              {ISSUE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort issues"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className={selectClass}
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <TableSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadIssues} />
      ) : issues.length === 0 ? (
        <EmptyState
          title={hasActiveFilters ? 'No matching issues' : 'No issues yet'}
          description={
            hasActiveFilters
              ? 'No issues matched your current search or filter criteria.'
              : 'Get started by creating your first bug report or task.'
          }
          action={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4" />
                Clear all filters
              </button>
            ) : (
              <Link
                to="/issues/new"
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Create Issue
              </Link>
            )
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 md:block">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-950/50">
                  <tr>
                    <th className="px-3 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Issue
                    </th>
                    <th className="px-3 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Category
                    </th>
                    <th className="px-3 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Priority
                    </th>
                    <th className="px-3 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Status
                    </th>
                    <th className="px-3 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Assignee
                    </th>
                    <th className="px-3 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Updated
                    </th>
                    <th className="px-3 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {issues.map((issue) => (
                    <tr
                      key={issue._id}
                      className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                    >
                      <td className="max-w-[220px] px-3 py-3.5 xl:max-w-xs">
                        <Link
                          to={`/issues/${issue._id}`}
                          className="group block focus:outline-none"
                        >
                          <div className="flex items-center gap-2">
                            <span className="shrink-0 whitespace-nowrap font-mono text-xs font-medium text-slate-500 dark:text-slate-400">
                              {issue.issueId}
                            </span>
                            <span className="truncate text-sm font-medium text-slate-900 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
                              {issue.title}
                            </span>
                          </div>
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5">
                        <CategoryBadge category={issue.category} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5">
                        <PriorityBadge priority={issue.priority} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5">
                        <select
                          aria-label={`Change status for ${issue.issueId}`}
                          value={issue.status}
                          disabled={updatingId === issue._id}
                          onChange={(e) => handleInlineStatusChange(issue, e.target.value)}
                          className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                        >
                          {ISSUE_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-sm text-slate-600 dark:text-slate-300">
                        {issue.assignee || 'Unassigned'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                        {formatRelativeTime(issue.updatedAt)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/issues/${issue._id}`}
                            aria-label={`View ${issue.issueId}`}
                            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(issue)}
                            aria-label={`Delete ${issue.issueId}`}
                            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {issues.map((issue) => (
              <div
                key={issue._id}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/issues/${issue._id}`} className="min-w-0 flex-1">
                    <span className="font-mono text-xs font-medium text-slate-500 dark:text-slate-400">
                      {issue.issueId}
                    </span>
                    <h3 className="mt-0.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                      {issue.title}
                    </h3>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(issue)}
                    aria-label={`Delete ${issue.issueId}`}
                    className="rounded-md p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <CategoryBadge category={issue.category} />
                  <PriorityBadge priority={issue.priority} />
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {issue.assignee || 'Unassigned'} · {formatRelativeTime(issue.updatedAt)}
                  </span>
                  <select
                    aria-label={`Change status for ${issue.issueId}`}
                    value={issue.status}
                    disabled={updatingId === issue._id}
                    onChange={(e) => handleInlineStatusChange(issue, e.target.value)}
                    className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    {ISSUE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between pt-2 text-sm text-slate-600 dark:text-slate-400">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} issues)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.issueId || 'issue'}?`}
        message="This will permanently remove the issue and its activity history. This action cannot be undone."
        isLoading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
