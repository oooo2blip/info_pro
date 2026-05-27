import axios from 'axios';
import type { GenerateRequest, GraphData, AnomalyRecord, TimelineFrame, NodeMetrics, NetworkStats, ComparisonData } from '../types';

const client = axios.create({
  baseURL: '/api',
  timeout: 30000,
});

export const api = {
  generateData: (params: GenerateRequest) =>
    client.post<{ logs_count: number; message_ids: string[]; node_count: number; edge_count: number; filtered_node_count: number; filtered_edge_count: number; anomalies_count: number }>(
      '/simulation/generate', params
    ),

  uploadLogs: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return client.post<{ logs_count: number; message_ids: string[]; node_count: number; edge_count: number; filtered_node_count: number; filtered_edge_count: number; anomalies_count: number }>(
      '/simulation/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } }
    );
  },

  getNetwork: (messageId?: string, filtered?: boolean) =>
    client.get<GraphData>('/graph/network', { params: { message_id: messageId, filtered } }),

  getComparison: (messageId?: string) =>
    client.get<ComparisonData>('/graph/comparison', { params: { message_id: messageId } }),

  getDiffusionTree: (messageId: string, filtered?: boolean) =>
    client.get<GraphData>(`/graph/diffusion-tree/${messageId}`, { params: { filtered } }),

  getNodeMetrics: (sortBy?: string, topN?: number) =>
    client.get<NodeMetrics[]>('/nodes/metrics', { params: { sort_by: sortBy, top_n: topN } }),

  getKeyNodes: (threshold?: number) =>
    client.get<NodeMetrics[]>('/nodes/key-nodes', { params: { threshold } }),

  getNodeDetail: (userId: string) =>
    client.get<{ metrics: NodeMetrics; messages_originated: number; messages_forwarded: number; total_actions: number }>(
      `/nodes/${userId}`
    ),

  getAnomalies: (filters?: { type?: string; severity?: string; message_id?: string }) =>
    client.get<AnomalyRecord[]>('/anomaly', { params: filters }),

  getTimeline: (messageId: string, intervalSeconds?: number, filtered?: boolean) =>
    client.get<TimelineFrame[]>(`/timeline/${messageId}`, { params: { interval_seconds: intervalSeconds, filtered } }),

  getStats: () =>
    client.get<NetworkStats>('/stats'),
};
