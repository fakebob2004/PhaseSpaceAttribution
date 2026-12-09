"""Competing nonlinear dynamics baselines: HAVOK / DynamoPMU and Ragwitz-Kantz local predictor.

References:
  - Brunton et al. (2017), "Chaos as an intermittently forced linear system", Nature Comm. 8:19
  - Dwivedi, Pal & Yemula (2023), "DynamoPMU: A Physics Informed Anomaly Detection, Clustering,
    and Prediction Method Using Nonlinear Dynamics on uPMU Measurements", IEEE TIM 72
  - Ragwitz & Kantz (2002), "Markov models from data by simple nonlinear time series predictors
    in reconstructed phase spaces", Phys. Rev. E 65:056201
"""

from __future__ import annotations

from dataclasses import dataclass
import numpy as np
from scipy.spatial import cKDTree

from .phase_space import EPS, delay_embed


@dataclass(frozen=True)
class HAVOKModel:
    """Fitted Hankel Alternative View of Koopman (HAVOK) decomposition."""

    singular_values: np.ndarray  # (rank,)
    U: np.ndarray                # (stack_dim, rank) eigen-time-delay modes
    V: np.ndarray                # (n_cols, rank) delay coordinates [v_1..v_{r-1}, v_r]
    A: np.ndarray                # (rank - 1, rank - 1) linear autonomous dynamics matrix
    B: np.ndarray                # (rank - 1, 1) intermittent forcing coupling vector
    forcing: np.ndarray          # (n_cols,) intermittent forcing signal v_r(t)
    linear_fit_rel_err: float    # ||dv/dt - (A v + B v_r)||_F / ||dv/dt||_F


def build_hankel_matrix(x: np.ndarray, stack_dim: int, delay_step: int = 1) -> np.ndarray:
    """Build time-delay Hankel matrix H of shape (stack_dim, n_cols) from 1D series x."""
    s = np.asarray(x, dtype=np.float64).ravel()
    if stack_dim < 3 or delay_step < 1:
        raise ValueError("stack_dim must be >= 3 and delay_step >= 1")
    span = (stack_dim - 1) * delay_step
    n_cols = len(s) - span
    if n_cols < stack_dim:
        raise ValueError(f"Series length {len(s)} too short for Hankel stack_dim={stack_dim}")
    rows = [s[k * delay_step : k * delay_step + n_cols] for k in range(stack_dim)]
    return np.vstack(rows)


def fit_havok(
    x: np.ndarray,
    stack_dim: int = 40,
    rank: int = 6,
    dt: float = 1e-3,
    delay_step: int = 1,
) -> HAVOKModel:
    """Fit HAVOK linear + intermittent-forcing model dv/dt = A v + B v_r via Hankel SVD.

    Follows Brunton et al. (2017) & DynamoPMU (Dwivedi et al., 2023):
      1. Form Hankel matrix H and compute economy SVD H = U S V^T;
      2. Take the first r-1 right singular vectors as linear Koopman coordinates v(t)
         and the r-th singular vector v_r(t) as the intermittent forcing coordinate;
      3. Estimate dv/dt by fourth-order central differences (with second-order endpoints)
         and regress [A, B] by least squares.
    """
    if rank < 2 or rank > stack_dim:
        raise ValueError(f"Expected 2 <= rank <= stack_dim, got rank={rank}, stack_dim={stack_dim}")
    H = build_hankel_matrix(x, stack_dim=stack_dim, delay_step=delay_step)
    U_full, s_full, Vt_full = np.linalg.svd(H, full_matrices=False)

    U = U_full[:, :rank]
    s = s_full[:rank]
    V = Vt_full[:rank, :].T  # (n_cols, rank)

    v_lin = V[:, : rank - 1]
    v_force = V[:, rank - 1 : rank]

    # Central-difference time derivative on interior points
    if len(V) >= 5:
        dv = (
            -v_lin[4:]
            + 8.0 * v_lin[3:-1]
            - 8.0 * v_lin[1:-3]
            + v_lin[:-4]
        ) / (12.0 * dt)
        reg_in = np.hstack([v_lin[2:-2], v_force[2:-2]])
    else:
        dv = np.gradient(v_lin, dt, axis=0)
        reg_in = np.hstack([v_lin, v_force])

    Xi, _, _, _ = np.linalg.lstsq(reg_in, dv, rcond=None)  # (rank, rank - 1)
    AB = Xi.T  # (rank - 1, rank)
    A = AB[:, : rank - 1]
    B = AB[:, rank - 1 : rank]

    pred_dv = reg_in @ Xi
    rel_err = float(np.linalg.norm(dv - pred_dv) / max(np.linalg.norm(dv), EPS))
    return HAVOKModel(
        singular_values=s,
        U=U,
        V=V,
        A=A,
        B=B,
        forcing=V[:, rank - 1],
        linear_fit_rel_err=rel_err,
    )


