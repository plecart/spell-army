import { readFileSync } from "node:fs";
import {
	auditLog,
	calibrationSettings,
	excludedPlayers,
	importPasses,
	nextCombatForced,
	players,
	seasonState,
	spells,
} from "donnees";
import { freshDatabase } from "donnees/test/base-neuve";
import { sql } from "drizzle-orm";
import { expect, test } from "vitest";
import { removePlayer, writePage } from "../src/index.ts";
import { followers } from "./faux-fournisseur.ts";

// La requête de « Changer le compte lu » (docs/exploitation.md), lue dans la doc, sa seule source :
// le premier bloc `sql` de la section.
function switchAccountQuery(): string {
	const doc = readFileSync(
		new URL("../../../docs/exploitation.md", import.meta.url),
		"utf8",
	);
	const section = doc.slice(doc.indexOf("### Changer le compte lu"));
	const query = /```sql\n([\s\S]*?)```/.exec(section)?.[1];
	if (query === undefined) {
		throw new Error("aucun bloc sql dans « Changer le compte lu »");
	}
	return query;
}

test("changer le compte lu vide joueurs, exclus, journal des passes, forcés et l'audit qui nomme un joueur ; sorts, saison, réglages et le reste de l'audit restent", async () => {
	const db = await freshDatabase();
	await writePage(db, followers(5));
	await removePlayer(db, "1");
	const now = new Date();
	await db.insert(importPasses).values({
		kind: "full",
		trigger: "weekly",
		status: "interrupted",
		startedAt: now,
		finishedAt: now,
		cursor: "curseur-de-l-ancien-compte",
	});
	await db
		.insert(nextCombatForced)
		.values({ rank: 1, instagramId: "2", position: "first", reason: "témoin" });
	await db.insert(auditLog).values([
		{ tool: "chercher_joueur", input: {}, succeeded: true },
		{
			tool: "lancer_combat",
			input: {},
			succeeded: false,
			error: "forcé 2 absent",
		},
		{ tool: "lancer_combat", input: {}, succeeded: true },
		{ tool: "lister_sorts", input: {}, succeeded: true },
	]);
	const kept = async () => ({
		spells: await db.select().from(spells),
		season: await db.select().from(seasonState),
		settings: await db.select().from(calibrationSettings),
	});
	const before = await kept();

	const { rows } = await db.execute(sql.raw(switchAccountQuery()));

	expect(rows).toEqual([
		{ joueurs: "4", exclus: "1", passes: "1", forces: "1", audit: "2" },
	]);
	expect(
		await Promise.all(
			[players, excludedPlayers, importPasses, nextCombatForced].map((table) =>
				db.$count(table),
			),
		),
	).toEqual([0, 0, 0, 0]);
	expect(
		(
			await db
				.select({ tool: auditLog.tool })
				.from(auditLog)
				.orderBy(auditLog.id)
		).map(({ tool }) => tool),
	).toEqual(["lancer_combat", "lister_sorts"]);
	expect(await kept()).toEqual(before);
});
