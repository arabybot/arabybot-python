import React from 'react';
import { type DataSourcePluginOptionsEditorProps } from '@grafana/data';
import { Field, Input, Switch, TextArea } from '@grafana/ui';

import { type DomainOptions } from '../types';

type Props = DataSourcePluginOptionsEditorProps<DomainOptions>;

export function ConfigEditor({ options, onOptionsChange }: Props) {
  const own = options.jsonData;
  const change = (part: Partial<DomainOptions>) => onOptionsChange({ ...options, jsonData: { ...own, ...part } });

  return (
    <>
      <Field
        label="Names to watch"
        description="Domains and sites, one on each line. Every query that names nobody uses this list."
      >
        <TextArea
          id="config-names"
          rows={7}
          cols={48}
          value={own.names ?? ''}
          placeholder={'example.com\nshop.example.co.uk\nmail.example.org:465'}
          onChange={(event) => change({ names: event.currentTarget.value })}
        />
      </Field>
      <Field
        label="Keep answers for (hours)"
        description="Dates change once a year, and registries refuse computers that ask too often. From 1 to 168, normally 6."
      >
        <Input
          id="config-hours"
          type="number"
          min={1}
          max={168}
          width={12}
          value={own.cacheHours ?? ''}
          placeholder="6"
          onChange={(event) => {
            const hours = event.currentTarget.valueAsNumber;
            change({ cacheHours: Number.isFinite(hours) ? hours : undefined });
          }}
        />
      </Field>
      <Field
        label="Certificates inside your network"
        description="Lets everybody who can write a query open a TLS connection from the Grafana server to internal addresses."
      >
        <Switch
          id="config-internal"
          value={own.internal ?? false}
          onChange={(event) => change({ internal: event.currentTarget.checked })}
        />
      </Field>
    </>
  );
}
