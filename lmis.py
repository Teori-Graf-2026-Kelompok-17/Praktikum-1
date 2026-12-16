<<<<<<< HEAD
"""
Tugas Praktikum 1 - Teori Graph (EF234304)
Aplikasi Tree: Largest Monotonically Increasing Subsequence (LMIS)

Implementasi mencakup:
1. Pendekatan Tree (sesuai materi TG 02 Tree.pptx Slide 3) beserta properti tree
   (jumlah vertex, edge = v - 1 sesuai Teorema 2-2, internal/pendant vertex, height).
2. Pendekatan Dynamic Programming O(n^2) dengan rekonstruksi seluruh LMIS dan
   perhitungan jumlah total LMIS secara eksak.
3. Pendekatan Patience Sorting / Binary Search O(n log n) untuk input berukuran besar.
4. Antarmuka CLI interaktif dengan preset soal slide, input manual/acak/file,
   pilihan mode monotonik, visualisasi ASCII tree, dan ekspor hasil.
"""

from __future__ import annotations

import argparse
import bisect
import json
import random
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable, Dict, List, Optional, Sequence, Tuple, Union

Number = Union[int, float]

SLIDE_EXAMPLE: List[int] = [4, 1, 13, 7, 0, 2, 8, 11, 3]

MODE_CONFIG: Dict[str, Tuple[str, Callable[[Number, Number], bool]]] = {
    "strict-inc": ("Strictly Increasing (a < b)", lambda a, b: a < b),
    "non-dec": ("Non-Decreasing (a <= b)", lambda a, b: a <= b),
    "strict-dec": ("Strictly Decreasing (a > b)", lambda a, b: a > b),
    "non-inc": ("Non-Increasing (a >= b)", lambda a, b: a >= b),
}


@dataclass
class TreeNode:
    """Representasi simpul pada pohon pencarian LMIS."""

    value: Optional[Number]
    index: int  # -1 untuk root dummy
    depth: int
    children: List["TreeNode"] = field(default_factory=list)
    on_optimal_path: bool = False


@dataclass
class TreeAnalysis:
    """Hasil konstruksi dan analisis properti Tree."""

    built: bool
    root: Optional[TreeNode]
    vertex_count: int
    edge_count: int
    leaf_count: int
    internal_count: int
    height: int
    optimal_paths: List[List[Tuple[int, Number]]]
    elapsed_ms: float
    truncated_reason: Optional[str] = None


@dataclass
class DPAnalysis:
    """Hasil analisis menggunakan Dynamic Programming O(n^2)."""

    max_length: int
    dp_table: List[int]
    count_table: List[int]
    total_optimal_count: int
    optimal_paths: List[List[Tuple[int, Number]]]
    paths_truncated: bool
    elapsed_ms: float


@dataclass
class BinarySearchAnalysis:
    """Hasil analisis menggunakan Patience Sorting / Binary Search O(n log n)."""

    max_length: int
    sample_path: List[Tuple[int, Number]]
    elapsed_ms: float


def format_number(num: Number) -> str:
    """Format angka agar bilangan bulat tidak menampilkan .0."""
    if isinstance(num, float) and num.is_integer():
        return str(int(num))
    return str(num)


def parse_sequence(raw: str) -> List[Number]:
    """Mem-parsing string urutan bilangan (dipisah koma, spasi, atau titik koma)."""
    cleaned = raw.replace(",", " ").replace(";", " ").replace("\n", " ").replace("\t", " ")
    tokens = [t.strip() for t in cleaned.split(" ") if t.strip()]
    if not tokens:
        raise ValueError("Urutan bilangan tidak boleh kosong.")

    result: List[Number] = []
    for tok in tokens:
        try:
            val = float(tok)
        except ValueError as exc:
            raise ValueError(f"Token '{tok}' bukan bilangan yang valid.") from exc
        result.append(int(val) if val.is_integer() else val)
    return result


