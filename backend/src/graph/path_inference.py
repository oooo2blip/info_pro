from collections import defaultdict

import networkx as nx

from ..models.schemas import PropagationLog


def infer_diffusion_tree(
    logs: list[PropagationLog],
    social_graph: nx.Graph,
    message_id: str,
) -> nx.DiGraph:
    msg_logs = sorted(
        [l for l in logs if l.message_id == message_id],
        key=lambda l: l.timestamp,
    )
    if not msg_logs:
        return nx.DiGraph()

    tree = nx.DiGraph()
    root_log = msg_logs[0]
    tree.add_node(root_log.user_id, timestamp=root_log.timestamp)
    activated: dict[str, float] = {root_log.user_id: root_log.timestamp.timestamp()}

    for log in msg_logs[1:]:
        if log.user_id in activated:
            continue

        candidates = []
        for node in tree.nodes():
            if node == log.user_id:
                continue
            is_neighbor = (
                social_graph.has_edge(node, log.user_id)
                if social_graph.has_node(node) and social_graph.has_node(log.user_id)
                else False
            )
            node_ts = activated.get(node, 0)
            if node_ts < log.timestamp.timestamp():
                candidates.append((node, node_ts, is_neighbor))

        parent = None
        if log.source_user and log.source_user in activated:
            if activated[log.source_user] < log.timestamp.timestamp():
                parent = log.source_user

        if parent is None and candidates:
            neighbor_candidates = [c for c in candidates if c[2]]
            if neighbor_candidates:
                parent = min(neighbor_candidates, key=lambda c: log.timestamp.timestamp() - c[1])[0]
            else:
                parent = min(candidates, key=lambda c: log.timestamp.timestamp() - c[1])[0]

        if parent is None:
            parent = root_log.user_id

        time_gap = log.timestamp.timestamp() - activated.get(parent, 0)
        tree.add_node(log.user_id, timestamp=log.timestamp)
        tree.add_edge(parent, log.user_id, time_gap=time_gap, message_id=message_id)
        activated[log.user_id] = log.timestamp.timestamp()

    return tree


def infer_all_trees(
    logs: list[PropagationLog],
    social_graph: nx.Graph,
) -> dict[str, nx.DiGraph]:
    message_ids = list({l.message_id for l in logs})
    trees = {}
    for msg_id in message_ids:
        trees[msg_id] = infer_diffusion_tree(logs, social_graph, msg_id)
    return trees