def havok_anomaly_burst_score(
    x: np.ndarray,
    event_index: int,
    *,
    stack_dim: int = 32,
    rank: int = 6,
    dt: float = 1e-3,
    post_window_steps: int = 80,
) -> dict[str, float]:
    """Compute DynamoPMU-style HAVOK intermittent-forcing burst ratio across an event index.

    Note (theoretical limitation documented in docs/LITERATURE_AND_BASELINES.md):
    HAVOK forcing bursts detect *structural/nonlinear jump activity* effectively,
    but both a bolted fault and a large healthy N-1 line opening produce a sharp
    v_r(t) spike because both switch the underlying DAE vector field.
    """
    model = fit_havok(x, stack_dim=stack_dim, rank=rank, dt=dt)
    vr = np.abs(model.forcing)
    span = stack_dim - 1
    # Hankel column c spans samples [c, c + span]; columns strictly pre-event satisfy c + span < event_index
    pre_end = max(4, min(len(vr) // 2, event_index - span))
    post_start = max(0, min(len(vr) - 2, event_index - span))
    post_end = min(len(vr), post_start + max(4, post_window_steps + span))

    pre_rms = float(np.sqrt(np.mean(vr[:pre_end] ** 2)) + 1e-9)
    post_seg = vr[post_start:post_end]
    post_peak = float(np.max(post_seg)) if len(post_seg) else 0.0
    post_rms = float(np.sqrt(np.mean(post_seg ** 2))) if len(post_seg) else 0.0
    tail_seg = vr[post_end:] if post_end < len(vr) else post_seg[-4:]
    tail_rms = float(np.sqrt(np.mean(tail_seg ** 2))) if len(tail_seg) else 0.0

    return {
        "forcing_peak_ratio": post_peak / pre_rms,
        "forcing_rms_ratio": post_rms / pre_rms,
        "forcing_tail_persistence": tail_rms / pre_rms,
        "linear_fit_rel_err": model.linear_fit_rel_err,
    }


def ragwitz_kantz_prediction_error(
    x: np.ndarray,
    m: int,
    tau: int,
    *,
    horizon: int = 1,
    n_neighbors: int = 8,
    theiler_window: int | None = None,
) -> float:
    """Compute Ragwitz-Kantz (2002) normalized local-neighborhood Markov prediction RMSE.

    For each state X_i in M-dimensional delay space, finds the k nearest neighbors
    excluding |i - j| <= theiler_window, predicts x_{i + horizon} by the local neighborhood
    centroid h steps ahead, and returns RMSE / std(x).
    """
    s = np.asarray(x, dtype=np.float64).ravel()
    if horizon < 1:
        raise ValueError("horizon must be >= 1")
    emb = delay_embed(s, m=m, tau=tau)
    n_usable = len(emb) - horizon
    if n_usable <= n_neighbors + 4:
        raise ValueError("Series too short for requested (m, tau, horizon, n_neighbors)")

    tw = int(max(tau, horizon) if theiler_window is None else theiler_window)
    states = emb[:n_usable]
    span = (m - 1) * tau
    targets = s[span + horizon : span + horizon + n_usable]

    tree = cKDTree(states)
    k_query = min(n_usable, n_neighbors + 2 * tw + 4)
    _, nbrs = tree.query(states, k=k_query, p=2)

    preds = np.zeros(n_usable, dtype=np.float64)
    valid = np.zeros(n_usable, dtype=bool)
    for i in range(n_usable):
        chosen = []
        for cand_j in nbrs[i]:
            j = int(cand_j)
            if j != i and abs(j - i) > tw:
                chosen.append(j)
                if len(chosen) == n_neighbors:
                    break
        if chosen:
            preds[i] = float(np.mean(targets[chosen]))
            valid[i] = True

    if not np.any(valid):
        return 1.0
    rmse = float(np.sqrt(np.mean((targets[valid] - preds[valid]) ** 2)))
    return rmse / max(float(np.std(targets[valid])), EPS)
