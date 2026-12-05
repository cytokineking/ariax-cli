/** Stable compact views for campaign and candidate commands. */

const TERMINAL = new Set(['completed', 'failed', 'aborted', 'cancelled']);
const MANAGED_PROTOCOLS = new Set([
  'bindcraft2',
  'bindcraft-v1.5',
  'bindcraft',
  'boltzgen',
  'pxdesign',
  'esmfold2-pipeline',
  'esmfold2',
]);

function normalizeProtocol(value) {
  return String(value ?? '').trim().toLowerCase();
}

function isBindcraft2Protocol(value) {
  return normalizeProtocol(value) === 'bindcraft2';
}

function isBindcraftV15Protocol(value) {
  const p = normalizeProtocol(value);
  return p === 'bindcraft' || p === 'bindcraft-v1.5';
}

function isEsmfold2Protocol(value) {
  const p = normalizeProtocol(value);
  return p === 'esmfold2-pipeline' || p === 'esmfold2';
}

function isManagedProtocol(value) {
  return MANAGED_PROTOCOLS.has(normalizeProtocol(value));
}

const PHASE_LABELS = Object.freeze({
  planning: 'Preparing campaign',
  provisioning: 'Starting compute',
  designing: 'Designing',
  finalizing: 'Saving results',
  completed: 'Completed',
  paused: 'Paused',
  failed: 'Failed',
  aborted: 'Aborted',
});

const LIFECYCLE_LABELS = Object.freeze({
  pending: 'Pending',
  queued: 'Queued',
  running: 'Running',
  paused: 'Paused',
  completed: 'Completed',
  failed: 'Failed',
  aborted: 'Aborted',
  cancelled: 'Cancelled',
});

const STOP_LABELS = Object.freeze({
  target_reached: 'The requested number of accepted designs was reached.',
  attempt_limit_reached: 'The attempt limit was reached before the requested number of designs was accepted.',
  unexpected_early_exit: 'Execution stopped unexpectedly; inspect the logs and saved results.',
  incomplete_outputs: 'Execution stopped before all result publication completed.',
  execution_failed: 'Execution failed; inspect the logs and any saved results.',
  user_pause: 'The campaign was paused.',
  user_abort: 'The campaign was stopped by the user.',
  credit_stop: 'The campaign stopped because additional credits are required.',
  sync_failed: 'Some final results could not be published.',
  output_sync_failed: 'The latest results could not be published.',
  final_sync_failed: 'Some final results could not be published.',
  infrastructure_failure: 'Compute became unavailable before execution completed.',
  preference_mismatch: 'The current compute preferences cannot be satisfied.',
  qualified_capacity_unavailable: 'Suitable compute capacity is currently unavailable.',
  runtime_unavailable: 'The requested runtime is currently unavailable.',
  invalid_configuration: 'The campaign configuration is invalid for the native engine.',
});

