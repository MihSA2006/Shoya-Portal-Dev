import { useEffect, useState } from 'react';
import { ENVIRONMENTS } from '../../constants/projects';
import { EMPTY_OVERVIEW } from '../../constants/overview';
import activityApi from '../../api/activity.api';
import { envHealth, getBaseUrl, overallStatus, resolveQuickStart } from '../../utils/overview';
import { summarizeEndpoints } from '../../utils/endpoints';
import ApiHealthCard from '../../components/documentation/overview/ApiHealthCard';
import DocHealthCard from '../../components/documentation/overview/DocHealthCard';
import LatestChangesCard from '../../components/documentation/overview/LatestChangesCard';
import OverviewFooter from '../../components/documentation/overview/OverviewFooter';
import OverviewHero from '../../components/documentation/overview/OverviewHero';
import ProjectInfoCard from '../../components/documentation/overview/ProjectInfoCard';
import QuickStartCard from '../../components/documentation/overview/QuickStartCard';
import RequestOverviewCard from '../../components/documentation/overview/RequestOverviewCard';
import { ProjectOverviewSkeleton } from '../../components/ui/LoadingSkeleton';
import useInitialSkeleton from '../../hooks/useInitialSkeleton';

/** Vue d'ensemble : même page pour tous les projets. Utiliser key={project.id} pour réinitialiser l'état. */
const ProjectOverview = ({ project, categories }) => {
  const loading = useInitialSkeleton();
  const overview = EMPTY_OVERVIEW;
  const endpointSummary = summarizeEndpoints(categories);
  const docStats = {
    ...endpointSummary,
    incomplete: endpointSummary.incomplete,
  };

  // Environnement affiché : staging par défaut, sinon le premier dont l'URL est renseignée.
  const [env, setEnv] = useState(() => ['staging', 'production', 'local'].find((k) => project.environments[k]) ?? 'staging');
  const [activity, setActivity] = useState({ loading: true, changes: [], error: '' });

  useEffect(() => {
    let active = true;

    const loadAllChanges = async () => {
      const rows = [];
      let before;
      while (true) {
        const page = await activityApi.list({ projectId: project.id, limit: 200, before });
        if (!Array.isArray(page)) throw new Error('Format de réponse des activités invalide.');
        rows.push(...page);
        if (page.length < 200) break;
        const nextBefore = page[page.length - 1]?.id;
        if (nextBefore == null || String(nextBefore) === String(before)) break;
        before = nextBefore;
      }
      return rows;
    };

    loadAllChanges()
      .then((rows) => {
        const changes = rows.map((row) => {
          const createdAt = new Date(row.createdAt).getTime();
          return {
            id: row.id,
            text: row.message,
            minutes: Number.isFinite(createdAt) ? Math.max(0, Math.floor((Date.now() - createdAt) / 60000)) : null,
            tone: row.type?.startsWith('openapi.') ? 'lead' : 'accent',
          };
        });
        if (active) setActivity({ loading: false, changes, error: '' });
      })
      .catch((error) => {
        if (active) {
          setActivity({
            loading: false,
            changes: [],
            error: error.message || 'Impossible de charger les activités du projet.',
          });
        }
      });

    return () => { active = false; };
  }, [project.id]);

  const baseUrl = getBaseUrl(project, env);
  const quickStart = resolveQuickStart(overview, categories);
  const status = overallStatus(ENVIRONMENTS.map(({ key }) => envHealth(project, overview, key).status));

  if (loading) return <ProjectOverviewSkeleton />;

  return (
    <div className="page-content-enter project-overview-page flex min-h-0 flex-col gap-5 overflow-hidden">
      <div className="project-overview-content grid min-h-0 flex-1 gap-5 overflow-y-auto 2xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
          <OverviewHero project={project} env={env} onEnv={setEnv} baseUrl={baseUrl} deployMinutes={overview.deployMinutes} />

          <div className="grid gap-5 2xl:grid-cols-[1.3fr_1fr]">
            <QuickStartCard baseUrl={baseUrl} quickStart={quickStart} />
            <ApiHealthCard project={project} overview={overview} env={env} onEnv={setEnv} />
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <DocHealthCard project={project} overview={overview} stats={docStats} />
            <LatestChangesCard
              changes={activity.changes}
              loading={activity.loading}
              error={activity.error}
            />
          </div>
        </div>

        <div className="grid content-start gap-5 md:grid-cols-2 2xl:grid-cols-1">
          <ProjectInfoCard project={project} overview={overview} />
          <RequestOverviewCard projectId={project.id} requests={overview.requests} />
        </div>
      </div>

      <OverviewFooter project={project} status={status} />
    </div>
  );
};

export default ProjectOverview;
