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
 * Normalize an asset id value, restoring the 0x prefix on EVM CAIP-19
 * token references that were specified without it (WAF-safe / hex-literal
 * bypass syntax).
 *
 * Nginx / ModSecurity WAF rules on DreamHost block any "0x<hex>" literal
 * in URL query strings (403 Forbidden), whereas omitting "0x" passes through
 * and returns HTTP 200. This helper re-attaches the "0x" prefix so the
 * swap widget receives the standard CAIP-19 format.
 *
 * @param {string} value — raw asset id value from URL
 * @returns {string} — normalized asset id (0x restored for bare EVM hex)
 */
export function normalizeAssetId(value) {
  if (!CAIP19_RE.test(value)) {
    return value;
  }

  // EVM token reference with bare 40-char hex (no 0x prefix):
  //   eip155:8453/erc20:acfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf
  // Restore the 0x prefix so the widget receives valid CAIP-19.
  const EVM_BARE_HEX_RE = /^eip155:\d+\/(erc20|erc721|erc1155):([0-9a-fA-F]{40})$/;
  if (EVM_BARE_HEX_RE.test(value)) {
    return value.replace(
      /(erc20|erc721|erc1155):([0-9a-fA-F]{40})$/,
      '$1:0x$2'
    );
  }

  // Standard CAIP-19 with 0x, non-EVM CAIP-19 — pass through unchanged.
  return value;
}

/**
 * Parse validated URL query-parameter overrides from a search string and
 * optional hash fragment.
 *
 * Query string takes precedence over hash fragment when both specify the
 * same parameter. The same BLOCKED_PARAMS security guarantee applies to
 * both sources.
 *
 * @param {string} search — window.location.search (e.g. "?buy=eip155:8453/...&buyLocked=1")
 * @param {string} [hash=""] — window.location.hash (e.g. "#buy=eip155:8453/...")
 * @returns {object} — validated props object (only defaultBuyAsset, defaultSellAsset, isBuyAssetLocked)
 */
export function parseQueryOverrides(search, hash = '') {
  // Parse query string (higher precedence)
  const params = new URLSearchParams(
    search.startsWith('?') ? search.slice(1) : search
  );

  // Parse hash fragment (lower precedence — fallback)
  let hashStr = hash.startsWith('#') ? hash.slice(1) : hash;
  if (hashStr.startsWith('?')) {
    hashStr = hashStr.slice(1);
  }
  const hashParams = new URLSearchParams(hashStr);

  const overrides = {};

  // Helper: process a single param source, writing into overrides.
  function processParams(sourceParams) {
    for (const [key, value] of sourceParams) {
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
      const normalized = normalizeAssetId(trimmed);
      if (CAIP19_RE.test(normalized)) {
        overrides[prop] = normalized;
      }
      // Malformed / non-CAIP-19 values are silently ignored (security).
    }
  }

  // Hash first (lower precedence), then query string overwrites.
  processParams(hashParams);
  processParams(params);

  return overrides;
}