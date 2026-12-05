/** Minimum availability policy for the public protein-design protocols. */
import { EXIT } from './exit-codes.js';
import { printProgress } from './output.js';
import { protocolId } from './structure-input.js';

const CORE = Object.freeze({
  forge: ['H100', 'A100_80GB', 'L40S', 'RTX6000PRO'],
  bindcraft: ['H100', 'A100_80GB', 'L40S', 'RTX6000PRO'],
  bindcraft2: ['H100', 'A100_80GB', 'L40S', 'RTX6000PRO'],
  boltzgen: ['H100', 'A100_80GB', 'L40S', 'RTX6000PRO'],
  pxdesign: ['H100', 'A100_80GB', 'L40S'],
  'esmfold2-pipeline': ['H100', 'A100_80GB', 'RTX6000PRO'],
});

// Matches backend app.services.gpu_identity.SUPPORTED_GPU_PREFERENCES.
const SUPPORTED_GPU_PREFERENCES = new Set([
  'A100_40GB',
  'A100_80GB',
  'A6000',
  'B200',
  'B300',
  'H100',
  'H200',
  'L40S',
  'RTX6000ADA',
  'RTX6000PRO',
  'RTX5090',
  'RTX5000PRO',
]);

// Matches backend app.services.gpu_preferences.PXDESIGN_BLACKLISTED_GPUTYPES.
const DISALLOWED = Object.freeze({
  pxdesign: new Set(['RTX6000PRO', 'RTX5000PRO', 'RTX5090', 'B200', 'B300']),
});

// Matches backend app.services.gpu_preferences.ESMFOLD2_PIPELINE_ALLOWED_GPUS
// (runtime-eligible classes; other supported GPUs are accepted as preferences
// when a compatible core GPU is present and filtered at broker runtime).
const RUNTIME_ELIGIBLE = Object.freeze({
  'esmfold2-pipeline': new Set(['H100', 'A100_80GB', 'H200', 'RTX6000PRO', 'B200', 'B300']),
});

// Match backend app.services.gpu_identity.normalize_gpu_preference exactly.
export function canonicalGpu(value) {
  if (typeof value !== 'string') return null;
  const name = value.trim().toUpperCase().replaceAll('-', '_');
  const aliases = {
    L40: 'L40S',
    A100: 'A100_80GB',
    A10040GB: 'A100_40GB',
    A100_40G: 'A100_40GB',
    A100_40GB: 'A100_40GB',
    A10080GB: 'A100_80GB',
    A100_80G: 'A100_80GB',
    A100_80GB: 'A100_80GB',
    RTXPRO6000: 'RTX6000PRO',
    RTX_PRO6000: 'RTX6000PRO',
    'RTX PRO 6000': 'RTX6000PRO',
    RTXPRO5000: 'RTX5000PRO',
    RTX_PRO5000: 'RTX5000PRO',
    'RTX PRO 5000': 'RTX5000PRO',
    'RTX 5090': 'RTX5090',
  };
  return aliases[name] ?? name;
}

// Forge accepts only canonical selectors, with a special case for the L40 family.
export function canonicalForgeGpu(value) {
  return typeof value === 'string' && /^(L40|L40S)$/i.test(value.trim()) ? 'L40S' : value;
}

function policyError(protocol, allowed, core, action, reason) {
  const error = new Error(`${reason} for ${protocol}. ${action}`);
  error.code = 'gpu_policy_validation';
  error.exitCode = EXIT.VALIDATION;
  error.action = action;
  error.details = { field: 'allowed_gpus', allowed_gpus: allowed, core_gpus: core };
  return error;
}

