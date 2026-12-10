"""Unit tests for PhaseSpaceAttribution (zero neural network / PyTorch dependencies)."""

from __future__ import annotations

import json
import pathlib
import sys
import tempfile
import unittest
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from phase_space_attribution import (
    arc_resistance_cap_pu,
    average_mutual_information,
    calibrated_task_mi,
    cao_e1_e2,
    classical_fnn_ratio,
    cross_scenario_class_fnn,
    delay_embed,
    discrete_continuous_mi_knn,
    evaluate_triad_at_window,
    extract_jump_phasors,
    finite_time_distinguishability_margin,
    first_local_minimum_lag,
    fit_havok,
    generate_multiscale_benchmark,
    gp_correlation_dimension,
    greedy_nonuniform_cmi_selection,
    havok_anomaly_burst_score,
    higuchi_fractal_dimension,
    linear_counterfactual_woodbury_score,
    load_npz_episode,
    load_r062_case,
    multiscale_box_fractal_features,
    phase_portrait_2d,
    ragwitz_kantz_prediction_error,
    sliding_demodulated_trajectory,
    zone3_mho_encroachment_score,
)


class TestPhaseSpaceReconstruction(unittest.TestCase):
    def test_delay_embed_and_portrait_shapes(self) -> None:
        t = np.linspace(0.0, 4.0 * np.pi, 400)
        x = np.sin(t)
        emb = delay_embed(x, m=3, tau=5)
        self.assertEqual(emb.shape, (400 - 10, 3))
        p0, p1 = phase_portrait_2d(x, tau=10)
        self.assertEqual(len(p0), 390)
        self.assertEqual(len(p1), 390)

    def test_ami_gp_cao_on_sine_carrier(self) -> None:
        # Pure 60 Hz limit cycle has intrinsic dimension ~1 and saturates early in Cao & GP
        fs = 1200.0
        t = np.arange(600) / fs
        x = np.sin(2.0 * np.pi * 60.0 * t)
        ami = average_mutual_information(x, max_lag=12, n_bins=16)
        tau = first_local_minimum_lag(ami)
        self.assertGreaterEqual(tau, 2)
        self.assertLessEqual(tau, 8)

        cao = cao_e1_e2(x, max_m=5, tau=tau, theiler_window=tau)
        self.assertLessEqual(cao.min_m, 3)

        gp = gp_correlation_dimension(x, m_values=(2, 3, 4), tau=tau, max_points=250)
        self.assertLess(gp.d2_estimates[-1], 1.6)

        fnn = classical_fnn_ratio(x, max_m=4, tau=tau, theiler_window=tau)
        self.assertLess(fnn[-1], 0.15)

    def test_cross_scenario_class_fnn_family_isolation(self) -> None:
        rng = np.random.default_rng(7)
        n = 40
        labels = np.array([0] * 20 + [1] * 20)
        fams = [f"f_{i // 2}" for i in range(n)]
        # Coord 0 is pure noise, Coord 1 separates classes cleanly
        z = np.column_stack([rng.normal(0.0, 1.0, n), labels * 4.0 + rng.normal(0.0, 0.2, n)])
        res = cross_scenario_class_fnn(z, labels, family_ids=fams)
        self.assertGreater(res.class_fnn_rates[0], 0.25)
        self.assertEqual(res.class_fnn_rates[1], 0.0)
        self.assertEqual(res.m_star, 2)


class TestHAVOKAndRagwitzKantz(unittest.TestCase):
    def test_havok_detects_step_forcing_burst(self) -> None:
        t = np.linspace(0.0, 0.5, 250)
        sig = np.sin(2.0 * np.pi * 4.0 * t)
        sig[125:] += 0.8 * np.exp(-(t[125:] - t[125]) / 0.05)
        model = fit_havok(sig, stack_dim=20, rank=5, dt=t[1] - t[0])
        self.assertEqual(model.A.shape, (4, 4))
        self.assertEqual(model.B.shape, (4, 1))
        burst = havok_anomaly_burst_score(sig, event_index=125, stack_dim=20, rank=5, dt=t[1] - t[0])
        self.assertGreater(burst["forcing_peak_ratio"], 2.0)

    def test_ragwitz_kantz_low_error_on_smooth_oscillator(self) -> None:
        t = np.linspace(0.0, 20.0 * np.pi, 500)
        x = np.sin(t) + 0.3 * np.cos(2.0 * t)
        err = ragwitz_kantz_prediction_error(x, m=3, tau=4, horizon=1, n_neighbors=6)
        self.assertLess(err, 0.15)


