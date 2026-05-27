import { useEffect, useRef } from 'react';
import { Play, Pause, SkipForward, SkipBack } from 'lucide-react';
import { useStore } from '../../store';
import type { ViewMode } from '../../types';

export function TimelineView() {
  const {
    timelineFrames, filteredTimelineFrames,
    currentFrameIndex, setCurrentFrameIndex,
    isPlaying, togglePlayback, playbackSpeed, setPlaybackSpeed,
    selectedMessage, viewMode, setViewMode,
  } = useStore();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const activeFrames = viewMode === 'filtered' ? filteredTimelineFrames : timelineFrames;

  useEffect(() => {
    if (isPlaying && activeFrames.length > 0) {
      intervalRef.current = setInterval(() => {
        const store = useStore.getState();
        const frames = store.viewMode === 'filtered' ? store.filteredTimelineFrames : store.timelineFrames;
        setCurrentFrameIndex(
          store.currentFrameIndex >= frames.length - 1
            ? 0
            : store.currentFrameIndex + 1
        );
      }, 1000 / playbackSpeed);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isPlaying, playbackSpeed, activeFrames.length, setCurrentFrameIndex]);

  if (!selectedMessage || activeFrames.length === 0) {
    return (
      <div className="h-16 bg-slate-800 border-t border-slate-700 flex items-center justify-center text-xs text-slate-500">
        Select a message to view propagation timeline
      </div>
    );
  }

  const frame = activeFrames[currentFrameIndex];
  const origTotal = timelineFrames.length > 0 ? timelineFrames[timelineFrames.length - 1]?.cumulative_reach || 0 : 0;
  const filtTotal = filteredTimelineFrames.length > 0 ? filteredTimelineFrames[filteredTimelineFrames.length - 1]?.cumulative_reach || 0 : 0;

  return (
    <div className="h-24 bg-slate-800 border-t border-slate-700 flex items-center px-4 gap-3 shrink-0">
      <div className="flex flex-col items-center gap-1">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setCurrentFrameIndex(Math.max(0, currentFrameIndex - 1))}
            className="p-1 text-slate-400 hover:text-slate-200"
          >
            <SkipBack size={14} />
          </button>
          <button
            onClick={togglePlayback}
            className="p-1.5 bg-indigo-600 hover:bg-indigo-500 rounded text-white"
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
          </button>
          <button
            onClick={() => setCurrentFrameIndex(Math.min(activeFrames.length - 1, currentFrameIndex + 1))}
            className="p-1 text-slate-400 hover:text-slate-200"
          >
            <SkipForward size={14} />
          </button>
        </div>
        <div className="flex gap-0.5">
          {[0.5, 1, 2, 5].map((speed) => (
            <button
              key={speed}
              onClick={() => setPlaybackSpeed(speed)}
              className={`px-1 py-0.5 text-[10px] rounded ${
                playbackSpeed === speed ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {speed}x
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 flex flex-col gap-1">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs text-slate-500">Timeline Source:</span>
          {(['original', 'filtered'] as ViewMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`px-2 py-0.5 text-xs rounded font-medium transition-colors ${
                viewMode === mode
                  ? mode === 'filtered'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-indigo-600 text-white'
                  : 'bg-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              {mode === 'original' ? 'Original' : 'Filtered'}
            </button>
          ))}
          <button
            onClick={() => setViewMode('comparison')}
            className={`px-2 py-0.5 text-xs rounded font-medium transition-colors ${
              viewMode === 'comparison'
                ? 'bg-purple-600 text-white'
                : 'bg-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            Compare
          </button>
          <span className="text-xs text-slate-500 ml-auto">
            Original: {origTotal} nodes | Filtered: {filtTotal} nodes
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={activeFrames.length - 1}
          value={currentFrameIndex}
          onChange={(e) => setCurrentFrameIndex(Number(e.target.value))}
          className="w-full h-1.5 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-indigo-500"
        />
        <div className="flex justify-between text-xs text-slate-500">
          <span>Frame {currentFrameIndex + 1} / {activeFrames.length}</span>
          <span>Reach: {frame?.cumulative_reach || 0} nodes</span>
        </div>
      </div>
    </div>
  );
}
