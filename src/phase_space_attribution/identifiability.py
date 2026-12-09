"""Finite-time task information saturation I(q; Y_{0:T}) and T-distinguishability margin delta(T).

Implements:
  - Discrete-continuous kNN mutual information estimator (Ross, PLoS ONE 2014) in bits
  - Permutation-null bias calibration (mean & 95th percentile under shuffled class labels)
  - Greedy non-uniform multi-timescale coordinate selection via incremental task CMI (Han et al., 2019)
  - Worst-case finite-time T-distinguishability margin delta(T) (Harirchi & Ozay, Automatica 2018)
  - Joint evaluation of the finite-time identifiability triad (M*(T), I(q; Y_{0:T}), delta(T))
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Sequence
import numpy as np
from scipy.spatial import cKDTree
from scipy.special import digamma

from .phase_space import EPS, cross_scenario_class_fnn


def binary_entropy_bits(labels: np.ndarray) -> float:
    """Compute empirical Shannon entropy H(q) in bits."""
    _, counts = np.unique(np.asarray(labels), return_counts=True)
    probs = counts / max(np.sum(counts), 1)
    probs = probs[probs > 0]
    return float(-np.sum(probs * np.log2(probs)))


def _standardize_columns(z: np.ndarray) -> np.ndarray:
    arr = np.asarray(z, dtype=np.float64)
    if arr.ndim == 1:
        arr = arr[:, None]
    mu = np.mean(arr, axis=0, keepdims=True)
    sd = np.maximum(np.std(arr, axis=0, keepdims=True), 1e-8)
    return (arr - mu) / sd


def discrete_continuous_mi_knn(
    z: np.ndarray,
    labels: np.ndarray,
    *,
    k: int = 5,
    jitter: float = 1e-10,
    seed: int = 0,
) -> float:
    """Estimate mutual information I(q; Z) in bits between discrete labels q and continuous Z.

    Follows Ross (2014), "Mutual Information between Discrete and Continuous Data Sets":
      I(q; Z) = psi(N) - <psi(N_q)> + psi(k) - <psi(m_i)>   (converted from nats to bits),
    where for each sample i of class q_i, d_i is the distance to its k-th nearest same-class
    neighbor, and m_i is the total number of samples (all classes) within radius d_i.
    """
    z_std = _standardize_columns(z)
    q = np.asarray(labels)
    n = len(q)
    if n < 6 or z_std.shape[0] != n:
        raise ValueError("Need at least 6 aligned samples for discrete_continuous_mi_knn")

    if jitter > 0:
        rng = np.random.default_rng(seed)
        z_std = z_std + rng.normal(0.0, jitter, size=z_std.shape)

    classes, counts = np.unique(q, return_counts=True)
    if len(classes) < 2:
        return 0.0
    min_class = int(np.min(counts))
    k_eff = max(1, min(int(k), min_class - 1))

    full_tree = cKDTree(z_std)
    psi_nx = np.zeros(n, dtype=np.float64)
    psi_m = np.zeros(n, dtype=np.float64)

    for cls, cnt in zip(classes, counts):
        idx = np.where(q == cls)[0]
        zc = z_std[idx]
        cls_tree = cKDTree(zc)
        # k_eff + 1 because query includes the point itself at distance 0
        dists, _ = cls_tree.query(zc, k=k_eff + 1, p=np.inf)
        radii = np.maximum(dists[:, k_eff], 1e-12)
        psi_nx[idx] = digamma(float(cnt))

        for loc_i, orig_i in enumerate(idx):
            # Count points strictly within radius (excluding self, plus tiny tolerance for boundary ties)
            neighbors = full_tree.query_ball_point(z_std[orig_i], r=float(radii[loc_i]) * (1.0 + 1e-9), p=np.inf)
            m_i = max(len(neighbors) - 1, k_eff)
            psi_m[orig_i] = digamma(float(m_i))

    mi_nats = digamma(float(n)) - float(np.mean(psi_nx)) + digamma(float(k_eff)) - float(np.mean(psi_m))
    mi_bits = max(0.0, mi_nats / np.log(2.0))
    return float(min(mi_bits, binary_entropy_bits(q)))


@dataclass(frozen=True)
class CalibratedMIResult:
    """Raw and permutation-null-calibrated discrete-continuous mutual information (bits)."""

    mi_raw_bits: float
    null_mean_bits: float
    null_p95_bits: float
    mi_corrected_bits: float
    entropy_bits: float
    normalized_fraction: float  # mi_corrected_bits / H(q) in [0, 1]


def calibrated_task_mi(
    z: np.ndarray,
    labels: np.ndarray,
    *,
    k: int = 5,
    n_perm: int = 40,
    seed: int = 42,
) -> CalibratedMIResult:
    """Compute I(q; Z) with finite-sample permutation-null bias subtraction."""
    q = np.asarray(labels)
    h_q = binary_entropy_bits(q)
    raw = discrete_continuous_mi_knn(z, q, k=k, seed=seed)

    rng = np.random.default_rng(seed)
    null_vals = np.zeros(max(1, int(n_perm)), dtype=np.float64)
    for b in range(len(null_vals)):
        q_perm = rng.permutation(q)
        null_vals[b] = discrete_continuous_mi_knn(z, q_perm, k=k, seed=seed + b + 1)

    null_mean = float(np.mean(null_vals))
    null_p95 = float(np.quantile(null_vals, 0.95))
    corrected = max(0.0, raw - null_mean)
    norm_frac = corrected / max(h_q, EPS)
    return CalibratedMIResult(
        mi_raw_bits=raw,
        null_mean_bits=null_mean,
        null_p95_bits=null_p95,
        mi_corrected_bits=corrected,
        entropy_bits=h_q,
        normalized_fraction=float(min(1.0, norm_frac)),
    )


@dataclass(frozen=True)
class NonuniformCMISelection:
    """Result of greedy non-uniform multi-timescale coordinate selection (Han et al., 2019)."""

    selected_indices: tuple[int, ...]
    selected_names: tuple[str, ...]
    cumulative_mi_bits: np.ndarray
    incremental_gain_bits: np.ndarray
    ordered_matrix: np.ndarray


def greedy_nonuniform_cmi_selection(
    candidate_matrix: np.ndarray,
    candidate_names: Sequence[str],
    labels: np.ndarray,
    *,
    max_coords: int = 8,
    k: int = 5,
    min_gain_bits: float = 0.005,
    seed: int = 42,
) -> NonuniformCMISelection:
    """Greedily select non-uniform (channel, lag) coordinates maximizing task information gain.

    At step m, selects:
      j* = argmax_{j not in S} [ I(q; Z_{S union {j}}) - I(q; Z_S) ]
    stopping when max_coords is reached or incremental gain falls below min_gain_bits.
    """
    cand = np.asarray(candidate_matrix, dtype=np.float64)
    if cand.ndim != 2 or cand.shape[1] != len(candidate_names):
        raise ValueError("candidate_matrix shape must match len(candidate_names)")
    n_cols = cand.shape[1]
    limit = min(int(max_coords), n_cols)

    selected: list[int] = []
    cum_mi: list[float] = []
    gains: list[float] = []
    prev_mi = 0.0

    for _ in range(limit):
        best_j = -1
        best_mi = -1.0
        for j in range(n_cols):
            if j in selected:
                continue
            cols = selected + [j]
            mi_val = discrete_continuous_mi_knn(cand[:, cols], labels, k=k, seed=seed)
            if mi_val > best_mi:
                best_mi = mi_val
                best_j = j
        if best_j < 0:
            break
        gain = best_mi - prev_mi
        if selected and gain < min_gain_bits:
            break
        selected.append(best_j)
        cum_mi.append(best_mi)
        gains.append(gain)
        prev_mi = best_mi

    if not selected:
        selected = [0]
        cum_mi = [discrete_continuous_mi_knn(cand[:, [0]], labels, k=k, seed=seed)]
        gains = [cum_mi[0]]

    return NonuniformCMISelection(
        selected_indices=tuple(selected),
        selected_names=tuple(candidate_names[j] for j in selected),
        cumulative_mi_bits=np.asarray(cum_mi, dtype=np.float64),
        incremental_gain_bits=np.asarray(gains, dtype=np.float64),
        ordered_matrix=cand[:, selected],
    )


@dataclass(frozen=True)
class DistinguishabilityMarginResult:
    """Finite-time T-distinguishability margin delta(T) in whitened/standardized space."""

    delta_min: float       # strict worst-case min ||Z_F - Z_O||_W / sqrt(D)
    delta_p01: float       # 1st percentile cross-class nearest distance (outlier-robust)
    delta_p05: float       # 5th percentile cross-class nearest distance
    delta_median: float    # median cross-class nearest distance
    worst_pair_indices: tuple[int, int]  # (fault_idx, overload_idx) of closest physical twin


def finite_time_distinguishability_margin(
    z: np.ndarray,
    labels: np.ndarray,
    *,
    positive_label: int = 1,
    family_ids: Sequence[str | int] | None = None,
    whiten: bool = True,
) -> DistinguishabilityMarginResult:
    """Compute worst-case cross-class separation delta(T) (Harirchi & Ozay, 2017/2018).

    Distances are normalized by 1/sqrt(D) (RMS per coordinate in standardized/whitened space)
    so margins remain directly comparable across different embedding dimensions D.
    """
    arr = _standardize_columns(z)
    q = np.asarray(labels)
    pos_idx = np.where(q == positive_label)[0]
    neg_idx = np.where(q != positive_label)[0]
    if len(pos_idx) == 0 or len(neg_idx) == 0:
        raise ValueError("Both fault (positive_label) and healthy classes must be present")

    if whiten and arr.shape[1] > 1 and arr.shape[0] > arr.shape[1] + 2:
        cov = np.cov(arr, rowvar=False) + 1e-4 * np.eye(arr.shape[1])
        eigvals, eigvecs = np.linalg.eigh(cov)
        inv_sqrt = eigvecs @ np.diag(1.0 / np.sqrt(np.maximum(eigvals, 1e-4))) @ eigvecs.T
        arr_w = arr @ inv_sqrt
    else:
        arr_w = arr

    d_dim = max(arr_w.shape[1], 1)
    zf = arr_w[pos_idx]
    zo = arr_w[neg_idx]
    # Pairwise RMS coordinate distance matrix (N_F, N_O)
    diff = zf[:, None, :] - zo[None, :, :]
    dmat = np.linalg.norm(diff, axis=-1) / np.sqrt(float(d_dim))

    if family_ids is not None:
        fam = np.asarray(family_ids)
        same_fam = fam[pos_idx][:, None] == fam[neg_idx][None, :]
        if np.any(~same_fam):
            dmat = np.where(same_fam, np.inf, dmat)

    flat_min = int(np.argmin(dmat))
    i_f_loc, i_o_loc = divmod(flat_min, dmat.shape[1])
    worst_pair = (int(pos_idx[i_f_loc]), int(neg_idx[i_o_loc]))

    # Nearest opposite-class distance for every sample
    nearest_f = np.min(dmat, axis=1)
    nearest_o = np.min(dmat, axis=0)
    nearest_all = np.concatenate([nearest_f, nearest_o])
    finite_all = nearest_all[np.isfinite(nearest_all)]

    return DistinguishabilityMarginResult(
        delta_min=float(dmat[i_f_loc, i_o_loc]),
        delta_p01=float(np.quantile(finite_all, 0.01)),
        delta_p05=float(np.quantile(finite_all, 0.05)),
        delta_median=float(np.median(finite_all)),
        worst_pair_indices=worst_pair,
    )


@dataclass(frozen=True)
class TriadWindowPoint:
    """Evaluated finite-time triad (M*(T), I(q; Y_{0:T}), delta(T)) at a single wait window T."""

    window_ms: float
    m_star: int
    class_fnn_min: float
    mi_corrected_bits: float
    mi_normalized: float
    mi_null_p95_bits: float
    delta_min: float
    delta_p05: float
    selected_coords: tuple[str, ...]


def evaluate_triad_at_window(
    window_ms: float,
    candidate_matrix: np.ndarray,
    candidate_names: Sequence[str],
    labels: np.ndarray,
    *,
    family_ids: Sequence[str | int] | None = None,
    max_coords: int = 6,
    k: int = 5,
    n_perm: int = 30,
    seed: int = 42,
) -> TriadWindowPoint:
    """Compute the unified triad (M*(T), I(q; Y_{0:T}), delta(T)) for one protection wait window T."""
    sel = greedy_nonuniform_cmi_selection(
        candidate_matrix,
        candidate_names,
        labels,
        max_coords=max_coords,
        k=k,
        seed=seed,
    )
    fnn = cross_scenario_class_fnn(sel.ordered_matrix, labels, family_ids=family_ids)
    mi = calibrated_task_mi(sel.ordered_matrix, labels, k=k, n_perm=n_perm, seed=seed)
    margin = finite_time_distinguishability_margin(sel.ordered_matrix, labels, family_ids=family_ids)
    return TriadWindowPoint(
        window_ms=float(window_ms),
        m_star=fnn.m_star,
        class_fnn_min=float(np.min(fnn.class_fnn_rates)),
        mi_corrected_bits=mi.mi_corrected_bits,
        mi_normalized=mi.normalized_fraction,
        mi_null_p95_bits=mi.null_p95_bits,
        delta_min=margin.delta_min,
        delta_p05=margin.delta_p05,
        selected_coords=sel.selected_names,
    )
