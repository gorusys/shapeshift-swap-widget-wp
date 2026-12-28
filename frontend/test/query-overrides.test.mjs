import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// ESM import of the module-under-test (no build step needed — pure JS).
// We load via a dynamic import path so it can be run from any cwd.
import { parseQueryOverrides, normalizeAssetId } from '../src/query-overrides.js';

// Known valid CAIP-19 asset ids used in assertions
const VVV_ON_BASE = 'eip155:8453/erc20:0xacfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf';
const ETH_NATIVE = 'eip155:1/slip44:60';
const USDC_ON_ARBITRUM = 'eip155:42161/erc20:0xaf88d065e77c8cc2239327c5edb3a432268e5831';
const SOL_NATIVE = 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp/slip44:501';
const ATOM_ON_COSMOS = 'cosmos:cosmoshub-4/slip44:118';

/* ------------------------------------------------------------------
 * normalizeAssetId
 * ------------------------------------------------------------------ */

describe('normalizeAssetId', () => {

  it('restores 0x on bare 40-char hex for erc20', () => {
    const bare = 'eip155:8453/erc20:acfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf';
    const expected = 'eip155:8453/erc20:0xacfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf';
    assert.equal(normalizeAssetId(bare), expected);
  });

  it('restores 0x on bare 40-char hex for erc721', () => {
    const bare = 'eip155:1/erc721:79fcdef22b26cae690ef5e5d70b1001cfa400a92';
    const expected = 'eip155:1/erc721:0x79fcdef22b26cae690ef5e5d70b1001cfa400a92';
    assert.equal(normalizeAssetId(bare), expected);
  });

  it('restores 0x on bare 40-char hex for erc1155', () => {
    const bare = 'eip155:137/erc1155:1234567890abcdef1234567890abcdef12345678';
    const expected = 'eip155:137/erc1155:0x1234567890abcdef1234567890abcdef12345678';
    assert.equal(normalizeAssetId(bare), expected);
  });

  it('preserves standard 0x CAIP-19 unchanged', () => {
    const standard = 'eip155:8453/erc20:0xacfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf';
    assert.equal(normalizeAssetId(standard), standard);
  });

  it('preserves non-EVM CAIP-19 (slip44) unchanged', () => {
    const slip44 = 'eip155:1/slip44:60';
    assert.equal(normalizeAssetId(slip44), slip44);
  });

  it('preserves Solana CAIP-19 unchanged', () => {
    const sol = 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp/slip44:501';
    assert.equal(normalizeAssetId(sol), sol);
  });

  it('preserves Cosmos CAIP-19 unchanged', () => {
    const cosmos = 'cosmos:cosmoshub-4/slip44:118';
    assert.equal(normalizeAssetId(cosmos), cosmos);
  });

  it('returns as-is for non-CAIP-19 values', () => {
    assert.equal(normalizeAssetId('not-a-valid-id'), 'not-a-valid-id');
    assert.equal(normalizeAssetId('javascript:alert(1)'), 'javascript:alert(1)');
    assert.equal(normalizeAssetId('12345'), '12345');
  });

  it('returns as-is for bare hex of wrong length (39 chars)', () => {
    const shortHex = 'eip155:8453/erc20:acfe6019ed1a7dc6f7b508c02d1b04ec88cc21b';
    // 39 hex chars — not a valid EVM token address
    const result = normalizeAssetId(shortHex);
    // Should NOT have 0x prepended, but pass through as-is since it matches CAIP19_RE
    assert.equal(result, shortHex);
    assert.equal(result.includes('0x'), false);
  });

  it('returns as-is for bare hex with non-hex chars', () => {
    const nonHex = 'eip155:8453/erc20:acfe6019ed1a7dc6f7b508c02d1b04ec88cc21zz';
    const result = normalizeAssetId(nonHex);
    assert.equal(result, nonHex);
    assert.equal(result.includes('0x'), false);
  });

});

