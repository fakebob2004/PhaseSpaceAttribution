"""Conservation, limiting cases and analytic checks for the independent pilots."""

import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts import traffic_scenarios as traffic


class TrafficScenarioTests(unittest.TestCase):
    def test_signal_queue_and_green_wave(self):
        arrivals = np.array([0, 1, 2, 50, 51, 51])
        # The last three reach the first light on red and then use distinct slots.
        exits = traffic.signal_times(arrivals, 1, 0)
        np.testing.assert_array_equal(exits, [96, 97, 98, 180, 181, 182])
        for n in [2, 4, 8]:
            travel = 96 // n
            times = traffic.signal_times(arrivals, n, travel)
            first = traffic.signal_times(arrivals + travel - 96, 1, 0)
            np.testing.assert_array_equal(times, first + 96 - travel)

    def test_grid_wrap_order_and_lock(self):
        grid = np.array([[0, 0, 1], [0, 2, 0], [0, 0, 0]])
        self.assertEqual(traffic.grid_step(grid), 2)
        np.testing.assert_array_equal(grid, [[1, 0, 0], [0, 0, 0], [0, 2, 0]])
        full = np.ones((4, 4), dtype=int)
        self.assertEqual(traffic.grid_step(full), 0)

    def test_dispatch_accounting_and_symmetry(self):
        demand = np.array([[14, 1], [0, 3]])
        case = traffic.dispatch(demand, 0, 0)
        self.assertEqual(case["empty"], 0)
        self.assertAlmostEqual(case["wait"], 2 / 18)
        self.assertEqual(case["wait"], traffic.dispatch(demand[:, ::-1], 0, 3)["wait"])
        balanced = traffic.dispatch(np.full((10, 2), 9), 4, 0)
        self.assertEqual(balanced["wait"], 0)
        self.assertEqual(balanced["empty"], 0)

    def test_flow_peak_and_monotone_limit(self):
        speed = np.arange(1, 150)
        self.assertTrue(np.all(np.diff(traffic.flow(speed, 1.5, 0)) > 0))
        for reserve in [.25, 1.0]:
            best = speed[traffic.flow(speed, 1.5, reserve).argmax()]
            self.assertAlmostEqual(best, 3.6 * np.sqrt(48 / reserve), delta=.51)


if __name__ == "__main__":
    unittest.main()
