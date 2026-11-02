export type Role = 'ADMIN' | 'LEAD' | 'DEV' | 'DOC' | 'READER';
export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export type EndpointStatus = 'PLANNED' | 'IN_DEV' | 'IN_TEST' | 'IN_PROD' | 'DOCUMENTED' | 'DEPRECATED';
export type ReviewState = 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED';
export type ParamLocation = 'HEADER' | 'PATH' | 'QUERY' | 'BODY' | 'RESPONSE';
export type TaskStatus = 'TODO' | 'IN_DEV' | 'IN_TEST' | 'MERGED' | 'DONE';

export interface Me { id: number; email: string; name: string; role: Role; twoFactorEnabled: boolean; mustSetup2fa: boolean; githubLogin: string | null }
export interface Param { id?: number; location: ParamLocation; name: string; type: string; required: boolean; defaultValue?: string | null; constraints?: string | null; description?: string | null; children: Param[] }
export interface Example { id?: number; kind: 'REQUEST' | 'RESPONSE_SUCCESS' | 'RESPONSE_ERROR'; title?: string | null; httpStatus?: number | null; body: string }
export interface Endpoint {
  id: number; method: Method; path: string; version: string; title: string; description: string | null; authRequired: string | null; notes: string | null;
  status: EndpointStatus; statusLabel: string; reviewState: ReviewState; completeness: number; missing: string[];
  owner: { id: number; name: string } | null; params: Param[]; examples: Example[];
  errorCodes: { id: number; code: string; message: string; explanation: string | null }[];
  tasks: { task: { id: number; code: string; title: string; status: TaskStatus; prUrl: string | null; prNumber: number | null } }[];
  section: { id: number; name: string; projectId: number; project: { id: number; key: string; name: string } };
  openApiDrift: any; inOpenApi: boolean; prodAt: string | null; updatedAt: string; publishedVersion?: number | null; publishedAt?: string | null;
  _count: { comments: number; versions: number };
}
export interface TreeProject {
  id: number; key: string; name: string; description: string | null; baseUrls: Record<string, string> | null;
  guides: { id: number; title: string }[];
  sections: { id: number; name: string; order: number; endpoints: { id: number; method: Method; path: string; title: string; status: EndpointStatus; reviewState: ReviewState; version: string; completeness: number }[] }[];
}

export const ROLE_LABEL: Record<Role, string> = { ADMIN: 'Admin', LEAD: 'Lead dev', DEV: 'Développeur', DOC: 'Responsable doc', READER: 'Lecteur' };
export const STATUS_LABEL: Record<EndpointStatus, string> = { PLANNED: 'Planifié', IN_DEV: 'En développement', IN_TEST: 'En test', IN_PROD: 'En production', DOCUMENTED: 'Documenté', DEPRECATED: 'Déprécié' };
export const REVIEW_LABEL: Record<ReviewState, string> = { DRAFT: 'Brouillon', IN_REVIEW: 'En relecture', PUBLISHED: 'Publiée' };
export const TASK_LABEL: Record<TaskStatus, string> = { TODO: 'À faire', IN_DEV: 'En développement', IN_TEST: 'En test', MERGED: 'Code fusionné', DONE: 'Terminée' };
export const LOCATION_LABEL: Record<ParamLocation, string> = { HEADER: 'En-têtes', PATH: 'Paramètres de chemin', QUERY: 'Paramètres de requête', BODY: 'Corps de la requête', RESPONSE: 'Réponse' };
export const EDITORS: Role[] = ['ADMIN', 'LEAD', 'DEV', 'DOC'];
export const PUBLISHERS: Role[] = ['ADMIN', 'LEAD', 'DOC'];
