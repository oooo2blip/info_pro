import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { ForceGraph } from '../Graph/ForceGraph';
import { ComparisonGraph } from '../Graph/ComparisonGraph';
import { TimelineView } from '../Timeline/TimelineView';
import { NodeDetailPanel } from '../Panel/NodeDetailPanel';
import { useStore } from '../../store';

interface Props {
  onGenerate: () => void;
  onUpload: (file: File) => void;
}

export function MainLayout({ onGenerate, onUpload }: Props) {
  const selectedNode = useStore((s) => s.selectedNode);
  const viewMode = useStore((s) => s.viewMode);

  return (
    <div className="flex flex-col h-screen">
      <Header />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar onGenerate={onGenerate} onUpload={onUpload} />
        <div className="flex-1 flex flex-col relative">
          <div className="flex-1 relative">
            {viewMode === 'comparison' ? <ComparisonGraph /> : <ForceGraph />}
          </div>
          <TimelineView />
        </div>
        {selectedNode && <NodeDetailPanel />}
      </div>
    </div>
  );
}
