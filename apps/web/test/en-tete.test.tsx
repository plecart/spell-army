import { describe, expect, test } from "vitest";
import { headerStartOf } from "../app/header-start.tsx";
import { elementsOf, linksOf, render, textOf } from "./balisage.ts";

// Le début de l'en-tête de la page `pathname`, rendu comme au serveur.
const renderStart = (pathname: string) => render(headerStartOf(pathname));

describe("en-tête selon la page", () => {
	test.each([
		["l'annuaire", "/"],
		["une fiche posée sur l'annuaire", "/recrues/17841400000000001"],
	])(
		"%s : le logo, qui mène à l'accueil, puis la banderole « SAISON 1 »",
		(_, pathname) => {
			const html = renderStart(pathname);
			expect(textOf(html)).toBe("SPELL ARMY SAISON 1");
			expect(linksOf(html)).toEqual([{ href: "/", text: "SPELL ARMY" }]);
			expect(elementsOf(html, "p", "banderole").map(textOf)).toEqual([
				"SAISON 1",
			]);
		},
	);

	test("« Informations » : le lien « ← Accueil » vers l'accueil, à la place du logo, sans banderole", () => {
		const html = renderStart("/informations");
		expect(textOf(html)).toBe("← Accueil");
		expect(linksOf(html)).toEqual([{ href: "/", text: "← Accueil" }]);
	});

	test.each([
		"/autre",
		"/recrues",
		"/recrues/17841400000000001/autre",
		"/informations/autre",
	])("%s : le logo seul", (pathname) => {
		const html = renderStart(pathname);
		expect(textOf(html)).toBe("SPELL ARMY");
		expect(linksOf(html)).toEqual([{ href: "/", text: "SPELL ARMY" }]);
	});
});
