export const env=process.env;
export function required(name){const v=env[name];if(!v)throw Error('Missing environment variable: '+name);return v}
if(env.SYNTHETIC_ONLY!=='true')throw Error('This controlled foundation supports synthetic staging data only. Real-user operation has not been approved.');
export const issuer=required('OIDC_ISSUER'),audience=required('OIDC_AUDIENCE'),jwksUri=new URL(required('OIDC_JWKS_URI'));
if(jwksUri.protocol!=='https:'||new URL(issuer).protocol!=='https:')throw Error('OIDC issuer and JWKS must use HTTPS');
export const max=Number(env.DB_POOL_MAX||10);if(!Number.isInteger(max)||max<1||max>50)throw Error('DB_POOL_MAX must be 1–50');
