# OpenDDE v2 on a GPU you control

Aureka publishes the OpenDDE v2 image and weights. Its installation instructions
require a GPU environment where you can run an image you select. The public
Forge CLI currently runs catalog-selected images only.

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

## Install and run the release

On a Linux GPU host with NVIDIA support for Docker, pull Aureka’s image and
check that OpenDDE can see the GPU.

```sh
docker pull aurekaresearch/opendde:v2
docker run --rm --gpus all aurekaresearch/opendde:v2 opendde doctor
```

Choose a checkpoint from Aureka’s v2.0.0 manifest and verify its SHA-256 after
downloading it. The Docker guide shows where to put the common data, how to
mount your data directory, and how to run the upstream example with `opendde pred`.
[Release manifest](https://github.com/aurekaresearch/OpenDDE/blob/v2.0.0/opendde/config/model_manifest.json) · [Docker installation and usage](https://github.com/aurekaresearch/OpenDDE/blob/v2.0.0/docs/docker_installation.md)
