export const modalStyle = {
  position: 'absolute' as 'absolute',
  // centred without a transform, which would push the dialog off the screen in Arabic
  inset: 0,
  margin: 'auto',
  height: 'fit-content',
  width: { xs: 'calc(100vw - 32px)', sm: 600 },
  maxHeight: 'calc(100vh - 32px)',
  maxWidth: 'calc(100vw - 32px)',
  overflowY: 'auto' as 'auto',
  boxSizing: 'border-box' as 'border-box',
  bgcolor: 'background.paper',
  boxShadow: 24,
  borderRadius: '28px',
  p: { xs: 2.5, sm: 4 },
};
