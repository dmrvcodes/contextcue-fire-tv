import endpoint from './backendEndpoint.json';

// Generated from the deployed CloudFormation stack by `npm run config:backend`;
// redeploying to another account or region only means re-running that script.
export const CONTEXT_API_URL = endpoint.contextApiUrl;