function object(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function count(value) {
  return Number.isInteger(value) && value >= 0 ? value : null;
}

function amount(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

function firstKnown(...values) {
  for (const value of values) if (value !== undefined && value !== null) return value;
  return null;
}

function compactTargets(source, config) {
  if (Array.isArray(config.targets)) {
    return config.targets.map((target) => ({
      name: typeof target?.name === 'string' ? target.name : null,
      objective: typeof target?.objective === 'string' ? target.objective : null,
      chains: Array.isArray(target?.chains) ? target.chains.filter((chain) => typeof chain === 'string') : [],
    }));
  }
  const chainList = (raw) => {
    if (Array.isArray(raw)) return raw.filter((c) => typeof c === 'string' && c.trim());
    if (typeof raw === 'string' && raw.trim()) return raw.split(',').map((c) => c.trim()).filter(Boolean);
    return [];
  };
  const targetObj = object(config.target);
  const chains = chainList(
    targetObj.chains ?? config.target_chains ?? config.chains ?? source.target_chains ?? source.chains,
  );
  const name = typeof targetObj.name === 'string'
    ? targetObj.name
    : (typeof source.target_name === 'string' ? source.target_name : null);
  if (chains.length || name) return [{ name, objective: null, chains }];
  return [];
}

export function compactScientificSettings(value) {
  const source = object(value);
  const config = object(source.protocol_config);
  const campaign = object(config.campaign);
  const modality = Array.isArray(config.modality) && typeof config.modality[0] === 'string'
    ? config.modality[0]
    : null;
  const protocol = firstKnown(source.protocol, source.protocol_id);
  const isBc2 = isBindcraft2Protocol(protocol);
  return {
    protocol,
    binder_format: firstKnown(
      source.project_type,
      modality,
      config.design_type,
      typeof config.protocol === 'string' ? config.protocol : null,
    ),
    targets: compactTargets(source, config),
    requested_designs: count(firstKnown(
      campaign.num_designs,
      config.num_designs,
      config.number_of_final_designs,
      config.design_count,
      config.budget,
      source.num_designs,
    )),
    attempt_limit: count(firstKnown(
      campaign.max_trajectories,
      config.max_trajectories,
      config.num_samples,
      source.max_trajectories,
    )),
    compute: {
      priority_mode: firstKnown(source.priority_mode, config.priority_mode),
      turbo_mode: firstKnown(source.turbo_mode, config.turbo_mode),
      allowed_gpus: Array.isArray(source.allowed_gpus) ? source.allowed_gpus : null,
      ...(!isBc2 && typeof source.gpu_type === 'string' ? { gpu_type: source.gpu_type } : {}),
    },
  };
}

export function usesCompactCampaignPresentation(value) {
  const source = object(value?.project ?? value);
  return isManagedProtocol(firstKnown(source.protocol, source.protocol_id, ''));
}

/** Compact candidate semantics apply across all five managed protocols. */
export function usesCompactCandidatePresentation(data, meta = {}) {
  if (isManagedProtocol(meta?.engine) || isManagedProtocol(meta?.protocol)) return true;
  return Array.isArray(data) && data.length > 0
    && data.every((candidate) => isManagedProtocol(candidate?.engine ?? candidate?.protocol));
}

const ZERO_TO_ONE_METRICS = new Set([
  'design_to_target_iptm',
  'design_iptm',
  'design_ptm',
  'quality_score',
  'iptm',
  'i_ptm',
  'ptm',
  'binder_ptm',
  'ligand_iptm',
  'affinity_probability_binary',
  'i_pdae',
  'ipsae',
  'hotspot_contact_fraction',
  'off_epitope_contact_fraction',
  'average_i_ptm',
  'average_ptm',
]);

const ANGSTROM_METRICS = new Set([
  'filter_rmsd',
  'rmsd',
  'backbone_rmsd',
  'binder_rmsd',
  'target_rmsd',
  'pae',
  'complex_pde',
  'complex_ipde',
  'pde',
  'ipde',
  'unscaled_i_pae',
  'af2_ipae',
]);

export function inferMetricScale(name, value, unit, explicitScale) {
  if (typeof explicitScale === 'string' && explicitScale.trim()) return explicitScale.trim();
  const rawName = String(name ?? '').trim();
  const lower = rawName.toLowerCase();
  const normUnit = typeof unit === 'string' ? unit.trim().toLowerCase() : '';
  const isAngstromUnit = normUnit === 'å' || normUnit === 'a' || normUnit === 'angstrom' || normUnit === 'angstroms';
  if (ZERO_TO_ONE_METRICS.has(lower)) return '0..1';
  if (lower === 'plddt' || lower === 'design_plddt' || lower === 'complex_plddt' || lower.endsWith('_plddt')) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      if (value > 1 && value <= 100) return '0..100';
      if (value >= 0 && value <= 1) return '0..1';
    }
    return null;
  }
  if (ANGSTROM_METRICS.has(lower) || lower.endsWith('_rmsd')) return 'Å';
  if (lower === 'i_pae' || lower === 'ipae') {
    if (isAngstromUnit) return 'Å';
    if (rawName === 'i_pAE' && typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1) {
      return '0..1';
    }
    return 'Å';
  }
  if (isAngstromUnit) return 'Å';
  return null;
}

function compactControl(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const revision = count(raw.revision);
  const humanResumeRequired = typeof raw.human_resume_required === 'boolean' ? raw.human_resume_required : null;
  const stopReason = typeof raw.stop_reason === 'string' && raw.stop_reason.trim() ? raw.stop_reason.trim() : null;
  if (revision === null && humanResumeRequired === null && stopReason === null) return null;
  return {
    revision,
    human_resume_required: humanResumeRequired,
    stop_reason: stopReason,
  };
}

function scientificOutcome(lifecycle, accepted, requested, passedFilters = null) {
  if (accepted !== null && accepted > 0) {
    return {
      code: 'accepted_designs_available',
      summary: `${accepted}${requested === null ? '' : ` of ${requested} requested`} accepted design${accepted === 1 ? '' : 's'} available.`,
    };
  }
  if (passedFilters !== null && passedFilters > 0) {
    return {
      code: 'filter_passing_designs_available',
      summary: `${passedFilters} filter-passing design${passedFilters === 1 ? '' : 's'} available; accepted-design eligibility is not reported on the project record.`,
    };
  }
  if (lifecycle === 'completed' && accepted === 0 && (passedFilters === null || passedFilters === 0)) {
    return {
      code: 'completed_no_accepted_designs',
      summary: 'Execution completed with no accepted designs. This does not establish that the target is undesignable or that more compute will help.',
    };
  }
  if (lifecycle === 'completed' && accepted === null) {
    return {
      code: 'completed_eligibility_unreported',
      summary: 'Execution completed; accepted-design eligibility is not reported on the project record. Inspect candidate records for native filter outcomes.',
    };
  }
  if (lifecycle === 'failed') {
    return { code: 'execution_failed', summary: 'Execution failed before a scientific outcome was established.' };
  }
  if (lifecycle === 'aborted' || lifecycle === 'cancelled') {
    return { code: 'execution_stopped', summary: 'Execution stopped before a scientific outcome was established.' };
  }
  if (lifecycle === 'paused') {
    return { code: 'paused', summary: 'Execution is paused; accepted-design outcome may be incomplete.' };
  }
  if (!TERMINAL.has(lifecycle)) {
    return { code: 'in_progress', summary: 'Execution is still in progress; accepted-design outcome is not final.' };
  }
  return { code: 'unknown', summary: 'Scientific outcome is unavailable.' };
}

