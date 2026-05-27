import random
import uuid
from datetime import datetime, timedelta

import networkx as nx
import numpy as np

from ..models.enums import ActionType
from ..models.schemas import PropagationLog


class DataGenerator:
    def __init__(
        self,
        num_users: int = 200,
        num_messages: int = 20,
        time_span_hours: int = 72,
        avg_connections: float = 5.0,
        anomaly_ratio: float = 0.05,
        seed: int | None = None,
    ):
        self.num_users = num_users
        self.num_messages = num_messages
        self.time_span_hours = time_span_hours
        self.avg_connections = avg_connections
        self.anomaly_ratio = anomaly_ratio
        self.rng = random.Random(seed)
        self.np_rng = np.random.default_rng(seed)
        self.social_graph: nx.Graph | None = None
        self.activity_levels: dict[str, float] = {}

    def generate(self) -> tuple[list[PropagationLog], nx.Graph]:
        self._build_social_network()
        self._assign_activity_levels()
        logs = []
        for i in range(self.num_messages):
            msg_id = f"msg_{i:03d}"
            msg_logs = self._simulate_message_propagation(msg_id)
            logs.extend(msg_logs)
        num_anomalies = int(len(logs) * self.anomaly_ratio)
        anomaly_logs = self._inject_anomalies(logs, num_anomalies)
        logs.extend(anomaly_logs)
        logs.sort(key=lambda l: l.timestamp)
        return logs, self.social_graph

    def _build_social_network(self):
        m = max(2, int(self.avg_connections / 2))
        self.social_graph = nx.barabasi_albert_graph(self.num_users, m, seed=self.rng.randint(0, 99999))
        mapping = {i: f"user_{i:04d}" for i in range(self.num_users)}
        self.social_graph = nx.relabel_nodes(self.social_graph, mapping)

    def _assign_activity_levels(self):
        alphas = self.np_rng.pareto(1.5, self.num_users) + 1
        alphas = alphas / alphas.max()
        for i, node in enumerate(self.social_graph.nodes()):
            self.activity_levels[node] = float(alphas[i])

    def _simulate_message_propagation(self, message_id: str) -> list[PropagationLog]:
        nodes = list(self.social_graph.nodes())
        weights = [self.activity_levels[n] for n in nodes]
        total = sum(weights)
        probs = [w / total for w in weights]
        originator = self.np_rng.choice(nodes, p=probs)

        base_time = datetime(2025, 1, 1) + timedelta(
            hours=self.rng.uniform(0, self.time_span_hours * 0.3)
        )

        logs = []
        logs.append(PropagationLog(
            id=str(uuid.uuid4()),
            user_id=originator,
            message_id=message_id,
            timestamp=base_time,
            source_user=None,
            action_type=ActionType.SHARE,
        ))

        activated = {originator: base_time}
        newly_activated = [originator]
        max_steps = 15

        for step in range(max_steps):
            if not newly_activated:
                break
            next_activated = []
            for node in newly_activated:
                neighbors = list(self.social_graph.neighbors(node))
                for neighbor in neighbors:
                    if neighbor in activated:
                        continue
                    propagation_prob = min(0.15 + 0.4 * self.activity_levels[neighbor], 0.85)
                    if self.rng.random() < propagation_prob:
                        delay_seconds = self.np_rng.exponential(600)
                        ts = activated[node] + timedelta(seconds=float(delay_seconds))
                        if ts > base_time + timedelta(hours=self.time_span_hours):
                            continue
                        action = self.rng.choices(
                            [ActionType.FORWARD, ActionType.COMMENT],
                            weights=[0.7, 0.3],
                        )[0]
                        logs.append(PropagationLog(
                            id=str(uuid.uuid4()),
                            user_id=neighbor,
                            message_id=message_id,
                            timestamp=ts,
                            source_user=node,
                            action_type=action,
                        ))
                        activated[neighbor] = ts
                        next_activated.append(neighbor)
            newly_activated = next_activated

        return logs

    def _inject_anomalies(self, existing_logs: list[PropagationLog], count: int) -> list[PropagationLog]:
        if not existing_logs or count <= 0:
            return []

        anomaly_logs = []
        nodes = list(self.social_graph.nodes())
        message_ids = list({l.message_id for l in existing_logs})

        per_type = count // 3

        # Time-gap anomalies: near-zero delay (bot behavior)
        for _ in range(per_type):
            base_log = self.rng.choice(existing_logs)
            delay = self.rng.uniform(0.1, 1.5)
            ts = base_log.timestamp + timedelta(seconds=delay)
            target = self.rng.choice(nodes)
            anomaly_logs.append(PropagationLog(
                id=str(uuid.uuid4()),
                user_id=target,
                message_id=base_log.message_id,
                timestamp=ts,
                source_user=base_log.user_id,
                action_type=ActionType.FORWARD,
            ))

        # Hop-count anomalies: distant node with no short path
        for _ in range(per_type):
            msg_id = self.rng.choice(message_ids)
            source = self.rng.choice(nodes)
            candidates = [n for n in nodes if n != source]
            target = self.rng.choice(candidates)
            ts = datetime(2025, 1, 1) + timedelta(
                hours=self.rng.uniform(0, self.time_span_hours)
            )
            anomaly_logs.append(PropagationLog(
                id=str(uuid.uuid4()),
                user_id=target,
                message_id=msg_id,
                timestamp=ts,
                source_user=source,
                action_type=ActionType.FORWARD,
            ))

        # Repetition anomalies: same user forwarding same message multiple times
        for _ in range(count - 2 * per_type):
            base_log = self.rng.choice(existing_logs)
            repeat_count = self.rng.randint(5, 12)
            for r in range(repeat_count):
                delay = self.rng.uniform(60, 600)
                ts = base_log.timestamp + timedelta(seconds=delay * (r + 1))
                anomaly_logs.append(PropagationLog(
                    id=str(uuid.uuid4()),
                    user_id=base_log.user_id,
                    message_id=base_log.message_id,
                    timestamp=ts,
                    source_user=base_log.source_user,
                    action_type=base_log.action_type,
                ))

        return anomaly_logs
