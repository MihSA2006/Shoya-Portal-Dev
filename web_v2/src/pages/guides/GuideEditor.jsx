import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Columns, Eye, FileCode2, Loader2, Maximize2, Minimize2 } from 'lucide-react';
import { useGuides } from '../../context/guidesContext';
import { useProjects } from '../../context/ProjectsContext';
import useMarkdownActions from '../../hooks/useMarkdownActions';
import EditorFooter from '../../components/guides/EditorFooter';
import EditorPanel from '../../components/guides/EditorPanel';
import GuidePreview from '../../components/guides/GuidePreview';
import MarkdownEditor from '../../components/guides/MarkdownEditor';
import MarkdownToolbar from '../../components/guides/MarkdownToolbar';
import StatusPill from '../../components/endpoints/StatusPill';
import { getGuidePath, getGuideSlug, getProjectSlug } from '../../utils/documentation';

/** Éditeur Markdown (gauche) + aperçu/consultation (droite). */
const EditorForm = ({ guide, project, related, onSave, initialMode = 'split' }) => {
  const [title, setTitle] = useState(guide.title);
  const [content, setContent] = useState(guide.content || '');
  const [mode, setMode] = useState(initialMode); // split | editor | preview
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const textareaRef = useRef(null);
  const run = useMarkdownActions(textareaRef);

  const dirty = title !== guide.title || content !== (guide.content || '');

  // Avertit avant de fermer l'onglet avec des modifications non enregistrées.
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const save = async (status) => {
    const finalTitle = title.trim() || guide.title;
    setTitle(finalTitle);
    setSaving(true);
    setNotice('');
    try {
      await onSave(guide.id, { title: finalTitle, content, status });
      setNotice(status === 'published' ? 'Guide publié.' : 'Brouillon enregistré.');
    } catch (err) {
      setNotice(`Erreur : ${err?.message || 'Impossible d’enregistrer le guide'}`);
    } finally {
      setSaving(false);
    }
  };

  const edit = (setter) => (value) => { setter(value); setNotice(''); };

  const showEditor = mode !== 'preview';
  const showPreview = mode !== 'editor';

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Link
            to="/guides"
            className="inline-flex items-center gap-2 text-sm text-[var(--text-soft)] hover:text-[var(--accent)]"
          >
            <ArrowLeft size={16} /> Guides
          </Link>
          <input
            value={title}
            onChange={(e) => edit(setTitle)(e.target.value)}
            aria-label="Titre du guide"
            maxLength={80}
            className="min-w-[12rem] flex-1 border-b border-transparent bg-transparent font-display text-2xl font-semibold outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-[var(--text-muted)]">
            Projet : <strong className="text-[var(--text)]">{project?.name ?? 'Inconnu'}</strong>
          </span>
          <StatusPill
            tone={guide.status === 'published' ? 'accent' : 'admin'}
            label={guide.status === 'published' ? 'Publié' : 'Brouillon'}
          />

          {/* Sélecteur de mode : Consultation / Split / Éditeur */}
          <div className="flex items-center rounded border border-[var(--border)] bg-[var(--surface-2)] p-0.5">
            <button
              type="button"
              onClick={() => setMode('preview')}
              aria-label="Mode consultation"
              title="Consulter le guide (plein écran)"
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors ${
                mode === 'preview'
                  ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <Eye size={14} />
              <span>Consultation</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('split')}
              aria-label="Mode double panneau"
              title="Édition et aperçu côte à côte"
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors ${
                mode === 'split'
                  ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <Columns size={14} />
              <span>Double vue</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('editor')}
              aria-label="Mode éditeur seul"
              title="Éditeur Markdown plein écran"
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors ${
                mode === 'editor'
                  ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <FileCode2 size={14} />
              <span>Éditeur</span>
            </button>
          </div>
        </div>
      </header>

      {showEditor && (
        <MarkdownToolbar
          onAction={run}
          disabled={!showEditor}
          previewVisible={showPreview}
          onTogglePreview={() => setMode(mode === 'split' ? 'editor' : 'split')}
        />
      )}

      <div
        className={`grid gap-4 lg:h-[calc(100dvh-19rem)] lg:min-h-[26rem] ${
          mode === 'split' ? 'lg:grid-cols-2' : 'lg:grid-cols-1'
        }`}
      >
        <EditorPanel icon={FileCode2} title="Markdown" className={`h-[28rem] lg:h-full ${showEditor ? '' : 'hidden'}`}>
          <MarkdownEditor value={content} onChange={edit(setContent)} textareaRef={textareaRef} onAction={run} />
        </EditorPanel>

        {showPreview && (
          <EditorPanel
            icon={mode === 'preview' ? BookOpen : Eye}
            title={mode === 'preview' ? 'Consultation du guide' : 'Aperçu en temps réel'}
            className="h-[28rem] lg:h-full"
            actions={
              <button
                type="button"
                onClick={() => setMode(mode === 'preview' ? 'split' : 'preview')}
                className="icon-btn !h-8 !w-8"
                aria-label={mode === 'preview' ? "Réduire l'aperçu" : "Agrandir l'aperçu"}
                title={mode === 'preview' ? "Réduire l'aperçu" : "Agrandir l'aperçu"}
              >
                {mode === 'preview' ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
            }
          >
            <GuidePreview content={content} project={project} related={related} />
          </EditorPanel>
        )}
      </div>

      <EditorFooter
        dirty={dirty}
        status={guide.status}
        updatedAt={guide.updatedAt}
        notice={dirty ? '' : notice}
        saving={saving}
        onSaveDraft={() => save('draft')}
        onPublish={() => save('published')}
      />
    </div>
  );
};

const GuideEditor = () => {
  const { projectTag, guideTag, legacyGuideId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialMode = searchParams.get('mode') || 'split';

  const { guides, loading, saveGuide } = useGuides();
  const { projects } = useProjects();

  const getProject = (item) => item.project || projects.find((p) => Number(p.id) === Number(item.projectId));
  const routeGuide = projectTag && guideTag
    ? guides.find((item) => {
      const project = getProject(item);
      return project && getProjectSlug(project) === projectTag && getGuideSlug(item) === guideTag;
    })
    : null;
  const legacyGuide = legacyGuideId
    ? guides.find((item) => String(item.id) === String(legacyGuideId))
    : null;
  const guide = routeGuide || legacyGuide;
  const project = guide ? getProject(guide) : null;

  useEffect(() => {
    if (!legacyGuideId || !guide || !project || loading) return;
    const query = searchParams.toString();
    navigate(`${getGuidePath(guide, project)}${query ? `?${query}` : ''}`, { replace: true });
  }, [legacyGuideId, guide, project, loading, navigate, searchParams]);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-3 py-20 text-sm text-[var(--text-muted)]">
        <Loader2 size={20} className="animate-spin text-[var(--accent)]" />
        <span>Chargement du guide...</span>
      </div>
    );
  }

  if (!guide) {
    return (
      <div className="cut-frame p-8 text-center [--frame-bg:var(--surface)]">
        <h1 className="font-display text-2xl font-semibold">Guide introuvable</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">Ce guide n'existe pas ou a été supprimé.</p>
        <Link to="/guides" className="btn btn-primary mt-4 inline-flex">
          Retour aux guides
        </Link>
      </div>
    );
  }

  const related = guides.filter(
    (item) => Number(item.projectId) === Number(guide.projectId) && String(item.id) !== String(guide.id)
  );

  return (
    <EditorForm
      key={guide.id}
      guide={guide}
      project={project}
      related={related}
      initialMode={initialMode}
      onSave={saveGuide}
    />
  );
};

export default GuideEditor;