function recordState(value) {
  return value === null ? 'unknown' : (value > 0 ? 'available' : 'none');
}

function nextAction(projectId, lifecycle, counts, accepted, syncError) {
  if (syncError) return {
    code: 'inspect_results_and_logs',
    command: `ariax results ${projectId}`,
    reason: 'Result publication reported an error; inspect available files and logs.',
  };
  if (!TERMINAL.has(lifecycle) && lifecycle !== 'paused') return {
    code: 'wait', command: `ariax status ${projectId} --wait`, reason: 'Wait for a terminal lifecycle state.',
  };
  if (lifecycle === 'failed' || lifecycle === 'aborted' || lifecycle === 'cancelled') return {
    code: 'inspect_results_and_logs', command: `ariax results ${projectId}`, reason: 'Inspect saved results and logs from the stopped execution.',
  };
  if (accepted !== null && accepted > 0) return {
    code: 'review_final_candidates', command: `ariax candidates ${projectId} --view final`, reason: 'Review the accepted ranked designs.',
  };
  if (counts.refolded !== null && counts.refolded > 0) return {
    code: 'review_refolded_candidates', command: `ariax candidates ${projectId} --view all`, reason: 'Review recorded refolded candidates and native rejection reasons.',
  };
  if (counts.trajectories !== null && counts.trajectories > 0) return {
    code: 'review_trajectory_records', command: `ariax candidates ${projectId} --view diagnostics`, reason: 'Review the saved trajectory records and native termination stages.',
  };
  return {
    code: 'find_job_logs', command: `ariax jobs --project ${projectId}`, reason: 'No candidate records are known; find the relevant job, then inspect its logs.',
  };
}

function rejectionSummary(progress) {
  const rejections = object(progress.rejections);
  const candidatesScored = count(rejections.candidates_scored);
  const candidatesRejected = count(rejections.candidates_rejected);
  const terminated = Object.entries(object(rejections.terminated))
    .filter(([stage, value]) => stage !== 'completed' && count(value) !== null && value > 0)
    .map(([stage, value]) => ({ stage, count: value }));
  const failedFilters = candidatesScored === 0 ? [] : Object.entries(object(rejections.failed_filters))
    .filter(([, value]) => count(value) !== null && value > 0)
    .map(([filter, value]) => ({ filter, count: value }));
  let finalFilterState = 'unknown';
  if (candidatesScored === 0) finalFilterState = 'not_evaluated';
  else if (candidatesScored !== null) finalFilterState = 'evaluated';
  return {
    candidates_scored: candidatesScored,
    candidates_rejected: candidatesRejected,
    native_stage_terminations: terminated,
    final_filter_state: finalFilterState,
    final_filter_failures: failedFilters,
  };
}

