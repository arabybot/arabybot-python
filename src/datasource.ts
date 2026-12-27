import { type DataSourceInstanceSettings, type ScopedVars } from '@grafana/data';
import { DataSourceWithBackend, getTemplateSrv } from '@grafana/runtime';

import { defaultQuery, type DomainOptions, type DomainQuery } from './types';

export class DataSource extends DataSourceWithBackend<DomainQuery, DomainOptions> {
  constructor(settings: DataSourceInstanceSettings<DomainOptions>) {
    super(settings);
  }

  getDefaultQuery(): Partial<DomainQuery> {
    return defaultQuery;
  }

  applyTemplateVariables(query: DomainQuery, scoped: ScopedVars): DomainQuery {
    return { ...query, names: getTemplateSrv().replace(query.names ?? '', scoped, 'csv') };
  }
}
