/**
 * URL query-parameter overrides for the ShapeShift Swap Widget.
 *
 * Pure function that reads validated CAIP-19 asset ids and boolean flags
 * from URLSearchParams. Only asset-lookup fields (defaultBuyAsset,
 * defaultSellAsset, isBuyAssetLocked) are permitted; sensitive fields such
 * as partnerCode, walletConnectProjectId, or theme MUST be ignored to
 * preserve the WordPress setting / placement-authority boundary.
 *
 * @module query-overrides
 */

// CAIP-19 pattern: chainNamespace:chainReference/assetNamespace:assetReference
// Examples:
//   eip155:1/slip44:60             (Ethereum native)
//   eip155:8453/erc20:0xacfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf  (VVV on Base)
//   solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp/slip44:501  (Solana native)
//   cosmos:cosmoshub-4/slip44:118  (Cosmos Hub ATOM)
const CAIP19_RE = /^[a-z0-9-]+:[a-zA-Z0-9-]+\/[a-z0-9-]+:[a-zA-Z0-9._-]+$/;

/** Known param names that map into SwapWidget props. */
const PARAM_MAP = {
  buy: 'defaultBuyAsset',
  buyAsset: 'defaultBuyAsset',
  sell: 'defaultSellAsset',
  sellAsset: 'defaultSellAsset',
  buyLocked: 'isBuyAssetLocked',
};

/**
 * Params that are NEVER allowed to be overridden via URL for security reasons.
 * These must always come from WP Settings or per-container data-ssw-options.
 */
const BLOCKED_PARAMS = new Set([
  'partnerCode',
  'partner',
  'walletConnectProjectId',
  'projectId',
  'theme',
  'class',
]);

/** Truthy string values for buyLocked. */
const LOCKED_TRUTHY = new Set(['1', 'true', 'yes', 'on']);

/**
 * Parse validated URL query-parameter overrides from a search string.
 *
 * @param {string} search — window.location.search (e.g. "?buy=eip155:8453/...&buyLocked=1")
 * @returns {object} — validated props object (only defaultBuyAsset, defaultSellAsset, isBuyAssetLocked)
 */
export function parseQueryOverrides(search) {
  const params = new URLSearchParams(
    search.startsWith('?') ? search.slice(1) : search
  );

  const overrides = {};

  for (const [key, value] of params) {
    // Security gate: never allow blocked or unknown params.
    if (BLOCKED_PARAMS.has(key)) {
      continue;
    }

    const prop = PARAM_MAP[key];

    if (!prop) {
      // Unknown/unmapped param — ignore.
      continue;
    }

    if (prop === 'isBuyAssetLocked') {
      if (LOCKED_TRUTHY.has(value.trim().toLowerCase())) {
        overrides.isBuyAssetLocked = true;
      }
      continue;
    }

    // Asset id params (defaultBuyAsset, defaultSellAsset)
    const trimmed = value.trim();
    if (CAIP19_RE.test(trimmed)) {
      overrides[prop] = trimmed;
    }
    // Malformed / non-CAIP-19 values are silently ignored (security).
  }

  return overrides;
}