export function compactCampaign(project, fallbackId = null) {
  const source = object(project?.project ?? project);
  const settings = compactScientificSettings(source);
  const lifecycle = String(firstKnown(source.status, source.state, 'unknown')).toLowerCase();
  const projectId = String(firstKnown(source.id, source.project_id, fallbackId, 'unknown'));
  const control = compactControl(source.control);

  if (!isBindcraft2Protocol(settings.protocol)) {
    const designCountSource = typeof source.design_count_source === 'string' ? source.design_count_source : null;
    const tested = count(firstKnown(source.tested_designs, source.total_designs));
    const rawAccepted = count(firstKnown(source.accepted_designs, source.accepted));
    const passedFilters = count(firstKnown(source.passed_filters, source.passed_designs));
    const accepted = designCountSource === 'candidate_evidence'
      && rawAccepted === 0
      && (tested === null || tested === 0 || (passedFilters !== null && passedFilters > 0))
      ? null
      : rawAccepted;
    const requested = settings.requested_designs;
    const jobsList = Array.isArray(source.jobs) ? source.jobs : [];
    const latestJobId = firstKnown(source.latest_job_id, jobsList[0]?.id);
    const jobCount = count(firstKnown(source.job_count, jobsList.length || null));
    const warnings = Array.isArray(source.warnings) ? source.warnings.filter((w) => typeof w === 'string') : [];
    if (isEsmfold2Protocol(settings.protocol) && accepted !== null && accepted > 0) {
      const esmNote = `ESMFold2-pipeline: legacy project accepted_designs (${accepted}) counts completed validations (esmfold2_progress.counts.validated), not final ranking-eligible candidates; use \`ariax candidates ${projectId} --view final\` (meta.total) as the authoritative final-eligible count.`;
      if (!warnings.some((w) => /completed validations/i.test(w))) warnings.push(esmNote);
    }
    const action = !TERMINAL.has(lifecycle) && lifecycle !== 'paused'
      ? { code: 'wait', command: `ariax status ${projectId} --wait`, reason: 'Wait for a terminal lifecycle state.' }
      : (lifecycle === 'failed' || lifecycle === 'aborted' || lifecycle === 'cancelled')
        ? { code: 'inspect_results_and_logs', command: `ariax results ${projectId}`, reason: 'Inspect saved results and logs from the stopped execution.' }
        : ((accepted !== null && accepted > 0) || (passedFilters !== null && passedFilters > 0))
          ? { code: 'review_final_candidates', command: `ariax candidates ${projectId} --view final`, reason: 'Review the accepted or filter-passing ranked designs.' }
          : { code: 'review_candidates', command: `ariax candidates ${projectId} --view all`, reason: 'Inspect candidate records or saved results.' };
    return {
      schema_version: 1,
      kind: 'ariax_campaign_status',
      project_id: projectId,
      name: typeof source.name === 'string' ? source.name : null,
      protocol: settings.protocol,
      binder_format: settings.binder_format,
      targets: settings.targets,
      lifecycle: {
        state: lifecycle,
        terminal: TERMINAL.has(lifecycle),
        ...(typeof source.created_at === 'string' ? { created_at: source.created_at } : {}),
        ...(typeof source.updated_at === 'string' ? { updated_at: source.updated_at } : {}),
        ...(typeof source.completed_at === 'string' ? { completed_at: source.completed_at } : {}),
      },
      ...(control ? { control } : {}),
      designs: {
        tested,
        ...(passedFilters !== null ? { passed_filters: passedFilters } : {}),
        accepted,
        requested,
        ...(designCountSource ? { source: designCountSource } : {}),
      },
      ...(latestJobId !== null || jobCount !== null ? {
        jobs: { latest_job_id: latestJobId, count: jobCount },
      } : {}),
      scientific_outcome: scientificOutcome(lifecycle, accepted, requested, passedFilters),
      results: {
        final_candidates: recordState(accepted !== null ? accepted : passedFilters),
        command: `ariax results ${projectId}`,
        candidates_command: `ariax candidates ${projectId} --view final`,
      },
      compute: {
        ...settings.compute,
        elapsed_seconds: amount(firstKnown(source.elapsed_seconds, source.total_runtime_seconds)),
      },
      cost: {
        estimate_usd: amount(firstKnown(source.cost_estimate_usd, source.estimated_cost_usd, source.cost_estimate)),
        recorded_spend_usd: amount(firstKnown(source.recorded_spend_usd, source.total_cost_usd, source.cost_usd, source.cost)),
        spend_limit_usd: amount(firstKnown(source.spend_limit_usd, source.spend_limit)),
      },
      warnings,
      action,
    };
  }

  const progress = object(source.bindcraft2_progress);
  const rawCounts = object(progress.counts);
  const counts = {
    attempted: count(rawCounts.attempted),
    trajectories: count(rawCounts.trajectories),
    refolded: count(rawCounts.refolded),
    ranked: count(rawCounts.ranked),
  };
  const accepted = count(firstKnown(rawCounts.accepted, source.accepted_designs));
  const passedFilters = count(firstKnown(source.passed_filters, source.passed_designs));
  const requested = count(firstKnown(progress.requested, settings.requested_designs));
  const attemptLimit = count(settings.attempt_limit);
  const warnings = [];
  if (counts.attempted !== null && counts.trajectories !== null && counts.attempted > counts.trajectories) {
    const missing = counts.attempted - counts.trajectories;
    warnings.push(`${counts.attempted} attempts; ${counts.trajectories} saved trajectory records. ${missing} attempt${missing === 1 ? '' : 's'} ${missing === 1 ? 'has' : 'have'} no published trajectory record; reason unavailable.`);
  }
  const syncError = typeof progress.sync_error === 'string' && progress.sync_error ? progress.sync_error : null;
  if (syncError) warnings.push(STOP_LABELS[syncError] ?? `Result publication reported: ${syncError}.`);
  const stopCode = typeof progress.stop_reason === 'string' && progress.stop_reason ? progress.stop_reason : null;
  const schedulingCode = typeof progress.scheduling_reason === 'string' && progress.scheduling_reason
    ? progress.scheduling_reason
    : null;
  const rejections = rejectionSummary(progress);
  return {
    schema_version: 1,
    kind: 'ariax_campaign_status',
    project_id: projectId,
    name: typeof source.name === 'string' ? source.name : null,
    protocol: settings.protocol,
    binder_format: settings.binder_format,
    targets: settings.targets,
    lifecycle: {
      state: lifecycle,
      terminal: TERMINAL.has(lifecycle),
      phase: typeof progress.stage === 'string' ? progress.stage : null,
      phase_label: PHASE_LABELS[progress.stage] ?? (progress.stage ?? null),
    },
    ...(control ? { control } : {}),
    budget: { attempts_used: counts.attempted, attempt_limit: attemptLimit },
    designs: {
      ...(passedFilters !== null ? { passed_filters: passedFilters } : {}),
      accepted,
      requested,
    },
    records: {
      trajectories: counts.trajectories,
      refolded: counts.refolded,
      ranked: counts.ranked,
    },
    stop: {
      code: stopCode,
      summary: stopCode ? (STOP_LABELS[stopCode] ?? `Campaign reported ${stopCode}.`) : null,
    },
    scheduling: {
      code: schedulingCode,
      summary: schedulingCode ? (STOP_LABELS[schedulingCode] ?? `Campaign scheduling reported ${schedulingCode}.`) : null,
    },
    publication: {
      error: syncError,
    },
    scientific_outcome: scientificOutcome(lifecycle, accepted, requested, passedFilters),
    rejections,
    results: {
      final_candidates: recordState(accepted),
      refolded_candidates: recordState(counts.refolded),
      trajectory_records: recordState(counts.trajectories),
      command: `ariax results ${projectId}`,
    },
    compute: {
      ...settings.compute,
      elapsed_seconds: amount(firstKnown(source.elapsed_seconds, progress.elapsed_seconds)),
    },
    cost: {
      estimate_usd: amount(firstKnown(source.cost_estimate_usd, source.estimated_cost_usd, source.cost_estimate)),
      recorded_spend_usd: amount(firstKnown(source.recorded_spend_usd, source.cost_usd, source.cost)),
      spend_limit_usd: amount(firstKnown(source.spend_limit_usd, source.spend_limit)),
    },
    warnings,
    action: nextAction(projectId, lifecycle, counts, accepted, syncError),
  };
}

