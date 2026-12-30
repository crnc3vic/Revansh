/**
 * A small word filter for text that appears on the TV. It keeps a family evening friendly. It is not made to
 * stop somebody who tries hard: the host can remove a player for that.
 *
 * It compares whole words, so that place names, birds and mushrooms pass.
 */
const RUDE = new Set(
  // English
  (
    "anal anus arse arsehole arseholes ass asses asshole assholes bastard bastards bitch bitches bitching blowjob boner " +
    "boob boobs bollocks bullshit bullshitting clit cock cocks cocksucker cum cumming cunt cunts dick dicks dickhead dickheads dildo " +
    "dildos dyke fag fags faggot fck fuk handjob hitler horny horseshit jizz kike masturbate milf nazi nazis nigga niggas " +
    "orgasm orgy paki penis penises piss pissed pissing porn porno prick pricks pussy pussies rape raped rapist retard retarded " +
    "retards rimjob semen shit shite shits shithead shitter shitty shitting slut sluts slutty spastic spic titties tits titty tranny " +
    "turd twat twats vagina vaginas vibrator wank wanker wankers wanking whore whores " +
    // German
    "arsch arschloch bumsen fick ficken fickt fotze gefickt hure huren hurensohn kacke kanake missgeburt muschi neger " +
    "nutte nutten pimmel scheisse scheiss schlampe schlampen schwanzlutscher schwuchtel spast titten wichsen wichser " +
    // Croatian
    "drkati drkadzija drkadzije drkadzijo drolja drolje govno govna govnom govnar guzica guzicu jebac jebacu jebem jebati jebi " +
    "jebiga jeben jebena jebeni jebeno jebo jebote kurac kurca kurcem kurcu kurcina kurcine kurva kurve kurvo kurvu kurvin " +
    "kurvini najebati odjebi peder pederi pederu pedera pederko pickin picka picke picko pickica picku " +
    "pizda pizde pizdo pizdu pizdarija serem seronja seronje seronjo sisa sise sisurina sranja sranje srati " +
    "supak supci supku supcina usrati zajebancija zajebati zajeb " +
    // Czech
    "buzerant buzeranti buzna buzny curak curaci curaka curaku hajzl hajzle hajzlu hovno hovna hovnem chcanky chcat " +
    "chcije jebat kunda kundo kundu kundy mrdat mrdej mrdka mrdky nasrany nasrat negr negri picovina picoviny picus " +
    "posrany prdel prdele prdeli srac sracka sracky srat sukat vyjebany vymrdat vysrat zajebany zasrany zmrd zmrde " +
    "zmrdi zmrdu"
  ).split(" "),
);

/** Rude wherever they appear, because no harmless word contains them. */
const ANYWHERE = ["fuck", "nigger", "faggot", "hurensohn", "arschloch", "wichser"];

/** Harmless names that hold a listed word. */
const FINE =
  /\b(moby dick|cock robin|weather cock|dick (tracy|turpin|whittington)|ass and cart|(dick )?van dyke|pussy (willow|cat)s?)\b/g;

const LOOKALIKE: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  $: "s",
  "@": "a",
  "!": "i",
  "|": "i",
};

/** Small letters without accents. "ß" becomes "ss", and "đ" becomes "d". */
const fold = (text: string) =>
  text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replaceAll("ß", "ss").replaceAll("đ", "d");

export function isRude(text: string): boolean {
  const plain = fold(text)
    // A look-alike counts as a letter only before another letter or look-alike, so "ship!" stays "ship".
    .replace(/[013457$@!|](?=[\p{L}\d$@!|])|(?<=\p{L})[013457$@]/gu, (c) => LOOKALIKE[c] as string)
    .replace(/(?<=\p{L})[*.\-_'](?=\p{L})/gu, (c) => (c === "-" ? " " : ""))
    .replace(/[^\p{L}\d]+/gu, " ")
    .trim()
    // Letters set apart: "s h i t".
    .replace(/\b\p{L}(?: \p{L}\b)+/gu, (run) => run.replaceAll(" ", ""))
    .replace(FINE, " ");
  return plain.split(" ").some((word) => {
    // Stretched words: "shiiiit". Double letters stay, because "ass" is not "as".
    const forms = [word, word.replace(/(.)\1{2,}/g, "$1$1"), word.replace(/(.)\1{2,}/g, "$1")];
    return forms.some((w) => RUDE.has(w) || ANYWHERE.some((part) => w.includes(part)));
  });
}
