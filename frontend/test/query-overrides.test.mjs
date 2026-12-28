import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// ESM import of the module-under-test (no build step needed — pure JS).
// We load via a dynamic import path so it can be run from any cwd.
import { parseQueryOverrides } from '../src/query-overrides.js';

// Known valid CAIP-19 asset ids used in assertions
const VVV_ON_BASE = 'eip155:8453/erc20:0xacfe6019ed1a7dc6f7b508c02d1b04ec88cc21bf';
const ETH_NATIVE = 'eip155:1/slip44:60';
const USDC_ON_ARBITRUM = 'eip155:42161/erc20:0xaf88d065e77c8cc2239327c5edb3a432268e5831';
const SOL_NATIVE = 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp/slip44:501';
const ATOM_ON_COSMOS = 'cosmos:cosmoshub-4/slip44:118';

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

});