function shown(value) {
  return value === null || value === undefined ? 'unknown' : String(value);
}

export function campaignStatusLines(campaign) {
  const lifecycleLabel = LIFECYCLE_LABELS[campaign.lifecycle.state]
    ?? (campaign.lifecycle.state ? String(campaign.lifecycle.state) : 'Unknown');
  const phaseLabel = campaign.lifecycle.phase_label;
  const phase = phaseLabel && phaseLabel.toLowerCase() !== lifecycleLabel.toLowerCase()
    ? ` · phase: ${phaseLabel}`
    : '';
  const title = `${campaign.name ?? campaign.project_id} — ${lifecycleLabel}${phase}`;
  const context = [campaign.protocol, campaign.binder_format].filter(Boolean);
  if (campaign.targets.length) {
    context.push(campaign.targets.map((target) => `${target.name ?? 'unnamed'}${target.chains.length ? ` [${target.chains.join(',')}]` : ''}${target.objective ? ` (${target.objective})` : ''}`).join(' · '));
  }
  // The executable next action already carries the project ID. Keep the
  // scientific context with the title instead of repeating an identity block.
  const lines = [[title, ...context].join(' · ')];
  if (campaign.records && campaign.budget) {
    lines.push(
      `Accepted: ${shown(campaign.designs.accepted)}/${shown(campaign.designs.requested)} · Attempts: ${shown(campaign.budget.attempts_used)}/${shown(campaign.budget.attempt_limit)} · Records: ${shown(campaign.records.trajectories)} trajectories, ${shown(campaign.records.refolded)} refolded, ${shown(campaign.records.ranked)} ranked`,
    );
  } else {
    const parts = [`Accepted: ${shown(campaign.designs.accepted)}/${shown(campaign.designs.requested)}`];
    if (campaign.designs.tested !== undefined && campaign.designs.tested !== null) parts.push(`Tested: ${campaign.designs.tested}`);
    if (campaign.jobs?.count !== undefined && campaign.jobs?.count !== null) parts.push(`Jobs: ${campaign.jobs.count}`);
    lines.push(parts.join(' · '));
  }
  const shortStop = {
    attempt_limit_reached: 'Attempt limit reached.',
    target_reached: 'Requested accepted-design count reached.',
  }[campaign.stop?.code];
  if (campaign.stop?.summary) lines.push(`Stopped: ${shortStop ?? campaign.stop.summary}`);
  else if (campaign.scheduling?.summary) lines.push(`Scheduling: ${campaign.scheduling.summary}`);
  else if (campaign.scientific_outcome.code !== 'completed_no_accepted_designs') lines.push(`Outcome: ${campaign.scientific_outcome.summary}`);
  const terminated = (campaign.rejections?.native_stage_terminations ?? [])
    .map(({ stage, count: value }) => `${stage} (${value})`);
  const filters = (campaign.rejections?.final_filter_failures ?? [])
    .map(({ filter, count: value }) => `${filter} (${value})`);
  const evidence = [];
  if (terminated.length) evidence.push(`native exits: ${terminated.join(', ')}`);
  if (filters.length) evidence.push(`final-filter failures: ${filters.join(', ')}`);
  else if (campaign.rejections?.final_filter_state === 'not_evaluated') evidence.push('final filters: not evaluated (0 candidates scored)');
  if (evidence.length) {
    // A single outcome line keeps native exits and final filters together.
    if (campaign.stop?.summary) lines[lines.length - 1] += ` ${evidence.join(' · ')}`;
    else lines.push(`Evidence: ${evidence.join(' · ')}`);
  }
  const recordPrefix = campaign.budget && campaign.records
    ? `${campaign.budget.attempts_used} attempts; ${campaign.records.trajectories} saved trajectory records. `
    : null;
  for (const warning of campaign.warnings ?? []) {
    lines.push(`Warning: ${recordPrefix && warning.startsWith(recordPrefix) ? warning.slice(recordPrefix.length) : warning}`);
  }
  const compute = [];
  if (campaign.compute.priority_mode !== null) compute.push(`priority=${shown(campaign.compute.priority_mode)}`);
  if (campaign.compute.turbo_mode !== null) compute.push(`turbo=${shown(campaign.compute.turbo_mode)}`);
  if (Array.isArray(campaign.compute.allowed_gpus)) compute.push(`GPUs=${campaign.compute.allowed_gpus.join(',') || 'none'}`);
  if (campaign.compute.elapsed_seconds !== null) compute.push(`elapsed=${campaign.compute.elapsed_seconds}s`);
  const cost = [];
  if (campaign.cost.estimate_usd !== null) cost.push(`estimate=$${campaign.cost.estimate_usd}`);
  if (campaign.cost.recorded_spend_usd !== null) cost.push(`recorded=$${campaign.cost.recorded_spend_usd}`);
  if (campaign.cost.spend_limit_usd !== null) cost.push(`limit=$${campaign.cost.spend_limit_usd}`);
  if (compute.length || cost.length) lines.push(`Compute/cost: ${[...compute, ...cost].join(' · ')}`);
  if (campaign.control) {
    const ctrl = [];
    if (campaign.control.revision !== null) ctrl.push(`revision=${campaign.control.revision}`);
    if (campaign.control.human_resume_required === true) ctrl.push('human_resume_required=true');
    if (campaign.control.stop_reason) ctrl.push(`stop_reason=${campaign.control.stop_reason}`);
    if (ctrl.length) lines.push(`Control: ${ctrl.join(' · ')}`);
  }
  lines.push(`Next: ${campaign.action.command}`);
  return lines;
}

