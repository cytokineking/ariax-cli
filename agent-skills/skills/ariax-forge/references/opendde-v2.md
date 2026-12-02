# OpenDDE v2 on a Forge GPU

Install Aureka’s released Python package in your Forge GPU environment and
download your chosen checkpoint directly from Aureka. Forge selects a CUDA
13-capable host driver and supplies stock ProteinMPNN. Aureka’s package provides
the CUDA 13 runtime for OpenDDE. You control the installation, inputs and
predictions. Aureka also publishes a Docker image for environments where you
control the container runtime. [Aureka’s OpenDDE v2 release](https://github.com/aurekaresearch/OpenDDE/releases/tag/v2.0.0)

For antibody redesign, follow the [MR1/EGFRvIII worked example](#worked-mr1-cdr-h3-redesign-for-egfrviii) after installation.

## License notes

- **Attribution.** If OpenDDE materially helped design, optimize, or select a
  human or veterinary drug candidate, record Aureka, OpenDDE, the base model
  version, and its actual contribution at formal pipeline entry, candidate
  designation, or an equivalent decision. A confidential project record suffices.
  Acknowledge the contribution when first publicly announcing pipeline entry.
  At the first commercial sale of a drug containing the molecule, make sure an
  accurate acknowledgment is publicly accessible.
- **Out-licensing.** Identify the molecule or program and include the acknowledgment
  in the deal materials. By the effective date of a grant of development, marketing,
  or out-licensing rights, obtain the recipient’s written commitment to honor
  attribution and require the same commitment on onward transfer. It must name
  Aureka as an intended third-party beneficiary entitled to enforce those commitments.
  If commissioned rights vest automatically, secure that undertaking before vesting
  and provide the molecule identity, base version, and contribution with the results.
  The license gives Aureka no share of proceeds attributable to the drug itself.
- **Commissioned work.** Before the first OpenDDE run for an outside customer’s
  agreed design, screening, or analysis assignment, ensure a signed agreement
  with Aureka covers the service and its operators. This includes local runs
  delivered as a report or molecule. An existing agreement with that coverage suffices.

These obligations are set out in the [OpenDDE-v2 Community License, §§3–6](https://github.com/aurekaresearch/OpenDDE/blob/v2.0.0/LICENSE-OpenDDE-v2.md#3-external-model-services-and-commissioned-research).

## Install in a Forge GPU session

OpenDDE predicts structures and generates masked backbones on its own. To assign
amino acids to masked positions, Aureka describes a separate inverse-folding
step. ProteinMPNN and SolubleMPNN are two choices. [OpenDDE design guide](https://github.com/aurekaresearch/OpenDDE/blob/v2.0.0/docs/design.md#downstream-sequence-design-and-refolding)

To use both tools in one session, select `proteinmpnn-cu13`. Forge provides
the native `proteinmpnn` command and its weights at `/models/proteinmpnn`.
Run ProteinMPNN with its bundled Python and install OpenDDE in its own
environment under `/scratch`. The nine-residue control and the
[worked MR1/EGFRvIII redesign](#worked-mr1-cdr-h3-redesign-for-egfrviii) use one A100 80 GB GPU. [ProteinMPNN guide](../tools/mpnn.md)

Choose a Linux x86_64 GPU environment with `venv` and pip, glibc 2.34 or newer,
a C compiler and public internet access. OpenDDE v2 needs Python 3.12–3.14.
Aureka’s v1.0.0 kernel uses PyTorch 2.12 and CUDA 13.0. Check for an NVIDIA
driver of at least 580 and GPU compute capability of at least 8.0. Forge’s
`base` tool is CPU-only. [Package metadata](https://pypi.org/project/opendde/2.0.0/) · [Kernel requirements](https://github.com/aurekaresearch/OpenDDE-Kernel/blob/v1.0.0/docs/INSTALLATION.md)

The example requests one A100 80 GB with a one-GPU-hour cap. Adjust the cap for
your workload. Forge selects the workspace type automatically, and the GPU family
alone does not determine the driver version. Keep the returned session ID in
`SESSION` and project ID in `PROJECT`. For an existing A100 80 GB session, use
its IDs and a prepared `proteinmpnn-cu13` tool.

```sh
GPU=A100_80GB
GPU_TOOL=proteinmpnn-cu13
GPU_HOURS=1
ariax forge create --name opendde-v2 --gpu "$GPU" --gpu-count 1 --tools "$GPU_TOOL" \
  --max-gpu-hours "$GPU_HOURS" --wait --json
```

Use this local shell function to run commands on GPU 0. Check the driver and
the native ProteinMPNN CUDA environment before installing OpenDDE.

```sh
forge_gpu() {
  ariax forge run "$SESSION" --tool "$GPU_TOOL" --gpus 0 --wait-ready \
    --wait --wait-timeout 3900 --timeout-seconds 3600 -- "$@"
}
forge_gpu nvidia-smi --query-gpu=name,driver_version,compute_cap --format=csv,noheader
forge_gpu python3 -c 'import torch; print(torch.__version__, torch.version.cuda, torch.ones(1, device="cuda").item())'
```

If the driver is older than R580 or the compute capability is below 8.0,
release the session with `ariax forge finish "$SESSION" --wait` before
downloading packages or weights. [NVIDIA driver compatibility](https://docs.nvidia.com/deploy/cuda-compatibility/latest/minor-version-compatibility.html)

ProteinMPNN uses its bundled PyTorch 2.2.1 and CUDA 12.1 runtime. Bootstrap a
separate Python 3.13 in scratch for OpenDDE with PyTorch 2.12 and CUDA 13.0.
Set `USER=forge` on OpenDDE commands so PyTorch can name its compilation cache.
Direct Triton’s cache to scratch so Forge saves only the project files.

```sh
venv=/scratch/opendde-v2-venv
bootstrap=/scratch/opendde-v2-bootstrap
forge_gpu python3 -m venv "$bootstrap"
forge_gpu "$bootstrap/bin/python" -m pip install --no-cache-dir 'uv==0.13.6'
forge_gpu env UV_PYTHON_INSTALL_DIR=/scratch/opendde-python UV_CACHE_DIR=/scratch/opendde-uv \
  "$bootstrap/bin/uv" venv --python 3.13 --seed "$venv"
forge_gpu "$venv/bin/python" -m pip install --no-cache-dir \
  'opendde[gpu]==2.0.0' 'opendde-kernel==1.0.0' 'huggingface-hub==1.33.0'
forge_gpu env USER=forge TRITON_CACHE_DIR=/scratch/opendde-triton "$venv/bin/opendde" doctor
forge_gpu "$venv/bin/python" -c 'import torch
print(torch.cuda.get_device_name(0), torch.version.cuda, torch.ones(1, device="cuda").item())'
```

Download one checkpoint and the four common files from Aureka’s pinned Hugging
Face release into scratch. The general checkpoint is `opendde_v2.pt`. To select
the alternative, set `checkpoint=opendde_v2_co.pt` before this block. The
manifest check verifies the selected file’s size and SHA-256.
[Released checkpoints](https://github.com/aurekaresearch/OpenDDE/blob/v2.0.0/opendde/config/model_manifest.json)

```sh
data=/scratch/opendde-v2-data
checkpoint=${checkpoint:-opendde_v2.pt}
weights="$data/checkpoints/v2/$checkpoint"
forge_gpu env HF_HUB_OFFLINE=0 HF_HOME=/scratch/opendde-hf "$venv/bin/hf" download \
  aurekaresearch/OpenDDE "checkpoints/v2/$checkpoint" common/components.cif \
  common/components.cif.rdkit_mol.pkl common/release_date_cache.json \
  common/obsolete_to_successor.json --revision e37b53cd1a703bb96a51daa48981126721768369 \
  --local-dir "$data"
forge_gpu "$venv/bin/python" -m opendde.config.model_manifest verify-checkpoint "$weights"
```

## Predict the control structure

Save this nine-residue control as `tiny.json` on your local machine. It uses
Aureka’s example sequence and seed. The command below requests one CUDA
prediction with external searches disabled.
[Upstream example input](https://github.com/aurekaresearch/OpenDDE/blob/v2.0.0/README.md#running-your-first-prediction)

```json
[{
  "name": "tiny",
  "modelSeeds": [101],
  "sequences": [{"proteinChain": {"sequence": "ACDEFGHIK", "count": 1}}]
}]
```

```sh
ariax forge inputs add "$SESSION" --file tiny.json --path opendde/tiny.json --wait-ready --json
```

Set `INPUT_ID` to the returned `input_id`. The upload can return while Forge
is still staging the file. Check `ariax forge inputs status "$SESSION" "$INPUT_ID" --json`
and start the prediction once its state is `ready`.

```sh
forge_gpu env USER=forge TRITON_CACHE_DIR=/scratch/opendde-triton \
  OPENDDE_KERNEL=1 OPENDDE_ROOT_DIR="$data" "$venv/bin/opendde" pred \
  -i /inputs/opendde/tiny.json -o /workspace/opendde-v2 -n opendde_v2 \
  --load_checkpoint_path "$weights" --device cuda --dtype bf16 --sample 1 --step 25 \
  --use_msa false --use_template false --use_rna_msa false
```

Check the prediction log for `OPENDDE_KERNEL_INTEGRATION` with status `selected`,
then check the two files for seed 101 before scoring.

```sh
result=/workspace/opendde-v2/tiny/seed_101/predictions
forge_gpu test -s "$result/tiny_sample_0.cif"
forge_gpu test -s "$result/tiny_summary_confidence_sample_0.json"
```

## Score the prediction with ProteinMPNN

For the `tiny` control, use the OpenDDE environment to convert the predicted
mmCIF to PDB. The conversion checks the input sequence and passes the observed
chain and residue IDs to ProteinMPNN. Keep the original mmCIF.

```sh
mpnn=/workspace/opendde-v2/mpnn
forge_gpu "$venv/bin/python" -c 'import json, sys
from pathlib import Path
from Bio.PDB import MMCIFParser, PDBIO
from Bio.SeqUtils import seq1

cif, out = map(Path, sys.argv[1:])
model, = MMCIFParser(QUIET=True).get_structure("tiny", cif)
chain, = model
residues = list(chain)
if "".join(seq1(r.resname) for r in residues) != "ACDEFGHIK":
    raise SystemExit("Predicted residues differ from the nine-residue input")
out.mkdir()
writer = PDBIO()
writer.set_structure(model)
writer.save(str(out / "tiny.pdb"))
positions = [f"{chain.id}:{r.id[1]}{r.id[2].strip()}" for r in residues]
plan = {"source": {"structure_id": "tiny", "description": "OpenDDE prediction"},
        "design_positions": positions}
(out / "tiny.plan.json").write_text(json.dumps(plan))
' "$result/tiny_sample_0.cif" "$mpnn"

forge_gpu mpnn-prepare --pdb "$mpnn/tiny.pdb" --plan "$mpnn/tiny.plan.json" \
  --out "$mpnn/prepared"
forge_gpu proteinmpnn --prepared "$mpnn/prepared" --model_name v_48_020 \
  --score_only 1 --num_seq_per_target 2 --batch_size 1 --seed 7 --out_folder "$mpnn/score"
forge_gpu mpnn-check --prepared "$mpnn/prepared" --output "$mpnn/score" \
  --family protein --mode score --report "$mpnn/score/check.json"
```

The plan selects all nine positions. In score-only mode ProteinMPNN evaluates the
supplied sequence twice. The checker verifies its identity and reports native
and global scores in nats.

## Save and retrieve the outputs

Record the hashes of the staged input and worked example outputs before
finishing. For a prediction-only run, omit the last two paths from the hash
command. Finish the session and confirm that the final save succeeded and compute
was released. The environment, downloaded weights and caches in `/scratch`
expire with the session.

```sh
forge_gpu sh -eu -c 'manifest=$1; shift; sha256sum "$@" > "$manifest"' sh \
  /workspace/opendde-v2/SHA256SUMS /inputs/opendde/tiny.json \
  "$result/tiny_sample_0.cif" "$result/tiny_summary_confidence_sample_0.json" \
  "$mpnn/score/check.json" "$mpnn/score/score_only/backbone_pdb.npz"
ariax forge finish "$SESSION" --wait --json
ariax forge download "$PROJECT" "$result/tiny_sample_0.cif" --dest ./tiny_sample_0.cif
ariax forge download "$PROJECT" "$result/tiny_summary_confidence_sample_0.json" \
  --dest ./tiny_summary_confidence_sample_0.json
```

If you ran ProteinMPNN, retrieve its report and native score arrays as well.

```sh
ariax forge download "$PROJECT" "$mpnn/score/check.json" --dest ./proteinmpnn-check.json
ariax forge download "$PROJECT" "$mpnn/score/score_only/backbone_pdb.npz" \
  --dest ./proteinmpnn-score.npz
```

## Resume and verify the saved files

Resume the same project with one A100 80 GB and `proteinmpnn-cu13`. Hydrate the
input and the saved workspace directory. Set `SESSION` to the new session ID
before calling `forge_gpu`, which uses the current value of `SESSION`.

```sh
GPU=A100_80GB
GPU_TOOL=proteinmpnn-cu13
GPU_HOURS=1
ariax forge resume "$PROJECT" --gpu "$GPU" --gpu-count 1 --tools "$GPU_TOOL" \
  --max-gpu-hours "$GPU_HOURS" --hydrate /inputs/opendde/tiny.json \
  --hydrate /workspace/opendde-v2 --wait --json
```

Check the saved hashes and confirm the previous installation and checkpoint
directory are absent from scratch.

```sh
forge_gpu sha256sum -c /workspace/opendde-v2/SHA256SUMS
forge_gpu test ! -e /scratch/opendde-v2-venv
forge_gpu test ! -e /scratch/opendde-v2-data
```

For a new prediction, repeat the driver check, OpenDDE installation and Aureka
checkpoint download on the new session. Use the restored input and select a
fresh output directory so the earlier files remain available. Forge resumes the
project files and leaves any new prediction to your explicit command. When done,
run `ariax forge finish "$SESSION" --wait --json` and check the final save and
resource release.

## Worked MR1 CDR-H3 redesign for EGFRvIII

Start with [the installation above](#install-in-a-forge-gpu-session) on one
A100 80 GB using `proteinmpnn-cu13` and the general checkpoint. Keep the
session open. The nine-residue control above is optional. This example
redesigns five positions in the heavy-chain CDR-H3 of the MR1 variable
fragment in complex with the deposited 12-residue EGFRvIII junction peptide.
[RCSB 1I8K](https://www.rcsb.org/structure/1I8K) · [Structure paper](https://doi.org/10.1006/jmbi.2001.4628)

### Prepare the 1I8K inputs

Run the commands from your local shell with `SESSION`, `PROJECT`, `venv`,
`data`, and `forge_gpu` set by the installation steps. Use `jq` to locate the
[packaged helper](../tools/examples/opendde-v2/egfrviii.py) from the installed CLI.
Have Forge fetch the public structure from RCSB and upload the helper.

```sh
example_dir=$(ariax skills forge --tool opendde-v2 --json | jq -er '.data.examples["opendde-v2"]')
REF_ID=$(ariax forge inputs add "$SESSION" --url https://files.rcsb.org/download/1I8K.cif \
  --path opendde-egfrviii/1I8K.cif --wait-ready --json | jq -er '.data.input_id')
HELPER_ID=$(ariax forge inputs add "$SESSION" --file "$example_dir/egfrviii.py" \
  --path opendde-egfrviii/example.py --wait-ready --json | jq -er '.data.input_id')
ariax forge inputs status "$SESSION" "$REF_ID" --json
ariax forge inputs status "$SESSION" "$HELPER_ID" --json
```

Wait until both inputs report `ready`. The helper reads the full polymer
sequences and uses 1-based mmCIF `label_seq_id` for positions. It maps 1I8K
chains B (VH), A (VL) and C (peptide) to OpenDDE chains H, L and A. It removes
the terminal `IEGR` from the VH and replaces `YSSTS` at H:100–104 with `XXXXX`.
The backbone input includes an 8 Å distance hint from the heavy chain to
peptide positions 3, 9 and 10. The junction glycine at peptide position 5 stays
in the input sequence. The helper saves the mapping and source SHA-256 alongside
the native and masked inputs. [Aureka’s design guide](https://github.com/aurekaresearch/OpenDDE/blob/v2.0.0/docs/design.md)

```sh
work=/workspace/opendde-egfrviii
remote_helper=/inputs/opendde-egfrviii/example.py
forge_gpu "$venv/bin/python" "$remote_helper" prepare
```

### Sample the masked backbone and design sequences

Download and verify `opendde_v2_co.pt` for masked generation. The general
`opendde_v2.pt` installed above is used for the refolds. Both stages share the
same four common files from the pinned release.
[Aureka’s checkpoint release](https://huggingface.co/aurekaresearch/OpenDDE/tree/e37b53cd1a703bb96a51daa48981126721768369)

```sh
co="$data/checkpoints/v2/opendde_v2_co.pt"
forge_gpu env HF_HUB_OFFLINE=0 HF_HOME=/scratch/opendde-hf "$venv/bin/hf" download \
  aurekaresearch/OpenDDE checkpoints/v2/opendde_v2_co.pt \
  --revision e37b53cd1a703bb96a51daa48981126721768369 --local-dir "$data"
forge_gpu "$venv/bin/python" -m opendde.config.model_manifest verify-checkpoint "$co"

predict_mr1() {
  forge_gpu env USER=forge TRITON_CACHE_DIR=/scratch/opendde-triton \
    OPENDDE_KERNEL=1 OPENDDE_ROOT_DIR="$data" "$venv/bin/opendde" pred \
    -i "$1" -o "$2" -n opendde_v2 --load_checkpoint_path "$3" \
    --device cuda --dtype bf16 --sample 1 --step 200 --cycle 10 \
    --use_msa false --use_template false --use_rna_msa false
}
predict_mr1 "$work/design-input.json" "$work/backbone" "$co"
forge_gpu "$venv/bin/python" "$remote_helper" mpnn-input
```

The helper checks that the five masked residues contain `UNK` backbones, then
writes a PDB for ProteinMPNN with the original residue labels at those positions.
The ProteinMPNN plan fixes the rest of VH, all of VL, and the peptide. It
samples two sequences with `v_48_020` at temperature 0.3. The helper checks
that changes are within the mask and keeps unique changed sequences for refolding.

```sh
mpnn="$work/proteinmpnn"
forge_gpu mpnn-prepare --pdb "$mpnn/input-backbone.pdb" --plan "$mpnn/plan.json" \
  --out "$mpnn/prepared"
forge_gpu proteinmpnn --prepared "$mpnn/prepared" --model_name v_48_020 \
  --seed 7 --num_seq_per_target 2 --batch_size 1 --sampling_temp 0.3 \
  --save_score 1 --save_probs 1 --out_folder "$mpnn/design"
forge_gpu mpnn-check --prepared "$mpnn/prepared" --output "$mpnn/design" \
  --family protein --mode design --report "$mpnn/design/check.json"
forge_gpu "$venv/bin/python" "$remote_helper" refold-inputs
```

### Refold the native sequence and variants

The refold input contains the native MR1 sequence as a control plus the new
sequences. All jobs start from sequence alone, without distance constraints,
MSAs, structural templates, or coordinates from the sampled backbone. The
helper checks the output sequences and compares the peptide Cα coordinates to
1I8K after aligning the observed antibody Cα atoms outside the mask.

```sh
predict_mr1 "$work/refold-input.json" "$work/refold" "$data/checkpoints/v2/opendde_v2.pt"
forge_gpu "$venv/bin/python" "$remote_helper" report
```

One run produced the following results. The same workflow can produce different
sequences and scores on a fresh run. The peptide RMSD uses the ten observed
peptide Cα atoms after aligning 220 antibody Cα atoms. Treat the scores and
RMSDs as model confidence and agreement with 1I8K. Binding and specificity
require experimental measurements. [Aureka’s confidence implementation](https://github.com/aurekaresearch/OpenDDE/blob/v2.0.0/opendde/model/sample_confidence.py) · [Chain order in v2](https://github.com/aurekaresearch/OpenDDE/blob/v2.0.0/opendde/data/core/parser.py#L1659-L1715)

| Refold | VH substitutions | VH–peptide ipTM | VL–peptide ipTM | Peptide Cα RMSD (Å) |
| --- | --- | ---: | ---: | ---: |
| Native MR1 | None | 0.927 | 0.874 | 0.707 |
| Candidate 1 | Y100Q, S101N, S102P, T103K | 0.877 | 0.838 | 0.651 |
| Candidate 2 | Y100K, S101D, T103R | 0.923 | 0.866 | 0.610 |

### Save, finish, and retrieve

Wait for sync to return `saved`, then finish. Confirm the finish receipt reports
`completed`, `saved`, and `released`. Download the checksum list from the project
and use it to retrieve the input JSON, masked structure, ProteinMPNN report,
variant FASTA, refold structures, their native confidence JSON, and `results.json`.

```sh
ariax forge sync "$SESSION" --wait --wait-timeout 240 --json
ariax forge finish "$SESSION" --timeout-seconds 300 --wait --wait-timeout 550 --json
ariax forge files "$PROJECT" --path "$work" --recursive --json

(
  set -e
  mkdir -p ./mr1-results
  cd ./mr1-results
  ariax forge download "$PROJECT" "$work/SHA256SUMS" --dest ./SHA256SUMS
  while read -r digest path; do
    mkdir -p "$(dirname "$path")"
    ariax forge download "$PROJECT" "$work/$path" --dest "./$path"
  done < SHA256SUMS
  if command -v sha256sum >/dev/null; then
    sha256sum -c SHA256SUMS
  else
    shasum -a 256 -c SHA256SUMS
  fi
)
```
