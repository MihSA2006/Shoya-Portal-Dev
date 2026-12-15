import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Fingerprint, Search, UserPlus, UserRound, Users as UsersIcon } from 'lucide-react';
import Dropdown from '../../components/ui/Dropdown';
import Modal from '../../components/ui/Modal';
import UserRow from '../../components/users/UserRow';
import UserDetailPanel from '../../components/users/UserDetailPanel';
import NewAccountModal from '../../components/users/NewAccountModal';
import UpdateAccountModal from '../../components/users/UpdateAccountModal';
import TemporaryPasswordModal from '../../components/users/TemporaryPasswordModal';
import { ROLES, ROLE_OPTIONS } from '../../constants/roles';
import { AdminUsersSkeleton } from '../../components/ui/LoadingSkeleton';
import { useRealtimeEvent } from '../../hooks/useRealtime';
import { usersApi } from '../../api';
import { useToast } from '../../context/toastContext';
import usePermissions from '../../hooks/usePermissions';

const PAGE_SIZE = 8;
const ROLE_FROM_API = { ADMIN: 'admin', LEAD: 'lead', DEV: 'developer', DOC: 'doc', READER: 'reader' };
const ROLE_TO_API = { admin: 'ADMIN', lead: 'LEAD', developer: 'DEV', doc: 'DOC', reader: 'READER' };
const ROLE_FILTER = [{ value: '', label: 'Tous les rôles' }, ...ROLE_OPTIONS];
const STATUS_FILTER = [
  { value: '', label: 'Tous les statuts' },
  { value: 'active', label: 'Actif' },
  { value: 'inactive', label: 'Inactif' },
];

const formatLastLogin = (date) => {
  if (!date) return 'Jamais';
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString('fr-FR');
};

const normalizeUser = (user) => {
  const projectIds = user.projectIds ?? [];
  return {
    ...user,
    role: ROLE_FROM_API[user.role] ?? user.role?.toLowerCase(),
    githubUsername: user.githubLogin ?? '',
    projectIds,
    projects: projectIds.length,
    twoFactor: user.twoFactorEnabled ?? false,
    status: user.active ? 'active' : 'inactive',
    lastActivity: formatLastLogin(user.lastLoginAt),
  };
};

const toApiRole = (role) => ROLE_TO_API[role] ?? role;

