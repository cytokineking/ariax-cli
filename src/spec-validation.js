/**
 * Local protocol job-spec contract validation.
 *
 * Enforces deterministic schema and semantic invariants before upload or
 * network calls so agents and scripts get immediate, actionable exit-5 errors
 * instead of relying on prose reminders.
 */
import { EXIT } from './exit-codes.js';
import { protocolId } from './structure-input.js';

const STANDARD_AA = new Set([
  'A', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K', 'L',
  'M', 'N', 'P', 'Q', 'R', 'S', 'T', 'V', 'W', 'Y',
]);
const BINDCRAFT_PROJECT_TYPES = new Set(['miniprotein', 'peptide']);
const BINDCRAFT_SCORING_BACKENDS = new Set(['tmol', 'openmm', 'pyrosetta']);
const BINDCRAFT_RANK_BY = new Set(['i_pTM', 'ipSAE']);
const BINDCRAFT2_RUNTIME_IDENTITY_FIELDS = Object.freeze([
  'engine_version',
  'engine_commit',
  'runtime_id',
  'runtime_version',
]);
const BOLTZGEN_PROJECT_TYPES = new Set([
  'vhh',
  'miniprotein-small-molecule',
  'helicon',
  'cyclic-peptide',
  'peptide',
  'miniprotein',
]);
const ESMFOLD2_DESIGN_TYPES = new Set(['miniprotein', 'vhh', 'scfv']);
const PXDESIGN_TOP_LEVEL_FIELDS = Object.freeze([
  'chains',
  'binder_length',
  'num_designs',
  'hotspots_by_chain',
  'crop_by_chain',
  'sequence_by_chain',
]);

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function invalid(message, action) {
  const err = new Error(message);
  err.exitCode = EXIT.VALIDATION;
  err.code = 'validation_failed';
  if (action) err.action = action;
  return err;
}

function validateLengthRange(lengths, label, { minFloor, maxCeiling } = {}) {
  if (!Array.isArray(lengths) || lengths.length !== 2
      || !lengths.every((n) => Number.isSafeInteger(n) && n >= 1)
      || lengths[0] > lengths[1]) {
    throw invalid(`${label} must be a 2-element integer range [min, max] with 1 <= min <= max.`);
  }
  if (minFloor !== undefined && lengths[0] < minFloor) {
    throw invalid(`${label} minimum length (${lengths[0]}) must be at least ${minFloor}.`);
  }
  if (maxCeiling !== undefined && lengths[1] > maxCeiling) {
    throw invalid(`${label} maximum length (${lengths[1]}) must be at most ${maxCeiling}.`);
  }
}

function validateBindCraft(spec) {
  if (spec.project_type !== undefined) {
    const pt = String(spec.project_type).trim();
    if (!BINDCRAFT_PROJECT_TYPES.has(pt)) {
      throw invalid(
        `BindCraft v1.5 supports project_type "miniprotein" or "peptide" (got "${pt}").`,
        'Use bindcraft2 or boltzgen for VHH/antibody, cyclic-peptide, helicon, or small-molecule campaigns.',
      );
    }
    if (spec.lengths !== undefined) {
      if (pt === 'miniprotein') validateLengthRange(spec.lengths, 'BindCraft v1.5 miniprotein lengths', { minFloor: 31 });
      if (pt === 'peptide') validateLengthRange(spec.lengths, 'BindCraft v1.5 peptide lengths', { minFloor: 8, maxCeiling: 30 });
    }
  }
  if (spec.scoring_backend !== undefined) {
    const backend = String(spec.scoring_backend).trim();
    if (!BINDCRAFT_SCORING_BACKENDS.has(backend)) {
      throw invalid(
        `BindCraft v1.5 scoring_backend must be "tmol", "openmm", or "pyrosetta" (got "${backend}").`,
      );
    }
    if (spec.use_pyrosetta !== undefined) {
      if (typeof spec.use_pyrosetta !== 'boolean') {
        throw invalid('BindCraft v1.5 use_pyrosetta must be a boolean.');
      }
      const expected = backend === 'pyrosetta';
      if (spec.use_pyrosetta !== expected) {
        throw invalid(
          `BindCraft v1.5 scoring_backend "${backend}" conflicts with use_pyrosetta: ${spec.use_pyrosetta}.`,
          `Set use_pyrosetta: ${expected} for scoring_backend "${backend}".`,
        );
      }
    }
  }
  if (spec.trajectory_cache === false
      && (spec.attempts_per_length !== undefined || spec.accepted_per_length !== undefined)) {
    throw invalid(
      'BindCraft v1.5 attempts_per_length and accepted_per_length cannot be set when trajectory_cache is false.',
      'Either set trajectory_cache: true or remove attempts_per_length and accepted_per_length.',
    );
  }
  for (const field of ['attempts_per_length', 'accepted_per_length']) {
    if (spec[field] !== undefined) {
      const value = spec[field];
      if (!Number.isSafeInteger(value) || value < 1 || value > 50) {
        throw invalid(`BindCraft v1.5 ${field} must be an integer between 1 and 50.`);
      }
    }
  }
  if (spec.rank_by !== undefined && !BINDCRAFT_RANK_BY.has(String(spec.rank_by))) {
    throw invalid(`BindCraft v1.5 rank_by must be "i_pTM" or "ipSAE" (got "${spec.rank_by}").`);
  }
}

