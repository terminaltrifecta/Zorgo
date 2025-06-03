// apps/zorgo_app/shims/PermissionsAndroid.web.js
export default {
  check: async () => true, // Always return true for permission checks on web
  request: async () => "granted", // Simulate granted permissions
  PERMISSIONS: {}, // Empty object for permission constants
  RESULTS: {}, // Empty object for result constants
};
