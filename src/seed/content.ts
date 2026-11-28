import type { BadgeKey } from "@/lib/shame/types";

type Locale = "en" | "sr-Latn";

/** Editorial copy for the globals. The roasts target gameplay only, never the person. */
export const globals: Record<
  Locale,
  {
    site: Record<string, unknown>;
    home: Record<string, unknown>;
    wall: Record<string, unknown>;
  }
> = {
  en: {
    site: {
      siteName: "Wall of Shame",
      tagline: "Your worst CS2 matches, framed and hung on the wall.",
      footerNote:
        "All roasts are about gameplay only, never about the person. Everyone has bad matches. Want to be removed? Ask an editor to unpublish your case.",
    },
    home: {
      heading: "Your worst CS2 matches. On display.",
      intro:
        "We pull the recent matches of our friends, score every one with the Shame Score and hang the worst ones on the wall as evidence.",
      ctaLabel: "Enter the wall",
      stepsHeading: "How it works",
      steps: [
        {
          title: "Open a case",
          text: "An editor adds a player with the Steam, Leetify and FACEIT profiles.",
        },
        {
          title: "Collect evidence",
          text: "We fetch the latest matches and rate how embarrassing each one was.",
        },
        {
          title: "The verdict",
          text: "From a few exhibits we rule: innocent, probation, wall material or hall of shame.",
        },
        {
          title: "Hang it on the wall",
          text: "The worst matches become exhibits in a public case file.",
        },
      ],
    },
    wall: {
      heading: "The Wall of Shame",
      intro: "Every player here earned a place. The worst offenders hang at the top.",
      emptyState: "The wall is clean. Nobody has earned a spot yet.",
      acquittedHeading: "Acquitted",
      acquittedIntro: "No exhibits against them. Suspiciously good, or just not analysed yet.",
      privateHeading: "This profile is private",
      privateText:
        "A provider says this profile is private, so the evidence is missing. Open the profile to public and the case can continue.",
      noExhibitsText: "No exhibits. The prosecution has nothing, for now.",
      verdicts: {
        innocent: {
          name: "Innocent",
          description: "Nothing shameful in the analysed matches. The court is disappointed.",
        },
        probation: {
          name: "Probation",
          description: "A few bad matches on record. One more and the wall is waiting.",
        },
        "wall-material": {
          name: "Wall material",
          description: "Enough evidence to hang this player on the wall.",
        },
        "hall-of-shame": {
          name: "Hall of shame",
          description: "A legend. The worst matches are consistently terrible.",
        },
      },
    },
  },
  "sr-Latn": {
    site: {
      siteName: "Zid sramote",
      tagline: "Tvoji najgori CS2 mečevi, uramljeni i okačeni na zid.",
      footerNote:
        "Svi roastovi se odnose samo na igru, nikad na osobu. Svako ima loše mečeve. Hoćeš da te uklonimo? Zamoli urednika da ukloni tvoj dosije.",
    },
    home: {
      heading: "Tvoji najgori CS2 mečevi. Izloženi.",
      intro:
        "Povlačimo poslednje mečeve naših drugara, svaki ocenimo Skorom sramote i najgore kačimo na zid kao dokaze.",
      ctaLabel: "Uđi na zid",
      stepsHeading: "Kako radi",
      steps: [
        {
          title: "Otvori dosije",
          text: "Urednik doda igrača sa Steam, Leetify i FACEIT profilima.",
        },
        {
          title: "Skupi dokaze",
          text: "Povučemo poslednje mečeve i ocenimo koliko je svaki bio sramotan.",
        },
        {
          title: "Presuda",
          text: "Na osnovu dokaza izričemo presudu: nevin, uslovna, materijal za zid ili kuća slavnih sramote.",
        },
        { title: "Na zid s njim", text: "Najgori mečevi postaju dokazi u javnom dosijeu." },
      ],
    },
    wall: {
      heading: "Zid sramote",
      intro: "Svako ko je ovde zaslužio je mesto. Najveći prestupnici vise na vrhu.",
      emptyState: "Zid je čist. Niko još nije zaslužio mesto.",
      acquittedHeading: "Oslobođeni",
      acquittedIntro: "Nema dokaza protiv njih. Sumnjivo dobri, ili još nisu analizirani.",
      privateHeading: "Ovaj profil je privatan",
      privateText:
        "Provider javlja da je profil privatan, pa dokaza nema. Otvori profil za javnost i slučaj može da se nastavi.",
      noExhibitsText: "Nema dokaza. Tužilaštvo za sada nema ništa.",
      verdicts: {
        innocent: {
          name: "Nevin",
          description: "Ništa sramotno u analiziranim mečevima. Sud je razočaran.",
        },
        probation: {
          name: "Uslovna kazna",
          description: "Nekoliko loših mečeva u dosijeu. Još jedan i zid ga čeka.",
        },
        "wall-material": {
          name: "Materijal za zid",
          description: "Dovoljno dokaza da ovaj igrač završi na zidu.",
        },
        "hall-of-shame": {
          name: "Kuća slavnih sramote",
          description: "Legenda. Najgori mečevi su dosledno užasni.",
        },
      },
    },
  },
};

export const badges: Record<
  BadgeKey,
  { emoji: string; en: [string, string, string]; "sr-Latn": [string, string, string] }
