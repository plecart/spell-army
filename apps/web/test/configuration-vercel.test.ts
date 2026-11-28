import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

// Le `vercel.json` de l'application, que Vercel lit dans la Root Directory du projet.
const VERCEL_JSON = JSON.parse(
	readFileSync(new URL("../vercel.json", import.meta.url), "utf8"),
);

test("Vercel Schedules appelle /api/tic chaque heure à l'heure de Paris, en POST, sa méthode par défaut et la seule de la route", () => {
	expect(VERCEL_JSON.schedules).toEqual({
		tic: { schedule: "0 * * * *", timezone: "Europe/Paris", path: "/api/tic" },
	});
});

test("vercel.json coupe les déploiements Git de main, la branche de production, et d'elle seule", () => {
	expect(VERCEL_JSON.git).toEqual({ deploymentEnabled: { main: false } });
});
