import { useRef } from 'react';
import { Upload } from 'lucide-react';
import { useStore } from '../../store';
import { AnomalyPanel } from '../Panel/AnomalyPanel';
import type { ViewMode } from '../../types';

interface Props {
  onGenerate: () => void;
  onUpload: (file: File) => void;
}

export function Sidebar({ onGenerate, onUpload }: Props) {
  const {
    messageIds, selectedMessage, selectMessage,
    stats, loading, keyNodes, viewMode, setViewMode,
    comparisonData,
  } = useStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUpload(file);
      e.target.value = '';
    }
  };

  return (
    <aside className="w-64 bg-slate-800 border-r border-slate-700 flex flex-col overflow-y-auto shrink-0">
      <div className="p-3 border-b border-slate-700 space-y-2">
        <button
          onClick={onGenerate}
          disabled={loading}
          className="w-full py-2 px-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 text-white text-sm rounded font-medium transition-colors"
        >
          {loading ? 'Processing...' : 'Generate Simulation'}
        </button>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={loading}
          className="w-full py-2 px-3 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-600 text-slate-200 text-sm rounded font-medium transition-colors flex items-center justify-center gap-2"
        >
          <Upload size={14} />
          Upload Log File
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.json"
          onChange={handleFileChange}
          className="hidden"
        />
        <p className="text-xs text-slate-500">Supports .csv and .json formats</p>
      </div>

      <div className="p-3 border-b border-slate-700">
        <label className="text-xs text-slate-400 block mb-2">View Mode</label>
        <div className="flex gap-1">
          {(['original', 'filtered', 'comparison'] as ViewMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`flex-1 py-1.5 text-xs rounded font-medium transition-colors ${
                viewMode === mode
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              {mode === 'original' ? 'Raw' : mode === 'filtered' ? 'Clean' : 'Diff'}
            </button>
          ))}
        </div>
        {comparisonData && (
          <div className="mt-2 text-xs text-slate-500">
            Filtered: -{comparisonData.removed_nodes} nodes, -{comparisonData.removed_edges} edges
          </div>
        )}
      </div>

      {stats && (
        <div className="p-3 border-b border-slate-700 text-xs text-slate-400">
          <div className="grid grid-cols-2 gap-1">
            <span>Nodes: {stats.node_count}</span>
            <span>Edges: {stats.edge_count}</span>
            <span>Density: {stats.density.toFixed(4)}</span>
            <span>Components: {stats.components}</span>
          </div>
        </div>
      )}

      {messageIds.length > 0 && (
        <div className="p-3 border-b border-slate-700">
          <label className="text-xs text-slate-400 block mb-1">Message</label>
          <select
            value={selectedMessage || ''}
            onChange={(e) => selectMessage(e.target.value || null)}
            className="w-full bg-slate-700 text-slate-200 text-xs rounded px-2 py-1.5 border border-slate-600"
          >
            <option value="">All messages</option>
            {messageIds.map((id) => (
              <option key={id} value={id}>{id}</option>
            ))}
          </select>
        </div>
      )}

      {keyNodes.length > 0 && (
        <div className="p-3 border-b border-slate-700">
          <h3 className="text-xs font-medium text-slate-300 mb-2">Key Nodes (Top {keyNodes.length})</h3>
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {keyNodes.slice(0, 10).map((n) => (
              <div
                key={n.user_id}
                className="text-xs text-slate-400 flex justify-between cursor-pointer hover:text-slate-200"
                onClick={() => useStore.getState().selectNode(n.user_id)}
              >
                <span>{n.user_id}</span>
                <span className="text-amber-400">{n.influence_score.toFixed(3)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <AnomalyPanel />
    </aside>
  );
}
