from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import config
from .api.endpoints import graph, nodes, anomaly, simulation, timeline

app = FastAPI(title="Info Diffusion Simulator", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(simulation.router, prefix="/api/simulation", tags=["simulation"])
app.include_router(graph.router, prefix="/api/graph", tags=["graph"])
app.include_router(nodes.router, prefix="/api/nodes", tags=["nodes"])
app.include_router(anomaly.router, prefix="/api/anomaly", tags=["anomaly"])
app.include_router(timeline.router, prefix="/api/timeline", tags=["timeline"])


@app.get("/api/stats")
async def get_stats():
    from .services.graph_service import graph_service
    return graph_service.get_stats()