function validateBindCraft2(spec, notes) {
  const cfg = spec.protocol_config;
  if (!isPlainObject(cfg)) return;
  const targets = Array.isArray(cfg.targets) ? cfg.targets : [];
  const properties = Array.isArray(cfg.properties) ? cfg.properties : [];
  const modality = Array.isArray(cfg.modality) ? cfg.modality : [];
  const advanced = isPlainObject(cfg.advanced) ? cfg.advanced : null;

  if (advanced) {
    for (const forbidden of BINDCRAFT2_RUNTIME_IDENTITY_FIELDS) {
      if (Object.hasOwn(advanced, forbidden)) {
        throw invalid(
          `BindCraft2 protocol_config.advanced must not include runtime identity field "${forbidden}".`,
          'Remove runtime identity fields from protocol_config.advanced; the server records engine metadata automatically.',
        );
      }
    }
    if (advanced.confidence_floor !== undefined) {
      const cf = advanced.confidence_floor;
      if (typeof cf !== 'number' || !Number.isFinite(cf) || cf < 0 || cf > 1) {
        throw invalid('BindCraft2 protocol_config.advanced.confidence_floor must be a finite number between 0 and 1.');
      }
    }
    if (advanced.mutate_gate_draws !== undefined) {
      const draws = advanced.mutate_gate_draws;
      if (!Number.isSafeInteger(draws) || draws < 1 || draws > 8) {
        throw invalid('BindCraft2 protocol_config.advanced.mutate_gate_draws must be an integer between 1 and 8.');
      }
    }
    if (advanced.aa_bias !== undefined) {
      if (!isPlainObject(advanced.aa_bias)) {
        throw invalid('BindCraft2 protocol_config.advanced.aa_bias must be an object mapping uppercase 1-letter amino acids to nonnegative numbers.');
      }
      let excludedStandard = 0;
      for (const [aa, weight] of Object.entries(advanced.aa_bias)) {
        if (!STANDARD_AA.has(aa)) {
          throw invalid(
            `BindCraft2 protocol_config.advanced.aa_bias contains invalid amino-acid key "${aa}".`,
            'Use standard uppercase 1-letter amino-acid codes (A,C,D,E,F,G,H,I,K,L,M,N,P,Q,R,S,T,V,W,Y).',
          );
        }
        if (typeof weight !== 'number' || !Number.isFinite(weight) || weight < 0) {
          throw invalid(`BindCraft2 protocol_config.advanced.aa_bias.${aa} must be a finite nonnegative number.`);
        }
        if (weight === 0) excludedStandard += 1;
      }
      if (excludedStandard >= STANDARD_AA.size) {
        throw invalid(
          'BindCraft2 protocol_config.advanced.aa_bias cannot exclude all 20 standard amino acids.',
        );
      }
    }
    const maxTraj = cfg.campaign?.max_trajectories;
    const despTraj = advanced.desperation_trajectories;
    if (Number.isSafeInteger(despTraj) && Number.isSafeInteger(maxTraj) && despTraj > maxTraj) {
      notes.push(
        `BindCraft2 advanced.desperation_trajectories (${despTraj}) exceeds campaign.max_trajectories (${maxTraj}); desperation rungs will never trigger within this trajectory cap.`,
      );
    }
  }

  if (properties.includes('forced_targeting')) {
    for (const target of targets) {
      if (!isPlainObject(target)) continue;
      if (target.objective === 'detarget') {
        throw invalid(
          'BindCraft2 property "forced_targeting" cannot be combined with objective "detarget".',
          'Confirm with the user before removing either forced_targeting or the detarget state.',
        );
      }
      if (typeof target.input_file === 'string' && target.input_file.toLowerCase().endsWith('.fasta')) {
        throw invalid(
          `BindCraft2 property "forced_targeting" cannot be combined with FASTA target "${target.input_file}".`,
          'Use structured PDB/mmCIF targets with hotspots, or remove forced_targeting after confirming with the user.',
        );
      }
      if (typeof target.hotspots !== 'string' || !target.hotspots.trim()) {
        throw invalid(
          `BindCraft2 property "forced_targeting" requires hotspots on every target state (missing on "${target.name || target.input_file || 'target'}").`,
        );
      }
    }
  }

  const hasConformationalMod = modality.includes('induced_fit') || modality.includes('fold_switch')
    || properties.includes('induced_fit') || properties.includes('fold_switch');
  if (hasConformationalMod && targets.length > 1) {
    throw invalid(
      'BindCraft2 induced_fit and fold_switch modifiers require a single prepared target state.',
    );
  }
}

