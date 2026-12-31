import type { Network } from 'src/types';

const NODES_URL = 'https://api.nym.spectredao.net/api/v1/nodes';
const PAGE_SIZE = 200;
const MAX_PAGES = 25;
const TTL_MS = 5 * 60 * 1000;

/** What the list of nodes shows, taken out of the explorer's much larger records. */
export type ListedNode = {
  id: number;
  key: string;
  name: string;
  /** Two-letter country code, empty if unknown. */
  country: string;
  city: string;
  gateway: boolean;
  /** Works in the current epoch. */
  active: boolean;
  version: string;
  delegators: number;
  /** Shares: 1 is 100%. */
  performance: number;
  uptime: number;
  saturation: number;
  margin: number;
  /** NYM */
  cost: number;
  stake: number;
  pledge: number;
};

export type NodeSortKey = 'name' | 'key' | 'performance' | 'saturation' | 'margin' | 'cost' | 'stake';
export type NodeSort = { by: NodeSortKey; down: boolean };

const num = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};
// names come from the operators: drop control and direction-changing characters that could disguise a node
const clean = (value: unknown, max: number) =>
  typeof value === 'string'
    ? value
        .replace(/[\p{Cc}\p{Cf}]/gu, '')
        .trim()
        .slice(0, max)
    : '';

/** The answer comes from outside, so nothing in it is trusted to have the right shape. */
export const readNode = (raw: any): ListedNode | undefined => {
  const key = raw?.identity_key;
  if (!raw?.bonded || typeof key !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]{40,46}$/.test(key)) return undefined;
  if (!Number.isInteger(raw.node_id)) return undefined;
  const role = raw.description?.declared_role;
  const cost = raw.rewarding_details?.cost_params;
  const country = clean(raw.geoip?.country ?? raw.description?.auxiliary_details?.location, 2).toUpperCase();
  return {
    id: raw.node_id,
    key,
    name: clean(raw.self_description?.moniker, 60),
    country: /^[A-Z]{2}$/.test(country) ? country : '',
    city: clean(raw.geoip?.city, 40),
    gateway: Boolean(role?.entry || role?.exit_nr || role?.exit_ipr),
    active: Boolean(raw.current_role),
    version: clean(raw.description?.build_information?.build_version, 20),
    delegators: num(raw.rewarding_details?.unique_delegations),
    performance: num(raw.performance_score),
    uptime: num(raw.uptime),
    saturation: num(raw.uncapped_saturation ?? raw.stake_saturation),
    margin: num(cost?.profit_margin_percent),
    cost: num(cost?.interval_operating_cost?.amount) / 1e6,
    stake: num(raw.total_stake) / 1e6,
    pledge: num(raw.original_pledge) / 1e6,
  };
};

const fetchPage = async (page: number): Promise<any[]> => {
  const response = await fetch(`${NODES_URL}?size=${PAGE_SIZE}&page=${page}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`Node list request failed (${response.status})`);
  const items = await response.json();
  if (!Array.isArray(items)) throw new Error('Unexpected node list');
  return items;
};

let cached: { nodes: ListedNode[]; at: number } | undefined;

const load = async (): Promise<ListedNode[]> => {
  const found = new Map<number, ListedNode>();
  // the answer does not say how many pages there are: take five at a time until one is not full
  for (let page = 1, more = true; more && page <= MAX_PAGES; page += 5) {
    // eslint-disable-next-line no-await-in-loop
    const pages = await Promise.all([0, 1, 2, 3, 4].map((i) => fetchPage(page + i)));
    pages.flat().forEach((raw) => {
      const node = readNode(raw);
      if (node) found.set(node.id, node);
    });
    more = pages.every((items) => items.length === PAGE_SIZE);
  }
  if (!found.size) throw new Error('Empty node list');
  return [...found.values()];
};

let inflight: Promise<ListedNode[]> | undefined;

/** All bonded nodes. Kept for five minutes: the numbers change once an hour. */
export const fetchNodeList = async (fresh = false): Promise<ListedNode[]> => {
  if (!fresh && cached && Date.now() - cached.at < TTL_MS) return cached.nodes;
  inflight ??= load().finally(() => {
    inflight = undefined;
  });
  const nodes = await inflight;
  cached = { nodes, at: Date.now() };
  return nodes;
};

export const hasNodeList = (network?: Network) => network === 'MAINNET';

export const shortKey = (key: string) => `${key.slice(0, 4)}…${key.slice(-4)}`;

export const sortNodes = (nodes: ListedNode[], { by, down }: NodeSort): ListedNode[] => {
  const text = by === 'name' || by === 'key';
  const { compare } = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
  return [...nodes].sort((a, b) => {
    // nodes without a name go last either way
    if (by === 'name' && !a.name !== !b.name) return a.name ? -1 : 1;
    const order = text ? compare(a[by] as string, b[by] as string) : (a[by] as number) - (b[by] as number);
    // equal nodes: those that are over saturated reward less, so they go after the rest
    return (down ? -order : order) || Number(a.saturation > 1) - Number(b.saturation > 1) || b.stake - a.stake;
  });
};

export const findNodes = (nodes: ListedNode[], query: string): ListedNode[] => {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;
  return nodes.filter(
    ({ name, key, id, country, city }) =>
      name.toLowerCase().includes(q) ||
      key.toLowerCase().startsWith(q) ||
      String(id) === q ||
      country.toLowerCase() === q ||
      city.toLowerCase().startsWith(q),
  );
};