function recordedList(value) {
  if (Array.isArray(value)) return value.filter((item) => typeof item === 'string' && item);
  if (typeof value !== 'string' || !value.trim()) return [];
  return value.split(/[,;|]/).map((item) => item.trim()).filter(Boolean);
}

export function compactCandidate(candidate) {
  const source = object(candidate);
  const isBc2 = isBindcraft2Protocol(source.engine ?? source.protocol) || Boolean(source.bindcraft2);
  const metrics = Array.isArray(source.metrics)
    ? source.metrics.filter((metric) => typeof metric?.name === 'string' && metric.value !== undefined)
      .map((metric) => ({
        name: metric.name,
        value: metric.value ?? null,
        scale: inferMetricScale(metric.name, metric.value, metric.unit, metric.scale),
        unit: metric.unit ?? null,
        direction: metric.direction ?? null,
      }))
    : [];
  const explicitFailedFilters = Array.isArray(source.filters)
    ? source.filters.filter((filter) => filter?.passed === false && typeof filter?.name === 'string' && filter.name !== 'pass_filters')
      .map((filter) => filter.name)
    : [];
  const overallFilter = Array.isArray(source.filters)
    ? source.filters.find((filter) => filter?.name === 'pass_filters')
    : null;
  const selected = source.selection?.selected ?? null;
  const structures = Array.isArray(source.structures)
    ? source.structures.map((structure) => ({ path: structure?.path ?? null, role: structure?.role ?? null }))
    : [];

  if (!isBc2) {
    const sequences = Array.isArray(source.binder_sequences)
      ? source.binder_sequences.filter((seq) => typeof seq === 'string' && seq)
      : (typeof source.sequence === 'string' && source.sequence ? [source.sequence] : []);
    return {
      id: source.id ?? null,
      native_id: source.native_id ?? null,
      rank: source.rank ?? null,
      view_stage: source.selection?.stage ?? null,
      selected,
      native_filter_pass: overallFilter?.passed === true ? true : (overallFilter?.passed === false ? false : null),
      ranking: {
        eligible: source.ranking_eligible ?? null,
        reasons: Array.isArray(source.ranking_reasons) ? source.ranking_reasons.filter((reason) => typeof reason === 'string') : [],
      },
      metrics,
      ...(explicitFailedFilters.length ? { failed_filters: [...new Set(explicitFailedFilters)] } : {}),
      binder_sequences: sequences,
      structures,
    };
  }

  const bc2 = object(source.bindcraft2);
  const recorded = object(bc2.recorded_fields);
  const failedFilters = [...new Set([...recordedList(recorded.failed_filters), ...explicitFailedFilters])];
  const recordedTermination = typeof recorded.terminated === 'string' && recorded.terminated ? recorded.terminated : null;
  const optimizationCompleted = recordedTermination === 'completed';
  const terminatedStage = optimizationCompleted ? null : recordedTermination;
  const nativeOutcome = firstKnown(bc2.outcome, source.outcome);
  let explanation = null;
  if (terminatedStage) explanation = `Native optimization terminated at stage ${terminatedStage}.`;
  else if (failedFilters.length) explanation = `Recorded final-filter failures: ${failedFilters.join(', ')}.`;
  else if (nativeOutcome === 'rejected') explanation = 'Native outcome is rejected; no rejection reason was published.';
  return {
    id: source.id ?? null,
    native_id: source.native_id ?? null,
    rank: source.rank ?? null,
    view_stage: source.selection?.stage ?? null,
    selected,
    native_outcome: nativeOutcome,
    native_filter_pass: overallFilter?.passed === true ? true : (overallFilter?.passed === false ? false : null),
    ranking: {
      eligible: source.ranking_eligible ?? null,
      reasons: Array.isArray(source.ranking_reasons) ? source.ranking_reasons.filter((reason) => typeof reason === 'string') : [],
    },
    metrics,
    target_scores: {
      aligned_positive_target_mean_i_pDAE: typeof bc2.aligned_positive_target_mean_i_pDAE === 'number'
        ? bc2.aligned_positive_target_mean_i_pDAE
        : null,
      targets: Array.isArray(bc2.target_metrics)
        ? bc2.target_metrics.map((target) => ({
          name: typeof target?.name === 'string' ? target.name : null,
          weight: typeof target?.weight === 'number' ? target.weight : null,
          i_pDAE: typeof target?.i_pDAE === 'number' ? target.i_pDAE : null,
        }))
        : [],
    },
    optimization: {
      state: optimizationCompleted ? 'completed' : (terminatedStage ? 'terminated' : 'unknown'),
      terminated_stage: terminatedStage,
    },
    rejection: {
      terminated_stage: terminatedStage,
      failed_filters: failedFilters,
      explanation,
    },
    binder_sequences: Array.isArray(bc2.binder_sequences)
      ? bc2.binder_sequences.filter((sequence) => typeof sequence === 'string' && sequence)
      : (typeof source.sequence === 'string' && source.sequence ? [source.sequence] : []),
    structures,
  };
}

