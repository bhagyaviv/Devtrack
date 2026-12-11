import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  CheckCircle2,
  CircleDot,
  Clock,
  Layers,
  Plus,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { fetchDashboardStats } from '../services/issueService';
import { PriorityBadge, StatusBadge } from '../components/Badge';
import { StatCardsSkeleton } from '../components/Skeleton';
import { ErrorState } from '../components/ErrorState';
import { EmptyState } from '../components/EmptyState';
import { formatRelativeTime } from '../utils/formatters';

const STATUS_COLORS = {
  Open: '#0ea5e9',
  'In Progress': '#f59e0b',
  Resolved: '#10b981',
};

const PRIORITY_COLORS = {
  Low: '#64748b',
  Medium: '#6366f1',
  High: '#f97316',
  Critical: '#f43f5e',
};

export function OverviewPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchDashboardStats();
      setStats(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const summary = stats?.summary || {
    totalIssues: 0,
    openIssues: 0,
    inProgressIssues: 0,
    resolvedIssues: 0,
    criticalIssues: 0,
  };

  const statCards = [
    {
      label: 'Total Issues',
      value: summary.totalIssues,
      icon: Layers,
      accent: 'text-indigo-600 bg-indigo-50 dark:text-indigo-400 dark:bg-indigo-500/10',
    },
    {
      label: 'Open',
      value: summary.openIssues,
      icon: CircleDot,
      accent: 'text-sky-600 bg-sky-50 dark:text-sky-400 dark:bg-sky-500/10',
    },
    {
      label: 'In Progress',
      value: summary.inProgressIssues,
      icon: Clock,
      accent: 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-500/10',
    },
    {
      label: 'Resolved',
      value: summary.resolvedIssues,
      icon: CheckCircle2,
      accent: 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-500/10',
    },
    {
      label: 'Critical Priority',
      value: summary.criticalIssues,
      icon: AlertOctagon,
      accent: 'text-rose-600 bg-rose-50 dark:text-rose-400 dark:bg-rose-500/10',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Workspace Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Real-time issue metrics, status distribution, and recent engineering reports.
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

      {loading ? (
        <StatCardsSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={loadStats} />
      ) : (
        <>
          {/* Summary Metric Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {statCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {card.label}
                    </span>
                    <span className={`rounded-lg p-1.5 ${card.accent}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                    {card.value}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Status Donut Chart */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Issues by Status
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Current workflow breakdown across all tracked issues
              </p>

              {summary.totalIssues === 0 ? (
                <div className="flex h-64 items-center justify-center text-sm text-slate-400">
                  No issue data available yet
                </div>
              ) : (
                <div className="mt-4 flex flex-col items-center sm:flex-row">
                  <div className="h-56 w-full sm:w-2/3">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={stats.byStatus}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={56}
                          outerRadius={84}
                          paddingAngle={3}
                          isAnimationActive={false}
                        >
                          {stats.byStatus.map((entry) => (
                            <Cell
                              key={entry.name}
                              fill={STATUS_COLORS[entry.name] || '#6366f1'}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            borderRadius: '0.5rem',
                            border: '1px solid #334155',
                            backgroundColor: '#0f172a',
                            color: '#f8fafc',
                            fontSize: '12px',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex w-full flex-col gap-2.5 sm:w-1/3">
                    {stats.byStatus.map((item) => (
                      <div key={item.name} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: STATUS_COLORS[item.name] }}
                          />
                          <span className="text-slate-600 dark:text-slate-300">{item.name}</span>
                        </div>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {item.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Priority Bar Chart */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Issues by Priority
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Distribution from Low to Critical severity
              </p>

              {summary.totalIssues === 0 ? (
                <div className="flex h-64 items-center justify-center text-sm text-slate-400">
                  No issue data available yet
                </div>
              ) : (
                <div className="mt-4 h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.byPriority} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 12, fill: '#94a3b8' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 12, fill: '#94a3b8' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '0.5rem',
                          border: '1px solid #334155',
                          backgroundColor: '#0f172a',
                          color: '#f8fafc',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                        {stats.byPriority.map((entry) => (
                          <Cell
                            key={entry.name}
                            fill={PRIORITY_COLORS[entry.name] || '#6366f1'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Recently Reported Issues */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Recently Reported Issues
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Latest submissions across the workspace
                </p>
              </div>
              <Link
                to="/issues"
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {stats.recentIssues.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="No issues reported yet"
                  description="Create your first issue to start tracking bugs, features, and tasks."
                  action={
                    <Link
                      to="/issues/new"
                      className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                    >
                      <Plus className="h-4 w-4" />
                      Create Issue
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {stats.recentIssues.map((issue) => (
                  <Link
                    key={issue._id}
                    to={`/issues/${issue._id}`}
                    className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-xs font-medium text-slate-500 dark:text-slate-400">
                          {issue.issueId}
                        </span>
                        <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {issue.title}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Reported by {issue.reporter} · {formatRelativeTime(issue.createdAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <PriorityBadge priority={issue.priority} />
                      <StatusBadge status={issue.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
