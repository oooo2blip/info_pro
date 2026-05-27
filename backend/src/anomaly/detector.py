import uuid
from collections import defaultdict

import networkx as nx

from ..models.enums import AnomalyType
from ..models.schemas import PropagationLog, AnomalyRecord, AnomalyConfig


class AnomalyDetector:
    def __init__(self, config: AnomalyConfig | None = None):
        self.config = config or AnomalyConfig()

    def detect_all(
        self,
        logs: list[PropagationLog],
        trees: dict[str, nx.DiGraph],
        propagation_graph: nx.DiGraph,
    ) -> list[AnomalyRecord]:
        anomalies = []
        anomalies.extend(self._detect_time_gap(logs, propagation_graph))
        anomalies.extend(self._detect_hop_count(trees))
        anomalies.extend(self._detect_repetition(logs))
        anomalies.sort(key=lambda a: ({"high": 0, "medium": 1, "low": 2}[a.severity], a.timestamp))
        return anomalies

    def _detect_time_gap(self, logs: list[PropagationLog], G: nx.DiGraph) -> list[AnomalyRecord]:
        anomalies = []
        user_first_ts: dict[tuple[str, str], float] = {}
        for log in sorted(logs, key=lambda l: l.timestamp):
            key = (log.message_id, log.user_id)
            if key not in user_first_ts:
                user_first_ts[key] = log.timestamp.timestamp()

        for log in logs:
            if not log.source_user:
                continue
            source_key = (log.message_id, log.source_user)
            source_ts = user_first_ts.get(source_key)
            if source_ts is None:
                continue
            gap = log.timestamp.timestamp() - source_ts
            if gap < 0:
                continue

            if gap < self.config.min_time_gap_seconds:
                severity = "high" if gap < 1.0 else "medium"
                anomalies.append(AnomalyRecord(
                    id=str(uuid.uuid4()),
                    type=AnomalyType.TIME_GAP,
                    severity=severity,
                    description=f"Abnormally fast propagation ({gap:.1f}s) from {log.source_user} to {log.user_id}",
                    involved_users=[log.source_user, log.user_id],
                    message_id=log.message_id,
                    timestamp=log.timestamp,
                    details={"time_gap_seconds": gap},
                ))
            elif gap > self.config.max_time_gap_seconds:
                anomalies.append(AnomalyRecord(
                    id=str(uuid.uuid4()),
                    type=AnomalyType.TIME_GAP,
                    severity="low",
                    description=f"Abnormally slow propagation ({gap/3600:.1f}h) from {log.source_user} to {log.user_id}",
                    involved_users=[log.source_user, log.user_id],
                    message_id=log.message_id,
                    timestamp=log.timestamp,
                    details={"time_gap_seconds": gap},
                ))

        return anomalies

    def _detect_hop_count(self, trees: dict[str, nx.DiGraph]) -> list[AnomalyRecord]:
        anomalies = []
        for msg_id, tree in trees.items():
            if tree.number_of_nodes() == 0:
                continue
            roots = [n for n in tree.nodes() if tree.in_degree(n) == 0]
            for root in roots:
                lengths = nx.single_source_shortest_path_length(tree, root)
                for node, depth in lengths.items():
                    if depth > self.config.max_hop_count:
                        ts_data = tree.nodes[node].get("timestamp")
                        anomalies.append(AnomalyRecord(
                            id=str(uuid.uuid4()),
                            type=AnomalyType.HOP_COUNT,
                            severity="medium",
                            description=f"Excessive hop count ({depth}) for {node} in message {msg_id}",
                            involved_users=[node],
                            message_id=msg_id,
                            timestamp=ts_data if ts_data else tree.nodes[root].get("timestamp"),
                            details={"hop_count": depth, "root": root},
                        ))
        return anomalies

    def _detect_repetition(self, logs: list[PropagationLog]) -> list[AnomalyRecord]:
        anomalies = []
        counts: dict[tuple[str, str], list[PropagationLog]] = defaultdict(list)
        for log in logs:
            counts[(log.user_id, log.message_id)].append(log)

        for (user_id, msg_id), user_logs in counts.items():
            if len(user_logs) > self.config.max_repetitions:
                severity = "high" if len(user_logs) > 10 else "medium"
                anomalies.append(AnomalyRecord(
                    id=str(uuid.uuid4()),
                    type=AnomalyType.REPETITION,
                    severity=severity,
                    description=f"User {user_id} propagated message {msg_id} {len(user_logs)} times",
                    involved_users=[user_id],
                    message_id=msg_id,
                    timestamp=user_logs[0].timestamp,
                    details={"count": len(user_logs)},
                ))

        return anomalies
