/** Loaded before every test. A test that forgets to use a stand-in stops here, instead of using the live site's daily limits or spending credit. */
globalThis.fetch = async () => {
  throw new Error("Tests must not use the internet. Use a stand-in for fetch.");
};
for (const name of ["KV_REST_API_URL", "KV_REST_API_TOKEN", "SARVAM_API_KEY"]) delete process.env[name];
