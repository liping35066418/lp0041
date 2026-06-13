import app from './app.js';

const PORT = process.env.PORT || 8691;

const server = app.listen(PORT, () => {
  console.log(`[Server] Outdoor Rental Platform API ready on port ${PORT}`);
});

process.on('SIGTERM', () => {
  console.log('[Server] SIGTERM signal received');
  server.close(() => {
    console.log('[Server] Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('[Server] SIGINT signal received');
  server.close(() => {
    console.log('[Server] Server closed');
    process.exit(0);
  });
});

export default app;