import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { findEndpointBySlug } from '../../utils/endpoints';
import { getEndpointDetails } from '../../utils/endpointDetails';
import { getBaseUrl } from '../../utils/overview';
import { getEndpointSlug, getProjectSlug } from '../../utils/documentation';
import { buildEndpointExamples } from '../../utils/bodyExamples';
import {
  applyEdit, buildBodyExample, draftToView, fromDraft, isDraftDirty, stringifyExample, toDraft, validateDraft,
} from '../../utils/endpointDraft';
import useEndpointEdit from '../../hooks/useEndpointEdit';
import useInView from '../../hooks/useInView';
import { useEndpoints } from '../../context/endpointsContext';
import usePermissions from '../../hooks/usePermissions';
import endpointsApi from '../../api/endpoints.api';
import ConfirmModal from '../../components/ui/ConfirmModal';
import MarkdownText from '../../components/ui/MarkdownText';
import AuthInfo from '../../components/documentation/endpoint/AuthInfo';
import CodeExamples from '../../components/documentation/endpoint/CodeExamples';
import EndpointFooter from '../../components/documentation/endpoint/EndpointFooter';
import EndpointHeader from '../../components/documentation/endpoint/EndpointHeader';
import EndpointReviewActions from '../../components/documentation/endpoint/EndpointReviewActions';
import EndpointRoute from '../../components/documentation/endpoint/EndpointRoute';
import ErrorsCard from '../../components/documentation/endpoint/ErrorsCard';
import HeadersTable from '../../components/documentation/endpoint/HeadersTable';
import ParametersTable from '../../components/documentation/endpoint/ParametersTable';
import RequestBodyCard from '../../components/documentation/endpoint/RequestBodyCard';
import ResponseCard from '../../components/documentation/endpoint/ResponseCard';
import EndpointEditor from '../../components/documentation/endpoint/edit/EndpointEditor';
import FloatingSaveBar from '../../components/documentation/endpoint/edit/FloatingSaveBar';
import { EndpointSkeleton } from '../../components/ui/LoadingSkeleton';
import useInitialSkeleton from '../../hooks/useInitialSkeleton';

const toParamInput = (param, location = param.location) => ({
  location,
  name: param.name,
  type: param.type || 'string',
  required: Boolean(param.required),
  defaultValue: param.defaultValue != null
    ? String(param.defaultValue)
    : param.example !== undefined
      ? stringifyExample(param.example)
      : null,
  constraints: param.constraints ?? null,
  description: param.description ?? null,
  children: (param.children ?? []).map((child) => toParamInput(child, location)),
});

const paramsFromDraft = (draft, baseEndpoint) => {
  const preserved = (baseEndpoint.raw?.params ?? [])
    .filter((param) => ['PATH', 'QUERY', 'RESPONSE'].includes(param.location))
    .map((param) => toParamInput(param));
  const { details: changedDetails } = fromDraft(draft);
  const headers = draft.headers
    .filter((header) => header.name.trim())
    .map((header) => toParamInput({ ...header, name: header.name.trim() }, 'HEADER'));
  const body = draft.hasBody
    ? (changedDetails.body?.fields ?? []).map((field) => toParamInput(field, 'BODY'))
    : [];
  return [...preserved, ...headers, ...body];
};

const examplesFromDraft = (draft, baseEndpoint) => {
  const examples = [];
  if (draft.method !== 'GET') {
    examples.push({
      kind: 'REQUEST',
      title: 'Exemple de requête',
      body: JSON.stringify(draft.hasBody ? (buildBodyExample(draft.fields) ?? {}) : {}, null, 2),
    });
  } else {
    const request = baseEndpoint.raw?.examples?.find((example) => example.kind === 'REQUEST');
    if (request) examples.push(request);
  }
  if (draft.responseExample.trim()) {
    examples.push({
      kind: 'RESPONSE_SUCCESS',
      title: 'Réponse avec succès',
      httpStatus: Number(draft.responseStatus) || 200,
      body: JSON.stringify(JSON.parse(draft.responseExample), null, 2),
    });
  }
  const error = draft.errorList.find((item) => item.code && item.title.trim());
  if (error) {
    const statusCode = Number(error.code);
    examples.push({
      kind: 'RESPONSE_ERROR',
      title: error.title.trim(),
      httpStatus: statusCode,
      body: JSON.stringify({
        statusCode,
        message: error.title.trim(),
        error: error.title.trim(),
        ...(error.description.trim() ? { details: error.description.trim() } : {}),
      }, null, 2),
    });
  }
  return examples;
};

/** Détail d'un endpoint (consultation + édition) : même page pour tous les projets. Utiliser key={project.id} pour réinitialiser l'environnement. */
const EndpointDetails = ({ project, categories }) => {
  const { endpointSlug } = useParams();
  // Environnement choisi : production par défaut, sinon le premier dont l'URL est renseignée.
  const [env, setEnv] = useState(() => ['production', 'staging', 'local'].find((k) => project.environments[k]) ?? 'production');

  // key : l'état d'édition est réinitialisé quand on change d'endpoint
  return (
    <EndpointDetailsView
      key={endpointSlug}
      project={project}
      categories={categories}
      slug={endpointSlug}
      env={env}
      onEnv={setEnv}
    />
  );
};

