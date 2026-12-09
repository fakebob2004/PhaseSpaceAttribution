"""End-to-end reproducible demo: Finite-time triad (M*(T), I(q; Y_{0:T}), delta(T)) & competing baselines.

Run with:
    PYTHONPATH=src python3 scripts/run_demo_triad.py
"""

from __future__ import annotations

import numpy as np
from sklearn.metrics import roc_auc_score

from phase_space_attribution import (
    average_mutual_information,
    cao_e1_e2,
    evaluate_triad_at_window,
    extract_jump_phasors,
    first_local_minimum_lag,
    generate_multiscale_benchmark,
    gp_correlation_dimension,
    havok_anomaly_burst_score,
    multiscale_box_fractal_features,
    sliding_demodulated_trajectory,
    zone3_mho_encroachment_score,
)


def _sample_at_lag(t_ms: np.ndarray, traj: np.ndarray, target_ms: float) -> np.ndarray:
    idx = int(np.argmin(np.abs(t_ms - target_ms)))
    return traj[idx]


def main() -> None:
    print("=== 1. Generating Multi-Timescale Benchmark (Fault vs. Stressed Overload Twins) ===")
    episodes = generate_multiscale_benchmark(n_per_class=20, fs=8_000.0, seed=2026)
    labels = np.array([ep.label for ep in episodes], dtype=int)
    families = [ep.family_id for ep in episodes]
    print(f"Loaded {len(episodes)} episodes ({int(np.sum(labels == 1))} fault, {int(np.sum(labels == 0))} overload).")

    # --- 2. Demonstrate 60 Hz carrier limit-cycle saturation on a single raw waveform ---
    sample_ep = episodes[-1]
    raw_va = sample_ep.wave[sample_ep.event_sample : sample_ep.event_sample + 2000 : 4, 0]  # 2 kHz decimated
    ami = average_mutual_information(raw_va, max_lag=30, n_bins=24)
    tau_ami = first_local_minimum_lag(ami)
    cao_raw = cao_e1_e2(raw_va, max_m=6, tau=tau_ami, theiler_window=tau_ami)
    gp_raw = gp_correlation_dimension(raw_va, m_values=(2, 3, 4, 5), tau=tau_ami, max_points=350)
    print("\n=== 2. Single-Trace 60 Hz Carrier Saturation Check (Raw v_a) ===")
    print(f"AMI first local min lag: tau = {tau_ami} samples (~{tau_ami * 0.5:.1f} ms)")
    print(f"Cao E1(1..5): {np.round(cao_raw.e1, 3)} -> min_m = {cao_raw.min_m}")
    print(f"GP  D2(2..5): {np.round(gp_raw.d2_estimates, 3)} (dominated by 60 Hz carrier limit cycle)")

    # --- 3. Evaluate reproduced non-neural competing baselines at 42 ms ---
    z3_scores, nodict_scores, havok_scores, hf_scores = [], [], [], []
    trajs: list[tuple[np.ndarray, np.ndarray]] = []
    for ep in episodes:
        t_ms, tr = sliding_demodulated_trajectory(ep.wave, ep.event_sample, fs=ep.fs, hz=ep.hz, step_ms=5.0)
        trajs.append((t_ms, tr))

        jp = extract_jump_phasors(ep.wave, ep.event_sample, fs=ep.fs, hz=ep.hz, post_center_ms=42.0)
        z3 = zone3_mho_encroachment_score(jp.z_post)
        z3_scores.append(z3["mho_margin"])
        nodict_scores.append(jp.no_dict_score)

        # HAVOK on demodulated positive-sequence current magnitude jump
        i1_mag = np.hypot(tr[:, 2], tr[:, 3])
        ev_idx = int(np.argmin(np.abs(t_ms - 0.0)))
        hv = havok_anomaly_burst_score(i1_mag, event_index=ev_idx, stack_dim=14, rank=4, dt=0.005, post_window_steps=16)
        havok_scores.append(hv["forcing_peak_ratio"])

        # High-frequency (>1.5 kHz) multi-scale box-counting fractal roughness over [0, 25 ms]
        seg_hf = ep.wave[ep.event_sample : ep.event_sample + int(0.025 * ep.fs), 3:]
        bf = multiscale_box_fractal_features(seg_hf, fs=ep.fs, highpass_hz=1500.0, window_ms=25.0)
        hf_scores.append(float(np.mean(bf["hf_rms"])))

    print("\n=== 3. Single-Terminal Non-Neural Competing Baselines (Short-Window AUROC) ===")
    print(f"  Zone-3 Mho Encroachment Margin   : AUROC = {roc_auc_score(labels, z3_scores):.4f}")
    print(f"  4-Basis DC-Free NoDict Proxy     : AUROC = {roc_auc_score(labels, nodict_scores):.4f}")
    print(f"  HAVOK / DynamoPMU Forcing Peak   : AUROC = {roc_auc_score(labels, havok_scores):.4f}")
    print(f"  High-Freq (>1.5kHz) Fractal RMS  : AUROC = {roc_auc_score(labels, hf_scores):.4f}")

    # --- 4. Finite-time identifiability triad (M*(T), I(q; Y_{0:T}), delta(T)) across T ---
    print("\n=== 4. Finite-Time Identifiability Triad (M*(T), I(q; Y_{0:T}), delta(T)) ===")
    chan_names = ("dV1_re", "dV1_im", "dI1_re", "dI1_im", "dP", "dQ", "Z_mag")
    chan_idx = (0, 1, 2, 3, 6, 7, 8)
    windows_ms = (30.0, 80.0, 180.0, 320.0, 460.0)
    print(f"{'T (ms)':>7} | {'M*(T)':>5} | {'Class-FNN':>9} | {'I_corr (bit)':>12} | {'I/H(q)':>6} | {'delta_min':>9} | {'delta_p05':>9} | Top-3 Coords")
    print("-" * 105)
    for w_ms in windows_ms:
        lag_grid = sorted({t for t in (15.0, 30.0, 60.0, 120.0, 180.0, 260.0, 320.0, 400.0, 460.0) if t <= w_ms})
        if not lag_grid:
            lag_grid = [w_ms]
        cand_cols = []
        cand_names = []
        for lag in lag_grid:
            mat = np.vstack([_sample_at_lag(t_ms, tr, lag)[list(chan_idx)] for t_ms, tr in trajs])
            for c_i, cname in enumerate(chan_names):
                cand_cols.append(mat[:, c_i])
                cand_names.append(f"{cname}@{int(lag)}ms")
        cand_mat = np.column_stack(cand_cols)
        res = evaluate_triad_at_window(
            w_ms,
            cand_mat,
            cand_names,
            labels,
            family_ids=families,
            max_coords=5,
            k=5,
            n_perm=25,
            seed=42,
        )
        top3 = ", ".join(res.selected_coords[:3])
        print(
            f"{res.window_ms:7.0f} | {res.m_star:5d} | {res.class_fnn_min:9.3f} | "
            f"{res.mi_corrected_bits:12.3f} | {res.mi_normalized:6.2f} | "
            f"{res.delta_min:9.3f} | {res.delta_p05:9.3f} | {top3}"
        )


if __name__ == "__main__":
    main()
