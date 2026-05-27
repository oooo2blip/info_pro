from fastapi import APIRouter, Query

from ...services.graph_service import graph_service

router = APIRouter()


@router.get("/network")
async def get_network(
    message_id: str | None = Query(None),
    filtered: bool = Query(False),
):
    return graph_service.get_network(message_id=message_id, filtered=filtered)


@router.get("/diffusion-tree/{message_id}")
async def get_diffusion_tree(message_id: str, filtered: bool = Query(False)):
    return graph_service.get_diffusion_tree(message_id, filtered=filtered)


@router.get("/comparison")
async def get_comparison(message_id: str | None = Query(None)):
    return graph_service.get_comparison(message_id=message_id)
