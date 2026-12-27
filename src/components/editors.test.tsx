import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { type DataSourceSettings } from '@grafana/data';

import { type DataSource } from '../datasource';
import { type DomainOptions, type DomainQuery } from '../types';
import { ConfigEditor } from './ConfigEditor';
import { QueryEditor } from './QueryEditor';

describe('ConfigEditor', () => {
  const options = { jsonData: { names: 'example.com' } } as DataSourceSettings<DomainOptions>;

  it('shows and saves the list of names', () => {
    const onOptionsChange = jest.fn();
    render(<ConfigEditor options={options} onOptionsChange={onOptionsChange} />);
    const box = screen.getByLabelText(/Names to watch/);
    expect(box).toHaveValue('example.com');
    fireEvent.change(box, { target: { value: 'example.com\nexample.org' } });
    expect(onOptionsChange).toHaveBeenCalledWith({ jsonData: { names: 'example.com\nexample.org' } });
  });

  it('saves the hours as a number', () => {
    const onOptionsChange = jest.fn();
    render(<ConfigEditor options={options} onOptionsChange={onOptionsChange} />);
    fireEvent.change(screen.getByLabelText(/Keep answers for/), { target: { value: '12' } });
    expect(onOptionsChange).toHaveBeenCalledWith({ jsonData: { names: 'example.com', cacheHours: 12 } });
  });
});

describe('QueryEditor', () => {
  const setup = (query: DomainQuery) => {
    const props = { query, onChange: jest.fn(), onRunQuery: jest.fn(), datasource: {} as DataSource };
    render(<QueryEditor {...props} />);
    return props;
  };

  it('starts with both checks in a table', () => {
    setup({ refId: 'A' });
    expect(screen.getByLabelText('Domain and certificate')).toBeChecked();
    expect(screen.getByLabelText('Table')).toBeChecked();
  });

  it('asks again after a choice', () => {
    const { onChange, onRunQuery } = setup({ refId: 'A', names: 'example.com' });
    fireEvent.click(screen.getByLabelText('Days left'));
    expect(onChange).toHaveBeenCalledWith({ refId: 'A', names: 'example.com', format: 'days' });
    expect(onRunQuery).toHaveBeenCalled();
  });
});
