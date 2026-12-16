import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useProjects } from '../../context/ProjectsContext';
import ProjectList from '../../components/projects/ProjectList';
import ProjectDetail from '../../components/projects/ProjectDetail';
import { AdminProjectsSkeleton } from '../../components/ui/LoadingSkeleton';
import useInitialSkeleton from '../../hooks/useInitialSkeleton';
import usePermissions from '../../hooks/usePermissions';

const Projects = () => {
  const { can } = usePermissions();
  const canCreateProject = can('projects.create');
  const canUpdateProject = can('projects.update');
  const canDeleteProject = can('projects.delete');
  const loadingSkeleton = useInitialSkeleton();
  const { projects, loading: projectsLoading, addProject, saveProject, deleteProject } = useProjects();
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    if (projects.length > 0) {
      setSelectedId((prev) => {
        if (prev && projects.some((p) => p.id === prev)) return prev;
        return projects[0].id;
      });
    } else {
      setSelectedId(null);
    }
  }, [projects]);

  const selected = projects.find((p) => p.id === selectedId) ?? projects[0];

  if (loadingSkeleton || (projectsLoading && projects.length === 0)) {
    return <AdminProjectsSkeleton />;
  }

  const add = () => {
    const newProj = addProject();
    setSelectedId(newProj.id);
  };

  const handleSave = async (draft) => {
    const saved = await saveProject(draft);
    if (saved?.id) {
      setSelectedId(saved.id);
    }
    return saved;
  };

  const remove = async (id) => {
    await deleteProject(id);
    setSelectedId((prev) => {
      const remaining = projects.filter((project) => project.id !== id);
      return remaining[0]?.id ?? null;
    });
  };

  return (
    <div className="page-content-enter space-y-6 lg:flex lg:h-[calc(100dvh-6rem)] lg:min-h-0 lg:flex-col">
      <header className="flex shrink-0 flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Projets</h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">Gérez et configurez vos projets.</p>
        </div>
        {canCreateProject && (
          <button type="button" onClick={add} className="btn btn-primary">
            <Plus size={17} /> Ajouter un projet
          </button>
        )}
      </header>

      <div className="grid gap-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[340px_minmax(0,1fr)]">
        <ProjectList projects={projects} selectedId={selected?.id} onSelect={setSelectedId} />
        {selected ? (
          <ProjectDetail
            key={selected.id}
            project={selected}
            canCreate={canCreateProject}
            canUpdate={canUpdateProject}
            canDelete={canDeleteProject}
            onSave={handleSave}
            onDelete={remove}
          />
        ) : (
          <div className="cut-frame grid place-items-center p-12 text-center text-sm text-[var(--text-muted)]">
            Aucun projet disponible. Cliquez sur &quot;Ajouter un projet&quot; pour en créer un.
          </div>
        )}
      </div>
    </div>
  );
};

export default Projects;
