import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient, getStoredGuestToken, serializeJsonPayload, setStoredGuestToken } from '../services/api';
import { formatFirebaseAuthError } from '../context/AuthContext';
import { buildValidatedFormulationPayload } from '../pages/PredictionPage';

describe('API Client, Serialization & Auth Error Formatting', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
    setStoredGuestToken('');
  });

  it('serializeJsonPayload preserves valid zeros and rejects NaN/Infinity/undefined/circular', () => {
    expect(serializeJsonPayload({ zero: 0, times: [2, 5] })).toBe('{"zero":0,"times":[2,5]}');
    expect(() => serializeJsonPayload({ Drug_TPSA: Number.NaN })).toThrow(/NaN and Infinity/);
    expect(() => serializeJsonPayload({ Drug_MW: Number.POSITIVE_INFINITY })).toThrow(/NaN and Infinity/);
    expect(() => serializeJsonPayload({ Drug_MW: Number.NEGATIVE_INFINITY })).toThrow(/NaN and Infinity/);
    expect(() => serializeJsonPayload({ times: [undefined] })).toThrow(/undefined/);
    const circ = {};
    circ.self = circ;
    expect(() => serializeJsonPayload(circ)).toThrow(/Circular reference/);
  });

  it('apiClient.predict preserves Content-Type application/json alongside auth and guest headers', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        model_info: { name: 'LightGBM' },
        predictions: [{ time_days: 2, release_fraction_raw: 0.25, release_fraction_clipped: 0.25 }],
        access: { guest_token: 'gt_sample_123' },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await apiClient.predict(
      { model_name: 'LightGBM', formulation: { Drug_MW: 314.47 }, time_points: [2] },
      { idToken: 'fb_token_abc' }
    );
    const [, initWithToken] = fetchMock.mock.calls[0];
    expect(initWithToken.headers['Content-Type']).toBe('application/json');
    expect(initWithToken.headers.Authorization).toBe('Bearer fb_token_abc');

    await apiClient.predict(
      { model_name: 'LightGBM', formulation: { Drug_MW: 314.47 }, time_points: [2] },
      {}
    );
    const [, initGuest] = fetchMock.mock.calls[1];
    expect(initGuest.headers['Content-Type']).toBe('application/json');
    expect(getStoredGuestToken()).toBe('gt_sample_123');
  });

  it('apiClient surfaces HTTP 400, 401, 429, and 503 error payloads cleanly', async () => {
    for (const [status, code, msg] of [
      [400, 'validation_error', 'Request Content-Type must be application/json.'],
      [401, 'unauthorized', 'Invalid or expired Firebase ID token.'],
      [429, 'rate_limit_exceeded', 'Too many requests'],
      [503, 'storage_unconfigured', 'SUPABASE_SECRET_KEY is not configured'],
    ]) {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: false,
          status,
          json: async () => ({ error: code, message: msg }),
        })
      );
      await expect(apiClient.getHealth()).rejects.toMatchObject({ status, code, message: msg });
    }
  });

  it('formatFirebaseAuthError maps required Google Sign-In error codes without exposing secrets', () => {
    const cases = [
      ['auth/popup-blocked', /popup was blocked/i],
      ['auth/popup-closed-by-user', /popup was closed/i],
      ['auth/cancelled-popup-request', /cancelled/i],
      ['auth/unauthorized-domain', /Authorized domains/i],
      ['auth/account-exists-with-different-credential', /different sign-in method/i],
      ['auth/operation-not-allowed', /not enabled/i],
    ];
    for (const [code, regex] of cases) {
      const formatted = formatFirebaseAuthError({ code, message: `Firebase: Error (${code}).` });
      expect(formatted).toContain(`(${code})`);
      expect(formatted).toMatch(regex);
      expect(formatted).not.toMatch(/AIzaSy|sb_secret_/);
    }
  });

  it('buildValidatedFormulationPayload preserves valid 0s and rejects empty/boolean/NaN/Infinity', () => {
    const validWithZeros = {
      Drug_MW: '314.469',
      Drug_TPSA: '0',
      Number_of_Heteroatoms: '0',
      Drug_LogP: '3.12',
      Polymer_MW: '25',
      LA_GA: '1.0',
      Initial_Drug_to_Polymer_Ratio: '0',
      Particle_Size: '35',
      Drug_Loading_Capacity: '0',
      Drug_Encapsulation_Efficiency: '75',
      Surfactant_Percent: '0',
      KP_k: '0.4',
      KP_n: '0.75',
      KP_r2: '0',
      KP_k_se: '0',
      KP_n_se: '0',
      Weibull_alpha: '10.7',
      Weibull_beta: '0.85',
      Weibull_r2: '0',
      Weibull_alpha_se: '0',
      Weibull_beta_se: '0',
    };
    const out = buildValidatedFormulationPayload(validWithZeros);
    expect(out.Drug_TPSA).toBe(0);
    expect(out.Surfactant_Percent).toBe(0);
    expect(out.Drug_Loading_Capacity).toBe(0);

    expect(() => buildValidatedFormulationPayload({ ...validWithZeros, Drug_TPSA: '' })).toThrow(/cannot be empty/);
    expect(() => buildValidatedFormulationPayload({ ...validWithZeros, Drug_TPSA: true })).toThrow(/not boolean/);
    expect(() => buildValidatedFormulationPayload({ ...validWithZeros, Drug_LogP: Number.NaN })).toThrow(/NaN and Infinity/);
    expect(() => buildValidatedFormulationPayload({ ...validWithZeros, Drug_MW: 0 })).toThrow(/strictly > 0/);
  });
});
