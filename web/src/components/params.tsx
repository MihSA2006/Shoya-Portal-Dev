import { Fragment, useState } from 'react';
import type { Param, ParamLocation } from '../lib/types';
import { LOCATION_LABEL } from '../lib/types';
import { post } from '../lib/api';
import { useAction } from './ui';

const ORDER: ParamLocation[] = ['HEADER', 'PATH', 'QUERY', 'BODY', 'RESPONSE'];
const TYPES = ['string', 'number', 'integer', 'boolean', 'object', 'array', 'file'];

/** Tableau des paramètres en lecture (doc). */
export function ParamsTable({ params, only }: { params: Param[]; only?: ParamLocation[] }) {
  const groups = ORDER.filter((l) => (!only || only.includes(l)) && params.some((p) => p.location === l));
  if (!groups.length) return null;
  const rows = (list: Param[], depth: number): JSX.Element[] =>
    list.flatMap((p, i) => [
      <tr key={`${depth}-${p.name}-${i}`}>
        <td className="pname" style={{ paddingLeft: 12 + depth * 18 }}>
          {depth > 0 && <span className="tree-mark" aria-hidden>└</span>}
          <code>{p.name}</code>
        </td>
        <td><span className="ptype">{p.type}</span></td>
        <td>{p.location === 'RESPONSE' ? '' : p.required ? <span className="req">Oui</span> : <span className="muted">Non</span>}</td>
        <td>
          {p.description && <span>{p.description}</span>}
          {p.constraints && <span className="constraint">{p.constraints}</span>}
          {p.defaultValue && <span className="constraint">Par défaut : <code>{p.defaultValue}</code></span>}
        </td>
      </tr>,
      ...rows(p.children ?? [], depth + 1),
    ]);
  return (
    <>
      {groups.map((loc) => (
        <Fragment key={loc}>
          <h3 className="ptitle" id={`params-${loc.toLowerCase()}`}>{LOCATION_LABEL[loc]}</h3>
          <div className="table-wrap">
            <table className="params">
              <thead><tr><th>Paramètre</th><th>Type</th><th>{loc === 'RESPONSE' ? '' : 'Obligatoire'}</th><th>Description</th></tr></thead>
              <tbody>{rows(params.filter((p) => p.location === loc), 0)}</tbody>
            </table>
          </div>
        </Fragment>
      ))}
    </>
  );
}

const blank = (location: ParamLocation): Param => ({ location, name: '', type: 'string', required: location !== 'RESPONSE', defaultValue: '', constraints: '', description: '', children: [] });

