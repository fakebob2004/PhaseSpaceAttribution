"""Reproduced non-neural single-terminal protection & linear-algebra counterfactual baselines.

Clean, self-contained analytical & signal-processing baselines reproduced from
TransientAttribution (strictly zero neural network or PyTorch dependencies):
  1. 4-basis [cos(wt), sin(wt), 1, t] DC-decay-compensated fundamental phasor & sequence
     extractor with signed sequence-unbalance appearance (u_appear) and local voltage-sag proxy;
  2. Sliding demodulated physical state trajectory (removes 60 Hz carrier limit-cycle trap);
  3. Classical Zone-3 Mho + load-blinder apparent impedance baseline Z_app(t) = V1(t) / I1(t);
  4. High-frequency (>1.5 kHz) multi-scale box-counting fractal roughness & Higuchi fractal
     dimension transient baseline;
  5. Linear-algebra Y_bus / Woodbury counterfactual shunt-fault vs. healthy-switching inversion
     with physical current-dependent free-air arc voltage cap R_f * |I_f| <= U_arc (0.15 pu).
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
import numpy as np
from scipy.ndimage import maximum_filter1d, minimum_filter1d
from scipy.signal import butter, lfilter, sosfilt


FS_DEFAULT = 32_000.0
HZ_DEFAULT = 60.0
EPS = 1e-8
_ALPHA = np.exp(2j * np.pi / 3.0)
SEQUENCE_MATRIX = np.array(
    [
        [1.0, _ALPHA, _ALPHA ** 2],
        [1.0, _ALPHA ** 2, _ALPHA],
        [1.0, 1.0, 1.0],
    ],
    dtype=np.complex128,
).T / 3.0

BOX_WIDTHS_32K = (640, 320, 160, 80, 40, 16, 8, 2)


@lru_cache(maxsize=8)
def _cycle_projector(fs: float, hz: float) -> tuple[int, np.ndarray]:
    """Return (n_cyc, P_ls) where P_ls (2, n_cyc) projects out DC offset and linear DC decay."""
    n_cyc = int(round(fs / hz))
    t_rel = (np.arange(n_cyc, dtype=np.float64) - 0.5 * (n_cyc - 1)) / fs
    omega = 2.0 * np.pi * hz
    design = np.column_stack([np.cos(omega * t_rel), np.sin(omega * t_rel), np.ones(n_cyc), t_rel])
    p_ls = np.linalg.pinv(design)[:2]
    return n_cyc, p_ls


def _extract_seq_at(
    wave: np.ndarray,
    center_sample: float,
    ref_sample: float,
    fs: float,
    hz: float,
) -> tuple[np.ndarray, np.ndarray]:
    """Extract 1-cycle DC-detrended RMS symmetrical-component phasors [1, 2, 0] at center_sample."""
    n_cyc, p_ls = _cycle_projector(fs, hz)
    n_total = wave.shape[0]
    s0 = int(round(center_sample - 0.5 * (n_cyc - 1)))
    s0 = max(0, min(s0, n_total - n_cyc))
    seg = np.asarray(wave[s0 : s0 + n_cyc], dtype=np.float64)
    cs = p_ls @ seg  # (2, 6)
    ph_center = (cs[0] - 1j * cs[1]) / np.sqrt(2.0)
    actual_center = s0 + 0.5 * (n_cyc - 1)
    dt_s = (actual_center - ref_sample) / fs
    ph = ph_center * np.exp(-2j * np.pi * hz * dt_s)
    return ph[:3] @ SEQUENCE_MATRIX, ph[3:] @ SEQUENCE_MATRIX


@dataclass(frozen=True)
class JumpPhasorBaseline:
    """Bidirectional pre/post symmetrical-component jump measurement and NoDict local score."""

    v_pre_seq: np.ndarray
    i_pre_seq: np.ndarray
    v_post_seq: np.ndarray
    i_post_seq: np.ndarray
    y_pos: np.ndarray       # [dV1, dI1] aligned to angle(V1_pre) == 0
    y_norm: float
    u_i_inc: float
    u_v_inc: float
    u_appear: float         # signed sequence-unbalance appearance (rejects single-pole reclose)
    dv_radial_pu: float     # Re(dV1) / |V1_pre| (< 0 for voltage sag)
    di_mag_pu: float
    delta_p_pu: float
    delta_q_pu: float
    inc_torque: float       # -Im(dV1 * dI1*) / (|dV1||dI1| + eps); >0 forward, <0 reverse
    z_post: complex         # V1_post / I1_post
    no_dict_score: float    # pure local voltage-sag + sequence-unbalance score (no Y_bus)


def extract_jump_phasors(
    wave: np.ndarray,
    event_sample: float,
    *,
    fs: float = FS_DEFAULT,
    hz: float = HZ_DEFAULT,
    pre_center_ms: float = -25.0,
    post_center_ms: float = 42.0,
) -> JumpPhasorBaseline:
    """Extract zero-causal-lag pre/post 60 Hz symmetrical-component step features."""
    arr = np.asarray(wave, dtype=np.float64)
    if arr.ndim != 2 or arr.shape[1] != 6:
        raise ValueError("Expected wave of shape (n_samples, 6) = [va, vb, vc, ia, ib, ic]")

    n_cyc, _ = _cycle_projector(fs, hz)
    half_cyc = 0.5 * n_cyc
    c_pre = max(half_cyc, event_sample + pre_center_ms * fs / 1000.0)
    c_post = min(arr.shape[0] - half_cyc - 1.0, event_sample + post_center_ms * fs / 1000.0)

    v_pre_raw, i_pre_raw = _extract_seq_at(arr, c_pre, event_sample, fs, hz)
    v_post_raw, i_post_raw = _extract_seq_at(arr, c_post, event_sample, fs, hz)

    v1_pre_mag = float(abs(v_pre_raw[0]))
    rot = np.exp(-1j * np.angle(v_pre_raw[0])) if v1_pre_mag > EPS else 1.0 + 0.0j
    v_pre = v_pre_raw * rot
    i_pre = i_pre_raw * rot
    v_post = v_post_raw * rot
    i_post = i_post_raw * rot

    dv = v_post - v_pre
    di = i_post - i_pre
    y_pos = np.array([dv[0], di[0]], dtype=np.complex128)
    y_norm = float(np.linalg.norm(y_pos))

    i_unbal_pre = float(max(abs(i_pre[1]), abs(i_pre[2])))
    i_unbal_post = float(max(abs(i_post[1]), abs(i_post[2])))
    v_unbal_pre = float(max(abs(v_pre[1]), abs(v_pre[2])))
    v_unbal_post = float(max(abs(v_post[1]), abs(v_post[2])))

    di1_mag = float(abs(di[0]))
    dv1_mag = float(abs(dv[0]))
    u_i_inc = (i_unbal_post - i_unbal_pre) / (di1_mag + 1e-4)
    u_v_inc = (v_unbal_post - v_unbal_pre) / (dv1_mag + 1e-4)
    u_appear = max(u_i_inc, u_v_inc)

    dv_radial_pu = float(dv[0].real) / max(v1_pre_mag, EPS)
    ds = v_post[0] * np.conj(i_post[0]) - v_pre[0] * np.conj(i_pre[0])
    inc_torque = -float(np.imag(dv[0] * np.conj(di[0]))) / (dv1_mag * di1_mag + EPS)
    z_post = complex(v_post[0] / i_post[0]) if abs(i_post[0]) > EPS else complex(1e6, 0.0)

    # Pure local proxy (NoDict ablation): combines voltage dip, forward incremental torque, and unbalance appearance
    no_dict_score = float(max(0.0, -dv_radial_pu) + 0.5 * max(0.0, u_appear) + 0.2 * max(0.0, inc_torque))
    return JumpPhasorBaseline(
        v_pre_seq=v_pre,
        i_pre_seq=i_pre,
        v_post_seq=v_post,
        i_post_seq=i_post,
        y_pos=y_pos,
        y_norm=y_norm,
        u_i_inc=float(u_i_inc),
        u_v_inc=float(u_v_inc),
        u_appear=float(u_appear),
        dv_radial_pu=dv_radial_pu,
        di_mag_pu=di1_mag,
        delta_p_pu=float(ds.real),
        delta_q_pu=float(ds.imag),
        inc_torque=inc_torque,
        z_post=z_post,
        no_dict_score=no_dict_score,
    )


def sliding_demodulated_trajectory(
    wave: np.ndarray,
    event_sample: float,
    *,
    fs: float = FS_DEFAULT,
    hz: float = HZ_DEFAULT,
    step_ms: float = 2.0,
) -> tuple[np.ndarray, np.ndarray]:
    """Demodulate 3-phase 60 Hz waveform into a carrier-free physical state trajectory.

    Eliminates the 60 Hz sinusoidal carrier limit-cycle trap so phase-space reconstruction
    operates directly on electromagnetic + electromechanical envelope dynamics.

    Returns
    -------
    t_ms : np.ndarray
        Time axis relative to event_sample in milliseconds, shape (N_ticks,).
    traj : np.ndarray
        Shape (N_ticks, 9) with columns:
        [Re(dV1), Im(dV1), Re(dI1), Im(dI1), |V2|, |I2|, dP, dQ, |Z_app|]
    """
    arr = np.asarray(wave, dtype=np.float64)
    n_cyc, _ = _cycle_projector(fs, hz)
    half_cyc = int(np.ceil(0.5 * n_cyc))
    step = max(1, int(round(step_ms * fs / 1000.0)))

    centers = np.arange(half_cyc, arr.shape[0] - half_cyc, step, dtype=np.float64)
    pre_center = max(float(half_cyc), event_sample - 25.0 * fs / 1000.0)
    v_ref_raw, i_ref_raw = _extract_seq_at(arr, pre_center, event_sample, fs, hz)
    rot = np.exp(-1j * np.angle(v_ref_raw[0])) if abs(v_ref_raw[0]) > EPS else 1.0 + 0.0j
    v_ref = v_ref_raw * rot
    i_ref = i_ref_raw * rot
    s_ref = v_ref[0] * np.conj(i_ref[0])

    traj = np.zeros((len(centers), 9), dtype=np.float64)
    for k, c in enumerate(centers):
        vk_raw, ik_raw = _extract_seq_at(arr, float(c), event_sample, fs, hz)
        vk = vk_raw * rot
        ik = ik_raw * rot
        dv1 = vk[0] - v_ref[0]
        di1 = ik[0] - i_ref[0]
        ds = vk[0] * np.conj(ik[0]) - s_ref
        z_mag = float(abs(vk[0]) / max(abs(ik[0]), 1e-4))
        traj[k] = [
            dv1.real,
            dv1.imag,
            di1.real,
            di1.imag,
            abs(vk[1]),
            abs(ik[1]),
            ds.real,
            ds.imag,
            min(z_mag, 20.0),
        ]
    t_ms = (centers - event_sample) * 1000.0 / fs
    return t_ms, traj


def zone3_mho_encroachment_score(
    z_app: complex,
    *,
    z_reach_pu: complex = 0.25 + 1.80j,
    blinder_angle_deg: float = 30.0,
) -> dict[str, float]:
    """Evaluate classical Zone-3 Mho relay encroachment margin and load-blinder check.

    A Mho circle passing through the origin with diameter Z_reach encloses Z_app iff
    |Z_app - Z_reach/2| <= |Z_reach|/2. Positive margin means inside the Mho zone.
    """
    center = 0.5 * z_reach_pu
    radius = max(abs(center), EPS)
    dist = abs(z_app - center)
    mho_margin = float((radius - dist) / radius)
    angle_deg = float(np.degrees(np.angle(z_app)))
    in_load_blinder = abs(angle_deg) <= blinder_angle_deg
    return {
        "mho_margin": mho_margin,
        "inside_mho": float(mho_margin >= 0.0),
        "inside_unblinded_mho": float(mho_margin >= 0.0 and not in_load_blinder),
        "z_angle_deg": angle_deg,
        "z_mag_pu": float(abs(z_app)),
    }


def multiscale_box_fractal_features(
    wave: np.ndarray,
    *,
    fs: float = FS_DEFAULT,
    highpass_hz: float = 1500.0,
    window_ms: float = 20.0,
) -> dict[str, np.ndarray]:
    """Compute high-frequency multi-scale box-counting fractal slopes and RMS roughness.

    Reproduces the analytical fractal roughness operator from TransientAttribution
    (zero neural network weights): high-pass filters the 3-phase signals above 1.5 kHz
    and computes log-log box-count slopes over coarse, mid, fine, and full dyadic scales.
    """
    arr = np.asarray(wave, dtype=np.float64)
    if arr.ndim == 1:
        arr = arr[:, None]
    sos = butter(4, min(highpass_hz, 0.45 * fs), fs=fs, btype="highpass", output="sos")
    hf = sosfilt(sos, arr, axis=0)

    n_win = max(16, int(round(window_ms * fs / 1000.0)))
    seg = hf[-n_win:] if len(hf) >= n_win else hf
    n_seg = len(seg)
    widths = tuple(w for w in BOX_WIDTHS_32K if w <= max(2, n_seg // 2))
    if len(widths) < 3:
        widths = tuple(sorted({max(2, n_seg // k) for k in (2, 4, 8, 16)}, reverse=True))

    counts = []
    for w in widths:
        h = 0.01 * np.sqrt(w / max(n_seg, 1))
        origin = (w - 1) // 2
        lo = minimum_filter1d(seg, w, axis=0, mode="nearest", origin=origin)
        hi = maximum_filter1d(seg, w, axis=0, mode="nearest", origin=origin)
        touches = np.floor(hi / h) - np.floor(lo / h) + 1.0
        # Sample non-overlapping columns across the window
        cols = touches[origin::w]
        counts.append(np.sum(cols, axis=0))

    counts_arr = np.stack(counts, axis=-1)  # (C, n_scales)
    scales = np.log(n_seg / np.asarray(widths, dtype=np.float64))
    weights = np.minimum(n_seg / np.asarray(widths, dtype=np.float64), 16.0)
    drift = scales - np.average(scales, weights=weights)
    coeff = weights * drift / max(float(np.sum(weights * drift ** 2)), EPS)
    full_slope = np.log(np.maximum(counts_arr, 1.0)) @ coeff
    rms = np.sqrt(np.mean(seg ** 2, axis=0))
    return {"box_fractal_slope": full_slope, "hf_rms": rms}


def higuchi_fractal_dimension(x: np.ndarray, k_max: int = 16) -> float:
    """Compute Higuchi fractal dimension (HFD) of a 1D waveform segment."""
    s = np.asarray(x, dtype=np.float64).ravel()
    n = len(s)
    k_lim = min(int(k_max), max(3, n // 4))
    lk = np.zeros(k_lim, dtype=np.float64)
    ks = np.arange(1, k_lim + 1, dtype=np.float64)

    for idx, k in enumerate(range(1, k_lim + 1)):
        lm = []
        for m in range(k):
            sub = s[m::k]
            if len(sub) < 2:
                continue
            norm = (n - 1.0) / (k * (len(sub) - 1.0) * k)
            lm.append(float(np.sum(np.abs(np.diff(sub)))) * norm)
        lk[idx] = float(np.mean(lm)) if lm else EPS

    slope, _ = np.polyfit(np.log(1.0 / ks), np.log(np.maximum(lk, EPS)), 1)
    return float(slope)


def arc_resistance_cap_pu(Vf: np.ndarray, Zff: np.ndarray, arc_u_pu: float = 0.15) -> np.ndarray:
    """Physical free-air arc resistance upper bound where R_f * |I_f| <= U_arc (Johns/Warrington).

    Beyond this resistance, a free-air high-voltage arc self-extinguishes; capping R_f by this
    analytical root eliminates non-physical ultra-long-arc false twins without retraining.
    """
    u = float(arc_u_pu)
    v2 = np.abs(Vf) ** 2
    r0 = np.maximum(np.real(Zff), 0.0)
    x0 = np.imag(Zff)
    a = v2 - u * u
    c = u * u * (r0 ** 2 + x0 ** 2)
    safe_a = np.where(a > 1e-12, a, 1.0)
    root = (u * u * r0 + np.sqrt(np.maximum(u ** 4 * r0 ** 2 + safe_a * c, 0.0))) / safe_a
    return np.where(a > 1e-12, root, np.inf)


def linear_counterfactual_woodbury_score(
    y_pos: np.ndarray,
    G_fault: np.ndarray,
    Vf: np.ndarray,
    Zff: np.ndarray,
    S_healthy: np.ndarray,
    *,
    r_max_pu: float = 0.025,
    arc_u_pu: float | None = 0.15,
) -> dict[str, float]:
    """Closed-form linear-algebra counterfactual shunt-fault vs. healthy-switching scorer.

    Reproduces the core analytical Woodbury attribution baseline (zero neural networks):
      - e_fault_abc   = min_{site, R_f in [0, R_cap]} ||y - Vf/(Zff + R_f) * g_site|| / ||y||
      - e_healthy_min = min_{switch in bank}          ||y - s_switch|| / ||y||
      - sym_margin    = e_healthy_min - e_fault_abc   (>0 favors shunt fault, <0 favors healthy switch)
    """
    y = np.asarray(y_pos, dtype=np.complex128).ravel()
    ynorm = float(np.linalg.norm(y))
    if ynorm < 1e-12:
        return {"e_fault_abc": 1.0, "e_healthy_min": 1.0, "sym_margin": 0.0}

    G_f = np.asarray(G_fault, dtype=np.complex128)
    vf_arr = np.asarray(Vf, dtype=np.complex128)
    zff_arr = np.asarray(Zff, dtype=np.complex128)
    r_cap = np.full(len(vf_arr), float(r_max_pu), dtype=np.float64)
    if arc_u_pu is not None:
        r_cap = np.minimum(r_cap, arc_resistance_cap_pu(vf_arr, zff_arr, arc_u_pu))

    gnorm2 = np.sum(np.abs(G_f) ** 2, axis=1)
    valid = gnorm2 > 1e-14
    ghy = np.sum(np.conj(G_f) * y[None, :], axis=1)
    i_hat = np.where(valid, ghy / np.maximum(gnorm2, 1e-30), 0.0j)
    perp2 = np.sum(np.abs(y[None, :] - i_hat[:, None] * G_f) ** 2, axis=1)

    r0 = zff_arr.real
    x0 = zff_arr.imag
    safe = valid & (np.abs(i_hat) > 1e-12)
    w = np.where(safe, vf_arr / np.where(safe, i_hat, 1.0 + 0.0j), 0.0j)
    a, b = w.real, w.imag
    quad_a = a
    quad_b = (x0 ** 2) - (a ** 2) - ((x0 - b) ** 2)
    quad_c = -a * (x0 ** 2)
    disc = np.sqrt(np.maximum(0.0, quad_b ** 2 - 4.0 * quad_a * quad_c))
    is_quad = np.abs(quad_a) > 1e-12
    denom = np.where(is_quad, 2.0 * quad_a, 1.0)
    u1 = np.where(is_quad, (-quad_b + disc) / denom, r0)
    u2 = np.where(is_quad, (-quad_b - disc) / denom, r0)

    cands = np.stack(
        [
            np.zeros_like(r0),
            r_cap,
            np.clip(u1 - r0, 0.0, r_cap),
            np.clip(u2 - r0, 0.0, r_cap),
        ],
        axis=1,
    )
    i_cand = vf_arr[:, None] / (zff_arr[:, None] + cands)
    err2 = perp2[:, None] + gnorm2[:, None] * (np.abs(i_hat[:, None] - i_cand) ** 2)
    e_fault = float(np.sqrt(max(0.0, float(np.min(err2)))) / ynorm)

    S_h = np.asarray(S_healthy, dtype=np.complex128)
    h_err = np.linalg.norm(S_h - y[None, :], axis=1) / ynorm
    e_healthy = float(np.min(h_err)) if len(h_err) else 1.0
    return {
        "e_fault_abc": e_fault,
        "e_healthy_min": e_healthy,
        "sym_margin": e_healthy - e_fault,
    }
