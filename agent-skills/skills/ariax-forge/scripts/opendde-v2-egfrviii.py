"""Prepare and check the OpenDDE v2 MR1/EGFRvIII worked example."""

import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from Bio import SeqIO
from Bio.Data.PDBData import protein_letters_3to1
from Bio.PDB import MMCIFParser, PDBIO, Select, Superimposer
from Bio.PDB.MMCIF2Dict import MMCIF2Dict
from Bio.SeqUtils import seq1

SOURCE_CHAINS = {"H": "B", "L": "A", "A": "C"}
PATCH = range(100, 105)
SITES = (3, 9, 10)
BACKBONE = {"N", "CA", "C", "O"}
SEED = 101
NATIVE = "mr1_reference_refold"
MASKED = "mr1_h3_backbone"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, allow_nan=False) + "\n")


def read_json(path):
    return json.loads(path.read_text())


def structure(path, *, auth_residues=True):
    model, = MMCIFParser(QUIET=True, auth_residues=auth_residues).get_structure(path.stem, str(path))
    return model


def job(name, sequences):
    return {
        "name": name,
        "modelSeeds": [SEED],
        "sequences": [
            {"proteinChain": {"sequence": sequence, "count": 1, "id": [chain]}}
            for chain, sequence in sequences.items()
        ],
    }


def job_sequences(record):
    return {item["proteinChain"]["id"][0]: item["proteinChain"]["sequence"] for item in record["sequences"]}


def reference_atoms(source, sequences):
    model = structure(source, auth_residues=False)
    atoms = {}
    for role, chain in SOURCE_CHAINS.items():
        sequence = sequences[role]
        atoms[role] = {}
        for residue in model[chain]:
            position = residue.id[1]
            if residue.id[0] != " " or not 1 <= position <= len(sequence):
                continue
            require(seq1(residue.resname) == sequence[position - 1], f"1I8K sequence mismatch at {chain}:{position}")
            if "CA" in residue:
                atoms[role][position] = residue["CA"]
    return atoms


def prepare(root, source):
    deposition = MMCIF2Dict(str(source))
    require(deposition["_entry.id"] == ["1I8K"], "Expected the RCSB 1I8K mmCIF")
    entities = dict(zip(
        deposition["_entity_poly.entity_id"],
        deposition["_entity_poly.pdbx_seq_one_letter_code_can"],
        strict=True,
    ))
    light, heavy, peptide = ("".join(entities[entity].split()) for entity in ("1", "2", "3"))
    require(heavy.endswith("TVSGIEGR"), "Unexpected 1I8K heavy-chain terminus")
    sequences = {"H": heavy[:-4], "L": light, "A": peptide}
    require(tuple(map(len, sequences.values())) == (120, 107, 12), "Unexpected 1I8K chain lengths")
    require(heavy[96:109] == "TRGYSSTSYAMDY" and peptide[4] == "G", "Unexpected 1I8K sequence register")
    atoms = reference_atoms(source, sequences)
    distances = {
        position: min(atom - atoms["H"][masked] for masked in PATCH)
        for position, atom in atoms["A"].items()
        if position != 5
    }
    closest = sorted(distances, key=distances.get)[:3]
    require(sorted(closest) == list(SITES) and max(distances[pos] for pos in closest) <= 10,
            "Unexpected 1I8K peptide sites near the VH mask")

    root.mkdir()
    masked = {**sequences, "H": heavy[:99] + "X" * len(PATCH) + sequences["H"][104:]}
    design = job(MASKED, masked)
    design["distance_constraint"] = {
        "site": [{"source": [{"entity": 1}], "site": [{"entity": 3, "positions": list(SITES)}], "max_distance": 8.0}]
    }
    write_json(root / "design-input.json", [design])
    write_json(root / "reference-input.json", [job(NATIVE, sequences)])
    write_json(root / "reference-mapping.json", {
        "source": "https://www.rcsb.org/structure/1I8K",
        "source_sha256": hashlib.sha256(source.read_bytes()).hexdigest(),
        "source_author_chains": SOURCE_CHAINS,
        "position_numbering": "1-based mmCIF label_seq_id",
        "removed_heavy_chain_suffix": "IEGR",
        "masked_heavy_positions": list(PATCH),
        "peptide_sites": list(SITES),
        "reference_site_to_patch_ca_distances_A": {pos: round(float(distances[pos]), 3) for pos in SITES},
    })


def prediction(root, phase, name):
    return root / phase / name / f"seed_{SEED}" / "predictions" / f"{name}_sample_0.cif"


def confidence_file(cif):
    return cif.with_name(cif.name.replace("_sample_0.cif", "_summary_confidence_sample_0.json"))


def check_sequences(model, expected):
    observed = {chain.id: "".join(seq1(residue.resname) for residue in chain) for chain in model}
    require(list(observed) == list(expected) and observed == expected, "Unexpected model chain order or sequence")


class BackboneAtoms(Select):
    def accept_atom(self, atom):
        return atom.name in BACKBONE


def mpnn_input(root):
    model = structure(prediction(root, "backbone", MASKED))
    masked, = read_json(root / "design-input.json")
    check_sequences(model, job_sequences(masked))
    native, = read_json(root / "reference-input.json")
    heavy = job_sequences(native)["H"]
    three_letter = {aa: name for name, aa in protein_letters_3to1.items()}
    for position, residue in enumerate(model["H"], 1):
        require(residue.id[1] == position, f"Unexpected predicted heavy-chain register at {position}")
        if position in PATCH:
            require(residue.resname == "UNK" and {atom.name for atom in residue} == BACKBONE,
                    f"Expected UNK with N, CA, C and O at H:{position}")
            residue.resname = three_letter[heavy[position - 1]]

    stage = root / "proteinmpnn"
    stage.mkdir()
    pdb = PDBIO()
    pdb.set_structure(model)
    pdb.save(str(stage / "input-backbone.pdb"), select=BackboneAtoms())
    write_json(stage / "plan.json", {
        "source": {"structure_id": "1I8K", "description": "OpenDDE v2 CO masked backbone"},
        "design_positions": [f"H:{position}" for position in PATCH],
    })


