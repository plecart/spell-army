import type { ReactElement } from "react";
import { describe, expect, test, vi } from "vitest";
import { Directory } from "../app/annuaire/directory.tsx";
import { SiteFrame } from "../app/frame.tsx";
import Informations from "../app/informations/page.tsx";
import { siteSettings } from "../app/site.ts";
import {
	elementsOf,
	linksOf,
	outboundLinksOf,
	render,
	textOf,
} from "./balisage.ts";
import { emptyPage, NO_QUERY } from "./annuaire.ts";

// L'annuaire se rend ici hors du routeur de Next.js, où le `useRouter()` des choix de la feuille
// lèverait ; le rendu au serveur n'appelle pas le routeur qu'il reçoit.
vi.mock(import("next/navigation"), async (importOriginal) => ({
	...(await importOriginal()),
	useRouter: () => ({}) as never,
}));

describe("variables du site", () => {
	test.each<[string | undefined, boolean]>([
		[undefined, false],
		["", false],
		["   ", false],
		["1", true],
		["oui", true],
	])("BETA_BANNER=%j : bandeau %s", (value, shown) => {
		vi.stubEnv("BETA_BANNER", value);
		expect(siteSettings().betaBanner).toBe(shown);
	});

	test.each<[string | undefined, string | undefined]>([
		[undefined, undefined],
		["", undefined],
		["spell_army", "spell_army"],
		["spell_army.fr", "spell_army.fr"],
		["a".repeat(30), "a".repeat(30)],
		["a".repeat(31), undefined],
		["@spell_army", undefined],
		["spell army", undefined],
		["https://www.instagram.com/spell_army/", undefined],
	])("INSTAGRAM_ACCOUNT_HANDLE=%j : compte %j", (value, handle) => {
		vi.stubEnv("INSTAGRAM_ACCOUNT_HANDLE", value);
		expect(siteSettings().instagramHandle).toBe(handle);
	});
});

// La page `page` dans le cadre du site, tels que les rend l'environnement du moment.
const renderFramed = (page: ReactElement): string =>
	render(<SiteFrame settings={siteSettings()}>{page}</SiteFrame>);

// Le cadre du site autour de l'annuaire vide.
const renderSite = (): string =>
	renderFramed(
		<Directory
			query={NO_QUERY}
			result={emptyPage()}
			instagramHandle={siteSettings().instagramHandle}
		/>,
	);

describe("l'en-tête du site", () => {
	test.each<[string, () => string]>([
		["l'annuaire", renderSite],
		["« Informations »", () => renderFramed(<Informations />)],
		["toute autre page", () => renderFramed(<main />)],
	])(
		"%s : le logo, qui mène à l'accueil, puis la banderole « SAISON 1 »",
		(_, renderPage) => {
			const [header = ""] = elementsOf(renderPage(), "header", "site-header");
			expect(textOf(header)).toBe("SPELL ARMY SAISON 1");
			expect(linksOf(header)).toEqual([{ href: "/", text: "SPELL ARMY" }]);
			expect(elementsOf(header, "p", "banderole").map(textOf)).toEqual([
				"SAISON 1",
			]);
		},
	);
});

describe("ce que les variables affichent", () => {
	// Le titre de la page.
	const titleOf = (html: string) =>
		textOf(html.match(/<h1[\s\S]*?<\/h1>/)?.[0] ?? "");

	test("sans variable : ni bandeau ni lien vers le compte, le titre est « L'armée », le pied mène à « Informations »", () => {
		vi.stubEnv("BETA_BANNER", undefined);
		vi.stubEnv("INSTAGRAM_ACCOUNT_HANDLE", undefined);
		const html = renderSite();
		expect(textOf(html)).not.toContain("BÊTA");
		expect(titleOf(html)).toBe("L'armée");
		expect(outboundLinksOf(html)).toEqual([]);
		expect(linksOf(html)).toContainEqual({
			href: "/informations",
			text: "Informations",
		});
	});

	test("avec les deux : le bandeau en tête, le titre « L'armée de @compte » et l'icône Instagram du pied mènent au compte", () => {
		vi.stubEnv("BETA_BANNER", "1");
		vi.stubEnv("INSTAGRAM_ACCOUNT_HANDLE", "spell_army");
		const html = renderSite();
		expect(textOf(html)).toMatch(/^BÊTA — version de test SPELL ARMY /);
		expect(titleOf(html)).toBe("L'armée de @spell_army");
		expect(outboundLinksOf(html)).toEqual([
			{ href: "https://www.instagram.com/spell_army/", text: "@spell_army" },
			{ href: "https://www.instagram.com/spell_army/", text: "" },
		]);
	});

	test("avec le compte : le pied montre « Informations » en texte et le compte en icône, nommée « Spell Army sur Instagram »", () => {
		vi.stubEnv("INSTAGRAM_ACCOUNT_HANDLE", "spell_army");
		const footer = elementsOf(renderSite(), "footer", "site-footer")[0];
		expect(textOf(footer ?? "")).toBe("Informations");
		const icon = footer?.match(
			/<a [^>]*href="https:\/\/www\.instagram\.com\/spell_army\/"[^>]*>[\s\S]*?<\/a>/,
		)?.[0];
		expect(icon).toMatch(/^<a [^>]*aria-label="Spell Army sur Instagram"/);
		expect(icon).toMatch(/<svg [^>]*aria-hidden="true"/);
	});
});
