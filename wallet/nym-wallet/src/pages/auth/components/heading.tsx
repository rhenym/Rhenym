import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button, Stack, Typography } from '@mui/material';
import { About } from 'src/components/Help/About';

export const Title = ({ title, align = 'left' }: { title: string; align?: 'left' | 'center' }) => (
  <Typography
    component="h1"
    sx={{
      color: 'text.primary',
      fontWeight: 600,
      fontSize: { xs: '1.25rem', sm: '1.35rem' },
      lineHeight: 1.3,
      mb: 0.5,
      width: '100%',
      textAlign: align,
    }}
  >
    {title}
  </Typography>
);

export const Subtitle = ({ subtitle, align = 'left' }: { subtitle: string; align?: 'left' | 'center' }) => (
  <Typography
    sx={{
      color: 'text.secondary',
      textAlign: align,
      maxWidth: align === 'center' ? 520 : 'none',
      width: '100%',
    }}
  >
    {subtitle}
  </Typography>
);

/** The motto of the app, and behind the button what stands behind it. */
export const SubtitleSlick = ({ subtitle }: { subtitle: string }) => {
  const navigate = useNavigate();
  const { search } = useLocation();
  return (
    <Stack direction="row" alignItems="center" justifyContent="center" sx={{ columnGap: 1, width: '100%', mb: 1 }}>
      <Typography
        variant="caption"
        sx={{
          color: 'text.secondary',
          textTransform: 'uppercase',
          letterSpacing: { xs: 0, sm: 1.5 },
          fontWeight: 500,
          fontSize: { xs: 10.5, sm: 12 },
          textAlign: 'center',
        }}
      >
        {subtitle}
      </Typography>
      <Button
        size="small"
        onClick={() => navigate('?about')}
        sx={{ flex: 'none', minWidth: 0, minHeight: 36, px: 0.75, py: 0, fontSize: 13 }}
      >
        More
      </Button>
      {/* a page of its own for the back button of the phone */}
      {search === '?about' && <About onClose={() => navigate(-1)} />}
    </Stack>
  );
};