def build_lmis_tree(
    seq: Sequence[Number],
    mode: str = "strict-inc",
    max_nodes: int = 5000,
) -> TreeAnalysis:
    """
    Membangun Tree lengkap sesuai materi TG 02 Tree.pptx Slide 3.
    Root adalah simpul kosong (depth 0). Setiap node pada indeks i memiliki anak
    semua elemen pada indeks j > i yang memenuhi relasi monotonik.
    """
    if mode not in MODE_CONFIG:
        raise ValueError(f"Mode tidak dikenal: {mode}")

    comp = MODE_CONFIG[mode][1]
    t0 = time.perf_counter()

    n = len(seq)
    root = TreeNode(value=None, index=-1, depth=0)
    if n == 0:
        return TreeAnalysis(
            built=True,
            root=root,
            vertex_count=1,
            edge_count=0,
            leaf_count=1,
            internal_count=0,
            height=0,
            optimal_paths=[],
            elapsed_ms=(time.perf_counter() - t0) * 1000,
        )

    node_count = 1
    aborted = False

    def expand(node: TreeNode) -> None:
        nonlocal node_count, aborted
        if aborted:
            return
        start = node.index + 1
        for j in range(start, n):
            if node.index == -1 or comp(node.value, seq[j]):  # type: ignore[arg-type]
                node_count += 1
                if node_count > max_nodes:
                    aborted = True
                    return
                child = TreeNode(value=seq[j], index=j, depth=node.depth + 1)
                node.children.append(child)
                expand(child)
                if aborted:
                    return

    expand(root)

    if aborted:
        return TreeAnalysis(
            built=False,
            root=None,
            vertex_count=node_count,
            edge_count=node_count - 1,
            leaf_count=0,
            internal_count=0,
            height=0,
            optimal_paths=[],
            elapsed_ms=(time.perf_counter() - t0) * 1000,
            truncated_reason=(
                f"Jumlah simpul tree melebihi batas aman ({max_nodes} simpul). "
                "Gunakan hasil Dynamic Programming O(n^2) atau Binary Search O(n log n)."
            ),
        )

    # Hitung properti tree dan tandai seluruh jalur dengan kedalaman maksimum
    max_depth = 0
    leaf_count = 0
    internal_count = 0

    def analyze_stats(node: TreeNode) -> int:
        nonlocal max_depth, leaf_count, internal_count
        if node.depth > max_depth:
            max_depth = node.depth
        if not node.children:
            leaf_count += 1
            return node.depth
        internal_count += 1
        best_child_depth = 0
        for child in node.children:
            d = analyze_stats(child)
            if d > best_child_depth:
                best_child_depth = d
        return best_child_depth

    analyze_stats(root)

    optimal_paths: List[List[Tuple[int, Number]]] = []
    current_path: List[Tuple[int, Number]] = []

    def mark_and_collect(node: TreeNode) -> bool:
        if node.index != -1:
            current_path.append((node.index, node.value))  # type: ignore[arg-type]

        is_opt = False
        if not node.children:
            if node.depth == max_depth and max_depth > 0:
                is_opt = True
                optimal_paths.append(list(current_path))
        else:
            for child in node.children:
                if mark_and_collect(child):
                    is_opt = True

        node.on_optimal_path = is_opt
        if node.index != -1:
            current_path.pop()
        return is_opt

    mark_and_collect(root)

    return TreeAnalysis(
        built=True,
        root=root,
        vertex_count=node_count,
        edge_count=node_count - 1,  # Teorema 2-2: e = v - 1
        leaf_count=leaf_count,
        internal_count=internal_count,
        height=max_depth,
        optimal_paths=optimal_paths,
        elapsed_ms=(time.perf_counter() - t0) * 1000,
    )


