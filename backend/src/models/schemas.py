from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

from .enums import ActionType, AnomalyType


class PropagationLog(BaseModel):
    id: str
    user_id: str
    message_id: str
    timestamp: datetime
    source_user: Optional[str] = None
    action_type: ActionType


class GraphNode(BaseModel):
    id: str
    label: str
    degree: int = 0
    in_degree: int = 0
    out_degree: int = 0
    pagerank: float = 0.0
    betweenness: float = 0.0
    is_key_node: bool = False
    is_anomalous: bool = False
    group: Optional[int] = None


class GraphEdge(BaseModel):
    source: str
    target: str
    weight: float = 1.0
    avg_time_gap: float = 0.0
    message_ids: list[str] = Field(default_factory=list)
    is_anomalous: bool = False


class GraphData(BaseModel):
    nodes: list[GraphNode]
    edges: list[GraphEdge]
    metadata: dict = Field(default_factory=dict)


class AnomalyRecord(BaseModel):
    id: str
    type: AnomalyType
    severity: str
    description: str
    involved_users: list[str]
    message_id: str
    timestamp: datetime
    details: dict = Field(default_factory=dict)


class TimelineFrame(BaseModel):
    timestamp: datetime
    active_nodes: list[str]
    active_edges: list[dict]
    cumulative_reach: int


class NodeMetrics(BaseModel):
    user_id: str
    pagerank: float = 0.0
    betweenness_centrality: float = 0.0
    degree_centrality: float = 0.0
    in_degree: int = 0
    out_degree: int = 0
    influence_score: float = 0.0
    messages_originated: int = 0
    messages_forwarded: int = 0
    avg_propagation_speed: float = 0.0


class GenerateRequest(BaseModel):
    num_users: int = Field(default=200, ge=50, le=1000)
    num_messages: int = Field(default=20, ge=5, le=50)
    time_span_hours: int = Field(default=72, ge=1, le=720)
    avg_connections: float = Field(default=5.0, ge=2.0, le=20.0)
    anomaly_ratio: float = Field(default=0.05, ge=0.0, le=0.3)


class AnomalyConfig(BaseModel):
    min_time_gap_seconds: float = 2.0
    max_time_gap_seconds: float = 172800.0
    max_hop_count: int = 6
    max_repetitions: int = 4


class NetworkStats(BaseModel):
    node_count: int
    edge_count: int
    density: float
    avg_degree: float
    components: int
    avg_clustering: float
