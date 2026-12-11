import { useEffect, useMemo, useState } from 'react';
import DashboardHeader from '../components/dashboard/DashboardHeader';
import DashboardFilters from '../components/dashboard/DashboardFilters';
import StatCard from '../components/dashboard/StatCard';
import ProjectsOverviewCard from '../components/dashboard/ProjectsOverviewCard';
import CycleProgressChart from '../components/dashboard/CycleProgressChart';
import DocumentationHealthCard from '../components/dashboard/DocumentationHealthCard';
import RecentActivityCard from '../components/dashboard/RecentActivityCard';
import OpenAlertsCard from '../components/dashboard/OpenAlertsCard';
import TeamOverviewCard from '../components/dashboard/TeamOverviewCard';
import { DashboardSkeleton } from '../components/ui/LoadingSkeleton';
import { buildDashboardView } from '../utils/dashboard';
import dashboardApi from '../api/dashboard.api';
import { useRealtimeEvent } from '../hooks/useRealtime';

const Dashboard = () => {
  const [response, setResponse] = useState({ key: '', data: null, error: '' });
  const [reload, setReload] = useState(0);
  const [projectId, setProjectId] = useState('');
  const [cycleId, setCycleId] = useState('');
  const requestKey = `${cycleId}:${projectId}:${reload}`;

  useEffect(() => {
    let active = true;
    dashboardApi.overview(cycleId || undefined, projectId || undefined)
      .then((result) => {
        if (active) setResponse({ key: requestKey, data: result, error: '' });
      })
      .catch((requestError) => {
        if (active) setResponse({ key: requestKey, data: null, error: requestError?.message || 'Impossible de charger le tableau de bord.' });
      });
    return () => { active = false; };
  }, [cycleId, projectId, reload, requestKey]);

  useRealtimeEvent(
    [
      'activity:new',
      'github:event',
      'integrations:openapi_imported',
      'task:created',
      'task:updated',
      'task:deleted',
      'cycle:created',
      'endpoint:created',
      'endpoint:updated',
      'endpoint:deleted',
      'endpoint:lifecycle',
      'project:created',
      'project:updated',
      'project:deleted',
      'absence:created',
      'absence:updated',
      'absence:deleted',
    ],
    () => {
      dashboardApi.overview(cycleId || undefined, projectId || undefined)
        .then((result) => {
          setResponse({ key: requestKey, data: result, error: '' });
        })
        .catch(() => {});
    },
    400,
  );

  const loading = response.key !== requestKey;
  const data = loading ? null : response.data;
  const error = loading ? '' : response.error;
  const view = useMemo(() => buildDashboardView(data, projectId), [data, projectId]);
  const scope = view.projects.find((project) => project.id === projectId)?.name;
  const activeCycleId = cycleId || (view.cycle?.id ? String(view.cycle.id) : '');

  if (loading) return <DashboardSkeleton />;
  if (error) {
    return (
      <div role="alert" className="cut-frame space-y-3 p-5 text-sm [--frame-bg:var(--surface)]">
        <p className="text-[var(--danger)]">{error}</p>
        <button
          type="button"
          className="inline-flex h-9 items-center border border-[var(--border-strong)] px-3 text-xs text-[var(--text-soft)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
          onClick={() => setReload((value) => value + 1)}
        >
          Réessayer
        </button>
      </div>
    );
  }

  return (
    <div className="page-content-enter space-y-5">
      <DashboardHeader cycle={view.cycle} />

      <DashboardFilters
        projects={view.projects}
        value={projectId}
        onChange={setProjectId}
        cycles={view.cycles}
        cycleId={activeCycleId}
        onCycleChange={setCycleId}
        defaultCycleId={view.currentCycleId}
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 2xl:grid-cols-6">
        {view.kpis.map((kpi, index) => (
          <StatCard key={kpi.id} index={index} icon={kpi.icon} label={kpi.label} value={kpi.value} suffix={kpi.suffix} to={kpi.to} />
        ))}
      </div>

      <div className="grid gap-5 2xl:grid-cols-[1.15fr_1fr]">
        <ProjectsOverviewCard projects={view.projects} selectedId={projectId} onSelect={setProjectId} />
        <CycleProgressChart weeks={view.weekly} scope={scope} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-4">
        <DocumentationHealthCard health={view.health} projects={view.projects} selectedId={projectId} onSelect={setProjectId} scope={scope} />
        <RecentActivityCard items={view.activity} scope={scope} />
        <OpenAlertsCard alerts={view.alerts} scope={scope} />
        <TeamOverviewCard people={view.people} scope={scope} />
      </div>
    </div>
  );
};

export default Dashboard;