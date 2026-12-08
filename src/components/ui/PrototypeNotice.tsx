export function PrototypeNotice({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return null;
  }

  return (
    <p className="text-[11px] text-slate-400">
      Academic Project Prototype — Not an Official LPU Service
    </p>
  );
}
