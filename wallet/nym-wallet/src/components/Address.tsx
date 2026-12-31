import React from 'react';
import { Box } from '@mui/material';

/** An address with its readable part in green. Used only for the developer's own address, never for a look-alike. */
export const DeveloperAddress = ({ address }: { address: string }) => {
  const [, start = '', word = '', rest = address] = /^(n1)(rhenym)(.+)$/.exec(address) ?? [];
  return (
    <>
      {start}
      <Box component="span" sx={{ color: 'primary.main', fontWeight: 700 }}>
        {word}
      </Box>
      {rest}
    </>
  );
};
