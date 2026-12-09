import type { ButtonHTMLAttributes } from 'react';
export function Button({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) { return <button type="button" className={`pointer-events-auto cursor-pointer rounded-full border border-slate-900/10 px-3 py-2 text-xs transition hover:bg-slate-900/5 focus-visible:outline-2 focus-visible:outline-sky-600 disabled:cursor-not-allowed disabled:opacity-40 ${className}`} {...props} />; }
export const selected = (value: boolean) => value ? '!bg-slate-900 !text-white' : 'text-slate-500';
