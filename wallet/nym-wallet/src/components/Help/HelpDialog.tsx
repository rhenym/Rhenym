import React, { useState } from 'react';
import { Box, Button, Dialog, IconButton, Stack, Typography } from '@mui/material';
import { ArrowBack, Check, ContentCopy, HelpOutline } from '@mui/icons-material';
import { writeText } from 'src/utils/clipboard';

/** A line of text, or a command for the terminal with a button that copies it. */
export type HelpLine = string | { command: string };

export type HelpPart = { title: string; Picture?: React.FC; lines: HelpLine[] };

const Command = ({ command }: { command: string }) => {
  const [copied, setCopied] = useState(false);

  return (
    <Box
      dir="ltr"
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1,
        p: 1,
        pl: 2,
        borderRadius: 3,
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Box
        component="code"
        sx={{
          flex: 1,
          minWidth: 0,
          py: 1.25,
          fontSize: 13,
          lineHeight: 1.5,
          overflowWrap: 'anywhere',
          userSelect: 'text',
        }}
      >
        {command}
      </Box>
      <IconButton
        aria-label={copied ? 'Copied' : 'Copy the command'}
        color="primary"
        onClick={async () => {
          await writeText(command);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
        sx={{ width: 44, height: 44, flex: 'none' }}
      >
        {copied ? <Check /> : <ContentCopy fontSize="small" />}
      </IconButton>
    </Box>
  );
};

/** A page of explanations over everything else. */
export const HelpDialog = ({
  title,
  parts,
  onClose,
  children,
}: {
  title: string;
  parts: HelpPart[];
  onClose: () => void;
  /** Above the first part */
  children?: React.ReactNode;
}) => (
  <Dialog
    fullScreen
    open
    onClose={onClose}
    PaperProps={{ sx: { bgcolor: 'background.default', backgroundImage: 'none', borderRadius: 0 } }}
  >
    <Box sx={{ flex: 'none', p: 1, bgcolor: 'background.paper', borderBottom: '1px solid', borderColor: 'divider' }}>
      <Button
        startIcon={<ArrowBack sx={{ '[dir=rtl] &': { transform: 'scaleX(-1)' } }} />}
        onClick={onClose}
        sx={{ minHeight: 44 }}
      >
        Go back
      </Button>
    </Box>
    <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
      <Stack gap={4} sx={{ maxWidth: 560, mx: 'auto', p: 2, pb: 5 }}>
        <Typography variant="h5" component="h1">
          {title}
        </Typography>
        {children}
        {parts.map(({ title: heading, Picture, lines }) => (
          <Stack key={heading} gap={1.25} component="section">
            <Typography variant="h6" component="h2">
              {heading}
            </Typography>
            {Picture && <Picture />}
            {lines.map((line) =>
              typeof line === 'string' ? (
                <Typography key={line} variant="body2" sx={{ lineHeight: 1.6 }}>
                  {line}
                </Typography>
              ) : (
                <Command key={line.command} command={line.command} />
              ),
            )}
          </Stack>
        ))}
      </Stack>
    </Box>
  </Dialog>
);

/** One paragraph on the page, with the whole story behind the question mark. */
export const HelpIntro = ({
  title,
  text,
  label,
  onHelp,
}: {
  title: string;
  text: string;
  label: string;
  onHelp: () => void;
}) => (
  <Box>
    <Stack direction="row" alignItems="center" justifyContent="space-between">
      <Typography variant="h6" component="h1">
        {title}
      </Typography>
      <IconButton onClick={onHelp} aria-label={label} color="primary" sx={{ width: 44, height: 44 }}>
        <HelpOutline />
      </IconButton>
    </Stack>
    <Typography variant="body2" color="text.secondary">
      {text}
    </Typography>
  </Box>
);