def solve_dp(
    seq: Sequence[Number],
    mode: str = "strict-inc",
    max_paths: int = 200,
) -> DPAnalysis:
    """
    Menyelesaikan LMIS dengan Dynamic Programming O(n^2), menghitung total eksak
    subsekuensi optimal, dan merekonstruksi hingga max_paths solusi.
    """
    if mode not in MODE_CONFIG:
        raise ValueError(f"Mode tidak dikenal: {mode}")

    comp = MODE_CONFIG[mode][1]
    t0 = time.perf_counter()
    n = len(seq)

    if n == 0:
        return DPAnalysis(
            max_length=0,
            dp_table=[],
            count_table=[],
            total_optimal_count=0,
            optimal_paths=[],
            paths_truncated=False,
            elapsed_ms=(time.perf_counter() - t0) * 1000,
        )

    dp = [1] * n
    counts = [1] * n
    preds: List[List[int]] = [[] for _ in range(n)]

    for i in range(n):
        best_len = 1
        for j in range(i):
            if comp(seq[j], seq[i]):
                cand = dp[j] + 1
                if cand > best_len:
                    best_len = cand
                    preds[i] = [j]
                elif cand == best_len:
                    preds[i].append(j)
        dp[i] = best_len
        if preds[i]:
            counts[i] = sum(counts[p] for p in preds[i])
        else:
            counts[i] = 1

    max_len = max(dp)
    end_indices = [i for i in range(n) if dp[i] == max_len]
    total_opt = sum(counts[i] for i in end_indices)

    # Rekonstruksi jalur secara terurut dari indeks awal (top-down menggunakan successor)
    # Pertama tandai simpul yang dapat mencapai akhir optimal
    can_reach_opt = [False] * n
    for idx in end_indices:
        can_reach_opt[idx] = True

    succs: List[List[int]] = [[] for _ in range(n)]
    for i in range(n - 1, -1, -1):
        if can_reach_opt[i]:
            for p in preds[i]:
                can_reach_opt[p] = True
                succs[p].append(i)

    for s in succs:
        s.sort()

    start_indices = [i for i in range(n) if can_reach_opt[i] and dp[i] == 1]

    optimal_paths: List[List[Tuple[int, Number]]] = []
    truncated = False
    path_buf: List[Tuple[int, Number]] = []

    def dfs_reconstruct(idx: int) -> None:
        nonlocal truncated
        if truncated:
            return
        path_buf.append((idx, seq[idx]))
        if dp[idx] == max_len:
            if len(optimal_paths) >= max_paths:
                truncated = True
            else:
                optimal_paths.append(list(path_buf))
        else:
            for nxt in succs[idx]:
                dfs_reconstruct(nxt)
                if truncated:
                    break
        path_buf.pop()

    for s_idx in start_indices:
        dfs_reconstruct(s_idx)
        if truncated:
            break

    return DPAnalysis(
        max_length=max_len,
        dp_table=dp,
        count_table=counts,
        total_optimal_count=total_opt,
        optimal_paths=optimal_paths,
        paths_truncated=truncated or (total_opt > len(optimal_paths)),
        elapsed_ms=(time.perf_counter() - t0) * 1000,
    )


def solve_binary_search(
    seq: Sequence[Number],
    mode: str = "strict-inc",
) -> BinarySearchAnalysis:
    """
    Menyelesaikan LMIS dalam O(n log n) menggunakan Patience Sorting + Binary Search.
    Mengembalikan panjang maksimum dan satu contoh subsekuensi optimal.
    """
    if mode not in MODE_CONFIG:
        raise ValueError(f"Mode tidak dikenal: {mode}")

    t0 = time.perf_counter()
    n = len(seq)
    if n == 0:
        return BinarySearchAnalysis(0, [], (time.perf_counter() - t0) * 1000)

    # Transformasi nilai agar bisa memakai bisect_left / bisect_right standar
    is_decreasing = mode in ("strict-dec", "non-inc")
    is_strict = mode in ("strict-inc", "strict-dec")
    transformed = [-x if is_decreasing else x for x in seq]

    tails_val: List[Number] = []
    tails_idx: List[int] = []
    parent = [-1] * n

    for i, val in enumerate(transformed):
        pos = bisect.bisect_left(tails_val, val) if is_strict else bisect.bisect_right(tails_val, val)
        if pos == len(tails_val):
            tails_val.append(val)
            tails_idx.append(i)
        else:
            tails_val[pos] = val
            tails_idx[pos] = i
        if pos > 0:
            parent[i] = tails_idx[pos - 1]

    sample: List[Tuple[int, Number]] = []
    curr = tails_idx[-1]
    while curr != -1:
        sample.append((curr, seq[curr]))
        curr = parent[curr]
    sample.reverse()

    return BinarySearchAnalysis(
        max_length=len(tails_val),
        sample_path=sample,
        elapsed_ms=(time.perf_counter() - t0) * 1000,
    )


def render_ascii_tree(root: TreeNode, highlight_marker: str = " *") -> str:
    """Merender struktur Tree dalam format ASCII yang rapi (jalur optimal ditandai *)."""
    lines: List[str] = ["[ROOT]"]

    def walk(node: TreeNode, prefix: str) -> None:
        total = len(node.children)
        for idx, child in enumerate(node.children):
            is_last = idx == total - 1
            connector = "`-- " if is_last else "|-- "
            mark = highlight_marker if child.on_optimal_path else ""
            label = f"{format_number(child.value)} (idx:{child.index}){mark}"  # type: ignore[arg-type]
            lines.append(f"{prefix}{connector}{label}")
            extension = "    " if is_last else "|   "
            walk(child, prefix + extension)

    walk(root, "")
    return "\n".join(lines)


