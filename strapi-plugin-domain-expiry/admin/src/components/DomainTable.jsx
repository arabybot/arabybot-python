import { Badge, Box, Table, Tbody, Td, Tr, Typography } from '@strapi/design-system';
import { useWords } from '../words.js';

const COLORS = {
  danger: { backgroundColor: 'danger100', textColor: 'danger700' },
  warning: { backgroundColor: 'warning100', textColor: 'warning700' },
  success: { backgroundColor: 'success100', textColor: 'success700' },
  neutral: { backgroundColor: 'neutral150', textColor: 'neutral600' },
};

function level({ status, due, days_left }) {
  if (status === 'expires_soon') return days_left <= 7 ? 'danger' : 'warning';
  if (due) return 'danger';
  return status === 'ok' ? 'success' : 'neutral';
}

/** One row for each domain: the name with its registrar, the date, and how long is left. */
export function DomainTable({ domains }) {
  const { word, date, away } = useWords();

  return (
    <Table colCount={3} rowCount={domains.length}>
      <Tbody>
        {domains.map(one => (
          <Tr key={one.domain}>
            <Td>
              <Box paddingTop={2} paddingBottom={2}>
                <Typography tag="div" fontWeight="semiBold" textColor="neutral800">
                  <bdi>{one.domain}</bdi>
                </Typography>
                {one.registrar && (
                  <Typography tag="div" variant="pi" textColor="neutral600">
                    <bdi>{one.registrar}</bdi>
                  </Typography>
                )}
              </Box>
            </Td>
            <Td>
              <Typography textColor="neutral800">{one.expires_on ? date(one.expires_on) : ''}</Typography>
            </Td>
            <Td>
              <Badge {...COLORS[level(one)]}>{['ok', 'expires_soon'].includes(one.status) ? away(one.days_left) : word(`status.${one.status}`)}</Badge>
            </Td>
          </Tr>
        ))}
      </Tbody>
    </Table>
  );
}
