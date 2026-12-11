import { useState } from 'react';
import { ISSUE_CATEGORIES, ISSUE_PRIORITIES, ISSUE_STATUSES } from '../utils/constants';

export function IssueForm({
  initialValues = {},
  onSubmit,
  submitLabel = 'Create Issue',
  isSubmitting = false,
  onCancel,
}) {
  const [form, setForm] = useState({
    title: initialValues.title || '',
    description: initialValues.description || '',
    category: initialValues.category || 'Bug',
    priority: initialValues.priority || 'Medium',
    status: initialValues.status || 'Open',
    reporter: initialValues.reporter || '',
    assignee: initialValues.assignee === 'Unassigned' ? '' : initialValues.assignee || '',
  });

  const [errors, setErrors] = useState({});

  const validate = () => {
    const nextErrors = {};
    const title = form.title.trim();
    const description = form.description.trim();
    const reporter = form.reporter.trim();

    if (!title) {
      nextErrors.title = 'Title is required';
    } else if (title.length < 3) {
      nextErrors.title = 'Title must be at least 3 characters';
    } else if (title.length > 150) {
      nextErrors.title = 'Title must be at most 150 characters';
    }

    if (!description) {
      nextErrors.description = 'Description is required';
    } else if (description.length < 5) {
      nextErrors.description = 'Description must be at least 5 characters';
    }

    if (!reporter) {
      nextErrors.reporter = 'Reporter name is required';
    } else if (reporter.length < 2) {
      nextErrors.reporter = 'Reporter name must be at least 2 characters';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    onSubmit({
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      priority: form.priority,
      status: form.status,
      reporter: form.reporter.trim(),
      assignee: form.assignee.trim() || 'Unassigned',
    });
  };

  const inputBase =
    'mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 transition-colors focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder-slate-500';

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div>
        <label
          htmlFor="issue-title"
          className="block text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          Title <span className="text-rose-500">*</span>
        </label>
        <input
          id="issue-title"
          name="title"
          type="text"
          value={form.title}
          onChange={handleChange}
          placeholder="e.g., OAuth callback fails on encoded redirect URLs"
          className={inputBase}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? 'issue-title-error' : undefined}
        />
        {errors.title ? (
          <p id="issue-title-error" className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
            {errors.title}
          </p>
        ) : null}
      </div>

      <div>
        <label
          htmlFor="issue-description"
          className="block text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          Description <span className="text-rose-500">*</span>
        </label>
        <textarea
          id="issue-description"
          name="description"
          rows={5}
          value={form.description}
          onChange={handleChange}
          placeholder="Describe the steps to reproduce, expected behavior, and observed impact..."
          className={inputBase}
          aria-invalid={Boolean(errors.description)}
          aria-describedby={errors.description ? 'issue-description-error' : undefined}
        />
        {errors.description ? (
          <p
            id="issue-description-error"
            className="mt-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            {errors.description}
          </p>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor="issue-category"
            className="block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Category
          </label>
          <select
            id="issue-category"
            name="category"
            value={form.category}
            onChange={handleChange}
            className={inputBase}
          >
            {ISSUE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="issue-priority"
            className="block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Priority
          </label>
          <select
            id="issue-priority"
            name="priority"
            value={form.priority}
            onChange={handleChange}
            className={inputBase}
          >
            {ISSUE_PRIORITIES.map((prio) => (
              <option key={prio} value={prio}>
                {prio}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="issue-status"
            className="block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Status
          </label>
          <select
            id="issue-status"
            name="status"
            value={form.status}
            onChange={handleChange}
            className={inputBase}
          >
            {ISSUE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="issue-reporter"
            className="block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Reporter Name <span className="text-rose-500">*</span>
          </label>
          <input
            id="issue-reporter"
            name="reporter"
            type="text"
            value={form.reporter}
            onChange={handleChange}
            placeholder="e.g., Priya Sharma"
            className={inputBase}
            aria-invalid={Boolean(errors.reporter)}
            aria-describedby={errors.reporter ? 'issue-reporter-error' : undefined}
          />
          {errors.reporter ? (
            <p
              id="issue-reporter-error"
              className="mt-1.5 text-xs text-rose-600 dark:text-rose-400"
            >
              {errors.reporter}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="issue-assignee"
            className="block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Assignee
          </label>
          <input
            id="issue-assignee"
            name="assignee"
            type="text"
            value={form.assignee}
            onChange={handleChange}
            placeholder="Leave blank for Unassigned"
            className={inputBase}
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
        ) : null}
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
        >
          {isSubmitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
