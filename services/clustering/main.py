"""Internal K-Means service. Business rules and validation are added in a later phase."""

from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI(title="SPK Magang SI Clustering", version="0.1.0")


class ClusterRequest(BaseModel):
    records: list[list[float]] = Field(min_length=1)
    clusters: int = Field(ge=1)
    seed: int = 42


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "spk-magang-si-clustering"}


@app.post("/cluster")
def cluster(request: ClusterRequest) -> dict[str, str]:
    # Deliberately not returning fabricated cluster assignments.
    # Deterministic K-Means implementation and domain validation follow.
    return {
        "status": "not_implemented",
        "message": "K-Means execution contract is scaffolded; algorithm phase is pending.",
    }