class TestIdentifiabilityTriad(unittest.TestCase):
    def test_mi_null_calibration_and_margin(self) -> None:
        rng = np.random.default_rng(123)
        n = 60
        labels = np.array([0] * 30 + [1] * 30)
        z_noise = rng.normal(0.0, 1.0, size=(n, 2))
        z_sep = np.column_stack([labels * 5.0 + rng.normal(0.0, 0.3, n), rng.normal(0.0, 1.0, n)])

        mi_noise = calibrated_task_mi(z_noise, labels, k=5, n_perm=20, seed=1)
        mi_sep = calibrated_task_mi(z_sep, labels, k=5, n_perm=20, seed=1)
        self.assertLess(mi_noise.mi_corrected_bits, 0.15)
        self.assertGreater(mi_sep.mi_corrected_bits, 0.75)

        sel = greedy_nonuniform_cmi_selection(
            np.column_stack([z_noise, z_sep[:, 0]]),
            ["noise_0", "noise_1", "signal"],
            labels,
            max_coords=2,
            k=5,
        )
        self.assertEqual(sel.selected_names[0], "signal")

        margin = finite_time_distinguishability_margin(z_sep[:, [0]], labels)
        self.assertGreater(margin.delta_min, 1.0)

        triad = evaluate_triad_at_window(
            100.0,
            np.column_stack([z_noise, z_sep[:, 0]]),
            ["noise_0", "noise_1", "signal"],
            labels,
            max_coords=2,
            n_perm=15,
        )
        self.assertEqual(triad.m_star, 1)
        self.assertGreater(triad.mi_normalized, 0.7)