def format_path_values(path: Sequence[Tuple[int, Number]]) -> str:
    return " -> ".join(format_number(val) for _, val in path)


def format_path_indices(path: Sequence[Tuple[int, Number]]) -> str:
    return "[" + ", ".join(str(idx) for idx, _ in path) + "]"


def print_full_report(
    seq: Sequence[Number],
    mode: str = "strict-inc",
    show_tree: bool = True,
    max_tree_nodes: int = 5000,
    export_json_path: Optional[Path] = None,
) -> None:
    """Menampilkan laporan lengkap hasil analisis LMIS."""
    mode_label = MODE_CONFIG[mode][0]
    tree_res = build_lmis_tree(seq, mode=mode, max_nodes=max_tree_nodes)
    dp_res = solve_dp(seq, mode=mode)
    bs_res = solve_binary_search(seq, mode=mode)

    print("=" * 68)
    print("  LARGEST MONOTONICALLY INCREASING SUBSEQUENCE (LMIS) - TREE APP")
    print("=" * 68)
    print(f"Urutan Input ({len(seq)} elemen) : {[format_number(x) for x in seq]}")
    print(f"Mode Monotonik           : {mode_label}")
    print("-" * 68)
    print(f"Panjang Maksimum (LMIS)  : {dp_res.max_length}")
    print(f"Total Solusi Optimal     : {dp_res.total_optimal_count}")
    print("\nDaftar Subsekuensi Optimal:")
    for i, p in enumerate(dp_res.optimal_paths, start=1):
        print(f"  {i:>2}. {format_path_values(p):<28}  (indeks: {format_path_indices(p)})")
    if dp_res.paths_truncated:
        print(
            f"  ... (menampilkan {len(dp_res.optimal_paths)} dari "
            f"{dp_res.total_optimal_count} total solusi optimal)"
        )

    print("\nProperti Tree (TG 02 - Teorema 2-2):")
    if tree_res.built and tree_res.root is not None:
        print(f"  - Jumlah Vertex (v)        : {tree_res.vertex_count}")
        print(f"  - Jumlah Edge (e = v - 1)  : {tree_res.edge_count}")
        print(f"  - Internal Vertex          : {tree_res.internal_count}")
        print(f"  - Pendant Vertex (Leaf)    : {tree_res.leaf_count}")
        print(f"  - Height / Max Level       : {tree_res.height}")
    else:
        print(f"  - Status                   : {tree_res.truncated_reason}")

    print("\nPerbandingan Performa Algoritma:")
    tree_time = f"{tree_res.elapsed_ms:.3f} ms" if tree_res.built else "Dibatasi (terlalu besar)"
    print(f"  - Tree DFS (Slide 3)       : {tree_time}")
    print(f"  - Dynamic Programming O(n^2)   : {dp_res.elapsed_ms:.3f} ms (len={dp_res.max_length})")
    print(f"  - Patience Sorting O(n log n)  : {bs_res.elapsed_ms:.3f} ms (len={bs_res.max_length})")

    if show_tree and tree_res.built and tree_res.root is not None:
        if tree_res.vertex_count <= 250:
            print("\nVisualisasi ASCII Tree (* = berada pada jalur LMIS optimal):")
            print(render_ascii_tree(tree_res.root))
        else:
            print(
                f"\n[Info] Tree memiliki {tree_res.vertex_count} simpul (> 250); "
                "visualisasi ASCII dilewati agar terminal tetap ringkas. "
                "Gunakan Web Visualizer (index.html) untuk melihat visualisasi interaktif."
            )

    if export_json_path is not None:
        payload = {
            "input": list(seq),
            "mode": mode,
            "mode_label": mode_label,
            "max_length": dp_res.max_length,
            "total_optimal_count": dp_res.total_optimal_count,
            "optimal_subsequences": [
                {
                    "values": [v for _, v in p],
                    "indices": [idx for idx, _ in p],
                }
                for p in dp_res.optimal_paths
            ],
            "dp_table": dp_res.dp_table,
            "tree_properties": {
                "built": tree_res.built,
                "vertex_count": tree_res.vertex_count,
                "edge_count": tree_res.edge_count,
                "internal_count": tree_res.internal_count,
                "leaf_count": tree_res.leaf_count,
                "height": tree_res.height,
                "truncated_reason": tree_res.truncated_reason,
            },
            "benchmark_ms": {
                "tree_dfs": round(tree_res.elapsed_ms, 4),
                "dp_n2": round(dp_res.elapsed_ms, 4),
                "binary_search_nlogn": round(bs_res.elapsed_ms, 4),
            },
        }
        export_json_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        print(f"\n[OK] Hasil berhasil diekspor ke: {export_json_path}")

    print("=" * 68)