def refold_inputs(root):
    native, = read_json(root / "reference-input.json")
    original = job_sequences(native)
    source = root / "proteinmpnn/design/seqs/backbone.fa"
    input_record, *samples = list(SeqIO.parse(source, "fasta"))
    require(len(samples) == 2, "Expected two ProteinMPNN samples")
    by_length = {len(sequence): chain for chain, sequence in original.items()}

    def read_chains(record):
        observed = {}
        for sequence in str(record.seq).split("/"):
            chain = by_length.get(len(sequence))
            require(chain is not None and chain not in observed and set(sequence) <= set(protein_letters_3to1.values()),
                    f"Unexpected chain sequence in {record.id}")
            observed[chain] = sequence
        require("H" in observed, f"Missing heavy chain in {record.id}")
        return {**original, **observed}

    require(read_chains(input_record) == original, "ProteinMPNN input differs from the native sequence")
    jobs = [native]
    candidates = []
    seen = {original["H"]}
    for index, sample in enumerate(samples, 1):
        chains = read_chains(sample)
        changes = {
            position: f"{old}{position}{new}"
            for position, (old, new) in enumerate(zip(original["H"], chains["H"], strict=True), 1)
            if old != new
        }
        require(chains["L"] == original["L"] and chains["A"] == original["A"] and set(changes) <= set(PATCH),
                f"ProteinMPNN sample {index} changed a fixed position")
        if chains["H"] in seen:
            continue
        seen.add(chains["H"])
        name = f"mr1_h3_candidate_{index}"
        jobs.append(job(name, chains))
        candidates.append({"id": name, "substitutions": list(changes.values())})
    require(bool(candidates), "ProteinMPNN produced no distinct changed heavy-chain sequence")
    write_json(root / "refold-input.json", jobs)
    write_json(root / "candidate-changes.json", candidates)
    with (root / "candidate-complexes.fasta").open("w") as fasta:
        for candidate in jobs[1:]:
            for chain, sequence in job_sequences(candidate).items():
                fasta.write(f">{candidate['name']}_{chain}\n{sequence}\n")


def report(root, source):
    masked = prediction(root, "backbone", MASKED)
    files = [root / name for name in (
        "design-input.json", "reference-input.json", "reference-mapping.json", "refold-input.json",
        "candidate-changes.json", "candidate-complexes.fasta", "proteinmpnn/plan.json",
        "proteinmpnn/design/seqs/backbone.fa", "proteinmpnn/design/check.json",
        "proteinmpnn/design/scores/backbone.npz", "results.json",
    )] + [masked, confidence_file(masked)]
    jobs = read_json(root / "refold-input.json")
    reference = reference_atoms(source, job_sequences(jobs[0]))
    alignment_positions = [(chain, pos) for chain in ("H", "L") for pos in reference[chain]
                           if chain != "H" or pos not in PATCH]
    results = []
    for record in jobs:
        name = record["name"]
        cif = prediction(root, "refold", name)
        confidence = confidence_file(cif)
        files.extend([cif, confidence])
        model = structure(cif)
        check_sequences(model, job_sequences(record))
        scores = read_json(confidence)
        pair = scores["chain_pair_iptm"]
        require(len(pair) == 3 and all(len(row) == 3 for row in pair), f"Unexpected ipTM matrix for {name}")

        alignment = Superimposer()
        alignment.set_atoms([reference[chain][pos] for chain, pos in alignment_positions],
                            [model[chain][pos]["CA"] for chain, pos in alignment_positions])
        rotation, translation = alignment.rotran
        peptide_delta = np.array([model["A"][pos]["CA"].coord @ rotation + translation - atom.coord
                                  for pos, atom in reference["A"].items()])
        results.append({
            "job": name,
            "structure": str(cif.relative_to(root)),
            "confidence": str(confidence.relative_to(root)),
            "ptm": scores["ptm"],
            "iptm": scores["iptm"],
            "ranking_score": scores["ranking_score"],
            "vh_peptide_iptm": pair[0][2],
            "vl_peptide_iptm": pair[1][2],
            "antibody_alignment_ca_count": len(alignment_positions),
            "antibody_alignment_rmsd_A": round(float(alignment.rms), 3),
            "peptide_ca_count": len(peptide_delta),
            "peptide_rmsd_after_antibody_alignment_A": round(float(np.sqrt(np.sum(peptide_delta ** 2, axis=1).mean())), 3),
        })
    write_json(root / "results.json", {"candidates": read_json(root / "candidate-changes.json"), "refolds": results})
    checksums = [f"{hashlib.sha256(path.read_bytes()).hexdigest()}  {path.relative_to(root)}\n" for path in files]
    (root / "SHA256SUMS").write_text("".join(checksums))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stage", choices=("prepare", "mpnn-input", "refold-inputs", "report"))
    parser.add_argument("--root", type=Path, default=Path("/workspace/opendde-egfrviii"))
    parser.add_argument("--reference", type=Path, default=Path("/inputs/opendde-egfrviii/1I8K.cif"))
    args = parser.parse_args()
    if args.stage == "prepare":
        prepare(args.root, args.reference)
    elif args.stage == "mpnn-input":
        mpnn_input(args.root)
    elif args.stage == "refold-inputs":
        refold_inputs(args.root)
    else:
        report(args.root, args.reference)


if __name__ == "__main__":
    main()
