"""Waveform episode I/O (.npz) and multi-timescale synthetic benchmark generator.

Provides:
  - Episode dataclass and load_npz_episode() for loading external 3-phase EMT slices
    (stored outside Git per .gitignore) with strict metadata & family isolation;
  - generate_multiscale_benchmark() producing physically grounded 3-phase 60 Hz waveforms
    with electromagnetic subtransient decay, high-frequency travelling-wave bursts, and
    electromechanical / induction-motor saddle-node separation so the entire codebase
    and demos run reproducibly on any machine without large external archives.
"""

from __future__ import annotations

from dataclasses import dataclass
import json
from pathlib import Path
from typing import Sequence
import numpy as np


@dataclass(frozen=True)
class WaveformEpisode:
    """Single-terminal 3-phase measurement episode [va, vb, vc, ia, ib, ic]."""

    case_id: str
    family_id: str
    label: int          # 1 = sustained fault, 0 = healthy overload / switching
    regime: str         # e.g. 'sync_twin', 'motor_bifurcation', 'ibr_clamped'
    fs: float
    hz: float
    event_sample: int
    wave: np.ndarray    # shape (N_samples, 6) in per-unit


def load_npz_episode(path: str | Path) -> WaveformEpisode:
    """Load a standardized single-terminal .npz waveform episode from external storage."""
    p = Path(path)
    with np.load(p, allow_pickle=False) as d:
        wave = np.asarray(d["wave"], dtype=np.float64)
        if wave.ndim != 2 or wave.shape[1] != 6:
            raise ValueError(f"Expected wave shape (N, 6) in {p}, got {wave.shape}")
        return WaveformEpisode(
            case_id=str(d["case_id"].item()) if "case_id" in d else p.stem,
            family_id=str(d["family_id"].item()) if "family_id" in d else p.stem,
            label=int(d["label"].item()),
            regime=str(d["regime"].item()) if "regime" in d else "emt_slice",
            fs=float(d["fs"].item()) if "fs" in d else 32_000.0,
            hz=float(d["hz"].item()) if "hz" in d else 60.0,
            event_sample=int(d["event_sample"].item()),
            wave=wave,
        )


def load_r062_case(
    case_dir: str | Path,
    *,
    port_ids: Sequence[str] | None = None,
    roles: Sequence[str] | None = None,
    in_service_only: bool = True,
    downsample_factor: int = 1,
    max_ports: int | None = None,
) -> list[WaveformEpisode]:
    """Load selected ports from an R062 68-port 32 kHz float32 case directory.

    STORAGE & MEMORY CAUTION:
    Each raw R062 case stores all 68 directed 345 kV ports at 32 kHz (`~50 MB` compressed
    `.npz` on disk, `wave (68, 32001, 6) float32` -> `~104 MB` when cast to float64).
    Filter aggressively using `roles=("L1-Fwd", "L2")` or explicit `port_ids`, and set
    `downsample_factor=4` (8 kHz) or `8` (4 kHz) for slow electromechanical/phase-space work.
    """
    if downsample_factor < 1:
        raise ValueError("downsample_factor must be >= 1")
    cdir = Path(case_dir)
    meta = json.loads((cdir / "meta.json").read_text(encoding="utf-8"))
    npz_path = cdir / "waveforms_32k_f32.npz"
    if not npz_path.exists():
        matches = sorted(cdir.glob("*.npz"))
        if not matches:
            raise FileNotFoundError(f"No .npz waveform archive found in {cdir}")
        npz_path = matches[0]

    fs_raw = float(meta.get("sample_rate_hz", 32_000.0))
    hz = float(meta.get("frequency_hz", 60.0))
    case_id = str(meta.get("case_id", cdir.name))
    family_name = str(meta.get("family", ""))
    regime = f"R{meta.get('regime', 'X')}:{meta.get('subtype', 'unknown')}"
    fam_id = str(meta.get("family_id") or meta.get("mother_id") or case_id)

    events = meta.get("events", []) or []
    fault_events = [ev for ev in events if ev.get("kind") == "fault_inception"]
    label = 0 if (family_name == "healthy_switch" or not fault_events) else 1
    if fault_events and "sample" in fault_events[0]:
        ev_sample_raw = int(round(float(fault_events[0]["sample"])))
    elif "t_open_last_s" in meta:
        ev_sample_raw = int(round(float(meta["t_open_last_s"]) * fs_raw))
    else:
        ev_sample_raw = 0
    ev_sample = ev_sample_raw // int(downsample_factor)
    fs = fs_raw / float(downsample_factor)

    port_meta_by_id = {str(pm.get("id", pm.get("key", ""))): pm for pm in meta.get("ports", [])}
    port_set = set(port_ids) if port_ids is not None else None
    role_set = set(roles) if roles is not None else None

    episodes: list[WaveformEpisode] = []
    with np.load(npz_path, allow_pickle=False) as d:
        wave_all = d["wave"]
        ids_all = [str(pid) for pid in d["port_ids"].tolist()]
        for p_idx, pid in enumerate(ids_all):
            pm = port_meta_by_id.get(pid, {})
            if in_service_only and pm and not bool(pm.get("in_service", True)):
                continue
            if port_set is not None and pid not in port_set:
                continue
            if role_set is not None and pm.get("role") not in role_set:
                continue
            arr = np.asarray(wave_all[p_idx, ::downsample_factor, :], dtype=np.float64)
            episodes.append(
                WaveformEpisode(
                    case_id=f"{case_id}__{pid}",
                    family_id=fam_id,
                    label=label,
                    regime=f"{regime}__{pm.get('role', 'port')}",
                    fs=fs,
                    hz=hz,
                    event_sample=ev_sample,
                    wave=arr,
                )
            )
            if max_ports is not None and len(episodes) >= int(max_ports):
                break
    return episodes