export function bindcraftPlaceholderNote(data, meta = {}) {
  const isBc15 = isBindcraftV15Protocol(meta?.engine) || isBindcraftV15Protocol(meta?.protocol)
    || (Array.isArray(data) && data.some((row) => isBindcraftV15Protocol(row?.engine ?? row?.protocol)));
  if (!isBc15) return null;
  const rawBackend = String(meta?.scoring_backend ?? data?.find?.((r) => r?.scoring_backend)?.scoring_backend ?? '').trim().toLowerCase();
  const usePyrosetta = meta?.use_pyrosetta ?? data?.find?.((r) => typeof r?.use_pyrosetta === 'boolean')?.use_pyrosetta;
  if (rawBackend === 'pyrosetta' || (!rawBackend && usePyrosetta === true)) return null;
  // Matches backend project-candidates.ts: legacy use_pyrosetta=false without
  // explicit scoring_backend resolves to openmm, not tmol.
  const effectiveBackend = rawBackend || (usePyrosetta === false ? 'openmm' : '');
  if (effectiveBackend === 'openmm') {
    return 'BindCraft v1.5 openmm backend: Rosetta-derived energy, H-bond, and PackStat columns are fixed placeholders (omitted by server candidate projection; do not rank or filter on them).';
  }
  const hasLegacyTmolPlaceholders = Array.isArray(data) && data.some((row) => {
    const metrics = Array.isArray(row?.metrics) ? row.metrics : [];
    const byName = new Map(metrics.map((m) => [String(m?.name ?? ''), m?.value]));
    const packStat = byName.get('Average_PackStat') ?? byName.get('PackStat');
    return typeof packStat === 'number' && Math.abs(packStat - 0.65) < 1e-6;
  });
  if (hasLegacyTmolPlaceholders) {
    return 'BindCraft v1.5 legacy pre-upgrade tmol rows detected (PackStat=0.65): n_InterfaceUnsatHbonds (1) and InterfaceUnsatHbondsPercentage (0.0%) on those rows are fixed placeholders (do not rank on them); current tmol runs compute real H-bond metrics, and tmol energies are not directly interchangeable with PyRosetta REU.';
  }
  if (effectiveBackend === 'tmol') {
    return 'BindCraft v1.5 tmol backend: energy scores (dG, Binder_Energy_Score, dG/dSASA) use tmol units and are not directly interchangeable with PyRosetta REU; current tmol runs compute real H-bond metrics (legacy PackStat=0.65 placeholder unsat H-bonds are omitted by the server).';
  }
  return null;
}

