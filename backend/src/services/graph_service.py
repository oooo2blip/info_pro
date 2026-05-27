from datetime import datetime

import networkx as nx

from ..models.schemas import (
    PropagationLog, GraphData, NodeMetrics, AnomalyRecord,
    AnomalyConfig, GenerateRequest, NetworkStats, TimelineFrame,
)
from ..generator.data_generator import DataGenerator
from ..graph.builder import build_propagation_graph, compute_time_gaps, graph_to_data
from ..graph.path_inference import infer_all_trees, infer_diffusion_tree
from ..graph.centrality import compute_centrality, identify_key_nodes
from ..anomaly.detector import AnomalyDetector


class GraphService:
    def __init__(self):
        self.logs: list[PropagationLog] = []
        self.filtered_logs: list[PropagationLog] = []
        self.social_graph: nx.Graph | None = None
        self.propagation_graph: nx.DiGraph | None = None
        self.filtered_graph: nx.DiGraph | None = None
        self.diffusion_trees: dict[str, nx.DiGraph] = {}
        self.filtered_trees: dict[str, nx.DiGraph] = {}
        self.metrics: list[NodeMetrics] = []
        self.filtered_metrics: list[NodeMetrics] = []
        self.key_nodes: list[NodeMetrics] = []
        self.anomalies: list[AnomalyRecord] = []
        self.anomaly_config = AnomalyConfig()
        self._anomalous_users: set[str] = set()
        self._anomalous_edges: set[tuple[str, str]] = set()

    def generate_data(self, request: GenerateRequest) -> dict:
        generator = DataGenerator(
            num_users=request.num_users,
            num_messages=request.num_messages,
            time_span_hours=request.time_span_hours,
            avg_connections=request.avg_connections,
            anomaly_ratio=request.anomaly_ratio,
        )
        self.logs, self.social_graph = generator.generate()
        self._analyze()
        message_ids = sorted({l.message_id for l in self.logs})
        return {
            "logs_count": len(self.logs),
            "message_ids": message_ids,
            "node_count": self.propagation_graph.number_of_nodes() if self.propagation_graph else 0,
            "edge_count": self.propagation_graph.number_of_edges() if self.propagation_graph else 0,
            "filtered_node_count": self.filtered_graph.number_of_nodes() if self.filtered_graph else 0,
            "filtered_edge_count": self.filtered_graph.number_of_edges() if self.filtered_graph else 0,
            "anomalies_count": len(self.anomalies),
        }

    def load_logs(self, logs: list[PropagationLog]) -> dict:
        self.logs = sorted(logs, key=lambda l: l.timestamp)
        all_users = {l.user_id for l in self.logs}
        if l_src := {l.source_user for l in self.logs if l.source_user}:
            all_users.update(l_src)
        self.social_graph = nx.Graph()
        self.social_graph.add_nodes_from(all_users)
        for log in self.logs:
            if log.source_user:
                self.social_graph.add_edge(log.source_user, log.user_id)

        self._analyze()
        message_ids = sorted({l.message_id for l in self.logs})
        return {
            "logs_count": len(self.logs),
            "message_ids": message_ids,
            "node_count": self.propagation_graph.number_of_nodes() if self.propagation_graph else 0,
            "edge_count": self.propagation_graph.number_of_edges() if self.propagation_graph else 0,
            "filtered_node_count": self.filtered_graph.number_of_nodes() if self.filtered_graph else 0,
            "filtered_edge_count": self.filtered_graph.number_of_edges() if self.filtered_graph else 0,
            "anomalies_count": len(self.anomalies),
        }

    def _analyze(self):
        self.propagation_graph = build_propagation_graph(self.logs)
        compute_time_gaps(self.logs, self.propagation_graph)
        self.diffusion_trees = infer_all_trees(self.logs, self.social_graph)
        self.metrics = compute_centrality(self.propagation_graph)
        self.key_nodes = identify_key_nodes(self.metrics)

        detector = AnomalyDetector(self.anomaly_config)
        self.anomalies = detector.detect_all(self.logs, self.diffusion_trees, self.propagation_graph)

        self._anomalous_users = set()
        self._anomalous_edges = set()
        for a in self.anomalies:
            self._anomalous_users.update(a.involved_users)
            if a.type.value == "time_gap" and len(a.involved_users) == 2:
                self._anomalous_edges.add((a.involved_users[0], a.involved_users[1]))

        for node in self.propagation_graph.nodes():
            key_ids = {m.user_id for m in self.key_nodes}
            self.propagation_graph.nodes[node]["is_key"] = node in key_ids
            self.propagation_graph.nodes[node]["is_anomalous"] = node in self._anomalous_users

        self._build_filtered_graph()

    def _build_filtered_graph(self):
        anomalous_log_users = set()
        anomalous_log_pairs = set()
        for a in self.anomalies:
            if a.type.value == "repetition":
                anomalous_log_users.add((a.involved_users[0], a.message_id))
            if a.type.value == "time_gap" and len(a.involved_users) == 2:
                anomalous_log_pairs.add((a.involved_users[0], a.involved_users[1], a.message_id))
            if a.type.value == "hop_count":
                for u in a.involved_users:
                    anomalous_log_users.add((u, a.message_id))

        self.filtered_logs = []
        seen_counts: dict[tuple[str, str], int] = {}
        for log in self.logs:
            key = (log.user_id, log.message_id)
            seen_counts[key] = seen_counts.get(key, 0) + 1
            if seen_counts[key] > self.anomaly_config.max_repetitions:
                continue
            if log.source_user:
                pair = (log.source_user, log.user_id, log.message_id)
                if pair in anomalous_log_pairs:
                    continue
            if key in anomalous_log_users and log.source_user:
                continue
            self.filtered_logs.append(log)

        self.filtered_graph = build_propagation_graph(self.filtered_logs)
        compute_time_gaps(self.filtered_logs, self.filtered_graph)
        self.filtered_trees = infer_all_trees(self.filtered_logs, self.social_graph)
        self.filtered_metrics = compute_centrality(self.filtered_graph)

    def get_network(self, message_id: str | None = None, filtered: bool = False) -> GraphData:
        graph = self.filtered_graph if filtered else self.propagation_graph
        trees = self.filtered_trees if filtered else self.diffusion_trees
        metrics = self.filtered_metrics if filtered else self.metrics

        if not graph:
            return GraphData(nodes=[], edges=[], metadata={})

        if message_id and message_id in trees:
            tree = trees[message_id]
            return graph_to_data(tree)

        key_ids = {m.user_id for m in self.key_nodes}
        graph_data = graph_to_data(graph, self._anomalous_users, self._anomalous_edges)

        metrics_map = {m.user_id: m for m in metrics}
        for node in graph_data.nodes:
            if node.id in metrics_map:
                node.pagerank = metrics_map[node.id].pagerank
                node.betweenness = metrics_map[node.id].betweenness_centrality
                node.is_key_node = node.id in key_ids

        return graph_data

    def get_diffusion_tree(self, message_id: str, filtered: bool = False) -> GraphData:
        trees = self.filtered_trees if filtered else self.diffusion_trees
        if message_id not in trees:
            return GraphData(nodes=[], edges=[], metadata={})
        tree = trees[message_id]
        return graph_to_data(tree)

    def get_comparison(self, message_id: str | None = None) -> dict:
        original = self.get_network(message_id=message_id, filtered=False)
        filtered = self.get_network(message_id=message_id, filtered=True)
        return {
            "original": original.model_dump(),
            "filtered": filtered.model_dump(),
            "removed_nodes": original.metadata.get("node_count", 0) - filtered.metadata.get("node_count", 0),
            "removed_edges": original.metadata.get("edge_count", 0) - filtered.metadata.get("edge_count", 0),
        }

    def get_metrics(self, sort_by: str = "influence_score", top_n: int | None = None) -> list[NodeMetrics]:
        sorted_metrics = sorted(self.metrics, key=lambda m: getattr(m, sort_by, 0), reverse=True)
        if top_n:
            return sorted_metrics[:top_n]
        return sorted_metrics

    def get_key_nodes(self, threshold: float = 90) -> list[NodeMetrics]:
        return identify_key_nodes(self.metrics, threshold)

    def get_anomalies(
        self,
        anomaly_type: str | None = None,
        severity: str | None = None,
        message_id: str | None = None,
    ) -> list[AnomalyRecord]:
        result = self.anomalies
        if anomaly_type:
            result = [a for a in result if a.type.value == anomaly_type]
        if severity:
            result = [a for a in result if a.severity == severity]
        if message_id:
            result = [a for a in result if a.message_id == message_id]
        return result

    def get_timeline(self, message_id: str, interval_seconds: int = 60, filtered: bool = False) -> list[TimelineFrame]:
        logs_source = self.filtered_logs if filtered else self.logs
        msg_logs = sorted(
            [l for l in logs_source if l.message_id == message_id],
            key=lambda l: l.timestamp,
        )
        if not msg_logs:
            return []

        start_ts = msg_logs[0].timestamp.timestamp()
        end_ts = msg_logs[-1].timestamp.timestamp()

        frames = []
        current_ts = start_ts

        while current_ts <= end_ts + interval_seconds:
            frame_logs = [l for l in msg_logs if l.timestamp.timestamp() <= current_ts]
            active_nodes = {l.user_id for l in frame_logs}
            active_edges = [
                {"source": l.source_user, "target": l.user_id, "message_id": l.message_id}
                for l in frame_logs
                if l.source_user
            ]
            frames.append(TimelineFrame(
                timestamp=datetime.fromtimestamp(current_ts),
                active_nodes=list(active_nodes),
                active_edges=active_edges,
                cumulative_reach=len(active_nodes),
            ))
            current_ts += interval_seconds

        return frames

    def get_logs(self, message_id: str | None = None, limit: int = 100, offset: int = 0) -> list[PropagationLog]:
        result = self.logs
        if message_id:
            result = [l for l in result if l.message_id == message_id]
        return result[offset:offset + limit]

    def get_stats(self) -> dict:
        if not self.propagation_graph:
            return NetworkStats(
                node_count=0, edge_count=0, density=0,
                avg_degree=0, components=0, avg_clustering=0,
            ).model_dump()
        G = self.propagation_graph
        undirected = G.to_undirected()
        return NetworkStats(
            node_count=G.number_of_nodes(),
            edge_count=G.number_of_edges(),
            density=nx.density(G),
            avg_degree=sum(d for _, d in G.degree()) / max(G.number_of_nodes(), 1),
            components=nx.number_connected_components(undirected),
            avg_clustering=nx.average_clustering(undirected),
        ).model_dump()

    def update_anomaly_config(self, config: AnomalyConfig) -> AnomalyConfig:
        self.anomaly_config = config
        if self.logs:
            detector = AnomalyDetector(config)
            self.anomalies = detector.detect_all(self.logs, self.diffusion_trees, self.propagation_graph)
            self._anomalous_users = set()
            self._anomalous_edges = set()
            for a in self.anomalies:
                self._anomalous_users.update(a.involved_users)
                if a.type.value == "time_gap" and len(a.involved_users) == 2:
                    self._anomalous_edges.add((a.involved_users[0], a.involved_users[1]))
            self._build_filtered_graph()
        return self.anomaly_config


graph_service = GraphService()