> = {
  tourist: {
    emoji: "🧳",
    en: [
      "The Tourist",
      "ADR under 35 in three or more matches.",
      "Came for the sightseeing. The enemies were just in the way.",
    ],
    "sr-Latn": [
      "Turista",
      "ADR ispod 35 u tri ili više mečeva.",
      "Došao je da razgleda mapu. Neprijatelji su bili usput.",
    ],
  },
  "friendly-fire-enjoyer": {
    emoji: "🔥",
    en: [
      "Friendly Fire Enjoyer",
      "Heavy team damage in several matches.",
      "Equal opportunity damage dealer. Teammates included.",
    ],
    "sr-Latn": [
      "Ljubitelj friendly fire-a",
      "Veliki damage po svojima u više mečeva.",
      "Deli damage ravnopravno. Saigrači su uključeni.",
    ],
  },
  "flash-grenade-terrorist": {
    emoji: "💥",
    en: [
      "Flash Grenade Terrorist",
      "More teammates flashed than enemies.",
      "The flashbang has one job, and it was not this one.",
    ],
    "sr-Latn": [
      "Teroristi sa flešom",
      "Zaslepio više saigrača nego protivnika.",
      "Fleš ima jedan zadatak, i nije bio ovaj.",
    ],
  },
  anchor: {
    emoji: "⚓",
    en: [
      "The Anchor",
      "Last in the team in most lost games.",
      "Holding the team down, one round at a time.",
    ],
    "sr-Latn": [
      "Sidro",
      "Poslednji u timu u većini izgubljenih mečeva.",
      "Drži tim na dnu, rundu po rundu.",
    ],
  },
  "choke-artist": {
    emoji: "🎭",
    en: [
      "Choke Artist",
      "Threw a halftime lead at least twice.",
      "Leading at halftime is just a suggestion.",
    ],
    "sr-Latn": [
      "Umetnik gušenja",
      "Najmanje dva puta prosuo prednost sa poluvremena.",
      "Prednost na poluvremenu je samo predlog.",
    ],
  },
  "elo-philanthropist": {
    emoji: "💸",
    en: [
      "Elo Philanthropist",
      "A lot of net ELO donated to the other team.",
      "Generous with points. Opponents say thanks.",
    ],
    "sr-Latn": [
      "Filantrop ELO-a",
      "Mnogo ELO poena poklonjeno protivnicima.",
      "Velikodušan sa poenima. Protivnici zahvaljuju.",
    ],
  },
  "bot-impersonator": {
    emoji: "🤖",
    en: [
      "Bot Impersonator",
      "Low K/D with a very low headshot rate.",
      "Aim assist is unplugged. The bots are offended.",
    ],
    "sr-Latn": [
      "Imitator bota",
      "Nizak K/D uz veoma mali procenat hedšotova.",
      "Aim je isključen. Botovi su uvređeni.",
    ],
  },
  "clean-record": {
    emoji: "😇",
    en: [
      "Clean Record",
      "No exhibits in the analysed matches.",
      "Suspiciously innocent. We are watching.",
    ],
    "sr-Latn": [
      "Čist dosije",
      "Nijedan dokaz u analiziranim mečevima.",
      "Sumnjivo nevin. Pratimo vas.",
    ],
  },
};

export const quips: { trigger: string; en: string; "sr-Latn": string }[] = [
  {
    trigger: "verdict:innocent",
    en: "The court finds nothing. Suspicious.",
    "sr-Latn": "Sud ne nalazi ništa. Sumnjivo.",
  },
  {
    trigger: "verdict:probation",
    en: "One more like this and it is the wall.",
    "sr-Latn": "Još jedan ovakav i ide se na zid.",
  },
  {
    trigger: "verdict:wall-material",
    en: "The nail is already in the wall.",
    "sr-Latn": "Ekser je već u zidu.",
  },
  {
    trigger: "verdict:hall-of-shame",
    en: "They do not play matches, they produce evidence.",
    "sr-Latn": "Ne igra mečeve, proizvodi dokaze.",
  },
  {
    trigger: "exhibit:low-impact",
    en: "Present on the server. That is all we can confirm.",
    "sr-Latn": "Prisutan na serveru. To je sve što možemo da potvrdimo.",
  },
  {
    trigger: "exhibit:negative-kd",
    en: "More deaths than the scoreboard has room for.",
    "sr-Latn": "Više smrti nego što tabela ima mesta.",
  },
  {
    trigger: "exhibit:last-in-team",
    en: "Last in the team, first in our hearts.",
    "sr-Latn": "Poslednji u timu, prvi u našim srcima.",
  },
  {
    trigger: "exhibit:friendly-fire",
    en: "The enemy never stood a chance. Neither did the team.",
    "sr-Latn": "Neprijatelj nije imao šanse. Ni tim.",
  },
  {
    trigger: "exhibit:flash-traitor",
    en: "Flashed the team. The enemy was thankful.",
    "sr-Latn": "Zaslepio tim. Neprijatelj je zahvalan.",
  },
  {
    trigger: "exhibit:throw",
    en: "Halftime lead? Never heard of it.",
    "sr-Latn": "Prednost na poluvremenu? Nikad čuo.",
  },
];

/** The charge sheet as a Lexical document, one paragraph. */
export function paragraph(text: string) {
  return {
    root: {
      type: "root",
      version: 1,
      direction: null,
      format: "",
      indent: 0,
      children: [
        {
          type: "paragraph",
          version: 1,
          direction: null,
          format: "",
          indent: 0,
          textFormat: 0,
          children: [
            { type: "text", version: 1, text, detail: 0, format: 0, mode: "normal", style: "" },
          ],
        },
      ],
    },
  };
}

/**
 * The only seeded player. Match data is never invented: it is fetched from the real providers by the sync.
 */
export const player = {
  nickname: "turčin",
  steamId64: "76561198991276620",
  faceitNickname: "ZareGoci",
  bio: {
    en: "Charged with questionable positioning and creative use of utility. The data decides, not us.",
    "sr-Latn":
      "Optužen za sumnjiv pozicioniranje i kreativno korišćenje utility-ja. Odlučuju podaci, ne mi.",
  },
};
