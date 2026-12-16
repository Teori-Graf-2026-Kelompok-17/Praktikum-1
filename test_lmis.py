"""Unit tests untuk memverifikasi kebenaran algoritma LMIS (Tree, DP, dan O(n log n))."""

import random
import unittest

from lmis import (
    MODE_CONFIG,
    SLIDE_EXAMPLE,
    build_lmis_tree,
    parse_sequence,
    solve_binary_search,
    solve_dp,
)


class TestLMISAlgorithms(unittest.TestCase):
    def test_slide_example_exact_results(self) -> None:
        tree_res = build_lmis_tree(SLIDE_EXAMPLE, mode="strict-inc")
        dp_res = solve_dp(SLIDE_EXAMPLE, mode="strict-inc")
        bs_res = solve_binary_search(SLIDE_EXAMPLE, mode="strict-inc")

        expected_value_paths = [
            [4, 7, 8, 11],
            [1, 7, 8, 11],
            [1, 2, 8, 11],
            [0, 2, 8, 11],
        ]

        self.assertTrue(tree_res.built)
        self.assertEqual(tree_res.height, 4)
        self.assertEqual(dp_res.max_length, 4)
        self.assertEqual(bs_res.max_length, 4)
        self.assertEqual(dp_res.total_optimal_count, 4)

        # Teorema 2-2: untuk sebarang tree, e = v - 1
        self.assertEqual(tree_res.edge_count, tree_res.vertex_count - 1)

        tree_val_paths = [[v for _, v in p] for p in tree_res.optimal_paths]
        dp_val_paths = [[v for _, v in p] for p in dp_res.optimal_paths]
        self.assertEqual(tree_val_paths, expected_value_paths)
        self.assertEqual(dp_val_paths, expected_value_paths)
        self.assertIn([v for _, v in bs_res.sample_path], expected_value_paths)

    def test_edge_cases(self) -> None:
        # 1 elemen
        self.assertEqual(solve_dp([42]).max_length, 1)
        self.assertEqual(build_lmis_tree([42]).height, 1)
        self.assertEqual(solve_binary_search([42]).max_length, 1)

        # Semua elemen sama
        same = [5, 5, 5, 5]
        self.assertEqual(solve_dp(same, mode="strict-inc").max_length, 1)
        self.assertEqual(solve_dp(same, mode="non-dec").max_length, 4)
        self.assertEqual(solve_binary_search(same, mode="strict-inc").max_length, 1)
        self.assertEqual(solve_binary_search(same, mode="non-dec").max_length, 4)

        # Negatif dan desimal
        mixed = [-3.5, -1, -2.2, 0, 1.5, 1.5, 4]
        self.assertEqual(solve_dp(mixed, mode="strict-inc").max_length, 5)
        self.assertEqual(solve_dp(mixed, mode="non-dec").max_length, 6)

    def test_cross_check_all_modes_random(self) -> None:
        rng = random.Random(2026)
        for mode in MODE_CONFIG:
            comp = MODE_CONFIG[mode][1]
            for _ in range(30):
                seq = [rng.randint(-5, 12) for _ in range(rng.randint(1, 10))]
                tree_res = build_lmis_tree(seq, mode=mode)
                dp_res = solve_dp(seq, mode=mode)
                bs_res = solve_binary_search(seq, mode=mode)

                self.assertTrue(tree_res.built)
                self.assertEqual(tree_res.height, dp_res.max_length)
                self.assertEqual(bs_res.max_length, dp_res.max_length)
                self.assertEqual(len(tree_res.optimal_paths), dp_res.total_optimal_count)
                self.assertEqual(tree_res.optimal_paths, dp_res.optimal_paths)
                self.assertEqual(tree_res.edge_count, tree_res.vertex_count - 1)

                # Validasi sample path dari binary search benar-benar monotonik & valid
                sample = bs_res.sample_path
                self.assertEqual(len(sample), dp_res.max_length)
                for a, b in zip(sample, sample[1:]):
                    self.assertLess(a[0], b[0])
                    self.assertTrue(comp(a[1], b[1]))

    def test_tree_node_limit_safety(self) -> None:
        # 20 elemen terurut naik menghasilkan 2^20 simpul -> harus aman dan tidak hang
        big_inc = list(range(20))
        tree_res = build_lmis_tree(big_inc, mode="strict-inc", max_nodes=2000)
        self.assertFalse(tree_res.built)
        self.assertIsNotNone(tree_res.truncated_reason)

        dp_res = solve_dp(big_inc, mode="strict-inc")
        bs_res = solve_binary_search(big_inc, mode="strict-inc")
        self.assertEqual(dp_res.max_length, 20)
        self.assertEqual(bs_res.max_length, 20)

    def test_parse_sequence(self) -> None:
        self.assertEqual(parse_sequence("4, 1, 13; 7  0\n2.5 -3"), [4, 1, 13, 7, 0, 2.5, -3])
        with self.assertRaises(ValueError):
            parse_sequence("   ")
        with self.assertRaises(ValueError):
            parse_sequence("1, abc, 3")


if __name__ == "__main__":
    unittest.main()
