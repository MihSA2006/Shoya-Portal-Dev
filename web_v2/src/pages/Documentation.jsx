import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CARD_TONES } from '../constants/documentation';
import { useProjects } from '../context/ProjectsContext';
import { useEndpoints } from '../context/endpointsContext';
import { summarize } from '../utils/documentation';
import { summarizeEndpoints } from '../utils/endpoints';
import DocsHeader from '../components/documentation/DocsHeader';
import DocProjectCard from '../components/documentation/DocProjectCard';
import RecentlyUpdated from '../components/documentation/RecentlyUpdated';
import RecentlyViewed from '../components/documentation/RecentlyViewed';
import { DocumentationSkeleton } from '../components/ui/LoadingSkeleton';
import useInitialSkeleton from '../hooks/useInitialSkeleton';

const Documentation = () => {
  const loading = useInitialSkeleton();
  const { projects } = useProjects();
  const { getCategories, endpointsList, loading: endpointsLoading } = useEndpoints();
  const [query, setQuery] = useState('');
  const [now] = useState(Date.now);
  const q = query.trim().toLowerCase();

  const projectsWithDocStats = useMemo(
    () => projects.map((project) => {
      const endpoints = summarizeEndpoints(getCategories(project.id));
      const useLiveStats = Boolean(project.createdAt) || (endpoints.hasLiveData && endpoints.total > 0);
      return {
        ...project,
        docs: {
          ...project.docs,
          endpoints: useLiveStats ? endpoints.total : project.docs.endpoints,
          coverage: useLiveStats ? endpoints.coverage : project.docs.coverage,
        },
      };
    }),
    [projects, getCategories]
  );
  const stats = useMemo(() => summarize(projectsWithDocStats), [projectsWithDocStats]);

  const entries = useMemo(
    () => projectsWithDocStats.map((project, i) => ({ project, tone: CARD_TONES[i % CARD_TONES.length] })),
    [projectsWithDocStats]
  );
  const recentlyUpdated = useMemo(
    () => endpointsList
      .filter((endpoint) => endpoint.updatedAt && endpoint.projectId != null)
      .map((endpoint) => ({
        id: endpoint.id,
        method: endpoint.method,
        path: endpoint.path,
        projectId: endpoint.projectId,
        minutes: Math.max(0, Math.floor((now - new Date(endpoint.updatedAt).getTime()) / 60000)),
      }))
      .filter((endpoint) => Number.isFinite(endpoint.minutes))
      .sort((a, b) => a.minutes - b.minutes),
    [endpointsList, now]
  );

  const visibleProjects = entries.filter(({ project: p }) =>
    !q || [p.name, p.prefix, p.repo, p.tagline].some((v) => v.toLowerCase().includes(q))
  );

  if (loading || endpointsLoading) return <DocumentationSkeleton />;

  // Associe chaque événement à son projet (les projets supprimés sont ignorés).
  const resolve = (list) => {
    const byId = new Map(entries.map((e) => [e.project.id, e]));
    return list
      .filter((item) => byId.has(item.projectId))
      .map((item) => ({ ...item, ...byId.get(item.projectId) }))
      .filter((r) => !q || [r.path, r.method, r.project.name].some((v) => v.toLowerCase().includes(q)));
  };

  return (
    <div className="page-content-enter space-y-6">
      <DocsHeader stats={stats} query={query} onQuery={setQuery} />

      {projects.length === 0 ? (
        <p className="border border-dashed border-[var(--border-strong)] py-14 text-center text-sm text-[var(--text-muted)]">
          Aucun projet pour le moment.{' '}
          <Link to="/administration/projects" className="text-[var(--accent)] underline">Créer un projet</Link>
        </p>
      ) : (
        <section aria-label="Projets" className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visibleProjects.map(({ project, tone }) => <DocProjectCard key={project.id} project={project} tone={tone} />)}
          {visibleProjects.length === 0 && (
            <p className="col-span-full py-8 text-center text-sm text-[var(--text-muted)]">Aucun projet ne correspond à « {query} ».</p>
          )}
        </section>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <RecentlyUpdated rows={resolve(recentlyUpdated)} />
        <RecentlyViewed rows={[]} />
      </div>
    </div>
  );
};

export default Documentation;
