import { readFileSync } from "node:fs";
import { describe, expect, test, vi } from "vitest";
import { migrateOnProductionOrPreprodDeploy } from "../scripts/migration-prod-et-preprod.ts";
import { runScript } from "./commande.ts";

// La commande `migration` du projet, que lisent les skills de la pipeline.
const MIGRATION_COMMAND = readFileSync(
	new URL("../../../.claude/pipeline.config.md", import.meta.url),
	"utf8",
).match(/^- migration +: `([^`]+)`/m)?.[1];

// La variable que le workflow de pré-prod passe au build de `vercel deploy` (`--build-env`).
const PREPROD_BUILD_ENV = readFileSync(
	new URL("../../../.github/workflows/preprod.yml", import.meta.url),
	"utf8",
).match(/vercel deploy .*--build-env ([A-Z_]+)=([^ )]+)/);

// Le script `build` d'`apps/web`.
const BUILD_SCRIPT = JSON.parse(
	readFileSync(new URL("../package.json", import.meta.url), "utf8"),
).scripts.build;

describe("migrations au déploiement", () => {
	test("le build migre après next build : un build en échec ne laisse aucune base migrée sous l'ancien déploiement", () => {
		expect(BUILD_SCRIPT).toBe(
			"next build && node scripts/migrer-prod-et-preprod.ts",
		);
	});

	test.each<[string, Record<string, string>]>([
		["un déploiement de production", { VERCEL_ENV: "production" }],
		[
			"le build de la pré-prod, Preview marquée par son workflow",
			{ VERCEL_ENV: "preview", SPELL_ARMY_PREPROD: "1" },
		],
	])("%s lance une fois la commande migration du projet", (_, env) => {
		const run = vi.fn<(command: string, args: string[]) => void>();
		expect(migrateOnProductionOrPreprodDeploy(env, run)).toBe(true);
		expect(run.mock.calls).toEqual([
			["pnpm", ["--filter", "donnees", "run", "migrate"]],
		]);
		expect(
			run.mock.calls.map(([command, args]) => [command, ...args].join(" ")),
		).toEqual([MIGRATION_COMMAND]);
	});

	test("le workflow de pré-prod passe à son build le marqueur qui le fait migrer", () => {
		const [, name = "", value = ""] = PREPROD_BUILD_ENV ?? [];
		expect(
			migrateOnProductionOrPreprodDeploy(
				{ VERCEL_ENV: "preview", [name]: value },
				vi.fn(),
			),
		).toBe(true);
	});

	test.each<[string, Record<string, string>]>([
		[
			"la prévisualisation d'une PR, sans le marqueur",
			{ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "fix/x" },
		],
		[
			"une prévisualisation de main sans le marqueur",
			{ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "main" },
		],
		[
			"vercel dev, même marqué",
			{ VERCEL_ENV: "development", SPELL_ARMY_PREPROD: "1" },
		],
		[
			"un build hors de Vercel, la CI comprise, même marqué",
			{ SPELL_ARMY_PREPROD: "1" },
		],
	])("%s ne migre rien", (_, env) => {
		const run = vi.fn();
		expect(migrateOnProductionOrPreprodDeploy(env, run)).toBe(false);
		expect(run).not.toHaveBeenCalled();
	});

	test("l'étape de migration du build, hors de Vercel, ne migre rien et le dit", async () => {
		expect(
			await runScript("migrer-prod-et-preprod.ts", [], {
				VERCEL_ENV: undefined,
			}),
		).toEqual({
			code: 0,
			stdout:
				"Migrations : aucune, hors d'un déploiement de la prod ou de la pré-prod.\n",
			stderr: "",
		});
	});
});
