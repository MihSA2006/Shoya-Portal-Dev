import { useState } from 'react';
import { Download, Eye, EyeOff, FileCode2 } from 'lucide-react';
import CodeBlock from '../../ui/CodeBlock.jsx';
import workflowTemplate from '../../../../../ci/portail-dev.yml?raw';
import openApiTemplate from '../../../../../ci/export-openapi.ts?raw';

const FILES = [
  {
    id: 'workflow',
    name: 'portail-dev.yml',
    destination: '.github/workflows/portail-dev.yml',
    description: 'Vérifie le nom des branches et transmet le fichier OpenAPI au portail.',
    content: workflowTemplate,
  },
  {
    id: 'openapi',
    name: 'export-openapi.ts',
    destination: 'scripts/export-openapi.ts',
    description: 'Génère openapi.json depuis votre application NestJS.',
    content: openApiTemplate,
  },
];

function downloadFile(name, content) {
  const file = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function CIIntegrationTab({ project }) {
  const [visible, setVisible] = useState({});

  return (
    <div className="space-y-6">
      <section className="border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
        <div className="flex items-start gap-3">
          <FileCode2 size={20} className="mt-0.5 shrink-0 text-[var(--accent)]" />
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[var(--text)]">Fichiers d’intégration du Labs</h3>
            <p className="text-sm leading-6 text-[var(--text-soft)]">
              Téléchargez les modèles puis ajoutez-les au dépôt GitHub <strong>{project.repo || 'de votre projet'}</strong>
              {' '}aux chemins indiqués. Ils sont fournis par le Labs et ne sont pas créés automatiquement dans le dépôt.
            </p>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-[var(--text-soft)]">
              <li>Ajoutez <code>PORTAIL_TOKEN</code> comme secret GitHub Actions (jeton affiché dans l’onglet Connexion GitHub).</li>
              <li>Ajoutez <code>PORTAIL_URL</code> comme variable GitHub Actions, avec l’URL publique du Labs.</li>
              <li>Installez <code>@nestjs/swagger</code> et <code>ts-node</code> dans le projet NestJS pour exporter l’OpenAPI.</li>
            </ol>
            {!project.apiToken && (
              <p className="text-xs text-[var(--text-muted)]">
                Enregistrez d’abord le projet pour obtenir son jeton CI.
              </p>
            )}
          </div>
        </div>
      </section>

      {FILES.map((file) => (
        <section key={file.id} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-mono text-sm font-semibold text-[var(--text)]">{file.name}</h3>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Destination : <code>{file.destination}</code> · {file.description}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                className="btn btn-outline"
                aria-expanded={Boolean(visible[file.id])}
                onClick={() => setVisible((current) => ({ ...current, [file.id]: !current[file.id] }))}
              >
                {visible[file.id] ? <EyeOff size={16} /> : <Eye size={16} />}
                {visible[file.id] ? 'Masquer' : 'Consulter'}
              </button>
              <button type="button" className="btn btn-primary" onClick={() => downloadFile(file.name, file.content)}>
                <Download size={16} /> Télécharger
              </button>
            </div>
          </div>
          {visible[file.id] && (
            <CodeBlock code={file.content} />
          )}
        </section>
      ))}
    </div>
  );
}