/** Éditeur des paramètres : ligne par ligne, objets imbriqués, remplissage depuis un JSON. */
export function ParamsEditor({ value, onChange }: { value: Param[]; onChange: (p: Param[]) => void }) {
  const [loc, setLoc] = useState<ParamLocation>('BODY');
  const [jsonOpen, setJsonOpen] = useState(false);
  const [json, setJson] = useState('');
  const { busy, run } = useAction();
  const list = value.filter((p) => p.location === loc);
  const others = value.filter((p) => p.location !== loc);
  const setList = (l: Param[]) => onChange([...others, ...l]);

  const update = (path: number[], fn: (p: Param) => Param | null, l: Param[] = list): Param[] => {
    const [i, ...rest] = path;
    return l.flatMap((p, idx) => {
      if (idx !== i) return [p];
      if (!rest.length) { const r = fn(p); return r ? [r] : []; }
      return [{ ...p, children: update(rest, fn, p.children) }];
    });
  };

  const fromJson = async () => {
    const r = await run(() => post<Param[]>('/endpoints/tools/params-from-json', { json, location: loc }));
    if (!r) return;
    const existing = new Map(list.map((p) => [p.name, p]));
    setList(r.map((p) => existing.get(p.name)?.description ? { ...p, description: existing.get(p.name)!.description } : p));
    setJsonOpen(false);
    setJson('');
  };

  const row = (p: Param, path: number[], depth: number): JSX.Element => (
    <Fragment key={path.join('-')}>
      <div className="prow" style={{ marginLeft: depth * 22 }}>
        <input aria-label="Nom" placeholder="nom" value={p.name} onChange={(e) => setList(update(path, (x) => ({ ...x, name: e.target.value })))} className="mono" />
        <select aria-label="Type" value={p.type} onChange={(e) => setList(update(path, (x) => ({ ...x, type: e.target.value })))}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
        {loc !== 'RESPONSE' ? (
          <label className="chk"><input type="checkbox" checked={p.required} onChange={(e) => setList(update(path, (x) => ({ ...x, required: e.target.checked })))} /> obligatoire</label>
        ) : <span />}
        <input aria-label="Description" placeholder="description" value={p.description ?? ''} onChange={(e) => setList(update(path, (x) => ({ ...x, description: e.target.value })))} />
        <input aria-label="Contraintes" placeholder="contraintes (ex. ≥ 1000)" value={p.constraints ?? ''} onChange={(e) => setList(update(path, (x) => ({ ...x, constraints: e.target.value })))} />
        <span className="prow-actions">
          {(p.type === 'object' || p.type === 'array') && (
            <button type="button" className="ghost sm" title="Ajouter un sous-paramètre" onClick={() => setList(update(path, (x) => ({ ...x, children: [...x.children, blank(loc)] })))}>+ sous-champ</button>
          )}
          <button type="button" className="icon-btn" aria-label="Supprimer" onClick={() => setList(update(path, () => null))}>✕</button>
        </span>
      </div>
      {p.children?.map((c, i) => row(c, [...path, i], depth + 1))}
    </Fragment>
  );

  return (
    <div className="params-editor">
      <div className="tabs" role="tablist">
        {ORDER.map((l) => (
          <button key={l} type="button" role="tab" aria-selected={l === loc} className={l === loc ? 'on' : ''} onClick={() => setLoc(l)}>
            {LOCATION_LABEL[l]} <span className="count">{value.filter((p) => p.location === l).length || ''}</span>
          </button>
        ))}
      </div>
      {list.length === 0 && <p className="muted small">Aucun paramètre dans « {LOCATION_LABEL[loc]} ».</p>}
      {list.map((p, i) => row(p, [i], 0))}
      <div className="row gap">
        <button type="button" className="ghost" onClick={() => setList([...list, blank(loc)])}>+ Ajouter un paramètre</button>
        <button type="button" className="ghost" onClick={() => setJsonOpen((o) => !o)}>Remplir depuis un JSON</button>
      </div>
      {jsonOpen && (
        <div className="json-fill">
          <textarea className="mono" rows={6} placeholder='Collez un exemple, ex. {"amount": 250000, "currency": "MGA"}' value={json} onChange={(e) => setJson(e.target.value)} />
          <p className="muted small">Les noms et types sont déduits ; les descriptions déjà écrites sont conservées.</p>
          <button type="button" className="primary sm" disabled={busy || !json.trim()} onClick={fromJson}>Déduire les paramètres</button>
        </div>
      )}
    </div>
  );
}

/** Zone JSON avec validation en direct. */
export function JsonField({ value, onChange, rows = 8, label }: { value: string; onChange: (v: string) => void; rows?: number; label: string }) {
  let error = '';
  if (value.trim()) { try { JSON.parse(value); } catch (e) { error = (e as Error).message; } }
  const format = () => { try { onChange(JSON.stringify(JSON.parse(value), null, 2)); } catch { /* invalide */ } };
  return (
    <div className="jsonfield">
      <textarea aria-label={label} className={`mono${error ? ' invalid' : ''}`} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} spellCheck={false} />
      <div className="jsonfield-foot">
        {error ? <span className="err small">JSON invalide : {error}</span> : value.trim() ? <span className="ok small">JSON valide</span> : <span className="muted small">Vide</span>}
        <button type="button" className="ghost sm" onClick={format} disabled={!!error || !value.trim()}>Mettre en forme</button>
      </div>
    </div>
  );
}
