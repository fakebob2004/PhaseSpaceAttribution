"""Numerical checks for the independent two-route classroom model."""

import sys
import unittest
from pathlib import Path

import numpy as np
from scipy.special import expit, logit

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
sys.path.insert(0, str(ROOT))

from scripts import route_choice as model


class RouteChoiceTests(unittest.TestCase):
    def test_fixed_point_and_cost(self):
        b = model.B
        np.testing.assert_allclose(model.step(logit(b), 0, 31), [logit(b), 0])
        x = np.linspace(0, 1, 51)
        np.testing.assert_allclose(model.cost(x), b * (1 - b) + (x - b)**2)
        with self.assertRaises(ValueError):
            model.step(0, 0, 31, pulse=0.6)

    def test_periods_and_mean_flow(self):
        for gain, expected in [(20, 1), (28, 2), (31, 4), (32, 8)]:
            trace, exponent = model.orbit(gain, warmup=500, rounds=800)
            self.assertEqual(int(model.period(trace)), expected)
            self.assertLess(exponent, 0)
            self.assertAlmostEqual(expit(trace).mean(), model.B)

    def test_pulse_changes_basin_only_in_specified_case(self):
        baseline = model.intervention(0)
        for delta in [-.031, .030]:
            _, period, cost = model.intervention(delta)
            self.assertEqual(period, 3)
            self.assertAlmostEqual(cost, baseline[2])
        x, period, cost = model.intervention(.031)
        self.assertAlmostEqual(x - baseline[0], .031)
        self.assertEqual(period, 4)
        self.assertAlmostEqual(cost / baseline[2], .8495, places=3)

    def test_strong_response(self):
        trace, exponent = model.orbit(66, warmup=1000, rounds=8000)
        self.assertTrue(np.all(np.isfinite(trace)))
        self.assertEqual(int(model.period(trace)), 0)
        self.assertGreater(exponent, .3)
        self.assertLess(exponent, .55)

    def test_smallest_pulse_depends_on_phase(self):
        phases = list(model.pulse_search())
        np.testing.assert_allclose([pulse for _, pulse in phases], [.031, .049, .072])
        self.assertAlmostEqual(np.mean([x for x, _ in phases]), model.B)


if __name__ == "__main__":
    unittest.main()
