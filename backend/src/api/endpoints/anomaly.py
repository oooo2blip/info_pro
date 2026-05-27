from fastapi import APIRouter, Query

from ...models.schemas import AnomalyConfig
from ...services.graph_service import graph_service

router = APIRouter()


@router.get("")
async def get_anomalies(
    type: str | None = Query(None),
    severity: str | None = Query(None),
    message_id: str | None = Query(None),
):
    return graph_service.get_anomalies(
        anomaly_type=type, severity=severity, message_id=message_id
    )


@router.put("/config")
async def update_anomaly_config(config: AnomalyConfig):
    return graph_service.update_anomaly_config(config)