def interactive_menu() -> None:
    """Menu interaktif CLI untuk kemudahan pengguna saat presentasi."""
    mode = "strict-inc"
    last_seq: List[Number] = list(SLIDE_EXAMPLE)

    while True:
        print("\n=== MENU PRAKTIKUM 1: LMIS DENGAN TREE ===")
        print(f"Mode aktif : {MODE_CONFIG[mode][0]}")
        print("1. Jalankan contoh Slide 3 (4, 1, 13, 7, 0, 2, 8, 11, 3)")
        print("2. Masukkan urutan bilangan manual")
        print("3. Generate urutan bilangan acak")
        print("4. Muat urutan bilangan dari file (.txt / .csv)")
        print("5. Ubah mode monotonik (<, <=, >, >=)")
        print("6. Ekspor hasil terakhir ke JSON")
        print("0. Keluar")

        choice = input("Pilih menu [0-6]: ").strip()

        if choice == "0":
            print("Terima kasih!")
            break
        elif choice == "1":
            last_seq = list(SLIDE_EXAMPLE)
            print_full_report(last_seq, mode=mode)
        elif choice == "2":
            raw = input("Masukkan bilangan (pisahkan spasi/koma): ")
            try:
                last_seq = parse_sequence(raw)
                print_full_report(last_seq, mode=mode)
            except ValueError as err:
                print(f"[Error] {err}")
        elif choice == "3":
            try:
                count = int(input("Jumlah elemen (misal 9): ").strip())
                lo = int(input("Nilai minimum (misal 0): ").strip())
                hi = int(input("Nilai maksimum (misal 20): ").strip())
                if count <= 0 or lo > hi:
                    raise ValueError("Jumlah elemen harus > 0 dan min <= max.")
                last_seq = [random.randint(lo, hi) for _ in range(count)]
                print_full_report(last_seq, mode=mode)
            except ValueError as err:
                print(f"[Error] {err}")
        elif choice == "4":
            path_str = input("Masukkan path file (.txt/.csv): ").strip().strip('"')
            try:
                text = Path(path_str).read_text(encoding="utf-8")
                last_seq = parse_sequence(text)
                print_full_report(last_seq, mode=mode)
            except Exception as err:
                print(f"[Error] Gagal membaca file: {err}")
        elif choice == "5":
            keys = list(MODE_CONFIG.keys())
            for i, k in enumerate(keys, start=1):
                print(f"  {i}. {MODE_CONFIG[k][0]}")
            pick = input("Pilih mode [1-4]: ").strip()
            if pick in ("1", "2", "3", "4"):
                mode = keys[int(pick) - 1]
                print(f"[OK] Mode diubah menjadi: {MODE_CONFIG[mode][0]}")
            else:
                print("[Error] Pilihan mode tidak valid.")
        elif choice == "6":
            out_name = input("Nama file output (default: hasil_lmis.json): ").strip() or "hasil_lmis.json"
            print_full_report(last_seq, mode=mode, show_tree=False, export_json_path=Path(out_name))
        else:
            print("[Error] Pilihan tidak dikenal.")


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description="Tugas Praktikum 1 Teori Graph: Largest Monotonically Increasing Subsequence (Tree + DP + O(n log n))"
    )
    parser.add_argument(
        "--seq",
        type=str,
        help="Urutan bilangan, contoh: '4, 1, 13, 7, 0, 2, 8, 11, 3'",
    )
    parser.add_argument(
        "--file",
        type=Path,
        help="Baca urutan bilangan dari file teks/CSV",
    )
    parser.add_argument(
        "--slide",
        action="store_true",
        help="Langsung jalankan contoh dari Slide 3 TG 02 Tree.pptx",
    )
    parser.add_argument(
        "--mode",
        choices=list(MODE_CONFIG.keys()),
        default="strict-inc",
        help="Mode relasi monotonik (default: strict-inc)",
    )
    parser.add_argument(
        "--no-tree",
        action="store_true",
        help="Jangan cetak visualisasi ASCII tree",
    )
    parser.add_argument(
        "--export",
        type=Path,
        help="Ekspor laporan analisis ke file JSON",
    )

    args = parser.parse_args(argv)

    if args.slide:
        seq: List[Number] = list(SLIDE_EXAMPLE)
        print_full_report(seq, mode=args.mode, show_tree=not args.no_tree, export_json_path=args.export)
        return 0

    if args.seq:
        seq = parse_sequence(args.seq)
        print_full_report(seq, mode=args.mode, show_tree=not args.no_tree, export_json_path=args.export)
        return 0

    if args.file:
        seq = parse_sequence(args.file.read_text(encoding="utf-8"))
        print_full_report(seq, mode=args.mode, show_tree=not args.no_tree, export_json_path=args.export)
        return 0

    interactive_menu()
    return 0


