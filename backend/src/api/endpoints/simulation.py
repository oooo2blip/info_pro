import csv
import io
import json
import uuid
from datetime import datetime

from fastapi import APIRouter, Query, UploadFile, File, HTTPException

from ...models.enums import ActionType
from ...models.schemas import GenerateRequest, PropagationLog
from ...services.graph_service import graph_service

router = APIRouter()


@router.post("/generate")
async def generate_simulation(request: GenerateRequest):
    return graph_service.generate_data(request)


@router.post("/upload")
async def upload_logs(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(400, "No file provided")

    content = await file.read()
    text = content.decode("utf-8")

    filename = file.filename.lower()
    if filename.endswith(".json"):
        logs = _parse_json(text)
    elif filename.endswith(".csv"):
        logs = _parse_csv(text)
    else:
        raise HTTPException(400, "Unsupported file format. Use .csv or .json")

    if not logs:
        raise HTTPException(400, "No valid propagation logs found in file")

    result = graph_service.load_logs(logs)
    return result


@router.get("/logs")
async def get_logs(
    message_id: str | None = Query(None),
    limit: int = Query(100, ge=1, le=10000),
    offset: int = Query(0, ge=0),
):
    return graph_service.get_logs(message_id=message_id, limit=limit, offset=offset)


def _parse_json(text: str) -> list[PropagationLog]:
    data = json.loads(text)
    if isinstance(data, dict):
        data = data.get("logs", data.get("data", []))
    logs = []
    for item in data:
        logs.append(_dict_to_log(item))
    return logs


def _parse_csv(text: str) -> list[PropagationLog]:
    reader = csv.DictReader(io.StringIO(text))
    logs = []
    for row in reader:
        logs.append(_dict_to_log(row))
    return logs


def _dict_to_log(row: dict) -> PropagationLog:
    user_id = row.get("user_id") or row.get("userId") or row.get("user") or ""
    message_id = row.get("message_id") or row.get("messageId") or row.get("msg_id") or ""
    source_user = row.get("source_user") or row.get("sourceUser") or row.get("source") or None
    action_str = row.get("action_type") or row.get("actionType") or row.get("action") or "forward"
    ts_raw = row.get("timestamp") or row.get("time") or row.get("ts") or ""
    log_id = row.get("id") or str(uuid.uuid4())

    if source_user in ("", "null", "None", "none"):
        source_user = None

    try:
        action_type = ActionType(action_str.lower())
    except ValueError:
        action_type = ActionType.FORWARD

    if isinstance(ts_raw, (int, float)):
        timestamp = datetime.fromtimestamp(float(ts_raw))
    else:
        try:
            timestamp = datetime.fromisoformat(str(ts_raw).replace("Z", "+00:00"))
        except ValueError:
            from dateutil.parser import parse
            timestamp = parse(str(ts_raw))

    return PropagationLog(
        id=log_id,
        user_id=user_id,
        message_id=message_id,
        timestamp=timestamp,
        source_user=source_user,
        action_type=action_type,
    )
