"""Classical and cross-scenario phase-space reconstruction diagnostics.

Implements:
  - 2D delay phase portraits [x(t), x(t - tau)] for PQD/transient visualization
  - Average Mutual Information (AMI) delay selection (Fraser & Swinney, 1986; Nastasiu et al., 2025)
  - Grassberger-Procaccia (GP) correlation integral C_M(r) and correlation dimension D_2(M) with Theiler window
  - Cao (1997) practical minimum embedding dimension metrics E_1(M) and E_2(M)
  - Kennel-Brown-Abarbanel (1992) classical False Nearest Neighbors (FNN) ratio
  - Cross-Scenario Class-FNN & Ensemble Cao unfolding ratio with family-isolated nearest neighbors
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Sequence
import numpy as np
from scipy.spatial import cKDTree
from scipy.spatial.distance import pdist


EPS = 1e-12


def delay_embed(x: np.ndarray, m: int, tau: int) -> np.ndarray:
    """Construct uniform time-delay embedding X_i = [x_i, x_{i-tau}, ..., x_{i-(m-1)*tau}].

    Parameters
    ----------
    x : np.ndarray
        1D scalar time series of shape (T,) or 2D multivariate series of shape (T, C).
    m : int
        Embedding dimension (m >= 1).
    tau : int
        Delay step in samples (tau >= 1).

    Returns
    -------
    embedded : np.ndarray
        Array of shape (T - (m - 1)*tau, m) for 1D input or (T - (m - 1)*tau, m * C) for 2D input.
    """
    arr = np.asarray(x, dtype=np.float64)
    if m < 1 or tau < 1:
        raise ValueError(f"Expected m >= 1 and tau >= 1, got m={m}, tau={tau}")
    if arr.ndim == 1:
        arr2 = arr[:, None]
        squeeze_1d = True
    elif arr.ndim == 2:
        arr2 = arr
        squeeze_1d = False
    else:
        raise ValueError("delay_embed expects a 1D or 2D array")

    span = (m - 1) * tau
    n_valid = arr2.shape[0] - span
    if n_valid <= 1:
        raise ValueError(f"Series length {arr2.shape[0]} too short for m={m}, tau={tau}")

    blocks = [arr2[span - k * tau : arr2.shape[0] - k * tau] for k in range(m)]
    out = np.hstack(blocks)
    return out if not squeeze_1d else out.reshape(n_valid, m)


def phase_portrait_2d(x: np.ndarray, tau: int) -> tuple[np.ndarray, np.ndarray]:
    """Return 2D delay phase-portrait coordinates (x(t), x(t - tau)) for PQD / transient plots."""
    emb = delay_embed(np.asarray(x, dtype=np.float64).ravel(), m=2, tau=tau)
    return emb[:, 0], emb[:, 1]


def average_mutual_information(x: np.ndarray, max_lag: int, n_bins: int = 32) -> np.ndarray:
    """Compute Average Mutual Information I(x_t; x_{t-lag}) in nats for lags 1..max_lag."""
    s = np.asarray(x, dtype=np.float64).ravel()
    if max_lag < 1 or len(s) <= max_lag + 4:
        raise ValueError("Series too short for requested max_lag")

    s_min, s_max = float(np.min(s)), float(np.max(s))
    if abs(s_max - s_min) < EPS:
        return np.zeros(max_lag, dtype=np.float64)

    edges = np.linspace(s_min - 1e-9, s_max + 1e-9, n_bins + 1)
    ami = np.zeros(max_lag, dtype=np.float64)
    for lag in range(1, max_lag + 1):
        a = s[lag:]
        b = s[:-lag]
        joint, _, _ = np.histogram2d(a, b, bins=[edges, edges])
        p_ab = joint / max(np.sum(joint), 1.0)
        p_a = np.sum(p_ab, axis=1, keepdims=True)
        p_b = np.sum(p_ab, axis=0, keepdims=True)
        nz = p_ab > 0
        denom = (p_a @ p_b)[nz]
        ami[lag - 1] = float(np.sum(p_ab[nz] * np.log(p_ab[nz] / np.maximum(denom, EPS))))
    return ami


def first_local_minimum_lag(ami: np.ndarray) -> int:
    """Return 1-indexed lag corresponding to the first strict local minimum of AMI (Fraser-Swinney)."""
    vals = np.asarray(ami, dtype=np.float64).ravel()
    for i in range(1, len(vals) - 1):
        if vals[i] < vals[i - 1] and vals[i] <= vals[i + 1]:
            return i + 1
    return int(np.argmin(vals)) + 1


@dataclass(frozen=True)
class GPResult:
    """Grassberger-Procaccia correlation integral and scaling-region dimension summary."""

    m_values: tuple[int, ...]
    d2_estimates: np.ndarray
    radii: np.ndarray
    correlation_integrals: np.ndarray  # shape (len(m_values), len(radii))


def gp_correlation_dimension(
    x: np.ndarray,
    m_values: Sequence[int],
    tau: int,
    *,
    theiler_window: int | None = None,
    n_radii: int = 24,
    max_points: int = 1200,
) -> GPResult:
    """Estimate Grassberger-Procaccia correlation dimension D_2(M) across embedding dimensions.

    Excludes temporally adjacent pairs |i - j| <= theiler_window to prevent oversampled
    60 Hz waveform autocorrelation from fabricating D_2 -> 1 line segments.
    """
    s = np.asarray(x, dtype=np.float64).ravel()
    m_tuple = tuple(int(m) for m in m_values)
    tw = int(tau if theiler_window is None else theiler_window)

    # Pre-scan distances at the middle embedding dimension to set a shared log-radius grid
    m_mid = m_tuple[len(m_tuple) // 2]
    emb_mid = delay_embed(s, m_mid, tau)
    if len(emb_mid) > max_points:
        idx = np.linspace(0, len(emb_mid) - 1, max_points, dtype=int)
        emb_mid = emb_mid[idx]
    d_mid = pdist(emb_mid, metric="chebyshev")
    pos_mid = d_mid[d_mid > EPS]
    if len(pos_mid) < 10:
        radii = np.logspace(-4, 0, n_radii)
    else:
        r_lo = max(float(np.quantile(pos_mid, 0.02)), 1e-6)
        r_hi = max(float(np.quantile(pos_mid, 0.80)), r_lo * 10.0)
        radii = np.geomspace(r_lo, r_hi, n_radii)

    c_mat = np.zeros((len(m_tuple), n_radii), dtype=np.float64)
    d2 = np.zeros(len(m_tuple), dtype=np.float64)
    log_r = np.log(radii)

    for mi, m in enumerate(m_tuple):
        emb = delay_embed(s, m, tau)
        n_pts = len(emb)
        if n_pts > max_points:
            step_idx = np.linspace(0, n_pts - 1, max_points, dtype=int)
            emb_sub = emb[step_idx]
            time_idx = step_idx
        else:
            emb_sub = emb
            time_idx = np.arange(n_pts)

        # Pairwise Chebyshev distances with Theiler exclusion
        diff_t = np.abs(time_idx[:, None] - time_idx[None, :])
        tri_u = np.triu_indices(len(emb_sub), k=1)
        valid_mask = diff_t[tri_u] > tw
        dists = pdist(emb_sub, metric="chebyshev")[valid_mask]
        if len(dists) == 0:
            continue

        c_vals = np.array([np.mean(dists < r) for r in radii], dtype=np.float64)
        c_mat[mi] = c_vals

        # Fit log-log slope over central scaling interval C(r) in [0.02, 0.45]
        fit_mask = (c_vals >= 0.02) & (c_vals <= 0.45)
        if np.sum(fit_mask) < 4:
            fit_mask = (c_vals > 0.0) & (c_vals < 0.85)
        if np.sum(fit_mask) >= 2:
            slope, _ = np.polyfit(log_r[fit_mask], np.log(c_vals[fit_mask]), 1)
            d2[mi] = float(max(0.0, slope))
    return GPResult(
        m_values=m_tuple,
        d2_estimates=d2,
        radii=radii,
        correlation_integrals=c_mat,
    )


@dataclass(frozen=True)
class CaoResult:
    """Cao (1997) E_1(M) and E_2(M) embedding diagnostics for M = 1..max_m-1."""

    m_values: np.ndarray  # (max_m - 1,) values 1..max_m-1
    e_values: np.ndarray  # (max_m,) E(1)..E(max_m)
    e1: np.ndarray        # (max_m - 1,) E(M+1) / E(M)
    e2: np.ndarray        # (max_m - 1,) E*(M+1) / E*(M)
    min_m: int            # smallest M where |E_1(M) - 1| or |E_1(M+1) - E_1(M)| saturates


def cao_e1_e2(
    x: np.ndarray,
    max_m: int = 10,
    tau: int = 1,
    *,
    theiler_window: int = 0,
    sat_tol: float = 0.08,
) -> CaoResult:
    """Compute Cao (1997) E_1(M) and E_2(M) practical minimum embedding dimension curves.

    Uses the exact Chebyshev (L-infinity) norm from Cao, Physica D 110 (1997) 43-50:
      a(i, M) = ||X_i(M+1) - X_{n(i,M)}(M+1)||_inf / ||X_i(M) - X_{n(i,M)}(M)||_inf
      E(M)    = mean_i a(i, M),    E_1(M) = E(M+1) / E(M)
      E*(M)   = mean_i |x_{i - M*tau} - x_{n(i,M) - M*tau}|,  E_2(M) = E*(M+1) / E*(M)
    """
    s = np.asarray(x, dtype=np.float64).ravel()
    if max_m < 2:
        raise ValueError("max_m must be >= 2")

    # Align all embeddings M = 1..max_m+1 on the same common time index range
    emb_full = delay_embed(s, max_m + 1, tau)
    n_pts = emb_full.shape[0]
    k_query = min(n_pts, max(4, 2 * theiler_window + 3))

    e_vals = np.zeros(max_m, dtype=np.float64)
    es_vals = np.zeros(max_m, dtype=np.float64)

    for m in range(1, max_m + 1):
        xm = emb_full[:, :m]
        tree = cKDTree(xm)
        dists, nbrs = tree.query(xm, k=k_query, p=np.inf)
        if k_query == 1:
            dists = dists[:, None]
            nbrs = nbrs[:, None]

        a_list = []
        new_coord_diffs = []
        for i in range(n_pts):
            chosen_j = -1
            chosen_d = 0.0
            for cand_d, cand_j in zip(dists[i], nbrs[i]):
                if cand_j == i or abs(int(cand_j) - i) <= theiler_window:
                    continue
                if cand_d > EPS:
                    chosen_j = int(cand_j)
                    chosen_d = float(cand_d)
                    break
            if chosen_j < 0:
                continue
            new_diff = abs(float(emb_full[i, m] - emb_full[chosen_j, m]))
            d_next = max(chosen_d, new_diff)
            a_list.append(d_next / chosen_d)
            new_coord_diffs.append(new_diff)

        e_vals[m - 1] = float(np.mean(a_list)) if a_list else 1.0
        es_vals[m - 1] = float(np.mean(new_coord_diffs)) if new_coord_diffs else EPS

    e1 = e_vals[1:] / np.maximum(e_vals[:-1], EPS)
    e2 = es_vals[1:] / np.maximum(es_vals[:-1], EPS)
    m_grid = np.arange(1, max_m, dtype=int)

    min_m = int(m_grid[-1])
    for idx in range(len(e1) - 1):
        if e1[idx] >= 1.0 - sat_tol and abs(e1[idx + 1] - e1[idx]) <= sat_tol:
            min_m = int(m_grid[idx])
            break
    return CaoResult(m_values=m_grid, e_values=e_vals, e1=e1, e2=e2, min_m=min_m)


def classical_fnn_ratio(
    x: np.ndarray,
    max_m: int = 10,
    tau: int = 1,
    *,
    r_tol: float = 15.0,
    a_tol: float = 2.0,
    theiler_window: int = 0,
) -> np.ndarray:
    """Compute classical Kennel-Brown-Abarbanel (1992) False Nearest Neighbors ratio for M=1..max_m."""
    s = np.asarray(x, dtype=np.float64).ravel()
    r_attr = max(float(np.std(s)), EPS)
    emb_full = delay_embed(s, max_m + 1, tau)
    n_pts = emb_full.shape[0]
    k_query = min(n_pts, max(4, 2 * theiler_window + 3))

    ratios = np.zeros(max_m, dtype=np.float64)
    for m in range(1, max_m + 1):
        xm = emb_full[:, :m]
        tree = cKDTree(xm)
        dists, nbrs = tree.query(xm, k=k_query, p=2)
        false_cnt = 0
        valid_cnt = 0
        for i in range(n_pts):
            for cand_d, cand_j in zip(dists[i], nbrs[i]):
                if cand_j == i or abs(int(cand_j) - i) <= theiler_window:
                    continue
                if cand_d > EPS:
                    valid_cnt += 1
                    new_diff = abs(float(emb_full[i, m] - emb_full[ int(cand_j), m]))
                    d_next = float(np.hypot(cand_d, new_diff))
                    crit1 = (new_diff / cand_d) > r_tol
                    crit2 = (d_next / r_attr) > a_tol
                    if crit1 or crit2:
                        false_cnt += 1
                    break
        ratios[m - 1] = false_cnt / max(valid_cnt, 1)
    return ratios


@dataclass(frozen=True)
class CrossScenarioFNNResult:
    """Cross-scenario Class-FNN and Ensemble Cao unfolding diagnostics across M = 1..M_max."""

    m_values: np.ndarray
    class_fnn_rates: np.ndarray
    ensemble_e1: np.ndarray
    m_star: int


def cross_scenario_class_fnn(
    ordered_coord_matrix: np.ndarray,
    labels: np.ndarray,
    *,
    family_ids: Sequence[str | int] | None = None,
    tol_above_floor: float = 0.02,
) -> CrossScenarioFNNResult:
    """Evaluate cross-scenario Class-FNN(M) as coordinates 1..M_max are progressively added.

    Parameters
    ----------
    ordered_coord_matrix : np.ndarray
        Standardized coordinate matrix of shape (N_cases, M_max), where columns are ordered
        either by uniform delay lags or by greedy non-uniform CMI selection.
    labels : np.ndarray
        Binary or multi-class event labels q_k of shape (N_cases,).
    family_ids : Sequence[str | int] | None
        Optional mother-event / topology-family IDs. When supplied, nearest neighbors from the
        same family are excluded so near-duplicate parameter perturbations cannot cheat.
    tol_above_floor : float
        Tolerance above the minimum achieved Class-FNN rate defining M*(T).
    """
    z = np.asarray(ordered_coord_matrix, dtype=np.float64)
    q = np.asarray(labels)
    if z.ndim != 2 or len(q) != z.shape[0]:
        raise ValueError("ordered_coord_matrix must have shape (N, M_max) matching labels (N,)")
    n_cases, m_max = z.shape
    if n_cases < 4 or m_max < 1:
        raise ValueError("Need at least 4 cases and 1 coordinate")

    # Standardize each coordinate column once to make Euclidean/Chebyshev distances scale-free
    mu = np.mean(z, axis=0, keepdims=True)
    sd = np.maximum(np.std(z, axis=0, keepdims=True), 1e-8)
    z_std = (z - mu) / sd

    fam = np.asarray(family_ids) if family_ids is not None else np.arange(n_cases)
    m_vals = np.arange(1, m_max + 1, dtype=int)
    class_fnn = np.zeros(m_max, dtype=np.float64)
    e_ens = np.ones(m_max, dtype=np.float64)

    for m in range(1, m_max + 1):
        zm = z_std[:, :m]
        # Pairwise L2 distances across scenarios
        diff = zm[:, None, :] - zm[None, :, :]
        dmat = np.linalg.norm(diff, axis=-1)
        same_family = fam[:, None] == fam[None, :]
        dmat_masked = np.where(same_family, np.inf, dmat)
        nn_idx = np.argmin(dmat_masked, axis=1)
        class_fnn[m - 1] = float(np.mean(q[nn_idx] != q))

        if m < m_max:
            d_curr = np.maximum(dmat_masked[np.arange(n_cases), nn_idx], EPS)
            new_step = np.abs(z_std[:, m] - z_std[nn_idx, m])
            d_next = np.hypot(d_curr, new_step)
            e_ens[m - 1] = float(np.mean(d_next / d_curr))

    if m_max >= 2:
        ens_e1 = e_ens[1:] / np.maximum(e_ens[:-1], EPS)
    else:
        ens_e1 = np.ones(1, dtype=np.float64)

    floor_rate = float(np.min(class_fnn))
    qualifying = np.where(class_fnn <= floor_rate + tol_above_floor)[0]
    m_star = int(m_vals[qualifying[0]]) if len(qualifying) else int(m_vals[-1])
    return CrossScenarioFNNResult(
        m_values=m_vals,
        class_fnn_rates=class_fnn,
        ensemble_e1=ens_e1,
        m_star=m_star,
    )
