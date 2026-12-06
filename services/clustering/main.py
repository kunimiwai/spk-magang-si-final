"""K-Means implementation aligned with the supplied HTML prototype."""
from __future__ import annotations

from math import isfinite
from typing import Any

import numpy as np
from fastapi import FastAPI
from pydantic import BaseModel, Field, model_validator

app = FastAPI(title="SPK Magang SI Clustering", version="0.3.0")
FEATURES = ["DTA", "PSI", "SIA"]


class ClusterRequest(BaseModel):
    ids: list[str] = Field(min_length=2)
    records: list[list[float]] = Field(min_length=2)
    clusters: int = Field(default=3, ge=1, le=5)
    seed: int = 42

    @model_validator(mode="after")
    def validate_shape(self):
        if len(self.ids) != len(self.records):
            raise ValueError("ids and records must have the same length")
        if len(set(self.ids)) != len(self.ids):
            raise ValueError("ids must be unique")
        if self.clusters >= len(self.records):
            raise ValueError("clusters must be less than number of records")
        dimensions = {len(row) for row in self.records}
        if dimensions != {3}:
            raise ValueError("records must contain exactly DTA, PSI, and SIA scores")
        if any(not isfinite(value) for row in self.records for value in row):
            raise ValueError("all feature values must be finite")
        if any(value < 0 or value > 100 for row in self.records for value in row):
            raise ValueError("field scores must be between 0 and 100")
        if len({tuple(row) for row in self.records}) < self.clusters:
            raise ValueError("not enough distinct records for requested clusters")
        return self


def euclidean(left: np.ndarray, right: np.ndarray) -> float:
    return float(np.sqrt(np.sum((left - right) ** 2)))


def fit_kmeans(matrix: np.ndarray, k: int) -> tuple[list[int], np.ndarray, float, int]:
    # Same deterministic farthest-first initialization and assignment loop as the prototype.
    centers = [matrix[0].copy()]
    while len(centers) < k:
        distances = [min(euclidean(row, center) for center in centers) for row in matrix]
        centers.append(matrix[int(np.argmax(distances))].copy())
    labels = [-1] * len(matrix)
    changed = True
    iterations = 0
    while changed and iterations < 100:
        changed = False
        iterations += 1
        for index, row in enumerate(matrix):
            distances = [euclidean(row, center) for center in centers]
            label = int(np.argmin(distances))
            if labels[index] != label:
                labels[index] = label
                changed = True
        for cluster_index in range(k):
            members = [matrix[i] for i, label in enumerate(labels) if label == cluster_index]
            if members:
                centers[cluster_index] = np.mean(np.asarray(members), axis=0)
    inertia = sum(euclidean(row, centers[labels[i]]) ** 2 for i, row in enumerate(matrix))
    return labels, np.asarray(centers), float(inertia), iterations


def silhouette(matrix: np.ndarray, labels: list[int]) -> float:
    cluster_ids = sorted(set(labels))
    if len(cluster_ids) <= 1 or len(cluster_ids) >= len(matrix):
        return 0.0
    values = []
    for index, row in enumerate(matrix):
        own = [euclidean(row, other) for j, other in enumerate(matrix) if j != index and labels[j] == labels[index]]
        if not own:
            values.append(0.0)
            continue
        a = float(np.mean(own))
        other_means = [
            float(np.mean([euclidean(row, other) for j, other in enumerate(matrix) if labels[j] == cluster]))
            for cluster in cluster_ids if cluster != labels[index]
        ]
        b = min(other_means) if other_means else 0.0
        values.append((b - a) / max(a, b) if max(a, b) else 0.0)
    return float(np.mean(values))


def label_clusters(centers: np.ndarray) -> dict[int, str]:
    pairs = sorted(
        [(cluster, feature, float(centers[cluster, feature]))
         for cluster in range(len(centers)) for feature in range(3)],
        key=lambda item: (-item[2], item[0], item[1]),
    )
    assigned_clusters: set[int] = set()
    assigned_features: set[int] = set()
    mapping: dict[int, str] = {}
    for cluster, feature, _ in pairs:
        if cluster not in assigned_clusters and feature not in assigned_features:
            mapping[cluster] = FEATURES[feature]
            assigned_clusters.add(cluster)
            assigned_features.add(feature)
    return mapping


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "spk-magang-si-clustering"}


@app.post("/cluster")
def cluster(request: ClusterRequest) -> dict[str, Any]:
    raw = np.asarray(request.records, dtype=float)
    means = np.mean(raw, axis=0)
    standard_deviations = np.std(raw, axis=0)
    scales = standard_deviations.copy()
    scales[scales == 0] = 1.0
    normalized = (raw - means) / scales

    evaluation = []
    selected_labels: list[int] = []
    selected_centers: np.ndarray | None = None
    selected_inertia = 0.0
    selected_iterations = 0
    for k in range(1, min(5, len(normalized) - 1) + 1):
        labels, centers, inertia, iterations = fit_kmeans(normalized, k)
        score = silhouette(normalized, labels) if k > 1 else 0.0
        evaluation.append({
            "clusters": k,
            "sse": inertia,
            "silhouette": score,
            "iterations": iterations,
        })
        if k == request.clusters:
            selected_labels = labels
            selected_centers = centers
            selected_inertia = inertia
            selected_iterations = iterations
    if selected_centers is None:
        raise ValueError("Requested cluster count is outside the evaluable range")

    semantic = label_clusters(selected_centers * scales + means)
    return {
        "status": "ok",
        "algorithm": "KMeans",
        "parameters": {
            "clusters": request.clusters,
            "initialization": "deterministic-farthest-first",
            "scaling": "population-z-score",
            "maxIterations": 100,
            "standardization": {
                "features": FEATURES,
                "means": means.tolist(),
                "standardDeviations": standard_deviations.tolist(),
                "scaleDivisors": scales.tolist(),
            },
        },
        "inertia": selected_inertia,
        "silhouette": silhouette(normalized, selected_labels),
        "iterations": selected_iterations,
        "evaluation": evaluation,
        "assignments": [
            {"id": identifier, "cluster": int(label), "interest": semantic.get(int(label), "BELUM_DIPETAKAN")}
            for identifier, label in zip(request.ids, selected_labels, strict=True)
        ],
        "centers": (selected_centers * scales + means).tolist(),
        "clusterLabels": {str(key): value for key, value in semantic.items()},
    }
