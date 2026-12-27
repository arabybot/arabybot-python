import { type DataSourceJsonData } from '@grafana/data';
import { type DataQuery } from '@grafana/schema';

export type Check = 'both' | 'domain' | 'certificate';
export type Format = 'table' | 'days';

export interface DomainQuery extends DataQuery {
  names?: string;
  check?: Check;
  format?: Format;
}

export const defaultQuery: Partial<DomainQuery> = { names: '', check: 'both', format: 'table' };

export interface DomainOptions extends DataSourceJsonData {
  /** The list that is used when a query names nobody */
  names?: string;
  /** How many hours an answer is kept */
  cacheHours?: number;
  /** Whether certificates of internal addresses may be read */
  internal?: boolean;
}