class TestReproducedProtectionBaselines(unittest.TestCase):
    def test_phasor_extraction_eliminates_dc_decay(self) -> None:
        fs, hz = 8000.0, 60.0
        n = int(0.2 * fs)
        t = (np.arange(n) - int(0.08 * fs)) / fs
        shifts = np.array([0.0, -2.0 * np.pi / 3.0, 2.0 * np.pi / 3.0])
        v = np.sqrt(2.0) * 1.0 * np.cos(2.0 * np.pi * hz * t[:, None] + shifts[None, :])
        # Inject strong decaying DC offset post-event; 4-basis fit should still recover exact I1 = 1.5 pu
        i_mag = np.where(t >= 0, 1.5, 0.5)
        dc = np.where(t >= 0, 0.6 * np.exp(-np.maximum(t, 0.0) / 0.05), 0.0)
        i = np.sqrt(2.0) * i_mag[:, None] * np.cos(2.0 * np.pi * hz * t[:, None] + shifts[None, :]) + dc[:, None]
        wave = np.hstack([v, i])

        jp = extract_jump_phasors(wave, event_sample=int(0.08 * fs), fs=fs, hz=hz, post_center_ms=42.0)
        self.assertAlmostEqual(abs(jp.i_post_seq[0]), 1.5, places=2)
        self.assertAlmostEqual(abs(jp.i_pre_seq[0]), 0.5, places=2)

    def test_zone3_fractal_and_woodbury_arc_cap(self) -> None:
        z3_in = zone3_mho_encroachment_score(0.15 + 0.9j, z_reach_pu=0.25 + 1.8j)
        z3_out = zone3_mho_encroachment_score(2.2 + 0.4j, z_reach_pu=0.25 + 1.8j)
        self.assertGreater(z3_in["mho_margin"], 0.0)
        self.assertLess(z3_out["mho_margin"], 0.0)

        # Arc resistance cap: R_f * |V_f| / |Z_ff + R_f| == U_arc at the exact root
        Vf = np.array([1.0 + 0.0j, 1.02 + 0.0j])
        Zff = np.array([0.01 + 0.08j, 0.005 + 0.05j])
        r_cap = arc_resistance_cap_pu(Vf, Zff, arc_u_pu=0.15)
        arc_v = r_cap * np.abs(Vf) / np.abs(Zff + r_cap)
        np.testing.assert_allclose(arc_v, 0.15, atol=1e-9)

        # Counterfactual Woodbury scorer favors fault when y matches Vf/(Zff + Rf)*g
        G_f = np.array([[-0.08j, 0.65 - 0.1j], [-0.04j, 0.30 - 0.05j]])
        S_h = np.array([[-0.02 + 0.01j, 0.40 + 0.30j]])
        y_fault = (Vf[0] / (Zff[0] + 0.005)) * G_f[0]
        sc = linear_counterfactual_woodbury_score(y_fault, G_f, Vf, Zff, S_h, r_max_pu=0.025, arc_u_pu=0.15)
        self.assertLess(sc["e_fault_abc"], 1e-6)
        self.assertGreater(sc["sym_margin"], 0.1)

        # High-frequency fractal features & Higuchi FD
        eps = generate_multiscale_benchmark(n_per_class=2, fs=8000.0, seed=11)
        bf = multiscale_box_fractal_features(eps[-1].wave[:, 3:], fs=8000.0, window_ms=25.0)
        self.assertEqual(bf["box_fractal_slope"].shape, (3,))
        hfd = higuchi_fractal_dimension(eps[-1].wave[:400, 3], k_max=10)
        self.assertGreater(hfd, 0.9)
        self.assertLess(hfd, 2.2)

    def test_npz_roundtrip_and_sliding_trajectory(self) -> None:
        ep = generate_multiscale_benchmark(n_per_class=1, fs=8000.0, seed=5)[0]
        with tempfile.TemporaryDirectory() as tmp:
            p = pathlib.Path(tmp) / "sample.npz"
            np.savez(
                p,
                case_id=ep.case_id,
                family_id=ep.family_id,
                label=ep.label,
                regime=ep.regime,
                fs=ep.fs,
                hz=ep.hz,
                event_sample=ep.event_sample,
                wave=ep.wave,
            )
            loaded = load_npz_episode(p)
            self.assertEqual(loaded.case_id, ep.case_id)
            self.assertEqual(loaded.wave.shape, ep.wave.shape)

        t_ms, tr = sliding_demodulated_trajectory(ep.wave, ep.event_sample, fs=ep.fs, hz=ep.hz, step_ms=10.0)
        self.assertEqual(tr.shape[1], 9)
        self.assertEqual(len(t_ms), tr.shape[0])

    def test_load_r062_case_filtering_and_downsample(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            cdir = pathlib.Path(tmp) / "ibrmot_demo_001"
            cdir.mkdir()
            wave_all = np.random.default_rng(3).normal(0.0, 1.0, size=(3, 128, 6)).astype(np.float32)
            time_s = np.arange(128, dtype=np.float64) / 32_000.0
            port_ids = np.array(["B14_to_B15", "B13_to_B14", "B03_to_B04"])
            np.savez_compressed(cdir / "waveforms_32k_f32.npz", wave=wave_all, time_s=time_s, port_ids=port_ids)
            meta = {
                "case_id": "ibrmot_demo_001",
                "regime": "A",
                "subtype": "GFL",
                "family": "cleared_fault",
                "family_id": "fam_demo",
                "sample_rate_hz": 32000,
                "frequency_hz": 60,
                "events": [{"kind": "fault_inception", "sample": 64}],
                "ports": [
                    {"id": "B14_to_B15", "role": "L1-Fwd", "in_service": True},
                    {"id": "B13_to_B14", "role": "L2", "in_service": False},
                    {"id": "B03_to_B04", "role": "L3+", "in_service": True},
                ],
            }
            (cdir / "meta.json").write_text(json.dumps(meta), encoding="utf-8")

            eps = load_r062_case(cdir, roles=("L1-Fwd", "L2", "L3+"), in_service_only=True, downsample_factor=4)
            self.assertEqual(len(eps), 2)
            self.assertEqual([e.case_id for e in eps], ["ibrmot_demo_001__B14_to_B15", "ibrmot_demo_001__B03_to_B04"])
            self.assertEqual(eps[0].label, 1)
            self.assertEqual(eps[0].fs, 8000.0)
            self.assertEqual(eps[0].event_sample, 16)
            self.assertEqual(eps[0].wave.shape, (32, 6))


if __name__ == "__main__":
    unittest.main()