export function compactCandidateResult(data, meta = {}, filter = null) {
  const candidates = data.map(compactCandidate);
  const commonReasons = candidates.length > 1
    ? candidates[0].ranking.reasons.filter((reason) => candidates.every((candidate) => candidate.ranking.reasons.includes(reason)))
    : [];
  if (commonReasons.length) {
    for (const candidate of candidates) {
      candidate.ranking.reasons = candidate.ranking.reasons.filter((reason) => !commonReasons.includes(reason));
    }
  }
  const serverWarnings = Array.isArray(meta.warnings)
    ? meta.warnings.filter((warning) => typeof warning === 'string' && warning.trim()).map((warning) => warning.trim())
    : [];
  const placeholderNote = bindcraftPlaceholderNote(data, meta);
  const notes = [...commonReasons];
  if (placeholderNote && !notes.includes(placeholderNote)) notes.push(placeholderNote);
  const hoistedSources = Array.isArray(meta.sources) && meta.sources.length
    ? meta.sources
    : [...new Set(data.map((row) => row?.source).filter((src) => typeof src === 'string' && src))];
  const state = typeof meta.state === 'string' ? meta.state : 'unknown';
  let availability = 'unknown';
  let explanation = 'Candidate publication state is unknown.';
  if (state === 'available') {
    availability = 'available';
    explanation = 'Candidate records are available for this view.';
  } else if (state === 'completed_empty') {
    availability = 'empty';
    explanation = 'The terminal publication exists and contains no candidates in this view.';
  } else if (state === 'missing') {
    availability = 'missing';
    explanation = 'No source table was published for this view; use campaign counts and another candidate view to determine whether that absence is expected.';
  } else if (state === 'incomplete') {
    availability = 'partial';
    explanation = 'Candidate publication is not complete; current rows may change while the project continues or results finish publishing.';
  }
  return {
    data: candidates,
    meta: {
      schema_version: 1,
      ...(typeof meta.engine === 'string' ? { engine: meta.engine } : {}),
      view: meta.view ?? null,
      state,
      availability,
      explanation,
      returned: data.length,
      fetched: count(meta.fetched),
      total: count(meta.total),
      ...(typeof meta.overall_total === 'number' ? { overall_total: count(meta.overall_total) } : {}),
      ...(typeof meta.structures_only === 'boolean' ? { structures_only: meta.structures_only } : {}),
      next_cursor: meta.next_cursor ?? null,
      has_more: typeof meta.next_cursor === 'string' && meta.next_cursor.length > 0,
      ...(meta.truncated_by_page_limit ? { truncated_by_page_limit: true, max_pages: meta.max_pages } : {}),
      ...(hoistedSources.length ? { sources: hoistedSources } : {}),
      ...(serverWarnings.length ? { warnings: serverWarnings } : {}),
      ...(notes.length ? { notes } : {}),
      ...(filter ? { eligibility_filter: filter } : {}),
    },
  };
}

export function compactSubmission(project, spec, operationId = null) {
  const source = object(project?.project ?? project);
  const settings = compactScientificSettings(spec);
  const projectId = firstKnown(source.id, source.project_id);
  const jobId = firstKnown(source.job_id, source.jobId);
  return {
    schema_version: 1,
    kind: 'ariax_submission',
    project_id: projectId,
    job_id: jobId,
    lifecycle: firstKnown(source.status, source.state, 'pending'),
    accepted_settings: settings,
    cost: {
      estimate_usd: amount(firstKnown(source.cost_estimate_usd, source.estimated_cost_usd, source.cost_estimate)),
      spend_limit_usd: amount(firstKnown(source.spend_limit_usd, source.spend_limit)),
    },
    next: projectId ? { command: `ariax status ${projectId} --wait` } : null,
    ...(operationId ? { local_operation_id: operationId } : {}),
  };
}
