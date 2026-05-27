from enum import Enum


class ActionType(str, Enum):
    SHARE = "share"
    FORWARD = "forward"
    COMMENT = "comment"


class AnomalyType(str, Enum):
    TIME_GAP = "time_gap"
    HOP_COUNT = "hop_count"
    REPETITION = "repetition"
