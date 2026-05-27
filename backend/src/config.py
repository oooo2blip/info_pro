from dataclasses import dataclass, field


@dataclass
class AppConfig:
    host: str = "0.0.0.0"
    port: int = 8000
    cors_origins: list[str] = field(default_factory=lambda: ["http://localhost:5173"])
    min_time_gap_seconds: float = 2.0
    max_time_gap_seconds: float = 172800.0
    max_hop_count: int = 6
    max_repetitions: int = 4


config = AppConfig()
