"""Cross-check the classroom JS experiment against the Python route model."""

import json
import shutil
import subprocess
import sys
import unittest
from pathlib import Path

import numpy as np
from scipy.special import expit

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
sys.path.insert(0, str(ROOT))

from scripts import route_choice


@unittest.skipUnless(shutil.which("node"), "Node.js required for the offline classroom demo")
class FeedbackTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        code = """
        const T = require('./交通元胞自动机_同学分享版/源码/04_双路混沌控制/model.js');
        const states = T.run().map(({z, m, u}) => [z, m, u]);
        const grid = Array.from({length: 8001}, (_, i) => T.share(i / 100 - 40));
        console.log(JSON.stringify({grid, states, orbit: T.orbit, gain: T.K}));
        """
        cls.demo = json.loads(subprocess.check_output(["node", "-e", code], cwd=ROOT))

    def test_map_with_direction_only_broadcast_and_pulses(self):
        np.testing.assert_allclose(self.demo["grid"], expit(np.arange(8001) / 100 - 40),
                                   rtol=1e-14, atol=1e-15)
        z, m, u = np.array(self.demo["states"]).T
        expected = route_choice.step(z[:-1], m[:-1], 66, u[:-1])
        np.testing.assert_allclose(expected, [z[1:], m[1:]], atol=1e-13, rtol=0)

    def test_orbit_multipliers_and_gain(self):
        orbit = [(s["z"], s["m"]) for s in self.demo["orbit"]]
        matrices = []
        for i, (z, m) in enumerate(orbit):
            np.testing.assert_allclose(route_choice.step(z, m, 66), orbit[(i+1) % 4],
                                       atol=1e-12, rtol=0)
            x = expit(z)
            slope = 33 * x * (1 - x)
            matrices.append(np.array([[1-slope, -.5], [slope, .5]]))
        tail = matrices[3] @ matrices[2] @ matrices[1]
        values, left = np.linalg.eig((tail @ matrices[0]).T)
        np.testing.assert_allclose(sorted(abs(values)), [.0078191784, 7.99316716], rtol=1e-7)
        w = left[:, np.argmax(abs(values))] @ tail
        expected = w[0] / (33 * (w[0] - w[1]))
        self.assertAlmostEqual(self.demo["gain"], expected.real, places=13)


if __name__ == "__main__":
    unittest.main()
