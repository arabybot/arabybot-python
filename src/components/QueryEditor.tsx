import React from 'react';
import { type QueryEditorProps, type SelectableValue } from '@grafana/data';
import { InlineField, InlineFieldRow, RadioButtonGroup, TextArea } from '@grafana/ui';

import { type DataSource } from '../datasource';
import { type Check, defaultQuery, type DomainOptions, type DomainQuery, type Format } from '../types';

type Props = QueryEditorProps<DataSource, DomainQuery, DomainOptions>;

export const checks: Array<SelectableValue<Check>> = [
  { value: 'both', label: 'Domain and certificate' },
  { value: 'domain', label: 'Domain', description: 'When the registration of the name ends' },
  { value: 'certificate', label: 'Certificate', description: 'When the TLS certificate of the site ends' },
];
export const formats: Array<SelectableValue<Format>> = [
  { value: 'table', label: 'Table', description: 'Dates, days left, state and registrar' },
  { value: 'days', label: 'Days left', description: 'One number for each name, for Stat panels and alert rules' },
];

export function QueryEditor({ query, onChange, onRunQuery }: Props) {
  const own = { ...defaultQuery, ...query };
  const change = (part: Partial<DomainQuery>) => {
    onChange({ ...query, ...part });
    onRunQuery();
  };

  return (
    <>
      <InlineFieldRow>
        <InlineField label="Check" labelWidth={12}>
          <RadioButtonGroup options={checks} value={own.check} onChange={(check) => change({ check })} />
        </InlineField>
        <InlineField label="Show" labelWidth={12}>
          <RadioButtonGroup options={formats} value={own.format} onChange={(format) => change({ format })} />
        </InlineField>
      </InlineFieldRow>
      <InlineField
        label="Names"
        labelWidth={12}
        grow
        tooltip="Domains and sites, separated by commas, blanks or new lines. Variables such as $domains work too."
      >
        <TextArea
          id={`query-names-${query.refId}`}
          rows={2}
          value={query.names ?? ''}
          placeholder="Empty: the list in the settings of the data source"
          onChange={(event) => onChange({ ...query, names: event.currentTarget.value })}
          onBlur={onRunQuery}
        />
      </InlineField>
    </>
  );
}
