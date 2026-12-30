/**
 * The campaigns on the Work page, in order. This is the only place to edit them: add, remove or move a block and the
 * page (the strip, the counter, the pop-up) follows.
 *
 *   title    big, under the photo             line   small, under the title ('' = none)
 *   tags     the little pills ([] = none)     blurb  the sentence on the left while this one is in front
 *   cover    the photo on the wall            focus  which part of it to keep, across and down ('50% 50%' = the middle)
 *   name     the title of the pop-up          text   the credits in the pop-up ('' = none)
 *   photos   the other photos in the pop-up
 */
export const CAMPAIGNS = [
  {
    title: "Sameer x Mazen", line: "",
    tags: [],
    blurb: "Sameer x Mazen.",
    cover: "assets/images/gigs/sameer-mazen-1.webp", focus: '50% 50%',
    name: "Sameer x Mazen",
    photos: ["assets/images/gigs/sameer-mazen-2.webp", "assets/images/gigs/sameer-mazen-3.webp", "assets/images/gigs/sameer-mazen-4.webp"],
    text: "",
  },
  {
    title: "TFP", line: "Everyone is accepted",
    tags: [],
    blurb: "TFP: Everyone is accepted.",
    cover: "assets/images/gigs/tfp-1.webp", focus: '50% 50%',
    name: "TFP: Everyone is accepted",
    photos: ["assets/images/gigs/tfp-2.webp", "assets/images/gigs/tfp-3.webp", "assets/images/gigs/tfp-4.webp"],
    text: "",
  },
  {
    title: "Nephorie", line: "",
    tags: [],
    blurb: "Nephorie.",
    cover: "assets/images/gigs/nephorie-1.webp", focus: '50% 50%',
    name: "Nephorie",
    photos: ["assets/images/gigs/nephorie-2.webp", "assets/images/gigs/nephorie-3.webp", "assets/images/gigs/nephorie-4.webp"],
    text: "",
  },
  {
    title: "Hermanos", line: "Launch campaign",
    tags: ["creative production", "art direction", "photography", "styling", "video"],
    blurb: "The launching campaign for Hermanos.",
    cover: "assets/images/6.webp", focus: '50% 50%',
    name: "Hermanos",
    photos: ["assets/images/5.webp", "assets/images/7.webp", "assets/images/8.webp"],
    text: "Launching campaign for @hermanos.ent\n\nCreative Producer @youssefhesham_7\nArt director & Photographer @ysnraws\nRetoucher & Editor\nStylist @amrhesham\nAssistant Stylist Omar ayman\nVideographer & Editor @khaledvli\nAssistant Video @dozz\nModels FAROUK, PIERRE, EYAD",
  },
  {
    title: "Streetwear", line: "",
    tags: [],
    blurb: "Streetwear.",
    cover: "assets/images/gigs/streetwear-1.webp", focus: '44% 50%',
    name: "Streetwear",
    photos: ["assets/images/gigs/streetwear-2.webp", "assets/images/gigs/streetwear-3.webp", "assets/images/gigs/streetwear-4.webp"],
    text: "",
  },
  {
    title: "Y studios", line: "Summer 26",
    tags: [],
    blurb: "Y studios, Summer 26.",
    cover: "assets/images/gigs/y-studios-summer-26-1.webp", focus: '50% 50%',
    name: "Y studios Summer 26",
    photos: ["assets/images/gigs/y-studios-summer-26-2.webp", "assets/images/gigs/y-studios-summer-26-3.webp", "assets/images/gigs/y-studios-summer-26-4.webp"],
    text: "",
  },
  {
    title: "Waldorf Astoria Cairo", line: "Christmas campaign",
    tags: ["film", "production", "art direction", "styling", "hair & makeup"],
    blurb: "The Christmas campaign for Waldorf Astoria Cairo.",
    cover: "assets/images/14.webp", focus: '50% 50%',
    name: "Waldorf Astoria Cairo Christmas",
    photos: ["assets/images/13.webp", "assets/images/15.webp", "assets/images/16.webp"],
    text: "Christmas campaign for @waldorfastoriacairo\n\nFilmmaker @khaledvli\nProducer @youssefhesham_7\nCreative & Art Director @byfarahelkadi\nAD @moe.dorgham\nAssistant Art Director @sarahmohy\nAssistant art director @colournia\nStylist @mostafawaheed\nHairstylist @elwarshastyle\nMua @aselelkomy\nGaffer @ahmed_gomaa_gaffer\nModels @paula_saba @kenzieekhmahmoud @alfred._.alex @georgeazmyy @marwantaelab @magabrielasl",
  },
  {
    title: "Magrabi & DoctorM", line: "Eyewear campaign",
    tags: ["production", "video", "photography", "styling", "makeup"],
    blurb: "Our latest for Magrabi and DoctorM eyewear.",
    cover: "assets/images/1.webp", focus: '50% 50%',
    name: "Magrabi & DoctorM",
    photos: ["assets/images/2.webp", "assets/images/3.webp"],
    text: "Latest for @magrabi & @doctorm.eyewear\n\nProduction @cityboystudio\nProducer @youssefhesham_7\nAssistant producer @kareemsafwatt\nVideographer @alyabolaban\nPhotography @ysnraws\nAssistant @_aliamr_\nStylist @mahmoudsaad_\nMUA @sagdahelshamy\nModels @tfpmodels_\n@shimaasaied__ @kenzieelshahawy\n@cairofreakk @amrhesham_10 @omgfizaa\n@gabi.opr111",
  },
  {
    title: "Sirocco Wear", line: "Campaign",
    tags: ["production", "film", "photography"],
    blurb: "Our latest for Sirocco Wear.",
    cover: "assets/images/9.webp", focus: '50% 50%',
    name: "Sirocco Wear",
    photos: ["assets/images/10.webp", "assets/images/11.webp", "assets/images/12.webp"],
    text: "Our latest for @siroccowear\n\nProduction @cityboystudio\nFilmmaker @khaledvli\nPhotographer @ysnraws\nProducer @youssefhesham_7\nModels @omgfizaa @kulthouumm\n@mariamaladdin_",
  },
  {
    title: "Y studios", line: "FW25",
    tags: [],
    blurb: "Y studios, FW25.",
    cover: "assets/images/gigs/y-studios-fw25-1.webp", focus: '20% 50%',
    name: "Y studios FW25",
    photos: ["assets/images/gigs/y-studios-fw25-2.webp", "assets/images/gigs/y-studios-fw25-3.webp", "assets/images/gigs/y-studios-fw25-4.webp"],
    text: "",
  },
  {
    title: "Waldorf Astoria Cairo", line: "Launch campaign",
    tags: ["direction", "production", "styling", "hair & makeup"],
    blurb: "The launching campaign for Waldorf Astoria Cairo.",
    cover: "assets/images/17.webp", focus: '50% 50%',
    name: "Waldorf Astoria Cairo Launch",
    photos: ["assets/images/18.webp", "assets/images/19.webp", "assets/images/20.webp"],
    text: "Launching campaign for @waldorfastoriacairo\nDirector and Dop @bassem_eldabour\nExecutive Producer @youssefhesham_7\nAssist Producer @kareemsafwatt\nStylist @mostafawaheed\nGaffer @ahmed_gomaa_gaffer\nMua @luka\nHairstylist tamer\nModels @mandyyiihabb @lilsweetmarcy @mohamedhusseinc",
  },
];
