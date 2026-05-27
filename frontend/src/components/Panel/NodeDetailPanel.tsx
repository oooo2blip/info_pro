import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useStore } from '../../store';
import { api } from '../../api/client';

export function NodeDetailPanel() {
  const { selectedNode, selectNode } = useStore();
  const [detail, setDetail] = useState<any>(null);

  useEffect(() => {
    if (!selectedNode) return;
    api.getNodeDetail(selectedNode).then((res) => setDetail(res.data));
  }, [selectedNode]);

  if (!selectedNode || !detail?.metrics) return null;

  const m = detail.metrics;

  return (
    <aside className="w-72 bg-slate-800 border-l border-slate-700 overflow-y-auto shrink-0">
      <div className="p-3 border-b border-slate-700 flex justify-between items-center">
        <h3 className="text-sm font-medium text-slate-200">{selectedNode}</h3>
        <button onClick={() => selectNode(null)} className="text-slate-400 hover:text-slate-200">
          <X size={16} />
        </button>
      </div>

      <div className="p-3 space-y-3">
        <div>
          <h4 className="text-xs text-slate-400 mb-2">Influence Score</h4>
          <div className="text-2xl font-bold text-amber-400">{m.influence_score.toFixed(3)}</div>
        </div>

        <div>
          <h4 className="text-xs text-slate-400 mb-2">Centrality Metrics</h4>
          <MetricBar label="PageRank" value={m.pagerank} max={0.05} />
          <MetricBar label="Betweenness" value={m.betweenness_centrality} max={0.3} />
          <MetricBar label="Degree" value={m.degree_centrality} max={0.3} />
        </div>

        <div>
          <h4 className="text-xs text-slate-400 mb-2">Connectivity</h4>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <Stat label="In-degree" value={m.in_degree} />
            <Stat label="Out-degree" value={m.out_degree} />
            <Stat label="Originated" value={detail.messages_originated} />
            <Stat label="Forwarded" value={detail.messages_forwarded} />
          </div>
        </div>

        <div>
          <h4 className="text-xs text-slate-400 mb-1">Total Actions</h4>
          <span className="text-sm text-slate-200">{detail.total_actions}</span>
        </div>
      </div>
    </aside>
  );
}

function MetricBar({ label, value, max }: { label: string; value: number; max: number }) {
  const pct = Math.min((value / max) * 100, 100);
  return (
    <div className="mb-2">
      <div className="flex justify-between text-xs text-slate-400 mb-0.5">
        <span>{label}</span>
        <span>{value.toFixed(4)}</span>
      </div>
      <div className="h-1.5 bg-slate-700 rounded">
        <div className="h-full bg-indigo-500 rounded" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-slate-700/50 rounded p-2">
      <div className="text-slate-500">{label}</div>
      <div className="text-slate-200 font-medium">{value}</div>
    </div>
  );
}