function EndpointDetailsView({ project, categories, slug, env, onEnv }) {
  const loading = useInitialSkeleton();
  const baseEndpoint = findEndpointBySlug(categories, slug);
  const baseDetails = useMemo(
    () => (baseEndpoint ? getEndpointDetails(project, baseEndpoint) : null),
    [project, baseEndpoint]
  );
  const { edit, reset } = useEndpointEdit(project.id, slug);
  const { can } = usePermissions();
  const canEditEndpoint = can('endpoints.update')
    && can('endpoints.params.update')
    && can('endpoints.examples.update');
  const canRestoreEndpoint = can('endpoints.versions.restore');
  const canSubmitEndpoint = can('endpoints.submit');
  const canPublishEndpoint = can('endpoints.publish');
  const { refreshEndpoints } = useEndpoints();

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [initial, setInitial] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [bodyFormat, setBodyFormat] = useState('json');
  const [confirm, setConfirm] = useState(null); // 'discard' | 'restore'
  const [savedFlash, setSavedFlash] = useState(false);
  const [saving, setSaving] = useState(false);
  const [workflowBusy, setWorkflowBusy] = useState(false);
  const [workflowMessage, setWorkflowMessage] = useState('');
  const [workflowError, setWorkflowError] = useState('');

  const headerRef = useRef(null);
  const headerVisible = useInView(headerRef);

  // Version enregistrée (données d'origine + modifications)
  const saved = useMemo(
    () => (baseEndpoint && baseDetails ? applyEdit(baseEndpoint, baseDetails, edit) : null),
    [baseEndpoint, baseDetails, edit]
  );
  // Aperçu en direct pendant l'édition
  const live = useMemo(
    () => (editing && draft && baseEndpoint ? draftToView(draft, baseEndpoint, baseDetails) : null),
    [editing, draft, baseEndpoint, baseDetails]
  );
  const issues = useMemo(() => (editing && draft ? validateDraft(draft) : {}), [editing, draft]);
  const issueCount = Object.keys(issues).length;
  const dirty = editing && draft && initial ? isDraftDirty(draft, initial) : false;

  useEffect(() => {
    if (!savedFlash) return undefined;
    const timer = setTimeout(() => setSavedFlash(false), 2500);
    return () => clearTimeout(timer);
  }, [savedFlash]);

  if (!baseEndpoint) {
    return (
      <div className="space-y-3">
        <h1 className="font-display text-3xl font-semibold">Endpoint introuvable</h1>
        <Link to={`/documentation/${getProjectSlug(project)}`} className="text-sm text-[var(--accent)] underline">
          Retour à la vue d'ensemble
        </Link>
      </div>
    );
  }

  if (loading) return <EndpointSkeleton />;

  const { endpoint, details } = live ?? saved;
  const base = getBaseUrl(project, env);
  const url = base ? `${base}${endpoint.path}` : '';
  const hasBody = !!details.body;
  const format = hasBody ? bodyFormat : 'json';
  const examples = url ? buildEndpointExamples({ endpoint, details, url, format }) : [];

  /* ───── Actions d'édition ───── */
  const startEdit = () => {
    const next = toDraft(saved.endpoint, saved.details);
    setInitial(next);
    setDraft(next);
    setSubmitted(false);
    setEditing(true);
  };
  const updateDraft = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const closeEditor = () => {
    setEditing(false);
    setDraft(null);
    setInitial(null);
    setSubmitted(false);
  };
  const requestCancel = () => (dirty ? setConfirm('discard') : closeEditor());

  const handleSave = async () => {
    if (!canEditEndpoint) return;
    if (issueCount > 0) {
      setSubmitted(true);
      // Fait défiler jusqu'au premier champ invalide
      setTimeout(() => {
        const el = document.querySelector('[aria-invalid="true"]');
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el?.focus({ preventScroll: true });
      }, 50);
      return;
    }
    setSaving(true);
    setWorkflowError('');
    try {
      const { endpoint: endpointDraft, details } = fromDraft(draft);
      const authRequired = draft.auth === 'Aucune'
        ? null
        : draft.permission
          ? `${draft.auth} (Scope: ${draft.permission})`
          : draft.auth || null;

      await endpointsApi.update(baseEndpoint.id, {
        title: endpointDraft.name,
        method: endpointDraft.method,
        path: endpointDraft.path,
        version: endpointDraft.version,
        description: details.description,
        authRequired,
        notes: details.notes.join('\n') || null,
        errorCodes: details.errors.map((error) => ({
          code: String(error.code),
          title: error.title,
          description: error.description,
        })),
      });
      await endpointsApi.setParams(baseEndpoint.id, paramsFromDraft(draft, baseEndpoint));
      await endpointsApi.setExamples(baseEndpoint.id, examplesFromDraft(draft, baseEndpoint));
      reset();
      await refreshEndpoints();
      closeEditor();
      setSavedFlash(true);
      setWorkflowMessage('Modifications enregistrées dans le portail.');
    } catch (error) {
      setWorkflowError(error.message || 'Impossible d’enregistrer la fiche côté serveur.');
    } finally {
      setSaving(false);
    }
  };

  const runWorkflowAction = async (action) => {
    if ((action === 'submit' && !canSubmitEndpoint) || (action === 'publish' && !canPublishEndpoint)) return;
    setWorkflowBusy(true);
    setWorkflowError('');
    setWorkflowMessage('');
    try {
      if (action === 'submit') {
        await endpointsApi.submit(baseEndpoint.id);
        setWorkflowMessage('Fiche soumise pour relecture.');
      } else {
        await endpointsApi.publish(baseEndpoint.id, {
          summary: `Publication de la documentation ${endpoint.name || endpoint.path}`,
        });
        setWorkflowMessage('Documentation publiée.');
      }
      await refreshEndpoints();
    } catch (error) {
      setWorkflowError(error.message || 'Impossible d’effectuer cette action.');
    } finally {
      setWorkflowBusy(false);
    }
  };

  return (
    <div className="page-content-enter endpoint-details-page flex min-h-0 flex-col gap-5 overflow-hidden">
      <div className="ep-layout endpoint-details-layout min-h-0 flex-1">
        <div className="min-h-0 min-w-0 space-y-5 overflow-y-auto">
          <div ref={headerRef}>
            <EndpointHeader
              project={project}
              endpoint={endpoint}
              env={env}
              onEnv={onEnv}
              editing={editing}
              dirty={dirty}
              saving={saving}
              saved={savedFlash}
              hasOverride={!!edit}
              canEdit={canEditEndpoint}
              canRestore={canRestoreEndpoint}
              onEdit={startEdit}
              onCancel={requestCancel}
              onSave={handleSave}
              onRestore={() => {
                if (canRestoreEndpoint) setConfirm('restore');
              }}
            />
          </div>

          {!editing && (
            <EndpointReviewActions
              endpoint={baseEndpoint}
              canSubmit={canSubmitEndpoint}
              canPublish={canPublishEndpoint}
              busy={workflowBusy}
              message={workflowMessage}
              error={workflowError}
              onSubmit={() => runWorkflowAction('submit')}
              onPublish={() => runWorkflowAction('publish')}
            />
          )}

          {editing ? (
            <EndpointEditor
              draft={draft}
              onChange={updateDraft}
              issues={issues}
              showIssues={submitted}
              baseUrl={base}
              bodyFormat={bodyFormat}
              onBodyFormat={setBodyFormat}
            />
          ) : (
            <div className="space-y-5">
              <EndpointRoute method={endpoint.method} path={endpoint.path} url={url} />

              {details.description ? (
                <MarkdownText text={details.description} className="text-sm text-[var(--text-soft)]" />
              ) : (
                <p className="text-sm italic text-[var(--text-muted)]">Description à rédiger pour cet endpoint.</p>
              )}

              <AuthInfo auth={details.auth} permission={details.permission} />
              <HeadersTable headers={details.headers} />
              {details.parameters.length > 0 && <ParametersTable parameters={details.parameters} />}
              {details.body && <RequestBodyCard body={details.body} format={bodyFormat} onFormat={setBodyFormat} />}

              <div className="ep-cols">
                <ResponseCard response={details.response} notes={details.notes} />
                <ErrorsCard errors={details.errors} />
              </div>
            </div>
          )}
        </div>

        {(editing || url) && (
          <aside className="ep-sticky">
            {examples.length > 0 ? (
              <CodeExamples
                key={`${getEndpointSlug(baseEndpoint)}-${env}-${format}`}
                examples={examples}
                auto={editing}
              />
            ) : editing ? (
              <p className="border border-dashed border-[var(--border-strong)] p-8 text-center text-sm text-[var(--text-muted)]">
                Renseignez l'URL de cet environnement pour générer des exemples de code.
              </p>
            ) : null}
          </aside>
        )}
      </div>

      <EndpointFooter project={project} meta={details.meta} />

      {editing && !headerVisible && (
        <FloatingSaveBar dirty={dirty} errorCount={submitted ? issueCount : 0} saving={saving} onCancel={requestCancel} onSave={handleSave} />
      )}

      {confirm === 'discard' && (
        <ConfirmModal
          title="Abandonner les modifications ?"
          description="Les changements non enregistrés seront perdus."
          confirmLabel="Abandonner"
          cancelLabel="Continuer l'édition"
          danger
          onConfirm={() => { setConfirm(null); closeEditor(); }}
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm === 'restore' && canRestoreEndpoint && (
        <ConfirmModal
          title="Restaurer la version d'origine ?"
          description="Vos modifications enregistrées pour cet endpoint seront supprimées."
          confirmLabel="Restaurer"
          danger
          onConfirm={() => { setConfirm(null); reset(); }}
          onClose={() => setConfirm(null)}
        />
      )}
    </div>
  );
}

export default EndpointDetails;
