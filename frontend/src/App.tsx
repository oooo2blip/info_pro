import { useCallback, useEffect } from 'react';
import { MainLayout } from './components/Layout/MainLayout';
import { api } from './api/client';
import { useStore } from './store';

function App() {
  const {
    setGraphData, setFilteredGraphData, setComparisonData,
    setMessageIds, setAnomalies, setKeyNodes, setStats,
    setLoading, setTimelineFrames, setFilteredTimelineFrames,
    selectedMessage,
  } = useStore();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [networkRes, filteredRes, anomaliesRes, keyNodesRes, statsRes, comparisonRes] = await Promise.all([
        api.getNetwork(undefined, false),
        api.getNetwork(undefined, true),
        api.getAnomalies(),
        api.getKeyNodes(),
        api.getStats(),
        api.getComparison(),
      ]);
      setGraphData(networkRes.data);
      setFilteredGraphData(filteredRes.data);
      setComparisonData(comparisonRes.data);
      setAnomalies(anomaliesRes.data);
      setKeyNodes(keyNodesRes.data);
      setStats(statsRes.data);
    } catch {
      // Data not generated yet
    } finally {
      setLoading(false);
    }
  }, [setGraphData, setFilteredGraphData, setComparisonData, setAnomalies, setKeyNodes, setStats, setLoading]);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    if (!selectedMessage) {
      setTimelineFrames([]);
      setFilteredTimelineFrames([]);
      return;
    }
    Promise.all([
      api.getTimeline(selectedMessage, 120, false),
      api.getTimeline(selectedMessage, 120, true),
    ]).then(([origRes, filtRes]) => {
      setTimelineFrames(origRes.data);
      setFilteredTimelineFrames(filtRes.data);
    });
  }, [selectedMessage, setTimelineFrames, setFilteredTimelineFrames]);

  const handleGenerate = async () => {
    setLoading(true);
    const res = await api.generateData({
      num_users: 200,
      num_messages: 15,
      time_span_hours: 72,
      avg_connections: 5,
      anomaly_ratio: 0.05,
    });
    setMessageIds(res.data.message_ids);
    await loadData();
  };

  const handleUpload = async (file: File) => {
    setLoading(true);
    try {
      const res = await api.uploadLogs(file);
      setMessageIds(res.data.message_ids);
      await loadData();
    } catch {
      // handle error
    } finally {
      setLoading(false);
    }
  };

  return <MainLayout onGenerate={handleGenerate} onUpload={handleUpload} />;
}

export default App;