function validateBoltzGen(spec, { hasInput }) {
  const pt = spec.project_type ?? spec.protocol_config?.design_type;
  if (pt !== undefined) {
    const normalized = String(pt).trim();
    if (!BOLTZGEN_PROJECT_TYPES.has(normalized)) {
      throw invalid(
        `BoltzGen does not support project_type "${normalized}".`,
        `Supported BoltzGen project_type values: ${[...BOLTZGEN_PROJECT_TYPES].join(', ')}.`,
      );
    }
    if (normalized === 'miniprotein-small-molecule') {
      if (hasInput) {
        throw invalid(
          'BoltzGen miniprotein-small-molecule does not accept --input; supply ligand_ccd or ligand_smiles in job.json.',
        );
      }
      if (spec.chains !== undefined) {
        throw invalid('BoltzGen miniprotein-small-molecule must omit chains.');
      }
      const hasCcd = typeof spec.ligand_ccd === 'string' && spec.ligand_ccd.trim().length > 0;
      const hasSmiles = typeof spec.ligand_smiles === 'string' && spec.ligand_smiles.trim().length > 0;
      if (hasCcd === hasSmiles) {
        throw invalid(
          'BoltzGen miniprotein-small-molecule requires exactly one of ligand_ccd or ligand_smiles.',
        );
      }
      if (spec.lengths !== undefined) {
        validateLengthRange(spec.lengths, 'BoltzGen miniprotein-small-molecule lengths', { minFloor: 31 });
      }
    } else if (normalized === 'vhh' || normalized === 'helicon') {
      if (spec.lengths !== undefined) {
        throw invalid(
          `BoltzGen ${normalized} uses bundled/fixed scaffolds and must omit lengths.`,
        );
      }
    } else if (normalized === 'peptide' || normalized === 'cyclic-peptide') {
      if (spec.lengths !== undefined) {
        validateLengthRange(spec.lengths, `BoltzGen ${normalized} lengths`, { minFloor: 8, maxCeiling: 30 });
      }
    } else if (normalized === 'miniprotein') {
      if (spec.lengths !== undefined) {
        validateLengthRange(spec.lengths, 'BoltzGen miniprotein lengths', { minFloor: 31 });
      }
    }
  }
  if (spec.budget !== undefined) {
    if (!Number.isSafeInteger(spec.budget) || spec.budget < 1) {
      throw invalid('BoltzGen budget must be a positive integer (final selected design count, not a dollar limit).');
    }
    if (Number.isSafeInteger(spec.num_designs) && spec.budget > spec.num_designs) {
      throw invalid(
        `BoltzGen budget (${spec.budget}) cannot exceed num_designs (${spec.num_designs}).`,
        'Set budget between 1 and num_designs; budget is the final diversity-selected count, not a dollar cap.',
      );
    }
  }
}

