// Extends app.json. `google-services.json` is gitignored, so EAS Build cannot
// see it in the uploaded archive — it comes from the EAS file env var
// GOOGLE_SERVICES_JSON instead (`eas env:create --type file`). Locally it falls
// back to the file in the repo root.
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
  },
});