if __name__ == "__main__":
    sys.exit(main())
=======

from bisect import bisect_left, bisect_right


def find_lmis(numbers, mode="strict"):
    """
    Mencari Largest Monotonically Increasing Subsequence.

    mode:
    - strict: setiap elemen harus lebih besar
    - non_decreasing: elemen boleh sama
    """

    if not numbers:
        return [], []

    tails = []
    tails_index = []
    previous = [-1] * len(numbers)

    for i, value in enumerate(numbers):

        if mode == "strict":
            position = bisect_left(tails, value)
        else:
            position = bisect_right(tails, value)

        if position > 0:
            previous[i] = tails_index[position - 1]

        if position == len(tails):
            tails.append(value)
            tails_index.append(i)
        else:
            tails[position] = value
            tails_index[position] = i

    # Rekonstruksi subsequence
    result = []
    indices = []

    current = tails_index[-1]

    while current != -1:
        result.append(numbers[current])
        indices.append(current)
        current = previous[current]

    result.reverse()
    indices.reverse()

    return result, indices


def display_result(numbers, mode):
    result, indices = find_lmis(numbers, mode)

    print("\n========== HASIL LMIS ==========")
    print("Data input       :", numbers)
    print("Subsequence      :", result)
    print("Panjang LMIS     :", len(result))
    print("Indeks elemen    :", indices)
    print("Mode             :", mode)
    print("================================")


def get_numbers():
    while True:
        try:
            raw = input(
                "\nMasukkan angka dipisahkan koma: "
            )

            numbers = [
                int(item.strip())
                for item in raw.split(",")
            ]

            if not numbers:
                raise ValueError

            return numbers

        except ValueError:
            print(
                "Input tidak valid! "
                "Gunakan angka bulat yang dipisahkan koma."
            )


def main():

    example = [4, 1, 13, 7, 0, 2, 8, 11, 3]

    while True:

        print("\n================================")
        print("   LMIS - TREE APPLICATION")
        print(" Largest Increasing Subsequence")
        print("================================")
        print("1. Gunakan contoh dari PPT")
        print("2. Masukkan data sendiri")
        print("3. Keluar")
        print("================================")

        choice = input("Pilih menu (1-3): ").strip()

        if choice == "3":
            print("\nProgram selesai. Terima kasih!")
            break

        elif choice in ("1", "2"):

            if choice == "1":
                numbers = example.copy()
                print("\nData contoh:", numbers)
            else:
                numbers = get_numbers()

            print("\nPilih jenis increasing:")
            print("1. Strictly Increasing")
            print("2. Non-decreasing")

            mode_choice = input("Pilihan (1-2): ").strip()

            if mode_choice == "1":
                mode = "strict"
            elif mode_choice == "2":
                mode = "non_decreasing"
            else:
                print("Pilihan tidak valid!")
                continue

            display_result(numbers, mode)

        else:
            print("Menu tidak tersedia!")


if __name__ == "__main__":
    main()
>>>>>>> 29b0bc1d5c6ca4c1f6d93219f13da564aa0a1c61
