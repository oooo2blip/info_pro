import networkx as nx
import numpy as np

from ..models.schemas import NodeMetrics


def compute_centrality(G: nx.DiGraph) -> list[NodeMetrics]:
    if G.number_of_nodes() == 0:
        return []

    pagerank = nx.pagerank(G, weight="weight")
    betweenness = nx.betweenness_centrality(G, weight="weight")
    degree_cent = nx.degree_centrality(G)

    pr_values = list(pagerank.values())
    bt_values = list(betweenness.values())
    dc_values = list(degree_cent.values())

    def normalize(val, values):
        mn, mx = min(values), max(values)
        if mx == mn:
            return 0.5
        return (val - mn) / (mx - mn)

    metrics = []
    for node in G.nodes():
        pr_norm = normalize(pagerank[node], pr_values)
        bt_norm = normalize(betweenness[node], bt_values)
        dc_norm = normalize(degree_cent[node], dc_values)
        influence = 0.4 * pr_norm + 0.3 * bt_norm + 0.3 * dc_norm

        metrics.append(NodeMetrics(
            user_id=node,
            pagerank=pagerank[node],
            betweenness_centrality=betweenness[node],
            degree_centrality=degree_cent[node],
            in_degree=G.in_degree(node),
            out_degree=G.out_degree(node),
            influence_score=influence,
        ))

    return metrics


def identify_key_nodes(metrics: list[NodeMetrics], percentile: float = 90) -> list[NodeMetrics]:
    if not metrics:
        return []
    scores = [m.influence_score for m in metrics]
    threshold = float(np.percentile(scores, percentile))
    return sorted(
        [m for m in metrics if m.influence_score >= threshold],
        key=lambda m: m.influence_score,
        reverse=True,
    )
