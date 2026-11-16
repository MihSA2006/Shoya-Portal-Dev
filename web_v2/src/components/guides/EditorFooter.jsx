import { CloudUpload, Loader2, Save } from 'lucide-react';

const formatDate = (ms) => {
  if (!ms) return '';
  try {
    return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms));
  } catch {
    return '';
  }
};

/** Barre d'actions : état d'enregistrement + Enregistrer le brouillon / Publier. */
const EditorFooter = ({ dirty, status, updatedAt, notice, saving = false, onSaveDraft, onPublish }) => (
  <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-4">
    <p role="status" data-tone={dirty ? 'admin' : 'accent'} className="flex items-center gap-2 text-sm text-[var(--text-soft)]">
      <span className="h-2 w-2 rounded-full bg-[var(--tone)]" />
      {notice ||
        (dirty
          ? 'Modifications non enregistrées'
          : `${status === 'published' ? 'Publié' : 'Brouillon enregistré'}${updatedAt ? ` · ${formatDate(updatedAt)}` : ''}`)}
    </p>
    <div className="flex flex-wrap gap-3">
      <button
        type="button"
        disabled={saving}
        onClick={onSaveDraft}
        className="btn btn-outline inline-flex items-center gap-2"
      >
        {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
        <span>Enregistrer le brouillon</span>
      </button>
      <button
        type="button"
        disabled={saving}
        onClick={onPublish}
        className="btn btn-primary inline-flex items-center gap-2"
      >
        {saving ? <Loader2 size={16} className="animate-spin" /> : <CloudUpload size={16} />}
        <span>Publier</span>
      </button>
    </div>
  </footer>
);

export default EditorFooter;
