import { request } from './http';

/**
 * The specifications served by the instance are the oracle of the contract suite (SRS-F-020.6): fetched once per
 * test file, without a token.
 */
let v1Cache: any;
let v2Cache: any;

export async function specV1(): Promise<{ status: number; contentType: string; body: any }> {
  const res = await request('root', 'get', '/api/v1/docs.json');
  v1Cache = res.data;
  return { status: res.status, contentType: res.headers['content-type'] ?? '', body: res.data };
}

export async function specV2(path = '/api/v2/openapi.json'): Promise<{ status: number; contentType: string; body: any }> {
  const res = await request('root', 'get', path);
  if (path.endsWith('.json')) v2Cache = res.data;
  return { status: res.status, contentType: res.headers['content-type'] ?? '', body: res.data };
}

/** Property names of a definition of the v1 (Swagger 2.0) or v2 (OpenAPI 3.1) specification. */
export function specKeys(version: 'v1' | 'v2', name: string): string[] {
  const doc = version === 'v1' ? v1Cache : v2Cache;
  if (!doc) throw new Error(`specification ${version} was not fetched`);
  const def = version === 'v1' ? doc.definitions?.[name] : doc.components?.schemas?.[name];
  if (!def) throw new Error(`definition ${name} not found in the ${version} specification`);
  return Object.keys(def.properties ?? {});
}

/** Differences between the keys of a test schema and the specification, in both directions. */
export function specDrift(schemaKeys: string[], specKeysList: string[]): { notInSchema: string[]; notInSpec: string[] } {
  return {
    notInSchema: specKeysList.filter((k) => !schemaKeys.includes(k)).sort(),
    notInSpec: schemaKeys.filter((k) => !specKeysList.includes(k)).sort(),
  };
}
