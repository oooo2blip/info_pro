export interface GraphNode {
  id: string;
  label: string;
  degree: number;
  in_degree: number;
  out_degree: number;
  pagerank: number;
  betweenness: number;
  is_key_node: boolean;
  is_anomalous: boolean;
  group: number | null;
  x?: number;
  y?: number;
  fx?: number | null;
  fy?: number | null;
}

export interface GraphEdge {
  source: string | GraphNode;
  target: string | GraphNode;
  weight: number;
  avg_time_gap: number;
  message_ids: string[];
  is_anomalous: boolean;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  metadata: Record<string, number>;
}

export interface AnomalyRecord {
  id: string;
  type: 'time_gap' | 'hop_count' | 'repetition';
  severity: 'low' | 'medium' | 'high';
  description: string;
  involved_users: string[];
  message_id: string;
  timestamp: string;
  details: Record<string, unknown>;
}

export interface TimelineFrame {
  timestamp: string;
  active_nodes: string[];
  active_edges: { source: string; target: string; message_id: string }[];
  cumulative_reach: number;
}

export interface NodeMetrics {
  user_id: string;
  pagerank: number;
  betweenness_centrality: number;
  degree_centrality: number;
  in_degree: number;
  out_degree: number;
  influence_score: number;
  messages_originated: number;
  messages_forwarded: number;
  avg_propagation_speed: number;
}

export interface GenerateRequest {
  num_users: number;
  num_messages: number;
  time_span_hours: number;
  avg_connections: number;
  anomaly_ratio: number;
}

export interface NetworkStats {
  node_count: number;
  edge_count: number;
  density: number;
  avg_degree: number;
  components: number;
  avg_clustering: number;
}

export type ViewMode = 'original' | 'filtered' | 'comparison';

export interface ComparisonData {
  original: GraphData;
  filtered: GraphData;
  removed_nodes: number;
  removed_edges: number;
}
