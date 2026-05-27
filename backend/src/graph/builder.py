from collections import defaultdict

import networkx as nx

from ..models.schemas import PropagationLog, GraphNode, GraphEdge, GraphData


def build_propagation_graph(logs: list[PropagationLog]) -> nx.DiGraph:
    G = nx.DiGraph()
    edge_data: dict[tuple[str, str], dict] = defaultdict(
        lambda: {"weight": 0, "time_gaps": [], "message_ids": set()}
    )

    for log in logs:
        if not G.has_node(log.user_id):
            G.add_node(log.user_id)
        if log.source_user and log.source_user != log.user_id:
            if not G.has_node(log.source_user):
                G.add_node(log.source_user)
            key = (log.source_user, log.user_id)
            edge_data[key]["weight"] += 1
            edge_data[key]["message_ids"].add(log.message_id)

    for (src, tgt), data in edge_data.items():
        G.add_edge(
            src, tgt,
            weight=data["weight"],
            message_ids=list(data["message_ids"]),
            avg_time_gap=0.0,
        )

    return G


def compute_time_gaps(logs: list[PropagationLog], G: nx.DiGraph):
    log_times: dict[tuple[str, str], list[float]] = defaultdict(list)
    user_timestamps: dict[str, list[float]] = defaultdict(list)

    for log in logs:
        ts = log.timestamp.timestamp()
        user_timestamps[log.user_id].append(ts)

    for log in logs:
        if log.source_user and G.has_edge(log.source_user, log.user_id):
            source_times = user_timestamps.get(log.source_user, [])
            valid_times = [t for t in source_times if t <= log.timestamp.timestamp()]
            if valid_times:
                latest_source = max(valid_times)
                gap = log.timestamp.timestamp() - latest_source
                log_times[(log.source_user, log.user_id)].append(gap)

    for (src, tgt), gaps in log_times.items():
        if G.has_edge(src, tgt) and gaps:
            G[src][tgt]["avg_time_gap"] = sum(gaps) / len(gaps)


def graph_to_data(G: nx.DiGraph, anomalous_nodes: set[str] | None = None, anomalous_edges: set[tuple[str, str]] | None = None) -> GraphData:
    anomalous_nodes = anomalous_nodes or set()
    anomalous_edges = anomalous_edges or set()

    nodes = []
    for node in G.nodes():
        nodes.append(GraphNode(
            id=node,
            label=node,
            degree=G.degree(node),
            in_degree=G.in_degree(node),
            out_degree=G.out_degree(node),
            is_anomalous=node in anomalous_nodes,
        ))

    edges = []
    for src, tgt, data in G.edges(data=True):
        edges.append(GraphEdge(
            source=src,
            target=tgt,
            weight=data.get("weight", 1),
            avg_time_gap=data.get("avg_time_gap", 0),
            message_ids=data.get("message_ids", []),
            is_anomalous=(src, tgt) in anomalous_edges,
        ))

    metadata = {
        "node_count": G.number_of_nodes(),
        "edge_count": G.number_of_edges(),
        "density": nx.density(G),
    }

    return GraphData(nodes=nodes, edges=edges, metadata=metadata)
