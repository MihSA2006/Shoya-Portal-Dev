import { ExternalLink, FileText, GitPullRequest, Trash2, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DOCS_ROUTE } from '../../../constants/tasks';
import DetailCard from './DetailCard';

const cls = 'btn btn-outline !h-10 w-full justify-start text-sm font-medium';

const Action = ({ icon: Icon, label, href, to, onClick, danger, disabled }) => {
  const content = (
    <>
      <Icon size={16} />
      {label}
    </>
  );

  const styleCls = `${cls} ${danger ? 'border-[var(--danger)] text-[var(--danger)] hover:bg-[var(--danger)]/10' : ''}`;

  if (onClick) {
    return (
      <button className={styleCls} type="button" onClick={onClick} disabled={disabled}>
        {content}
      </button>
    );
  }
  if (to) return <Link className={styleCls} to={to}>{content}</Link>;
  if (href) return <a className={styleCls} href={href} target="_blank" rel="noreferrer">{content}</a>;
  return <button className={styleCls} type="button" disabled>{content}</button>;
};

const QuickActionsCard = ({ github, task, hasEndpoints, onDelete }) => {
  const repo = task.project?.githubRepo || github?.repo;
  const repoUrl = repo ? `https://github.com/${repo}` : null;
  const branchUrl = repoUrl && task.branch
    ? `${repoUrl}/tree/${task.branch.split('/').map(encodeURIComponent).join('/')}`
    : repoUrl;
  const prNumber = task.prNumber || github?.pr?.number;
  const prUrl = task.prUrl || github?.pr?.url || (prNumber && repoUrl ? `${repoUrl}/pull/${prNumber}` : null);

  return (
    <DetailCard icon={Zap} title="Actions rapides">
      <div className="space-y-2.5">
        <Action
          icon={GitPullRequest}
          label="Voir la pull request"
          href={prUrl}
          disabled={!prUrl}
        />
        <Action
          icon={ExternalLink}
          label="Ouvrir le dépôt GitHub"
          href={branchUrl}
          disabled={!branchUrl}
        />
        <Action
          icon={FileText}
          label="Voir la documentation"
          to={hasEndpoints ? DOCS_ROUTE : null}
          disabled={!hasEndpoints}
        />
        {onDelete && (
          <Action
            icon={Trash2}
            label="Supprimer la tâche"
            onClick={onDelete}
            danger
          />
        )}
      </div>
    </DetailCard>
  );
};

export default QuickActionsCard;
