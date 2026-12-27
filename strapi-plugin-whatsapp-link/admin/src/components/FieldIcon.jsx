import { Flex } from '@strapi/design-system';
import { Message } from '@strapi/icons';
import { styled } from 'styled-components';

// The same in the light and the dark theme, like the icons of Strapi's own fields.
const Box = styled(Flex)`
  background-color: #eafbe7;
  border: 1px solid #c6f0c2;

  svg > path {
    fill: #328048;
  }
`;

export const FieldIcon = () => (
  <Box justifyContent="center" alignItems="center" width={7} height={6} hasRadius aria-hidden>
    <Message />
  </Box>
);
