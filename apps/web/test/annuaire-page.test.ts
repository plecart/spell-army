import { excludedPlayers } from "donnees";
import { createMigratedDatabase } from "donnees/test/base-de-test";
import { writePage } from "joueurs";
import { idsOf } from "personnages/test/identifiants";
import { describe, expect, inject, onTestFinished, test, vi } from "vitest";
import { elementsOf, linksOf, render, textOf } from "./balisage.ts";

// L'annuaire se rend ici hors du routeur de Next.js, où le `useRouter()` des choix de la feuille
// lèverait ; le rendu au serveur n'appelle pas le routeur qu'il reçoit.
vi.mock(import("next/navigation"), async (importOriginal) => ({
	...(await importOriginal()),
	useRouter: () => ({}) as never,
}));

/** La page de l'annuaire et le client qu'elle ouvre, évalués à neuf sur une base migrée neuve. */
async function importPage() {
	vi.stubEnv(
		"DATABASE_URL",
		await createMigratedDatabase(inject("testDatabaseUrl")),
	);
	vi.resetModules();
	const [{ default: Home }, { database }] = await Promise.all([
		import("../app/page.tsx"),
		import("../app/environment.ts"),
	]);
	onTestFinished(() => database().$client.end());
	return { Home, db: database() };
}

describe("page de l'annuaire", () => {
	test("elle lit la recherche et les classes du filtre de l'adresse, et ne rend que les recrues visibles qui les portent", async () => {
		const { Home, db } = await importPage();
		const [kept = "", removed = "", other = ""] = idsOf("golem", 3);
		const [wizard = ""] = idsOf("wizard", 1);
		const [fairy = ""] = idsOf("fairy", 1);
		await writePage(db, [
			{ id: kept, username: "arm_golem" },
			{ id: removed, username: "arm_retire" },
			{ id: other, username: "autre_golem" },
			{ id: wizard, username: "arm_mage" },
			{ id: fairy, username: "arm_fee" },
		]);
		await db.insert(excludedPlayers).values({ instagramId: removed });
		const html = render(
			await Home({
				params: Promise.resolve({}),
				searchParams: Promise.resolve({
					q: "ARM",
					classe: ["golem", "magicien"],
				}),
			}),
		);
		// L'ordre des cartes n'est pas le sujet : elles se comparent triées.
		expect(elementsOf(html, "li", "card").map(textOf).sort()).toEqual([
			"@arm_golem Golem",
			"@arm_mage Magicien",
		]);
		expect(elementsOf(html, "p", "counter").map(textOf)).toEqual([
			"2 recrues · 2 classes",
		]);
		const [sheet = ""] = elementsOf(html, "dialog", "sheet");
		expect(linksOf(sheet).slice(0, 3)).toEqual([
			{ href: "/?q=ARM", text: "Toutes les classes 3" },
			{ href: "/?q=ARM&classe=golem", text: "Magicien 1" },
			{ href: "/?q=ARM&classe=magicien", text: "Golem 1" },
		]);
	});
});