/** Check an explicit policy or the effective live schema default. Never changes the payload. */
export async function checkGpuPolicy(ctx, spec, { source = 'job', saved = false, advise = true } = {}) {
  const protocol = spec?.protocol === 'forge' ? 'forge' : protocolId(spec?.protocol);
  if (!protocol) return;
  const core = CORE[protocol];
  const action = saved
    ? `Use ariax gpu-preferences <project-id> -f preferences.json to save an authorized policy containing a compatible core GPU (${core.join(', ')}) before restart.`
    : `Choose at least one compatible core GPU from ${core.join(', ')} within the user's memory and hourly budget constraints; do not add a GPU or broaden an existing policy without authorization.`;
  let allowed = spec.allowed_gpus;
  if (!Object.hasOwn(spec, 'allowed_gpus')) {
    const slug = protocol === 'bindcraft' ? 'bindcraft-v1.5' : protocol;
    const response = await ctx.client.get(`/api/v1/protocols/${encodeURIComponent(slug)}/schema`);
    const metadata = response.data?.schema ?? response.data;
    allowed = metadata?.json_schema?.properties?.allowed_gpus?.default;
    if (!Array.isArray(allowed)) {
      const error = new Error(`The live ${protocol} schema did not provide an allowed_gpus default; no ${source} request was sent.`);
      error.exitCode = EXIT.SERVER;
      throw error;
    }
  }
  // Matches backend protocol_contract.py:_normalize_pxdesign_allowed_gpus, which
  // accepts a single string for pxdesign while other protocols require a list.
  if (protocol === 'pxdesign' && typeof allowed === 'string') {
    allowed = [allowed];
  }
  if (!Array.isArray(allowed) || allowed.length === 0 || allowed.some((item) => typeof item !== 'string' || !item.trim())) {
    throw policyError(protocol, allowed, core, action, `${source}: allowed_gpus must be a nonempty array of GPU names`);
  }
  const selected = new Set(allowed.map(protocol === 'forge' ? canonicalForgeGpu : canonicalGpu));
  const blocked = DISALLOWED[protocol];
  if (blocked) {
    const unsupported = [...selected].filter((gpu) => blocked.has(gpu));
    if (unsupported.length) {
      throw policyError(
        protocol,
        allowed,
        core,
        action,
        `${source}: allowed_gpus includes unsupported GPU class(es) (${unsupported.join(', ')})`,
      );
    }
  }
  const unknown = [...selected].filter((gpu) => !SUPPORTED_GPU_PREFERENCES.has(gpu));
  if (unknown.length) {
    throw policyError(
      protocol,
      allowed,
      core,
      action,
      `${source}: allowed_gpus includes unsupported GPU class(es) (${unknown.join(', ')})`,
    );
  }
  if (protocol === 'forge' && Object.hasOwn(spec, 'gpu_type')) {
    const preferred = canonicalForgeGpu(spec.gpu_type);
    if (!SUPPORTED_GPU_PREFERENCES.has(preferred)) {
      throw policyError(protocol, allowed, core, action, `${source}: unsupported gpu_type (${preferred})`);
    }
    if (!selected.has(preferred)) {
      throw policyError(protocol, allowed, core, action, `${source}: allowed_gpus must include the preferred gpu_type (${preferred})`);
    }
  }
  if (!core.some((gpu) => selected.has(gpu))) {
    throw policyError(protocol, allowed, core, action, `${source}: allowed_gpus has no compatible core GPU`);
  }
  const runtimeEligible = RUNTIME_ELIGIBLE[protocol];
  if (advise && runtimeEligible) {
    const filtered = [...selected].filter((gpu) => !runtimeEligible.has(gpu));
    if (filtered.length) {
      printProgress(`GPU policy advisory: ${source} includes ${filtered.join(', ')}, which ${protocol} filters at broker runtime (80 GB+ VRAM required).`);
    }
  }
  if (advise && selected.size === 1) {
    printProgress(`GPU availability advisory: ${source} allows only ${[...selected][0]}. Consider all compatible GPU classes within the authorized memory and hourly budget limits to improve availability; priority_mode ranks choices, while Turbo and GPU count are separate settings. No GPU capacity is guaranteed.`);
  }
}

/** Read the saved allocation policy and protocol before changing or restarting it. */
export async function projectGpuPolicy(ctx, projectId) {
  const response = await ctx.client.get(`/api/v1/projects/${encodeURIComponent(projectId)}`);
  const project = response.data?.project ?? response.data;
  if (!project || typeof project !== 'object' || Array.isArray(project) || typeof (project.protocol ?? project.protocol_id) !== 'string') {
    const error = new Error('Project detail did not provide a protocol; no GPU policy mutation was sent.');
    error.exitCode = EXIT.SERVER;
    throw error;
  }
  return { ...project, protocol: project.protocol ?? project.protocol_id };
}
