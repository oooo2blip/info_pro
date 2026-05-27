import { create } from 'zustand';
import type { GraphData, AnomalyRecord, TimelineFrame, NodeMetrics, NetworkStats, ViewMode, ComparisonData } from '../types';

interface AppState {
  graphData: GraphData | null;
  filteredGraphData: GraphData | null;
  comparisonData: ComparisonData | null;
  viewMode: ViewMode;
  selectedNode: string | null;
  selectedMessage: string | null;
  messageIds: string[];
  timelineFrames: TimelineFrame[];
  filteredTimelineFrames: TimelineFrame[];
  currentFrameIndex: number;
  isPlaying: boolean;
  playbackSpeed: number;
  anomalies: AnomalyRecord[];
  keyNodes: NodeMetrics[];
  stats: NetworkStats | null;
  highlightedAnomalyId: string | null;
  loading: boolean;

  setGraphData: (data: GraphData) => void;
  setFilteredGraphData: (data: GraphData) => void;
  setComparisonData: (data: ComparisonData) => void;
  setViewMode: (mode: ViewMode) => void;
  selectNode: (nodeId: string | null) => void;
  selectMessage: (messageId: string | null) => void;
  setMessageIds: (ids: string[]) => void;
  setTimelineFrames: (frames: TimelineFrame[]) => void;
  setFilteredTimelineFrames: (frames: TimelineFrame[]) => void;
  setCurrentFrameIndex: (index: number) => void;
  togglePlayback: () => void;
  setPlaybackSpeed: (speed: number) => void;
  setAnomalies: (anomalies: AnomalyRecord[]) => void;
  setKeyNodes: (nodes: NodeMetrics[]) => void;
  setStats: (stats: NetworkStats) => void;
  highlightAnomaly: (id: string | null) => void;
  setLoading: (loading: boolean) => void;
}

export const useStore = create<AppState>((set) => ({
  graphData: null,
  filteredGraphData: null,
  comparisonData: null,
  viewMode: 'original',
  selectedNode: null,
  selectedMessage: null,
  messageIds: [],
  timelineFrames: [],
  filteredTimelineFrames: [],
  currentFrameIndex: 0,
  isPlaying: false,
  playbackSpeed: 1,
  anomalies: [],
  keyNodes: [],
  stats: null,
  highlightedAnomalyId: null,
  loading: false,

  setGraphData: (data) => set({ graphData: data }),
  setFilteredGraphData: (data) => set({ filteredGraphData: data }),
  setComparisonData: (data) => set({ comparisonData: data }),
  setViewMode: (mode) => set({ viewMode: mode, currentFrameIndex: 0, isPlaying: false }),
  selectNode: (nodeId) => set({ selectedNode: nodeId }),
  selectMessage: (messageId) => set({ selectedMessage: messageId, currentFrameIndex: 0, isPlaying: false }),
  setMessageIds: (ids) => set({ messageIds: ids }),
  setTimelineFrames: (frames) => set({ timelineFrames: frames }),
  setFilteredTimelineFrames: (frames) => set({ filteredTimelineFrames: frames }),
  setCurrentFrameIndex: (index) => set({ currentFrameIndex: index }),
  togglePlayback: () => set((state) => ({ isPlaying: !state.isPlaying })),
  setPlaybackSpeed: (speed) => set({ playbackSpeed: speed }),
  setAnomalies: (anomalies) => set({ anomalies }),
  setKeyNodes: (nodes) => set({ keyNodes: nodes }),
  setStats: (stats) => set({ stats }),
  highlightAnomaly: (id) => set({ highlightedAnomalyId: id }),
  setLoading: (loading) => set({ loading }),
}));
