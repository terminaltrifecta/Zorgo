import { importJWK, type JWK, type KeyLike } from "jose";

type Keys = { privateKey: KeyLike; publicKey: KeyLike; publicJwk: JWK; kid: string };
let _keys: Keys | null = null;

export async function getKeys(): Promise<Keys> {
	if (_keys) return _keys;
	const jwk: JWK = JSON.parse(process.env.GATEWAY_PRIVATE_JWK!);
	const kid = jwk.kid ?? "zorgo-gateway-1";
	const { d: _, ...publicJwk } = jwk;
	const [privateKey, publicKey] = await Promise.all([
		importJWK(jwk, "ES256") as Promise<KeyLike>,
		importJWK(publicJwk, "ES256") as Promise<KeyLike>,
	]);
	_keys = { privateKey, publicKey, publicJwk: { ...publicJwk, kid }, kid };
	return _keys;
}
