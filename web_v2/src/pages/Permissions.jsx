import { useEffect, useMemo, useState } from 'react';
import PermissionsHeader from '../components/permissions/PermissionsHeader';
import PermissionStats from '../components/permissions/PermissionStats';
import RoleCards from '../components/permissions/RoleCards';
import PermissionFilters from '../components/permissions/PermissionFilters';
import PermissionMatrix from '../components/permissions/PermissionMatrix';
import PermissionDetailPanel from '../components/permissions/PermissionDetailPanel';
import CreateRoleModal from '../components/permissions/CreateRoleModal';
import ManageRolesModal from '../components/permissions/ManageRolesModal';
import PermissionSaveBar from '../components/permissions/PermissionSaveBar';
import usePermissionMatrix from '../hooks/usePermissionMatrix';
import usePermissions from '../hooks/usePermissions';
import { MODULES, PERMISSIONS } from '../constants/permissions';
import {
  computeStats, countViews, filterPermissions, groupByModule, roleGrantCount,
} from '../utils/permissions';

const DEFAULT_FILTERS = { query: '', moduleId: '', roleId: '', access: '', risk: '', view: 'all' };

const Permissions = () => {
  const rbac = usePermissionMatrix();
  const { can } = usePermissions();
  const { roles, matrix, meta, changed, loading, saving, error } = rbac;
  const canCreateRole = can('roles.create');
  const canManageRoles = can('roles.manage');
  const canDeleteRole = can('roles.delete');

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  // Par défaut, seul le premier module est développé
  const [collapsed, setCollapsed] = useState(() => new Set(MODULES.slice(1).map((m) => m.id)));
  const [selectedCode, setSelectedCode] = useState(null);
  const [modal, setModal] = useState(null); // 'create' | 'manage'
  const [savedFlash, setSavedFlash] = useState(false);
  const [errorFlash, setErrorFlash] = useState(null);

  // Flash de confirmation de sauvegarde
  useEffect(() => {
    if (!savedFlash) return undefined;
    const timer = setTimeout(() => setSavedFlash(false), 2500);
    return () => clearTimeout(timer);
  }, [savedFlash]);

  // Flash d'erreur
  useEffect(() => {
    if (!errorFlash) return undefined;
    const timer = setTimeout(() => setErrorFlash(null), 4000);
    return () => clearTimeout(timer);
  }, [errorFlash]);

  const hasActiveFilters = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);
  const visibleRoles = filters.roleId ? roles.filter((r) => r.id === filters.roleId) : roles;

  const filtered = useMemo(
    () => filterPermissions({ matrix, roles, filters, changedCodes: changed.codes, meta }),
    [matrix, roles, filters, changed, meta]
  );
  const groups = useMemo(() => groupByModule(filtered), [filtered]);
  const viewCounts = useMemo(
    () => countViews({ matrix, roles, changedCodes: changed.codes, meta }),
    [matrix, roles, changed, meta]
  );
  const stats = useMemo(() => computeStats(roles, matrix), [roles, matrix]);
  const roleCounts = useMemo(
    () => Object.fromEntries(roles.map((r) => [r.id, roleGrantCount(matrix, r.id)])),
    [roles, matrix]
  );

  const selected = selectedCode ? PERMISSIONS.find((p) => p.code === selectedCode) : null;

  /* ───── Actions ───── */
  const changeFilters = (patch) => {
    setFilters((f) => ({ ...f, ...patch }));
    if (Object.keys(patch).some((k) => k !== 'roleId')) setCollapsed(new Set());
  };
  const toggleGroup = (id) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const selectPermission = (code) => setSelectedCode((cur) => (cur === code ? null : code));

  const handleSave = async () => {
    try {
      await rbac.save();
      setSavedFlash(true);
    } catch (err) {
      setErrorFlash(err?.message || 'Erreur lors de la sauvegarde');
    }
  };

  const handleDeleteRole = async (id) => {
    try {
      await rbac.deleteRole(id);
      if (filters.roleId === id) setFilters((f) => ({ ...f, roleId: '' }));
    } catch (err) {
      setErrorFlash(err?.message || 'Erreur lors de la suppression du rôle');
    }
  };

  const handleCreateRole = async (data) => {
    try {
      const id = await rbac.createRole(data);
      setModal(null);
      return id;
    } catch (err) {
      setErrorFlash(err?.message || 'Erreur lors de la création du rôle');
    }
  };

  return (
    <div className="space-y-5">
      <PermissionsHeader savedFlash={savedFlash} />

      {/* Bannière d'erreur */}
      {errorFlash && (
        <div className="rounded border border-[var(--danger)] bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] px-4 py-3 text-sm text-[var(--danger)]">
          {errorFlash}
        </div>
      )}
      {error && (
        <p role="alert" className="border border-[var(--danger)] px-4 py-3 text-sm text-[var(--danger)]">
          {error}
        </p>
      )}

      {/* Squelette de chargement */}
      {loading ? (
        <div className="cut-frame animate-pulse space-y-4 p-6">
          <div className="h-4 w-1/3 rounded bg-[var(--border)]" />
          <div className="h-4 w-2/3 rounded bg-[var(--border)]" />
          <div className="h-4 w-1/2 rounded bg-[var(--border)]" />
        </div>
      ) : (
        <>
          <PermissionStats stats={stats} />

          <RoleCards
            roles={roles}
            counts={roleCounts}
            selectedId={filters.roleId}
            canCreate={canCreateRole}
            canDelete={canDeleteRole}
            onSelect={(roleId) => changeFilters({ roleId })}
            onCreate={() => setModal('create')}
            onManage={() => setModal('manage')}
          />

          <PermissionFilters
            filters={filters}
            onChange={changeFilters}
            roles={roles}
            viewCounts={viewCounts}
            hasActive={hasActiveFilters}
            dirty={changed.cells > 0}
            onClear={() => setFilters(DEFAULT_FILTERS)}
            onExpandAll={() => setCollapsed(new Set())}
            onCollapseAll={() => setCollapsed(new Set(MODULES.map((m) => m.id)))}
            onReset={rbac.reset}
          />

          <div className={`grid gap-5 ${selected ? 'xl:grid-cols-[minmax(0,1fr)_22rem]' : ''}`}>
            <PermissionMatrix
              groups={groups}
              roles={visibleRoles}
              matrix={matrix}
              collapsed={collapsed}
              onToggleGroup={toggleGroup}
              selectedCode={selectedCode}
              onSelect={selectPermission}
              changedCodes={changed.codes}
              canManage={canManageRoles}
              onToggle={rbac.setGrant}
              onToggleMany={rbac.setGrantMany}
            />

            {selected && (
              <PermissionDetailPanel
                permission={selected}
                roles={roles}
                matrix={matrix}
                meta={meta}
                canManage={canManageRoles}
                onToggle={rbac.setGrant}
                onClose={() => setSelectedCode(null)}
              />
            )}
          </div>

          {canManageRoles && changed.cells > 0 && (
            <PermissionSaveBar
              count={changed.cells}
              onReset={rbac.reset}
              onSave={handleSave}
              saving={saving}
            />
          )}

          {modal === 'create' && canCreateRole && (
            <CreateRoleModal roles={roles} onClose={() => setModal(null)} onCreate={handleCreateRole} />
          )}
          {modal === 'manage' && canDeleteRole && (
            <ManageRolesModal
              roles={roles}
              counts={roleCounts}
              canDelete={canDeleteRole}
              onClose={() => setModal(null)}
              onDelete={handleDeleteRole}
            />
          )}
        </>
      )}
    </div>
  );
};

export default Permissions;
