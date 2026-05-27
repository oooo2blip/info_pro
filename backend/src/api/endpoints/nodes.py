from fastapi import APIRouter, Query

from ...services.graph_service import graph_service

router = APIRouter()


@router.get("/metrics")
async def get_metrics(
    sort_by: str = Query("influence_score"),
    top_n: int | None = Query(None),
):
    return graph_service.get_metrics(sort_by=sort_by, top_n=top_n)


@router.get("/key-nodes")
async def get_key_nodes(threshold: float = Query(90, ge=0, le=100)):
    return graph_service.get_key_nodes(threshold=threshold)


@router.get("/{user_id}")
async def get_node_detail(user_id: str):
    metrics = graph_service.get_metrics()
    for m in metrics:
        if m.user_id == user_id:
            logs = [l for l in graph_service.logs if l.user_id == user_id]
            return {
                "metrics": m,
                "messages_originated": sum(1 for l in logs if l.source_user is None),
                "messages_forwarded": sum(1 for l in logs if l.source_user is not None),
                "total_actions": len(logs),
            }
    return {"error": "User not found"}