def _three_phase_wave(
    t: np.ndarray,
    hz: float,
    v_mag: np.ndarray,
    v_ang: np.ndarray,
    i_mag: np.ndarray,
    i_ang: np.ndarray,
    dc_offset: np.ndarray,
    hf_burst: np.ndarray,
    phase0: float,
) -> np.ndarray:
    """Synthesize balanced 3-phase per-unit [va, vb, vc, ia, ib, ic] waveform."""
    omega = 2.0 * np.pi * hz
    shifts = np.array([0.0, -2.0 * np.pi / 3.0, 2.0 * np.pi / 3.0], dtype=np.float64)
    v = np.sqrt(2.0) * v_mag[:, None] * np.cos(omega * t[:, None] + phase0 + v_ang[:, None] + shifts[None, :])
    i = (
        np.sqrt(2.0) * i_mag[:, None] * np.cos(omega * t[:, None] + phase0 + i_ang[:, None] + shifts[None, :])
        + dc_offset[:, None] * np.cos(phase0 + shifts)[None, :]
    )
    v = v + 0.15 * hf_burst[:, None] * np.array([[1.0, -0.5, -0.5]])
    i = i + 0.45 * hf_burst[:, None] * np.array([[1.0, -0.5, -0.5]])
    return np.hstack([v, i])


