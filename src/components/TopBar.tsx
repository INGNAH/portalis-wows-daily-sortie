import { Eye, UserRound } from 'lucide-react';
import { Button } from './UI';

export function TopBar({
  accountLabel,
  total,
  pool,
  today,
  authenticated,
  onZen,
  onAccount,
}: {
  accountLabel: string;
  total: number;
  pool: number;
  today: number;
  authenticated: boolean;
  onZen: () => void;
  onAccount: () => void;
}) {
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-[60px] items-center justify-between gap-3 px-5 md:px-8">
      <div>
        <h1 className="font-editorial text-2xl tracking-[.18em] text-slate-900">
          PORTALIS
          <span className="ml-3 align-middle font-sans text-[9px] tracking-[.22em] text-slate-400 max-lg:hidden">
            每日出航 // DAILY SORTIE
          </span>
        </h1>
      </div>

      <Button
        onClick={onAccount}
        className="glass-panel inline-flex items-center gap-2.5 !px-4 !py-2 text-slate-700 max-sm:max-w-[44vw] max-sm:truncate"
      >
        <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-sky-600" />
        <span className="font-medium text-slate-800">{accountLabel}</span>
        <span className="h-3 w-px bg-slate-900/12 max-md:hidden" />
        <span className="font-mono-tech text-[11px] text-slate-500 max-md:hidden">
          在港 <strong className="font-medium text-slate-800">{total}</strong> · 当前池{' '}
          <strong className="font-medium text-sky-700">{pool}</strong> · 今日已出航{' '}
          <strong className="font-medium text-slate-800">{today}</strong>
        </span>
      </Button>

      <div className="flex gap-2">
        <Button
          title="禅意赏海模式"
          aria-label="进入禅意赏海模式"
          onClick={onZen}
          className="glass-panel !p-2.5 text-slate-600 hover:text-slate-900"
        >
          <Eye size={17} strokeWidth={1.6} />
        </Button>
        <Button
          title="账号与数据管理"
          aria-label="账号与数据管理"
          onClick={onAccount}
          className="glass-panel relative !p-2.5 text-slate-600 hover:text-slate-900"
        >
          <UserRound size={17} strokeWidth={1.6} />
          <span
            className={`absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full ${
              authenticated ? 'bg-emerald-500' : 'bg-slate-300'
            }`}
          />
        </Button>
      </div>
    </header>
  );
}
