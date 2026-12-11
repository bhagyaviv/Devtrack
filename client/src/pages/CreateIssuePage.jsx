import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { createIssue } from '../services/issueService';
import { IssueForm } from '../components/IssueForm';
import { useToast } from '../context/toastContextValue';

export function CreateIssuePage() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async (payload) => {
    setSubmitting(true);
    try {
      const created = await createIssue(payload);
      addToast(`Issue ${created.issueId} created`);
      navigate(`/issues/${created._id}`);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          to="/issues"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to All Issues
        </Link>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Create New Issue
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Report a bug, request a feature, or log an engineering task.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <IssueForm
          onSubmit={handleCreate}
          submitLabel="Create Issue"
          isSubmitting={submitting}
          onCancel={() => navigate('/issues')}
        />
      </div>
    </div>
  );
}
