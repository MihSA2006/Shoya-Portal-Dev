import { Users, ShieldCheck, CheckCircle2, AlertTriangle, LayoutGrid, BarChart3 } from 'lucide-react';
import AnimatedNumber from '../ui/AnimatedNumber';

export default function PermissionStats({ stats }) {
  const tiles = [
    { id: 'roles',       label: 'Total des rôles',       value: stats.roles,       sub: "Rôles configurés dans l'application",   icon: Users,         deco: Users,      tone: 'accent' },
    { id: 'permissions', label: 'Total des permissions', value: stats.permissions, sub: "Sur tous les modules de l'application", icon: ShieldCheck,   deco: LayoutGrid, tone: 'accent' },
    { id: 'granted',     label: 'Accès accordés',        value: stats.granted,     sub: 'Attributions rôle-permission actives',  icon: CheckCircle2,  deco: BarChart3,  tone: 'accent' },
    { id: 'restricted',  label: 'Actions restreintes',   value: stats.restricted,  sub: 'Actions à accès limité',                icon: AlertTriangle, deco: BarChart3,  tone: 'admin' },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
      {tiles.map(({ id, label, value, sub, icon: Icon, deco: Deco, tone }) => (
        <div key={id} data-tone={tone} className="cut-frame cut-sm [--frame-bg:var(--surface)]">
          <div className="flex items-center gap-4 p-4">
            <Icon size={34} strokeWidth={1.5} className="shrink-0 text-[var(--tone)]" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[var(--text-soft)]">{label}</p>
              <p className="font-display text-3xl font-semibold leading-tight text-[var(--text)]">
                <AnimatedNumber value={value} />
              </p>
              <p className="truncate text-xs text-[var(--text-muted)]">{sub}</p>
            </div>
            <Deco size={40} strokeWidth={1.25} aria-hidden="true" className="shrink-0 text-[var(--tone)] opacity-30" />
          </div>
        </div>
      ))}
    </div>
  );
}
