"""Deterministic K-Means API for partner profile clustering."""
from __future__ import annotations

from math import isfinite
from typing import Any

import numpy as np
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, model_validator
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler

app = FastAPI(title="SPK Magang SI Clustering", version="0.2.0")


class ClusterRequest(BaseModel):
    ids: list[str] = Field(min_length=2)
    records: list[list[float]] = Field(min_length=2)
    clusters: int = Field(ge=1)
    seed: int = 42
    n_init: int = Field(default=20, ge=1, le=100)

    @model_validator(mode="after")
    def validate_shape(self):
        if len(self.ids) != len(self.records):
            raise ValueError("ids and records must have the same length")
        if len(set(self.ids)) != len(self.ids):
            raise ValueError("ids must be unique")
        if self.clusters >= len(self.records):
            raise ValueError("clusters must be less than number of records")
        dimensions = {len(row) for row in self.records}
        if len(dimensions) != 1 or 0 in dimensions:
            raise ValueError("records must have a consistent non-zero feature count")
        if any(not isfinite(value) for row in self.records for value in row):
            raise ValueError("all feature values must be finite")
        if len({tuple(row) for row in self.records}) < self.clusters:
            raise ValueError("not enough distinct records for requested clusters")
        return self


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "spk-magang-si-clustering"}


@app.post("/cluster")
def cluster(request: ClusterRequest) -> dict[str, Any]:
    matrix = np.asarray(request.records, dtype=float)
    if matrix.shape[0] < 2:
        raise HTTPException(status_code=422, detail="At least two partner records are required")
    scaler = StandardScaler()
    normalized = scaler.fit_transform(matrix)
    model = KMeans(n_clusters=request.clusters, random_state=request.seed, n_init=request.n_init)
    labels = model.fit_predict(normalized)
    score = float(silhouette_score(normalized, labels)) if 1 < len(set(labels)) < len(matrix) else None
    centers = scaler.inverse_transform(model.cluster_centers_)
    return {
        "status": "ok",
        "algorithm": "KMeans",
        "parameters": {
            "clusters": request.clusters,
            "seed": request.seed,
            "n_init": request.n_init,
            "scaling": "StandardScaler",
        },
        "inertia": float(model.inertia_),
        "silhouette": score,
        "assignments": [
            {"id": identifier, "cluster": int(label)}
            for identifier, label in zip(request.ids, labels.tolist(), strict=True)
        ],
        "centers": centers.tolist(),
    }
