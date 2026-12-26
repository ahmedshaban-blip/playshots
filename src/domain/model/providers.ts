export interface CompatibleProvider {
  id: string;
  label: string;
  baseUrl: string;
  modelHint: string;
  note: string;
}

/**
 * Bases checked against the live endpoints on 2026-12-26: a probe POST to
 * <base>/images/generations with a throwaway key answers 401/400 (the route
 * exists) or 404 (it does not). See the matrix in README.md.
 */
export const COMPATIBLE_PROVIDERS: CompatibleProvider[] = [
  {
    id: 'openrouter',
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    modelHint: 'google/gemini-2.5-flash-image',
    note: 'images route live, CORS open',
  },
  {
    id: 'together',
    label: 'Together',
    baseUrl: 'https://api.together.xyz/v1',
    modelHint: 'black-forest-labs/FLUX.1-schnell',
    note: 'images route live, CORS open',
  },
  {
    id: 'deepinfra',
    label: 'DeepInfra',
    baseUrl: 'https://api.deepinfra.com/v1/openai',
    modelHint: 'black-forest-labs/FLUX-1-schnell',
    note: 'images route live, CORS open',
  },
  {
    id: 'xai',
    label: 'xAI',
    baseUrl: 'https://api.x.ai/v1',
    modelHint: 'grok-imagine-image-2.0',
    note: 'images route live, CORS open',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    modelHint: 'gpt-image-1',
    note: 'images route live, needs the proxy',
  },
];
