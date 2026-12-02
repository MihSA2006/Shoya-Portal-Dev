import CodeBlock from '../../ui/CodeBlock';
import OverviewCard from '../overview/OverviewCard';
import SchemaTree from './SchemaTree';
import BodyFormatSwitch from './BodyFormatSwitch';
import { buildBodyExampleText } from '../../../utils/bodyExamples';
import MultipartBodyPreview from './MultipartBodyPreview';

const RequestBodyCard = ({ body, format = 'json', onFormat }) => (
  <OverviewCard
    title="Corps de la requête"
    action={onFormat ? <BodyFormatSwitch value={format} onChange={onFormat} /> : null}
  >
    {body.fields.length === 0 && !body.example ? (
      <p className="border border-dashed border-[var(--border-strong)] py-8 text-center text-sm text-[var(--text-muted)]">
        Schéma de requête non documenté pour cet endpoint.
      </p>
    ) : (
      <div className="ep-cols">
        {body.fields.length > 0 && <SchemaTree fields={body.fields} />}
        <div>
          {format === 'form-data' ? (
            <MultipartBodyPreview body={body} />
          ) : body.example == null ? (
            <p className="border border-dashed border-[var(--border-strong)] py-8 text-center text-sm text-[var(--text-muted)]">
              Aucun exemple JSON documenté.
            </p>
          ) : (
            <CodeBlock code={buildBodyExampleText(format, body)} />
          )}
        </div>
      </div>
    )}
  </OverviewCard>
);

export default RequestBodyCard;
