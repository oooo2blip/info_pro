import { useStore } from '../../store';

export function AnomalyPanel() {
  const { anomalies, highlightAnomaly, highlightedAnomalyId } = useStore();

  if (anomalies.length === 0) return null;

  const grouped = {
    high: anomalies.filter((a) => a.severity === 'high'),
    medium: anomalies.filter((a) => a.severity === 'medium'),
    low: anomalies.filter((a) => a.severity === 'low'),
  };

  return (
    <div className="p-3 flex-1 overflow-y-auto">
      <h3 className="text-xs font-medium text-slate-300 mb-2">
        Anomalies ({anomalies.length})
      </h3>
      <div className="space-y-2">
        {(['high', 'medium', 'low'] as const).map((severity) => {
          const items = grouped[severity];
          if (items.length === 0) return null;
          return (
            <div key={severity}>
              <div className="flex items-center gap-1 mb-1">
                <span className={`w-2 h-2 rounded-full ${
                  severity === 'high' ? 'bg-red-500' :
                  severity === 'medium' ? 'bg-amber-500' : 'bg-blue-500'
                }`} />
                <span className="text-xs text-slate-400 capitalize">{severity} ({items.length})</span>
              </div>
              <div className="space-y-0.5 ml-3">
                {items.slice(0, 5).map((a) => (
                  <div
                    key={a.id}
                    onClick={() => highlightAnomaly(highlightedAnomalyId === a.id ? null : a.id)}
                    className={`text-xs p-1.5 rounded cursor-pointer transition-colors ${
                      highlightedAnomalyId === a.id
                        ? 'bg-slate-600 text-slate-200'
                        : 'text-slate-400 hover:bg-slate-700 hover:text-slate-300'
                    }`}
                  >
                    <div className="truncate">{a.description}</div>
                    <div className="text-slate-500 mt-0.5">{a.type} | {a.message_id}</div>
                  </div>
                ))}
                {items.length > 5 && (
                  <div className="text-xs text-slate-500 pl-1.5">+{items.length - 5} more</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
