export const env=process.env;
export function required(name){const v=env[name];if(!v)throw Error('Missing environment variable: '+name);return v}
if(env.SYNTHETIC_ONLY!=='true')throw Error('This controlled foundation supports synthetic staging data only. Real-user operation has not been approved.');
export const issuer=required('OIDC_ISSUER'),audience=required('OIDC_AUDIENCE'),jwksUri=new URL(required('OIDC_JWKS_URI'));
if(jwksUri.protocol!=='https:'||new URL(issuer).protocol!=='https:')throw Error('OIDC issuer and JWKS must use HTTPS');
export const max=Number(env.DB_POOL_MAX||10);if(!Number.isInteger(max)||max<1||max>50)throw Error('DB_POOL_MAX must be 1–50');

export const maxWaiting=Number(env.DB_MAX_WAITERS||64);
if(!Number.isInteger(maxWaiting)||maxWaiting<1||maxWaiting>512)throw Error('DB_MAX_WAITERS must be 1–512');
export const vectorRetrieval=env.VECTOR_RETRIEVAL==='true';
if(env.VECTOR_RETRIEVAL!==undefined&&!['true','false'].includes(env.VECTOR_RETRIEVAL))throw Error('VECTOR_RETRIEVAL must be true or false');
