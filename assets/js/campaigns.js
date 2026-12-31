/**
 * The campaigns on the Work page, in order. The admin page (/admin) writes this file; you can also edit it by hand, as
 * long as the list below stays plain JSON ("quotes" around every name and text, no comma after the last one).
 *
 *   id       its own short name, never the same twice    title    big, under the photo
 *   line     small, under the title ("" = none)          name     its full name, for screen readers
 *   blurb    the sentence on the left ("" = none)        tags     what we did ([] = none)
 *   cover    the photo on the wall                       focus    which part of it to keep ("50% 50%" = the middle)
 *   photos   the other photos, when you open it          credits  one line per role; an @name links to Instagram
 *   film     only if there is one: src, small (a lighter copy for phones), poster (a picture of it), ratio (width / height)
 */
export const CAMPAIGNS = [
  {
    "id": "streetwear-7zqlv",
    "title": "Streetwear",
    "line": "",
    "name": "Streetwear",
    "blurb": "",
    "tags": [
      "photography",
      "film",
      "video",
      "production",
      "creative production",
      "direction",
      "styling",
      "art direction"
    ],
    "cover": "assets/images/campaigns/streetwear-7zqlv-36b6bje4m6.webp",
    "focus": "50% 50%",
    "photos": [
      "assets/images/campaigns/streetwear-7zqlv-buxihd04ip.webp",
      "assets/images/campaigns/streetwear-7zqlv-bfxxe7mdqs.webp",
      "assets/images/campaigns/streetwear-7zqlv-cq6ln8oktg.webp",
      "assets/images/campaigns/streetwear-7zqlv-a8p9gxh27f.webp"
    ],
    "film": {
      "src": "assets/video/streetwear-7zqlv-2bb468.mp4",
      "small": "assets/video/streetwear-7zqlv-2bb468-720.mp4",
      "poster": "assets/video/streetwear-7zqlv-2bb468.webp",
      "ratio": "1920 / 1080"
    },
    "credits": []
  },
  {
    "id": "sameer-x-mazen",
    "title": "Sameer x Mazen",
    "line": "",
    "name": "Sameer x Mazen",
    "blurb": "",
    "tags": [
      "photography",
      "production",
      "creative production",
      "art direction",
      "styling"
    ],
    "cover": "assets/images/gigs/sameer-mazen-1.webp",
    "focus": "49% 47%",
    "photos": [
      "assets/images/gigs/sameer-mazen-2.webp",
      "assets/images/gigs/sameer-mazen-3.webp",
      "assets/images/gigs/sameer-mazen-4.webp"
    ],
    "credits": []
  },
  {
    "id": "tfp-everyone-is-accepted",
    "title": "TFP",
    "line": "Everyone is accepted",
    "name": "TFP: Everyone is accepted",
    "blurb": "",
    "tags": [],
    "cover": "assets/images/gigs/tfp-1.webp",
    "focus": "50% 50%",
    "photos": [
      "assets/images/gigs/tfp-2.webp",
      "assets/images/gigs/tfp-3.webp",
      "assets/images/gigs/tfp-4.webp"
    ],
    "credits": []
  },
  {
    "id": "nephorie",
    "title": "Nephorie",
    "line": "",
    "name": "Nephorie",
    "blurb": "",
    "tags": [],
    "cover": "assets/images/gigs/nephorie-1.webp",
    "focus": "50% 50%",
    "photos": [
      "assets/images/gigs/nephorie-2.webp",
      "assets/images/gigs/nephorie-3.webp",
      "assets/images/gigs/nephorie-4.webp"
    ],
    "credits": []
  },
  {
    "id": "hermanos",
    "title": "Hermanos",
    "line": "Launch campaign",
    "name": "Hermanos",
    "blurb": "The launching campaign for Hermanos.",
    "tags": [
      "creative production",
      "art direction",
      "photography",
      "styling",
      "video"
    ],
    "cover": "assets/images/6.webp",
    "focus": "50% 50%",
    "photos": [
      "assets/images/5.webp",
      "assets/images/7.webp",
      "assets/images/8.webp"
    ],
    "credits": [
      "Creative Producer @youssefhesham_7",
      "Art director & Photographer @ysnraws",
      "Retoucher & Editor",
      "Stylist @amrhesham",
      "Assistant Stylist Omar ayman",
      "Videographer & Editor @khaledvli",
      "Assistant Video @dozz",
      "Models FAROUK, PIERRE, EYAD"
    ]
  },
  {
    "id": "streetwear",
    "title": "Streetwear",
    "line": "",
    "name": "Streetwear",
    "blurb": "",
    "tags": [],
    "cover": "assets/images/gigs/streetwear-1.webp",
    "focus": "44% 50%",
    "photos": [
      "assets/images/gigs/streetwear-2.webp",
      "assets/images/gigs/streetwear-3.webp",
      "assets/images/gigs/streetwear-4.webp"
    ],
    "credits": []
  },
  {
    "id": "y-studios-summer-26",
    "title": "Y studios",
    "line": "Summer 26",
    "name": "Y studios Summer 26",
    "blurb": "",
    "tags": [],
    "cover": "assets/images/gigs/y-studios-summer-26-1.webp",
    "focus": "50% 50%",
    "photos": [
      "assets/images/gigs/y-studios-summer-26-2.webp",
      "assets/images/gigs/y-studios-summer-26-3.webp",
      "assets/images/gigs/y-studios-summer-26-4.webp"
    ],
    "credits": []
  },
  {
    "id": "waldorf-astoria-cairo-christmas",
    "title": "Waldorf Astoria Cairo",
    "line": "Christmas campaign",
    "name": "Waldorf Astoria Cairo Christmas",
    "blurb": "The Christmas campaign for Waldorf Astoria Cairo.",
    "tags": [
      "film",
      "production",
      "art direction",
      "styling",
      "hair & makeup"
    ],
    "cover": "assets/images/14.webp",
    "focus": "50% 50%",
    "photos": [
      "assets/images/13.webp",
      "assets/images/15.webp",
      "assets/images/16.webp"
    ],
    "film": {
      "src": "assets/video/waldorf-christmas.mp4",
      "small": "assets/video/waldorf-christmas-720.mp4",
      "poster": "assets/video/waldorf-christmas.webp",
      "ratio": "1918 / 1080"
    },
    "credits": [
      "Filmmaker @khaledvli",
      "Producer @youssefhesham_7",
      "Creative & Art Director @byfarahelkadi",
      "AD @moe.dorgham",
      "Assistant Art Director @sarahmohy",
      "Assistant art director @colournia",
      "Stylist @mostafawaheed",
      "Hairstylist @elwarshastyle",
      "Mua @aselelkomy",
      "Gaffer @ahmed_gomaa_gaffer",
      "Models @paula_saba @kenzieekhmahmoud @alfred._.alex @georgeazmyy @marwantaelab @magabrielasl"
    ]
  },
  {
    "id": "magrabi-doctorm",
    "title": "Magrabi & DoctorM",
    "line": "Eyewear campaign",
    "name": "Magrabi & DoctorM",
    "blurb": "Our latest for Magrabi and DoctorM eyewear.",
    "tags": [
      "production",
      "video",
      "photography",
      "styling",
      "makeup"
    ],
    "cover": "assets/images/1.webp",
    "focus": "50% 50%",
    "photos": [
      "assets/images/2.webp",
      "assets/images/3.webp"
    ],
    "credits": [
      "Production @cityboystudio",
      "Producer @youssefhesham_7",
      "Assistant producer @kareemsafwatt",
      "Videographer @alyabolaban",
      "Photography @ysnraws",
      "Assistant @_aliamr_",
      "Stylist @mahmoudsaad_",
      "MUA @sagdahelshamy",
      "Models @tfpmodels_ @shimaasaied__ @kenzieelshahawy @cairofreakk @amrhesham_10 @omgfizaa @gabi.opr111"
    ]
  },
  {
    "id": "sirocco-wear",
    "title": "Sirocco Wear",
    "line": "Campaign",
    "name": "Sirocco Wear",
    "blurb": "Our latest for Sirocco Wear.",
    "tags": [
      "production",
      "film",
      "photography"
    ],
    "cover": "assets/images/9.webp",
    "focus": "50% 50%",
    "photos": [
      "assets/images/10.webp",
      "assets/images/11.webp",
      "assets/images/12.webp"
    ],
    "credits": [
      "Production @cityboystudio",
      "Filmmaker @khaledvli",
      "Photographer @ysnraws",
      "Producer @youssefhesham_7",
      "Models @omgfizaa @kulthouumm @mariamaladdin_"
    ]
  },
  {
    "id": "y-studios-fw25",
    "title": "Y studios",
    "line": "FW25",
    "name": "Y studios FW25",
    "blurb": "",
    "tags": [],
    "cover": "assets/images/gigs/y-studios-fw25-1.webp",
    "focus": "20% 50%",
    "photos": [
      "assets/images/gigs/y-studios-fw25-2.webp",
      "assets/images/gigs/y-studios-fw25-3.webp",
      "assets/images/gigs/y-studios-fw25-4.webp"
    ],
    "credits": []
  },
  {
    "id": "waldorf-astoria-cairo-launch",
    "title": "Waldorf Astoria Cairo",
    "line": "Launch campaign",
    "name": "Waldorf Astoria Cairo Launch",
    "blurb": "The launching campaign for Waldorf Astoria Cairo.",
    "tags": [
      "direction",
      "production",
      "styling",
      "hair & makeup"
    ],
    "cover": "assets/images/17.webp",
    "focus": "50% 50%",
    "photos": [
      "assets/images/18.webp",
      "assets/images/19.webp",
      "assets/images/20.webp"
    ],
    "credits": [
      "Director and Dop @bassem_eldabour",
      "Executive Producer @youssefhesham_7",
      "Assist Producer @kareemsafwatt",
      "Stylist @mostafawaheed",
      "Gaffer @ahmed_gomaa_gaffer",
      "Mua @luka",
      "Hairstylist tamer",
      "Models @mandyyiihabb @lilsweetmarcy @mohamedhusseinc"
    ]
  }
];