describe('parseQueryOverrides', () => {

  /* ------------------------------------------------------------------
   * Basic valid asset ids
   * ------------------------------------------------------------------ */

  it('parses a valid buy asset from "buy" param', () => {
    const result = parseQueryOverrides(`?buy=${VVV_ON_BASE}`);
    assert.deepEqual(result, { defaultBuyAsset: VVV_ON_BASE });
  });

  it('parses a valid sell asset from "sell" param', () => {
    const result = parseQueryOverrides(`?sell=${ETH_NATIVE}`);
    assert.deepEqual(result, { defaultSellAsset: ETH_NATIVE });
  });

  it('parses both buy and sell together', () => {
    const result = parseQueryOverrides(`?buy=${VVV_ON_BASE}&sell=${ETH_NATIVE}`);
    assert.deepEqual(result, {
      defaultBuyAsset: VVV_ON_BASE,
      defaultSellAsset: ETH_NATIVE,
    });
  });

  /* ------------------------------------------------------------------
   * Alias params: buyAsset / sellAsset
   * ------------------------------------------------------------------ */

  it('parses "buyAsset" as an alias for defaultBuyAsset', () => {
    const result = parseQueryOverrides(`?buyAsset=${VVV_ON_BASE}`);
    assert.deepEqual(result, { defaultBuyAsset: VVV_ON_BASE });
  });

  it('parses "sellAsset" as an alias for defaultSellAsset', () => {
    const result = parseQueryOverrides(`?sellAsset=${SOL_NATIVE}`);
    assert.deepEqual(result, { defaultSellAsset: SOL_NATIVE });
  });

  it('"buyAsset" takes precedence when both "buy" and "buyAsset" are present', () => {
    // URLSearchParams last-value-wins for same key, but here they're
    // different keys mapping to the same prop. Our code iterates params
    // in insertion order, so buyAsset (later in URL) wins.
    const result = parseQueryOverrides(`?buy=${ETH_NATIVE}&buyAsset=${VVV_ON_BASE}`);
    assert.equal(result.defaultBuyAsset, VVV_ON_BASE);
  });

  /* ------------------------------------------------------------------
   * buyLocked (isBuyAssetLocked)
   * ------------------------------------------------------------------ */

  it('sets isBuyAssetLocked for buyLocked=1', () => {
    const result = parseQueryOverrides('?buyLocked=1');
    assert.deepEqual(result, { isBuyAssetLocked: true });
  });

  it('sets isBuyAssetLocked for buyLocked=true', () => {
    const result = parseQueryOverrides('?buyLocked=true');
    assert.deepEqual(result, { isBuyAssetLocked: true });
  });

  it('sets isBuyAssetLocked for buyLocked=yes', () => {
    const result = parseQueryOverrides('?buyLocked=yes');
    assert.deepEqual(result, { isBuyAssetLocked: true });
  });

  it('sets isBuyAssetLocked for buyLocked=on', () => {
    const result = parseQueryOverrides('?buyLocked=on');
    assert.deepEqual(result, { isBuyAssetLocked: true });
  });

  it('ignores buyLocked for falsy values (0)', () => {
    const result = parseQueryOverrides('?buyLocked=0');
    assert.deepEqual(result, {});
  });

  it('ignores buyLocked for falsy values (false)', () => {
    const result = parseQueryOverrides('?buyLocked=false');
    assert.deepEqual(result, {});
  });

  it('ignores buyLocked for falsy values (no)', () => {
    const result = parseQueryOverrides('?buyLocked=no');
    assert.deepEqual(result, {});
  });

  it('is case-insensitive for buyLocked truthy values', () => {
    const result = parseQueryOverrides('?buyLocked=TRUE');
    assert.deepEqual(result, { isBuyAssetLocked: true });
  });

  /* ------------------------------------------------------------------
   * Combined: buy + sell + buyLocked
   * ------------------------------------------------------------------ */

  it('parses all three fields together', () => {
    const result = parseQueryOverrides(
      `?buy=${VVV_ON_BASE}&sell=${ETH_NATIVE}&buyLocked=1`
    );
    assert.deepEqual(result, {
      defaultBuyAsset: VVV_ON_BASE,
      defaultSellAsset: ETH_NATIVE,
      isBuyAssetLocked: true,
    });
  });

  it('works with the example deep-link for VVV on Base', () => {
    const result = parseQueryOverrides(
      `?buy=${VVV_ON_BASE}&buyLocked=1`
    );
    assert.deepEqual(result, {
      defaultBuyAsset: VVV_ON_BASE,
      isBuyAssetLocked: true,
    });
  });

  /* ------------------------------------------------------------------
   * Malformed / XSS / non-CAIP-19 values safely ignored
   * ------------------------------------------------------------------ */

  it('ignores buy with a plain number', () => {
    const result = parseQueryOverrides('?buy=12345');
    assert.deepEqual(result, {});
  });

  it('ignores buy with a javascript: URL (XSS attempt)', () => {
    const result = parseQueryOverrides('?buy=javascript:alert(1)');
    assert.deepEqual(result, {});
  });

  it('ignores buy with HTML tags (XSS attempt)', () => {
    const result = parseQueryOverrides('?buy=<script>alert(1)</script>');
    assert.deepEqual(result, {});
  });

  it('ignores buy with a relative path', () => {
    const result = parseQueryOverrides('?buy=/etc/passwd');
    assert.deepEqual(result, {});
  });

  it('ignores buy with an arbitrary string', () => {
    const result = parseQueryOverrides('?buy=not-a-valid-asset');
    assert.deepEqual(result, {});
  });

  it('ignores buy with an incomplete CAIP-19 (missing asset ref)', () => {
    const result = parseQueryOverrides('?buy=eip155:1/slip44:');
    assert.deepEqual(result, {});
  });

  it('ignores sell with a very long random string', () => {
    const result = parseQueryOverrides('?sell=' + 'a'.repeat(10000));
    assert.deepEqual(result, {});
  });

  /* ------------------------------------------------------------------
   * Security: blocked params are NEVER returned
   * ------------------------------------------------------------------ */

  it('NEVER returns partnerCode from URL', () => {
    const result = parseQueryOverrides('?partnerCode=evil-code');
    assert.equal('partnerCode' in result, false);
    assert.deepEqual(result, {});
  });

  it('NEVER returns partner (alias) from URL', () => {
    const result = parseQueryOverrides('?partner=evil');
    assert.equal('partnerCode' in result, false);
    assert.deepEqual(result, {});
  });

  it('NEVER returns walletConnectProjectId from URL', () => {
    const result = parseQueryOverrides('?walletConnectProjectId=stolen');
    assert.equal('walletConnectProjectId' in result, false);
    assert.deepEqual(result, {});
  });

  it('NEVER returns projectId (alias) from URL', () => {
    const result = parseQueryOverrides('?projectId=stolen');
    assert.equal('walletConnectProjectId' in result, false);
    assert.deepEqual(result, {});
  });

  it('NEVER returns theme from URL', () => {
    const result = parseQueryOverrides('?theme=light');
    assert.equal('theme' in result, false);
    assert.deepEqual(result, {});
  });

  it('NEVER returns class from URL', () => {
    const result = parseQueryOverrides('?class=evil-class');
    assert.equal('class' in result, false);
    assert.deepEqual(result, {});
  });

  it('allows valid buy even when blocked params are also present', () => {
    const result = parseQueryOverrides(
      `?buy=${VVV_ON_BASE}&partnerCode=evil&walletConnectProjectId=evil`
    );
    assert.deepEqual(result, { defaultBuyAsset: VVV_ON_BASE });
  });

  /* ------------------------------------------------------------------
   * Edge cases
   * ------------------------------------------------------------------ */

  it('returns an empty object for empty search string', () => {
    assert.deepEqual(parseQueryOverrides(''), {});
  });

  it('returns an empty object for just a question mark', () => {
    assert.deepEqual(parseQueryOverrides('?'), {});
  });

  it('ignores unknown/unmapped params', () => {
    const result = parseQueryOverrides('?foo=bar&baz=qux');
    assert.deepEqual(result, {});
  });

  it('handles URL-encoded characters in CAIP-19', () => {
    // In CAIP-19, the asset reference part may need encoding in URLs,
    // but URLSearchParams automatically decodes %3A to : and %2F to /.
    const encoded = encodeURIComponent(VVV_ON_BASE);
    const result = parseQueryOverrides(`?buy=${encoded}`);
    assert.deepEqual(result, { defaultBuyAsset: VVV_ON_BASE });
  });

  it('handles multiple question marks (starts with ?)', () => {
    const result = parseQueryOverrides(`?buy=${VVV_ON_BASE}`);
    assert.deepEqual(result, { defaultBuyAsset: VVV_ON_BASE });
  });

  it('handles no leading question mark', () => {
    const result = parseQueryOverrides(`buy=${VVV_ON_BASE}`);
    assert.deepEqual(result, { defaultBuyAsset: VVV_ON_BASE });
  });

  /* ------------------------------------------------------------------
   * Additional CAIP-19 edge cases across various chain types
   * ------------------------------------------------------------------ */

  it('accepts Cosmos Hub ATOM (hyphenated chain reference)', () => {
    const result = parseQueryOverrides(`?buy=${ATOM_ON_COSMOS}`);
    assert.deepEqual(result, { defaultBuyAsset: ATOM_ON_COSMOS });
  });

  it('accepts USDC on Arbitrum One', () => {
    const result = parseQueryOverrides(`?buy=${USDC_ON_ARBITRUM}`);
    assert.deepEqual(result, { defaultBuyAsset: USDC_ON_ARBITRUM });
  });

  it('accepts Solana native SOL', () => {
    const result = parseQueryOverrides(`?sell=${SOL_NATIVE}`);
    assert.deepEqual(result, { defaultSellAsset: SOL_NATIVE });
  });

  /* ------------------------------------------------------------------
   * Regression: trailing whitespace
   * ------------------------------------------------------------------ */

  it('trims whitespace from buy value', () => {
    const result = parseQueryOverrides(`?buy= ${VVV_ON_BASE} `);
    assert.deepEqual(result, { defaultBuyAsset: VVV_ON_BASE });
  });

  /* ------------------------------------------------------------------
   * WAF-safe bare hex normalization (auto-restores 0x in parseQueryOverrides)
   * ------------------------------------------------------------------ */

  it('normalizes bare 40-hex erc20 (WAF-safe VVV on Base)', () => {
    const bare = 'eip155:8453/erc20:acfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf';
    const expected = 'eip155:8453/erc20:0xacfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf';
    const result = parseQueryOverrides(`?buy=${bare}`);
    assert.deepEqual(result, { defaultBuyAsset: expected });
  });

  it('normalizes bare 40-hex erc721', () => {
    const bare = 'eip155:1/erc721:79fcdef22b26cae690ef5e5d70b1001cfa400a92';
    const expected = 'eip155:1/erc721:0x79fcdef22b26cae690ef5e5d70b1001cfa400a92';
    const result = parseQueryOverrides(`?buy=${bare}`);
    assert.deepEqual(result, { defaultBuyAsset: expected });
  });

  it('normalizes bare 40-hex erc1155', () => {
    const bare = 'eip155:137/erc1155:1234567890abcdef1234567890abcdef12345678';
    const expected = 'eip155:137/erc1155:0x1234567890abcdef1234567890abcdef12345678';
    const result = parseQueryOverrides(`?buy=${bare}`);
    assert.deepEqual(result, { defaultBuyAsset: expected });
  });

  it('keeps bare hex with wrong length as non-accepted (no 0x added)', () => {
    // 39 hex chars — won't get 0x since it doesn't match the EVM_BARE_HEX_RE
    const shortHex = 'eip155:8453/erc20:acfe6019ed1a7dc6f7b508c02d1b04ec88cc21b';
    const result = parseQueryOverrides(`?buy=${shortHex}`);
    // The value still matches CAIP19_RE (39 alphanumeric chars are valid CAIP-19
    // asset ref), but it won't have 0x added. It passes through as-is.
    // This is not a valid EVM address but does parse as CAIP-19.
    assert.equal(result.defaultBuyAsset, shortHex);
  });

  /* ------------------------------------------------------------------
   * Hash fragment fallback (parseQueryOverrides second arg)
   * ------------------------------------------------------------------ */

  it('parses asset from hash fragment (#buy=...)', () => {
    const result = parseQueryOverrides('', `#buy=${VVV_ON_BASE}`);
    assert.deepEqual(result, { defaultBuyAsset: VVV_ON_BASE });
  });

  it('parses multiple params from hash fragment', () => {
    const result = parseQueryOverrides(
      '',
      `#buy=${VVV_ON_BASE}&buyLocked=1`
    );
    assert.deepEqual(result, {
      defaultBuyAsset: VVV_ON_BASE,
      isBuyAssetLocked: true,
    });
  });

  it('parses hash with leading ? after #', () => {
    const result = parseQueryOverrides('', `#?buy=${VVV_ON_BASE}`);
    assert.deepEqual(result, { defaultBuyAsset: VVV_ON_BASE });
  });

  it('normalizes bare hex in hash fragment', () => {
    const bare = 'eip155:8453/erc20:acfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf';
    const expected = 'eip155:8453/erc20:0xacfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf';
    const result = parseQueryOverrides('', `#buy=${bare}`);
    assert.deepEqual(result, { defaultBuyAsset: expected });
  });

  /* ------------------------------------------------------------------
   * Query string precedence over hash fragment
   * ------------------------------------------------------------------ */

  it('query string takes precedence over hash fragment for same param', () => {
    const result = parseQueryOverrides(
      `?buy=${VVV_ON_BASE}`,
      `#buy=${ETH_NATIVE}`
    );
    assert.equal(result.defaultBuyAsset, VVV_ON_BASE);
  });

  it('query-string buyLocked still works when hash also has buyLocked', () => {
    // Hash has buyLocked=1, query also has buyLocked=1. Should still set.
    const result = parseQueryOverrides(
      '?buyLocked=1',
      '#buyLocked=1'
    );
    assert.equal(result.isBuyAssetLocked, true);
    // Also verify buyLocked only set once (not duplicated)
    assert.equal(Object.keys(result).length, 1);
  });

  it('combines hash sell + query buy without conflict', () => {
    const result = parseQueryOverrides(
      `?buy=${VVV_ON_BASE}`,
      `#sell=${SOL_NATIVE}`
    );
    assert.deepEqual(result, {
      defaultBuyAsset: VVV_ON_BASE,
      defaultSellAsset: SOL_NATIVE,
    });
  });

  /* ------------------------------------------------------------------
   * Blocked params in hash fragment are also ignored
   * ------------------------------------------------------------------ */

  it('ignores blocked params in hash fragment', () => {
    const result = parseQueryOverrides(
      '',
      `#buy=${VVV_ON_BASE}&partnerCode=evil&walletConnectProjectId=evil`
    );
    assert.deepEqual(result, { defaultBuyAsset: VVV_ON_BASE });
  });

  it('blocked params in hash do not leak when combined with query', () => {
    const result = parseQueryOverrides(
      `?buy=${VVV_ON_BASE}`,
      '#partnerCode=evil&theme=light'
    );
    assert.deepEqual(result, { defaultBuyAsset: VVV_ON_BASE });
  });

  /* ------------------------------------------------------------------
   * Backwards compatibility — single-arg call still works
   * ------------------------------------------------------------------ */

  it('works with single argument (backwards compatible)', () => {
    const result = parseQueryOverrides(`?buy=${VVV_ON_BASE}`);
    assert.deepEqual(result, { defaultBuyAsset: VVV_ON_BASE });
  });

  it('empty hash argument is a no-op', () => {
    const result = parseQueryOverrides(`?buy=${VVV_ON_BASE}`, '');
    assert.deepEqual(result, { defaultBuyAsset: VVV_ON_BASE });
  });

});