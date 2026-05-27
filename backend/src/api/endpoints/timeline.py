from fastapi import APIRouter, Query

from ...services.graph_service import graph_service

router = APIRouter()


@router.get("/{message_id}")
async def get_timeline(
    message_id: str,
    interval_seconds: int = Query(60, ge=10, le=3600),
    filtered: bool = Query(False),
):
    return graph_service.get_timeline(message_id, interval_seconds, filtered=filtered)