const Users = () => {
  const { can } = usePermissions();
  const toast = useToast();
  const canViewUsers = can('users.view');
  const canCreateUser = can('users.create');
  const canUpdateUser = can('users.update');
  const canResetPassword = can('users.reset_password');
  const canReset2fa = can('users.reset_2fa');
  const [users, setUsers] = useState([]);
  const hasDetailedUserData = users.length > 0 && users.every((item) => item.email != null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [modal, setModal] = useState(null);
  const [credentialResult, setCredentialResult] = useState(null);

  const refreshUsers = useCallback(async () => {
    try {
      const result = await usersApi.list();
      setUsers(result.map(normalizeUser));
    } catch (requestError) {
      toast.error(requestError.message || 'Impossible de charger les utilisateurs.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    let active = true;
    usersApi.list()
      .then((result) => {
        if (active) setUsers(result.map(normalizeUser));
      })
      .catch((requestError) => {
        if (active) toast.error(requestError.message || 'Impossible de charger les utilisateurs.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [toast]);

  useRealtimeEvent(['user:created', 'user:updated', 'role:updated'], refreshUsers, 200);

  const selected = users.find((item) => item.id === selectedId) ?? null;
  const editing = modal?.type === 'edit' ? users.find((item) => item.id === modal.id) : null;

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return users.filter((item) => (
      (!roleFilter || item.role === roleFilter)
      && (!statusFilter || item.status === statusFilter)
      && (!search || [item.name, item.githubUsername, item.email].some((value) => value?.toLowerCase().includes(search)))
    ));
  }, [users, query, roleFilter, statusFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * PAGE_SIZE;
  const rows = filtered.slice(start, start + PAGE_SIZE);
  const withReset = (setter) => (value) => { setter(value); setPage(1); };

  const stats = useMemo(() => {
    const counts = {};
    users.forEach((item) => { counts[item.role] = (counts[item.role] || 0) + 1; });
    return [
      { label: 'Total utilisateurs', value: users.length, icon: UsersIcon, tone: 'accent' },
      ...Object.entries(ROLES).map(([key, role]) => ({
        label: role.plural,
        value: counts[key] || 0,
        icon: role.icon,
        tone: role.tone,
      })),
    ];
  }, [users]);

  const createUser = async (values) => {
    const result = await usersApi.create({
      name: values.name,
      email: values.email,
      role: toApiRole(values.role),
      githubLogin: values.githubUsername || null,
      projectIds: values.projectIds,
    });
    toast.success(`Le compte de ${values.name} a été créé.`);
    setCredentialResult({ name: values.name, password: result.temporaryPassword });
    await refreshUsers();
  };

  const updateUser = async (id, values) => {
    await usersApi.update(id, {
      name: values.name,
      role: toApiRole(values.role),
      githubLogin: values.githubUsername || null,
      active: values.status === 'active',
      projectIds: values.projectIds,
    });
    toast.success(`Le compte de ${values.name} a été mis à jour.`);
    await refreshUsers();
  };

  const setStatus = async (id, status) => {
    try {
      await usersApi.update(id, { active: status === 'active' });
      toast.success(status === 'active' ? 'Le compte a été réactivé.' : 'Le compte a été désactivé.');
      await refreshUsers();
    } catch (requestError) {
      toast.error(requestError.message || 'Impossible de modifier le statut du compte.');
    }
  };

  const resetPassword = async (id) => {
    try {
      const result = await usersApi.resetPassword(id);
      setModal(null);
      toast.success('Le mot de passe temporaire a été généré.');
      setCredentialResult({
        name: users.find((item) => item.id === id)?.name ?? 'cet utilisateur',
        password: result.temporaryPassword,
      });
    } catch (requestError) {
      toast.error(requestError.message || 'Impossible de réinitialiser le mot de passe.');
      setModal(null);
    }
  };

  const reset2fa = async (id) => {
    try {
      await usersApi.reset2fa(id);
      setModal(null);
      toast.success('La double authentification a été réinitialisée.');
      await refreshUsers();
    } catch (requestError) {
      toast.error(requestError.message || 'Impossible de réinitialiser la 2FA.');
      setModal(null);
    }
  };

  if (loading) return <AdminUsersSkeleton />;

  return (
    <div className="page-content-enter space-y-5">
      <div className={`grid gap-5 ${selected ? 'xl:grid-cols-[minmax(0,1fr)_21rem]' : ''}`}>
        <section className="cut-frame [--frame-bg:var(--surface)]">
          <div className="space-y-5 p-5">
            <header className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="cut-frame cut-sm grid h-14 w-14 shrink-0 place-items-center text-[var(--accent)] [--frame-border:var(--accent)] [--frame-bg:var(--accent-tint)]">
                  <UserRound size={26} />
                </span>
                <div>
                  <h1 className="font-display text-3xl font-semibold text-[var(--text)]">Utilisateurs</h1>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">
                    {canCreateUser || canUpdateUser
                      ? 'Gérez les membres de votre équipe, leurs rôles et leurs accès.'
                      : 'Consultez les membres de votre équipe et leurs rôles.'}
                  </p>
                </div>
              </div>
              {canCreateUser && (
                <button
                  type="button"
                  onClick={() => setModal({ type: 'new' })}
                  className="cut-frame cut-sm inline-flex h-11 items-center gap-2 px-5 text-sm font-semibold text-[var(--on-accent)] hover:text-[var(--on-accent-hover)] [--frame-border:var(--accent)] [--frame-bg:var(--accent)] hover:[--frame-bg:var(--accent-strong)]"
                >
                  <UserPlus size={18} /> Nouveau compte
                </button>
              )}
            </header>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-5">
              {stats.map(({ label, value, icon: Icon, tone }) => (
                <div key={label} data-tone={tone} className="cut-frame cut-sm [--frame-bg:var(--surface-2)]">
                  <div className="flex items-center gap-3 px-4 py-3">
                    <span className="tone-badge grid h-10 w-10 shrink-0 place-items-center"><Icon size={19} /></span>
                    <div className="min-w-0">
                      <p className="truncate text-xs text-[var(--text-muted)]">{label}</p>
                      <p className="font-display text-xl font-semibold text-[var(--text)]">{value}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3">
              <label className="cut-frame cut-sm flex h-11 min-w-[220px] flex-1 items-center gap-3 px-4">
                <Search size={17} className="text-[var(--accent)]" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => withReset(setQuery)(event.target.value)}
                  placeholder="Rechercher un utilisateur..."
                  className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]"
                />
              </label>
              <Dropdown value={roleFilter} onChange={withReset(setRoleFilter)} options={ROLE_FILTER} ariaLabel="Filtrer par rôle" className="w-full sm:w-56" />
              <Dropdown value={statusFilter} onChange={withReset(setStatusFilter)} options={STATUS_FILTER} ariaLabel="Filtrer par statut" className="w-full sm:w-56" />
            </div>

            <div className="flex h-[36rem] flex-col overflow-x-auto border border-[var(--border)] bg-[var(--bg-elevated)]">
              <table className="w-full min-w-[640px] flex-none text-left">
                <thead>
                  <tr className="border-b border-[var(--border)] text-xs text-[var(--text-muted)]">
                    <th className="px-4 py-3.5 font-medium">Utilisateur</th>
                    {hasDetailedUserData && <th className={`px-4 py-3.5 font-medium ${selected ? 'hidden 2xl:table-cell' : ''}`}>E-mail</th>}
                    <th className="px-4 py-3.5 font-medium">Rôle</th>
                    {hasDetailedUserData && <th className={`px-4 py-3.5 font-medium ${selected ? 'hidden 2xl:table-cell' : ''}`}>Projets</th>}
                    {hasDetailedUserData && <th className="px-4 py-3.5 font-medium">2FA</th>}
                    <th className="px-4 py-3.5 font-medium">Statut</th>
                    {hasDetailedUserData && <th className="px-4 py-3.5 font-medium">Dernière connexion</th>}
                    <th className="px-4 py-3.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item, index) => (
                    <UserRow
                      key={item.id}
                      user={item}
                      selected={item.id === selectedId}
                      panelOpen={!!selected}
                      dropUp={index >= 3}
                      canView={canViewUsers}
                      canEdit={canUpdateUser}
                      canDisable={canUpdateUser}
                      canResetPassword={canResetPassword}
                      canReset2fa={canReset2fa}
                      showExtendedInfo={hasDetailedUserData}
                      onToggle={() => setSelectedId((id) => (id === item.id ? null : item.id))}
                      onView={() => setSelectedId(item.id)}
                      onEdit={() => setModal({ type: 'edit', id: item.id })}
                      onDisable={() => { setSelectedId(item.id); }}
                      onResetPassword={() => setModal({ type: 'reset-password', id: item.id })}
                      onReset2fa={() => setModal({ type: 'reset-2fa', id: item.id })}
                    />
                  ))}
                </tbody>
              </table>
              {rows.length === 0 && (
                <p className="px-5 py-12 text-center text-sm text-[var(--text-muted)]">
                  Aucun utilisateur ne correspond à votre recherche.
                </p>
              )}
              {rows.length > 0 && <div className="min-h-0 flex-1" aria-hidden="true" />}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--text-muted)]">
              <p>
                {filtered.length === 0
                  ? 'Aucun résultat'
                  : `Affichage ${start + 1}–${start + rows.length} sur ${filtered.length} utilisateur${filtered.length > 1 ? 's' : ''}`}
              </p>
              <div className="flex items-center gap-1.5">
                <button type="button" aria-label="Page précédente" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} className="grid h-8 w-8 place-items-center border border-[var(--border)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-40">
                  <ChevronLeft size={16} />
                </button>
                {Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => (
                  <button
                    key={number}
                    type="button"
                    onClick={() => setPage(number)}
                    aria-current={number === currentPage ? 'page' : undefined}
                    className={`grid h-8 min-w-8 place-items-center border px-2 text-sm transition-colors ${number === currentPage ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)]' : 'border-[var(--border)] hover:border-[var(--accent)] hover:text-[var(--accent)]'}`}
                  >
                    {number}
                  </button>
                ))}
                <button type="button" aria-label="Page suivante" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)} className="grid h-8 w-8 place-items-center border border-[var(--border)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-40">
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </section>

        {selected && (
          <UserDetailPanel
            key={selected.id}
            user={selected}
            canUpdate={canUpdateUser}
            canResetPassword={canResetPassword}
            canReset2fa={canReset2fa}
            onDisable={(id) => setStatus(id, 'inactive')}
            onReactivate={(id) => setStatus(id, 'active')}
            onResetPassword={(id) => setModal({ type: 'reset-password', id })}
            onReset2fa={(id) => setModal({ type: 'reset-2fa', id })}
            onCancel={() => setSelectedId(null)}
          />
        )}
      </div>

      <footer className="cut-frame cut-sm [--frame-bg:var(--surface)]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs">
          <span className="flex items-center gap-3 text-[var(--accent)]">
            <Fingerprint size={18} /> Système de gestion des identités Shoya Labs
          </span>
          <span className="flex items-center gap-2 text-[var(--text-muted)]">
            Personnes <i className="not-italic opacity-50">/</i> Accès <i className="not-italic opacity-50">/</i> Sécurité <i className="not-italic opacity-50">/</i> Croissance
          </span>
        </div>
      </footer>

      {modal?.type === 'new' && canCreateUser && <NewAccountModal onClose={() => setModal(null)} onCreate={createUser} />}
      {editing && canUpdateUser && (
        <UpdateAccountModal
          user={editing}
          onClose={() => setModal(null)}
          onUpdate={(values) => updateUser(editing.id, values)}
        />
      )}
      {((modal?.type === 'reset-password' && canResetPassword) || (modal?.type === 'reset-2fa' && canReset2fa)) && (
        <Modal
          title={modal.type === 'reset-password' ? 'Réinitialiser le mot de passe' : 'Réinitialiser la 2FA'}
          description={`Confirmez cette action pour ${users.find((item) => item.id === modal.id)?.name ?? 'cet utilisateur'}.`}
          onClose={() => setModal(null)}
        >
          <div className="flex justify-end gap-3 px-6 py-4">
            <button type="button" onClick={() => setModal(null)} className="h-10 border border-[var(--border-strong)] px-4 text-sm text-[var(--text-soft)]">
              Annuler
            </button>
            <button
              type="button"
              onClick={() => (modal.type === 'reset-password' ? resetPassword(modal.id) : reset2fa(modal.id))}
              className="btn btn-primary"
            >
              Confirmer
            </button>
          </div>
        </Modal>
      )}
      {credentialResult && (
        <TemporaryPasswordModal result={credentialResult} onClose={() => setCredentialResult(null)} />
      )}
    </div>
  );
};

export default Users;