def generate_multiscale_benchmark(
    n_per_class: int = 24,
    *,
    fs: float = 8_000.0,
    hz: float = 60.0,
    pre_s: float = 0.08,
    post_s: float = 0.52,
    seed: int = 2026,
) -> list[WaveformEpisode]:
    """Generate a synthetic fault vs. stressed-overload benchmark with short-window twins.

    Physics encoded in the benchmark:
      - At short post-event windows (20-50 ms), remote high-R_f faults and healthy N-1
        overloads / near-stall motor dips overlap heavily in positive-sequence |V1| and |I1|;
      - Over longer electromechanical timescales (120-500 ms), healthy stressed overloads
        exhibit saddle-node slip recovery / power-swing damping, while sustained faults
        remain depressed with inductive reactive draw and sharper initial high-frequency
        (>1.5 kHz) arc/travelling-wave roughness.
    """
    rng = np.random.default_rng(seed)
    n_pre = int(round(pre_s * fs))
    n_post = int(round(post_s * fs))
    n_tot = n_pre + n_post
    t = (np.arange(n_tot, dtype=np.float64) - n_pre) / fs
    post = t >= 0.0
    t_pos = np.maximum(t, 0.0)

    episodes: list[WaveformEpisode] = []
    for cls in (0, 1):
        for idx in range(n_per_class):
            phase0 = float(rng.uniform(-np.pi, np.pi))
            v_pre = float(rng.uniform(0.97, 1.03))
            i_pre = float(rng.uniform(0.55, 0.85))
            phi_pre = float(rng.uniform(-0.35, -0.15))

            # Intentionally overlapping initial sag/current jump at t = 0+ (short-window physical twin)
            dip0 = float(rng.uniform(0.14, 0.24))
            di0 = float(rng.uniform(0.45, 0.72))

            v_mag = np.full(n_tot, v_pre, dtype=np.float64)
            v_ang = np.zeros(n_tot, dtype=np.float64)
            i_mag = np.full(n_tot, i_pre, dtype=np.float64)
            i_ang = np.full(n_tot, phi_pre, dtype=np.float64)
            dc_off = np.zeros(n_tot, dtype=np.float64)
            hf = np.zeros(n_tot, dtype=np.float64)

            if cls == 1:
                # Sustained fault: persistent/deepening voltage depression + inductive shift + HF arc burst
                tau_em = float(rng.uniform(0.05, 0.12))
                extra_dip = float(rng.uniform(0.04, 0.10))
                v_mag[post] = v_pre - dip0 - extra_dip * (1.0 - np.exp(-t_pos[post] / tau_em))
                v_ang[post] = -float(rng.uniform(0.08, 0.18)) * (1.0 - np.exp(-t_pos[post] / 0.04))
                i_mag[post] = i_pre + di0 * (0.95 + 0.18 * np.exp(-t_pos[post] / 0.035))
                i_ang[post] = phi_pre - float(rng.uniform(0.32, 0.55)) * (1.0 - np.exp(-t_pos[post] / 0.05))
                dc_off[post] = float(rng.uniform(0.18, 0.35)) * np.exp(-t_pos[post] / 0.045)
                hf[post] = (
                    float(rng.uniform(0.05, 0.11))
                    * np.exp(-t_pos[post] / 0.012)
                    * np.sin(2.0 * np.pi * float(rng.uniform(1800.0, 2900.0)) * t_pos[post])
                )
                regime = "remote_fault_sustained"
            else:
                # Healthy N-1 overload / motor near-stall recovery: overlaps at 20-40 ms, recovers over 150-450 ms
                tau_rec = float(rng.uniform(0.14, 0.28))
                omega_sw = 2.0 * np.pi * float(rng.uniform(1.1, 1.8))
                v_mag[post] = v_pre - dip0 * (0.35 + 0.65 * np.exp(-t_pos[post] / tau_rec))
                v_ang[post] = -float(rng.uniform(0.10, 0.22)) * np.sin(omega_sw * t_pos[post]) * np.exp(-t_pos[post] / 0.45)
                i_mag[post] = i_pre + di0 * (0.55 + 0.45 * np.exp(-t_pos[post] / tau_rec))
                i_ang[post] = phi_pre - float(rng.uniform(0.10, 0.24)) * np.exp(-t_pos[post] / tau_rec)
                dc_off[post] = float(rng.uniform(0.05, 0.14)) * np.exp(-t_pos[post] / 0.030)
                hf[post] = (
                    float(rng.uniform(0.008, 0.025))
                    * np.exp(-t_pos[post] / 0.006)
                    * np.sin(2.0 * np.pi * float(rng.uniform(1600.0, 2200.0)) * t_pos[post])
                )
                regime = "healthy_overload_recovery"

            wave = _three_phase_wave(t, hz, v_mag, v_ang, i_mag, i_ang, dc_off, hf, phase0)
            wave += rng.normal(0.0, 0.002, size=wave.shape)
            episodes.append(
                WaveformEpisode(
                    case_id=f"{'fault' if cls == 1 else 'overload'}_{idx:03d}",
                    family_id=f"fam_{cls}_{idx // 2:02d}",
                    label=cls,
                    regime=regime,
                    fs=fs,
                    hz=hz,
                    event_sample=n_pre,
                    wave=wave,
                )
            )
    return episodes