function validatePxDesign(spec) {
  if (spec.project_type !== undefined && String(spec.project_type).trim() !== 'miniprotein') {
    throw invalid(
      `Managed PXDesign supports project_type "miniprotein" only (got "${spec.project_type}").`,
      'Keep PXDesign for miniproteins only, or run `ariax discover --query "<goal>"` to choose another protocol.',
    );
  }
  if (Object.hasOwn(spec, 'msa_by_chain')
      || (isPlainObject(spec.protocol_config) && Object.hasOwn(spec.protocol_config, 'msa_by_chain'))) {
    throw invalid(
      'Managed PXDesign builds MSAs automatically and does not accept custom msa_by_chain.',
    );
  }
  if (isPlainObject(spec.protocol_config)) {
    const misplaced = PXDESIGN_TOP_LEVEL_FIELDS.filter((field) => Object.hasOwn(spec.protocol_config, field));
    if (misplaced.length) {
      throw invalid(
        `PXDesign fields must be at the top level of job.json, not nested inside protocol_config: ${misplaced.join(', ')}.`,
        'Move those fields to the top level of job.json (see `ariax schema pxdesign --example`).',
      );
    }
  }
}

function validateEsmfold2(spec, { hasInput, enforceRemoteInputRules }) {
  const cfg = isPlainObject(spec.protocol_config) ? spec.protocol_config : null;
  const designType = cfg?.design_type ?? spec.project_type;
  if (designType !== undefined && !ESMFOLD2_DESIGN_TYPES.has(String(designType).trim())) {
    throw invalid(
      `ESMFold2-pipeline supports design_type "miniprotein", "vhh", or "scfv" (got "${designType}").`,
    );
  }
  const target = isPlainObject(cfg?.target) ? cfg.target : null;
  if (target) {
    if (target.source === 'upload' && Object.hasOwn(target, 'object_key')) {
      throw invalid(
        'ESMFold2-pipeline target.source "upload" must omit target.object_key; supply the structure with --input.',
      );
    }
    if (target.source === 'rcsb') {
      if (target.pdb_id !== undefined && !/^[A-Za-z0-9]{4}$/.test(String(target.pdb_id).trim())) {
        throw invalid(`ESMFold2-pipeline target.pdb_id must be a 4-character PDB ID (got "${target.pdb_id}").`);
      }
      if (enforceRemoteInputRules && hasInput) {
        throw invalid(
          'ESMFold2-pipeline target.source "rcsb" must omit --input on validate/submit.',
          'Use `ariax inputs prepare --pdb ID -f job.json --output ./prepared` if you want to pin a local upload copy.',
        );
      }
    }
  }
  const advanced = isPlainObject(cfg?.advanced) ? cfg.advanced : null;
  if (advanced && String(designType || '').trim() === 'miniprotein') {
    if (advanced.binder_target_contact_mode === 'mosaic_cdr') {
      throw invalid(
        'ESMFold2-pipeline binder_target_contact_mode "mosaic_cdr" is antibody-only (vhh/scfv) and cannot be used with miniprotein.',
      );
    }
    if (typeof advanced.mosaic_framework_contact_penalty_weight === 'number'
        && advanced.mosaic_framework_contact_penalty_weight !== 0) {
      throw invalid(
        'ESMFold2-pipeline mosaic_framework_contact_penalty_weight is antibody-only (vhh/scfv) and cannot be nonzero for miniprotein.',
      );
    }
  }
}

/**
 * Validate protocol-specific job-spec invariants locally.
 * @param {Record<string, any>} spec
 * @param {{ hasInput?: boolean, hasInputDir?: boolean, enforceRemoteInputRules?: boolean }} [options]
 * @returns {{ notes: string[] }}
 */
export function validateLocalJobSpec(spec, {
  hasInput = false,
  hasInputDir = false,
  enforceRemoteInputRules = true,
} = {}) {
  if (!isPlainObject(spec)) {
    throw invalid('Job JSON must be an object.');
  }
  if (Object.hasOwn(spec, 'user_id')) {
    throw invalid(
      'Job JSON must not include user_id.',
      'Remove user_id from job.json; Ariax derives actor identity from authentication.',
    );
  }
  const notes = [];
  const protocol = protocolId(spec.protocol)
    ?? (String(spec.protocol || '').trim().toLowerCase() === 'bindcraft2' ? 'bindcraft2' : null);

  if (protocol === 'bindcraft') validateBindCraft(spec);
  else if (protocol === 'bindcraft2') validateBindCraft2(spec, notes);
  else if (protocol === 'boltzgen') validateBoltzGen(spec, { hasInput, hasInputDir });
  else if (protocol === 'pxdesign') validatePxDesign(spec);
  else if (protocol === 'esmfold2-pipeline') validateEsmfold2(spec, { hasInput, enforceRemoteInputRules });

  return { notes };
}
