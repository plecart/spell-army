/**
 * Applique les migrations au build d'un déploiement de la prod ou de la pré-prod, chacun à sa
 * propre base (ADR 0004, § Environnements). La prod se lit dans la variable système `VERCEL_ENV`
 * à `production` (doc Vercel « System environment variables ») ; la pré-prod, dans `VERCEL_ENV` à
 * `preview` et `SPELL_ARMY_PREPROD` à `1`, que seul le workflow de pré-prod passe à son build
 * (`--build-env` de `vercel deploy`, `.github/workflows/preprod.yml`). La prévisualisation d'une
 * PR lit la base de la pré-prod (les variables de Preview valent pour toutes les branches) sans
 * la migrer, faute du marqueur, qui n'est pas une variable des réglages Vercel. Le marqueur évite
 * une migration par mégarde ; ce n'est pas une frontière : le code d'une PR reçoit la base et le
 * jeton de la pré-prod. La frontière est la portée des variables Vercel et la protection des
 * forks de Vercel. La CI
 * et un build local n'ont pas `VERCEL_ENV`. `run` lance la commande `migration` du projet ; rend
 * vrai si elle a été lancée.
 */
export function migrateOnProductionOrPreprodDeploy(
	env: { VERCEL_ENV?: string; SPELL_ARMY_PREPROD?: string },
	run: (command: string, args: string[]) => void,
): boolean {
	const preprod =
		env.VERCEL_ENV === "preview" && env.SPELL_ARMY_PREPROD === "1";
	if (env.VERCEL_ENV !== "production" && !preprod) {
		return false;
	}
	run("pnpm", ["--filter", "donnees", "run", "migrate"]);
	return true;
}
