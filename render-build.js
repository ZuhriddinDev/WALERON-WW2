 // The existing multiplayer service runs npm ci --omit=dev as its entire build.
if (process.env.RENDER_SERVICE_ID === 'srv-dcf1sfdg1s2s7395505g' ||
    (process.env.RENDER && process.env.NODE_ENV === 'production')) {
  const {build} = await import('vite');
  await build();
}
