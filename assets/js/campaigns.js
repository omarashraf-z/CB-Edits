/**
 * The campaigns on the Work page, in order. The admin page (/admin) writes this file; you can also edit it by hand, as
 * long as the list below stays plain JSON ("quotes" around every name and text, no comma after the last one).
 *
 *   id       its own short name, never the same twice    title    big, under the photo
 *   line     small, under the title ("" = none)          name     its full name, for screen readers
 *   blurb    the sentence on the left ("" = none)        tags     what we did ([] = none)
 *   cover    the photo on the wall ("" = hidden)                      focus    which part of it to keep ("50% 50%" = the middle)
 *   photos   the other photos, when you open it          credits  one line per role; an @name links to Instagram
 *   films    only if there are any, each with: id, src, small (a lighter copy for phones), poster (a picture of it), ratio
 *            (width / height). One with only an id is still being made
 */
export const CAMPAIGNS = [
  {
    "id": "in-the-city-still-y-studios-spring-summer-26-campa",
    "title": "In the City, Still",
    "line": "Y Studios · Spring/Summer 26 campaign",
    "name": "In the City, Still Y Studios · Spring/Summer 26 campaign",
    "blurb": "Four men, one city and one day passed between them. The creative, the student, the entrepreneur and the lover boy, each dressed the way he moves.",
    "tags": [
      "creative production",
      "post production"
    ],
    "cover": "",
    "focus": "50% 50%",
    "photos": [],
    "credits": [
      "Creative & Production @cityboystudio",
      "Executive Producer @youssefhesham_7",
      "Director @ysnraws",
      "Producer @solysalemm",
      "DOP @alyabolaban",
      "Stylist @amrrthecreator",
      "Assistant Stylist @_niazyxfit",
      "Art Direction @sundaystudiocairo @okashaslive",
      "Talent Producer/Prod. Co. @kareemsafwatt",
      "Gaffer @_mohamed.shendi",
      "Creative Producer @youssefaamrr",
      "Head of Production @mharam5230",
      "Production Manager @mohmedkhled7275",
      "Location Manager Mohamed Khaled",
      "Drone Operator Eslam Shanna",
      "Post Production @cityboystudio",
      "Post Producer @youssefhesham_7",
      "Edit / Sound @mahmoudgamal_____",
      "Color @hazem.zaidd",
      "Talent / Creative @mahmoudsaad_",
      "Models @tutefusco @anton.kodi @fabianotavora @conimarsico @vigor.casting",
      "Locations @hazel.spaces @hwaryqairo",
      "Cityboys Content team @alynegmm @nancyyrefaat @hazem.zaidd"
    ]
  },
  {
    "id": "one-denim-many-lives-streetwear-denim-campaign",
    "title": "One Denim, Many Lives",
    "line": "Streetwear · Denim campaign",
    "name": "One Denim, Many Lives Streetwear · Denim campaign",
    "blurb": "A skater, a photographer, a biker and a mechanic, each leaving his own marks on the same denim. Every life leaves a mark. Some become stories.",
    "tags": [
      "production"
    ],
    "cover": "assets/images/campaigns/one-denim-many-lives-streetwear-denim-campaign-alb5i9u2eo-2000x1333.webp",
    "focus": "61% 48%",
    "photos": [
      "assets/images/campaigns/one-denim-many-lives-streetwear-denim-campaign-qjkxasm8pu-1333x2000.webp"
    ],
    "credits": [
      "Director, DOP @alyabolaban",
      "Executive producer @youssefhesham_7",
      "Production @cityboystudio",
      "Producers @youssefaamrr @hithisisyoussef",
      "Assistant producer @ahmedwael__",
      "Creative director @mostafa.belal",
      "Focus puller @marwanstills",
      "Camera operator @hazem.zaidd",
      "Editor @mahmoudgamal_____",
      "Colorist @youssef_haythem",
      "Gaffer @shandi_gaffer_lighting",
      "Starring @marcelomarc_ @mallawany_jr @christinesaliib",
      "Location manager @mharam5230",
      "Stylist @amrthecrtr",
      "Brand Stylist @eslam_falal",
      "Styling team @eyadellithey @lightssworld",
      "Camera equipments @cine_twins"
    ]
  },
  {
    "id": "cairo-first-waldorf-astoria-cairo-hotel-launch-cam",
    "title": "Cairo First",
    "line": "Waldorf Astoria Cairo · Hotel launch campaign",
    "name": "Cairo First Waldorf Astoria Cairo · Hotel launch campaign",
    "blurb": "From the pyramids to the lantern shops to the heat of the hotel kitchen. Cairo first, then the hotel that just joined it.",
    "tags": [
      "production"
    ],
    "cover": "",
    "focus": "50% 50%",
    "photos": [],
    "credits": [
      "Director and Dop @bassem_eldabour",
      "Executive Producer @youssefhesham_7",
      "Assist Producer @kareemsafwatt",
      "Production @cityboystudio",
      "Stylist @mostafawaheed",
      "Gaffer @ahmed_gomaa_gaffer",
      "Mua @luka",
      "Models @mandyyiihabb @lilsweetmarcy @mohamedhusseinc",
      "Hairstylist Tamer"
    ]
  },
  {
    "id": "the-employee-film-cairo-marriott-employee-campaign",
    "title": "The Employee Film",
    "line": "Cairo Marriott · Employee campaign",
    "name": "The Employee Film Cairo Marriott · Employee campaign",
    "blurb": "The people who run the hotel, telling its story. One relay, passed from the front desk to the kitchen to the garden.",
    "tags": [
      "production"
    ],
    "cover": "",
    "focus": "50% 50%",
    "photos": [],
    "credits": [
      "Directed by @ysnraws and @alynegmm",
      "Executive producer @youssefhesham_7",
      "Dop @hazem.zaidd",
      "Editor @mahmoudgamal_____",
      "Colorist @hazem.zaidd",
      "Styling @amrrthecreator",
      "Producers @ahmedwael__",
      "Copy writing @halwagyyy",
      "Model @evssana @tfpmodels_",
      "Gaffer @_mohamed.shendi"
    ]
  },
  {
    "id": "opening-nostalgia-files-y-studios-summer-26-campai",
    "title": "Opening Nostalgia Files",
    "line": "Y Studios · Summer 26 campaign",
    "name": "Opening Nostalgia Files Y Studios · Summer 26 campaign",
    "blurb": "A white house by the sea, an old jeep and a whole day with nothing to do. The summer you keep going back to.",
    "tags": [
      "creative production",
      "post production"
    ],
    "cover": "",
    "focus": "50% 50%",
    "photos": [],
    "credits": [
      "Creative & Production @cityboystudio",
      "Executive Producer @youssefhesham_7",
      "Director @ysnraws",
      "Assistant director @_niazyxfit",
      "Producer @youssefaamrr",
      "DP @alyabolaban",
      "Stylist @amrrthecreator",
      "Assistant stylist @rolaasallam",
      "Art Director @eyadellithey",
      "Post Production @cityboystudio",
      "Editor @mahmoudgamal_____",
      "Sound designer @basselnegm @negmrecords",
      "Colorist @hazem.zaidd",
      "Models @nouuhhh_ @vicente1.6180"
    ]
  },
  {
    "id": "summer-26-doctorm-eyewear-campaign",
    "title": "Summer 26",
    "line": "DoctorM · Eyewear campaign",
    "name": "Summer 26 DoctorM · Eyewear campaign",
    "blurb": "Two sets built from scratch, one peach and one blue. Clean color, sharp frames and nothing to distract you from the eyewear.",
    "tags": [
      "production"
    ],
    "cover": "assets/images/campaigns/summer-26-doctorm-eyewear-campaign-pplh3as96z-1333x2000.webp",
    "focus": "50% 50%",
    "photos": [
      "assets/images/campaigns/summer-26-doctorm-eyewear-campaign-dbhkogr5hj-1405x2000.webp",
      "assets/images/campaigns/summer-26-doctorm-eyewear-campaign-ss2dij57l0-1333x2000.webp",
      "assets/images/campaigns/summer-26-doctorm-eyewear-campaign-543qkoto33-1333x2000.webp",
      "assets/images/campaigns/summer-26-doctorm-eyewear-campaign-ntmenj56pj-1405x2000.webp",
      "assets/images/campaigns/summer-26-doctorm-eyewear-campaign-47s4291jm0-1333x2000.webp"
    ],
    "credits": [
      "Photography @ysnraws",
      "Production @cityboystudio",
      "Executive producer @youssefhesham_7",
      "Producers @youssxfsalem @youssefaamrr",
      "Art direction / set design @the.marley",
      "Styling @mazen.zakiiii",
      "Dop @alyabolaban",
      "Hair and Mua @saga.glam"
    ]
  },
  {
    "id": "summer-25-magrabi-doctorm-eyewear-campaign",
    "title": "Summer 25",
    "line": "Magrabi & DoctorM · Eyewear campaign",
    "name": "Summer 25 Magrabi & DoctorM · Eyewear campaign",
    "blurb": "Sunglasses at the fruit stand, frames against the graffiti. Eyewear taken out of the store and into the street.",
    "tags": [
      "production"
    ],
    "cover": "",
    "focus": "50% 50%",
    "photos": [],
    "credits": [
      "Production @cityboystudio",
      "Producer @youssefhesham_7",
      "Assistant producer @kareemsafwatt",
      "Dop @alyabolaban",
      "Photography @ysnraws",
      "Assistant @__aliamr__",
      "Stylist @mahmoudsaad_",
      "MUA @sagdahelshamy",
      "Models @tfpmodels_ @shimaasaied__ @kenzieelshahawy @cairofreakk @amrhesham_10 @omgfizaa @gabi.opr111"
    ]
  },
  {
    "id": "a-journey-to-the-world-cup-y-studios-world-cup-26",
    "title": "A Journey to the World Cup",
    "line": "Y Studios · World Cup 26 campaign",
    "name": "A Journey to the World Cup Y Studios · World Cup 26 campaign",
    "blurb": "Four Egyptian football legends, one broken-down car and a match to get to. They run, they argue, they take a tuk-tuk.",
    "tags": [
      "production"
    ],
    "cover": "",
    "focus": "50% 50%",
    "photos": [],
    "credits": [
      "Directed by @ysnraws and @alyabolaban",
      "Executive producer @youssefhesham_7",
      "Dop @alyabolaban",
      "1 AD @_niazyxfit",
      "Focus puller @bodz_ahmed",
      "Editor @mahmoudgamal_____",
      "Colorist @hazem.zaidd",
      "Styling @amrrthecreator",
      "Assistant stylist @nadatawfikz",
      "Producers @youssxfsalem @youssefaamrr",
      "Assistant producers @ahmedwael__ @marwan_kerdawy @shereenadel__",
      "Sound & music @basselnegm @negmrecords",
      "Script writing @halwagyyy",
      "Art direction @zee_studiooo",
      "Gaffer @_mohamed.shendi"
    ]
  },
  {
    "id": "social-ads-waffarha-paid-ads-campaign",
    "title": "Social Ads",
    "line": "Waffarha · Paid ads campaign",
    "name": "Social Ads Waffarha · Paid ads campaign",
    "blurb": "A run of short, funny ads about saving money. Quick setups, big punchlines.",
    "tags": [
      "production"
    ],
    "cover": "",
    "focus": "50% 50%",
    "photos": [],
    "credits": [
      "Creative and Directing @hakeemkamal_",
      "Agency @wisemanagencyeg",
      "Production @cityboystudio",
      "Executive producer @youssefhesham_7",
      "Producer @youssxfsalem",
      "Runner @ahmedsallammmm",
      "DOP @omarnehadd",
      "Art director @embellishhhhh",
      "Stylist @khaadejahh @_khadiga_mohamed",
      "Edit @khalid_barhoum",
      "VFX @genuine.pixel"
    ]
  },
  {
    "id": "born-in-cairo-city-boys-studio-editorial",
    "title": "Born in Cairo",
    "line": "City Boys Studio · Editorial",
    "name": "Born in Cairo City Boys Studio · Editorial",
    "blurb": "It started with curiosity and became a story about Egypt's new creative wave. Shot on the rooftops and in the stairwells of the city.",
    "tags": [
      "production"
    ],
    "cover": "assets/images/campaigns/born-in-cairo-city-boys-studio-editorial-ifbh9i5mou-2000x1600.webp",
    "focus": "50% 50%",
    "photos": [
      "assets/images/campaigns/born-in-cairo-city-boys-studio-editorial-qyntp1o5br-1600x2000.webp",
      "assets/images/campaigns/born-in-cairo-city-boys-studio-editorial-f9k8n6yqtb-2000x1600.webp",
      "assets/images/campaigns/born-in-cairo-city-boys-studio-editorial-ax2vdhf950-2000x1600.webp",
      "assets/images/campaigns/born-in-cairo-city-boys-studio-editorial-ejql3fn5ws-1600x2000.webp",
      "assets/images/campaigns/born-in-cairo-city-boys-studio-editorial-qy0zsqxr2x-2000x1600.webp",
      "assets/images/campaigns/born-in-cairo-city-boys-studio-editorial-f2ztmg5k65-1600x2000.webp",
      "assets/images/campaigns/born-in-cairo-city-boys-studio-editorial-2t3jp2737d-1600x2000.webp",
      "assets/images/campaigns/born-in-cairo-city-boys-studio-editorial-4ga4u39yti-1600x2000.webp",
      "assets/images/campaigns/born-in-cairo-city-boys-studio-editorial-4etub4q3vm-2000x1600.webp"
    ],
    "credits": [
      "Production @cityboystudio",
      "Photography / Creative Direction @franarciso",
      "Styling / Creative Direction @mazen.zakiiii",
      "Makeup @sagdahelshamy",
      "Hair @elwarshastyle",
      "Models @mariamsawi_ @youssefhesham_7 @ayoub.shebl @shimaasaied__ @elwarshastyle @enjiiezzat @tfpmodels_",
      "Photography assist @philo_emel",
      "Location @sramez @tfpmodels_",
      "Gaffer @ahmed_gomaa_gaffer"
    ]
  },
  {
    "id": "the-wrong-cave-cave-store-opening-campaign",
    "title": "The Wrong Cave",
    "line": "Cave · Store opening campaign",
    "name": "The Wrong Cave Cave · Store opening campaign",
    "blurb": "Thousands of years of people getting caves wrong, told with a straight face. The right one is in District 5.",
    "tags": [
      "creative production"
    ],
    "cover": "",
    "focus": "50% 50%",
    "photos": [],
    "credits": [
      "Creative & Production @cityboystudio",
      "Executive Producer @youssefhesham_7",
      "Director @ysnraws",
      "Copy writing @halwagyyy",
      "Producer @youssefaamrr",
      "DOP @alyabolaban",
      "AD @nadiaakhalill",
      "Stylist @amrrthecreator",
      "Art Direction @sundaystudiocairo @okashaslive",
      "Gaffer @_mohamed.shendi",
      "Edit @brollsi",
      "Sound @negmrecords",
      "Color @hazem.zaidd"
    ]
  },
  {
    "id": "fall-winter-25-y-studios-seasonal-campaign",
    "title": "Fall/Winter 25",
    "line": "Y Studios · Seasonal campaign",
    "name": "Fall/Winter 25 Y Studios · Seasonal campaign",
    "blurb": "A road trip in winter layers. Desert by day, coast by dusk and a fire to end the night.",
    "tags": [
      "creative direction",
      "production"
    ],
    "cover": "assets/images/campaigns/fall-winter-25-y-studios-seasonal-campaign-tdifhoe8tk-2000x1500.webp",
    "focus": "50% 50%",
    "photos": [
      "assets/images/campaigns/fall-winter-25-y-studios-seasonal-campaign-yjfzdd4au2-1500x2000.webp",
      "assets/images/campaigns/fall-winter-25-y-studios-seasonal-campaign-gcl5vrmxdk-1500x2000.webp",
      "assets/images/campaigns/fall-winter-25-y-studios-seasonal-campaign-un095zvz7m-1500x2000.webp",
      "assets/images/campaigns/fall-winter-25-y-studios-seasonal-campaign-2blh0a9dv0-1500x2000.webp",
      "assets/images/campaigns/fall-winter-25-y-studios-seasonal-campaign-9d852jlqwm-1500x2000.webp"
    ],
    "credits": [
      "Director @ysnraws",
      "Creative Direction @cityboystudio",
      "Production @cityboystudio",
      "Executive Producer @youssefhesham_7",
      "Producer @youssxfsalem",
      "Photographer @ysnraws",
      "Styling @amrhesham_10",
      "DOP @alyabolaban",
      "Videography @hazem.zaidd",
      "Editor @mahmoudgamal_____",
      "Models @kenzieelshahawy @tfpmodels_ @youssefhesham_7"
    ]
  },
  {
    "id": "waldorf-wonderland-waldorf-astoria-cairo-christmas",
    "title": "Waldorf Wonderland",
    "line": "Waldorf Astoria Cairo · Christmas campaign",
    "name": "Waldorf Wonderland Waldorf Astoria Cairo · Christmas campaign",
    "blurb": "They run in through the front doors and the night takes off. Sequins, candlelight and a table full of friends.",
    "tags": [
      "production"
    ],
    "cover": "assets/images/campaigns/waldorf-wonderland-waldorf-astoria-cairo-christmas-tdaipjbmt3-1333x2000.webp",
    "focus": "50% 50%",
    "photos": [
      "assets/images/campaigns/waldorf-wonderland-waldorf-astoria-cairo-christmas-8g8ui5cwhg-1538x2000.webp",
      "assets/images/campaigns/waldorf-wonderland-waldorf-astoria-cairo-christmas-ct939u2brb-1628x2000.webp",
      "assets/images/campaigns/waldorf-wonderland-waldorf-astoria-cairo-christmas-yxvugj57ms-1333x2000.webp",
      "assets/images/campaigns/waldorf-wonderland-waldorf-astoria-cairo-christmas-u2i6g06bup-1333x2000.webp"
    ],
    "credits": [
      "DOP @khaledvli",
      "Executive Producer @youssefhesham_7",
      "Production @cityboystudio",
      "Creative & Art director @byfarahelkadi",
      "AD @moe.dorgham",
      "Assistant art director @sarahmohy",
      "Assistant art director @colournia",
      "Stylist @mostafawaheed",
      "Hairstylist @elwarshastyle",
      "Mua @aselelkomy",
      "Gaffer @ahmed_gomaa_gaffer",
      "Models @paula_saba @kenzieekhmahmoud @alfred._.alex @georgeazmyy @tfpmodels_ @marwantaelab @magabrielasl"
    ]
  },
  {
    "id": "cultural-mashup-sameer-x-mazen-editorial",
    "title": "Cultural Mashup",
    "line": "Sameer x Mazen · Editorial",
    "name": "Cultural Mashup Sameer x Mazen · Editorial",
    "blurb": "India and Egypt, side by side. Two cultures, far apart on the map, that share a love of cloth, drape and ritual.",
    "tags": [
      "production"
    ],
    "cover": "assets/images/campaigns/cultural-mashup-sameer-x-mazen-editorial-b4mfbguncl-1267x1584.webp",
    "focus": "50% 50%",
    "photos": [
      "assets/images/campaigns/cultural-mashup-sameer-x-mazen-editorial-g96nazsv46-1600x2000.webp",
      "assets/images/campaigns/cultural-mashup-sameer-x-mazen-editorial-gyk5nv8q1i-1600x2000.webp",
      "assets/images/campaigns/cultural-mashup-sameer-x-mazen-editorial-l9ivotq5i2-1429x2000.webp",
      "assets/images/campaigns/cultural-mashup-sameer-x-mazen-editorial-i1vqf88756-1429x2000.webp",
      "assets/images/campaigns/cultural-mashup-sameer-x-mazen-editorial-atjgaqbkzx-1600x2000.webp",
      "assets/images/campaigns/cultural-mashup-sameer-x-mazen-editorial-ah1qcxb8wr-1600x2000.webp",
      "assets/images/campaigns/cultural-mashup-sameer-x-mazen-editorial-b96jasn96h-1428x2000.webp",
      "assets/images/campaigns/cultural-mashup-sameer-x-mazen-editorial-4ooibonie6-1428x2000.webp",
      "assets/images/campaigns/cultural-mashup-sameer-x-mazen-editorial-sclxjsw7og-1600x2000.webp"
    ],
    "credits": [
      "Creative direction and styling @mazen.zakiiii",
      "Photography @arriveinart (Sameer Khatri)",
      "Production @cityboystudio",
      "Producer @kareemsafwatt",
      "Mua @sagdahelshamy",
      "Assistant producer @nadatawfikz",
      "Assistant stylist @amrrthecreator",
      "Outfit @fromraedh",
      "Modeling agencies @tfpmodels_ @vigor.casting",
      "Models @shimaasaied__ @leticiacosta.lc"
    ]
  },
  {
    "id": "ramadan-at-home-streetwear-ramadan-campaign",
    "title": "Ramadan at Home",
    "line": "Streetwear · Ramadan campaign",
    "name": "Ramadan at Home Streetwear · Ramadan campaign",
    "blurb": "The lights go up, the lantern comes out and the whole house joins in. Ramadan at home, the way we know it.",
    "tags": [
      "production"
    ],
    "cover": "",
    "focus": "50% 50%",
    "photos": [],
    "credits": [
      "Executive Producer @youssefhesham_7",
      "Producer @kareemsafwatt",
      "Creative / Director & DOP @alyabolaban",
      "Editor & Colorist @mahmoudgamal_____",
      "Gaffer @_mohamed.shendi",
      "Set Design @shereenadel__",
      "Retouch @redaelhakemretoucher",
      "Casting Agency @dreamscastingagency",
      "Stylist @eslam_falal",
      "Assistant Stylist @mazen_abu_alfadl",
      "Retoucher @sakr.rc",
      "BTS @ahmed_khaled1331u"
    ]
  },
  {
    "id": "hekayat-el-wadi-cup-vase-launch-campaign",
    "title": "Hekayat El Wadi",
    "line": "Cup & Vase · Launch campaign",
    "name": "Hekayat El Wadi Cup & Vase · Launch campaign",
    "blurb": "Dining as ritual, history as design. Gold masks, draped robes and tableware carried out to the water. Egypt, on your table.",
    "tags": [
      "production"
    ],
    "cover": "assets/images/campaigns/hekayat-el-wadi-cup-vase-launch-campaign-tgdvxuv3vu-1333x2000.webp",
    "focus": "49% 86%",
    "photos": [
      "assets/images/campaigns/hekayat-el-wadi-cup-vase-launch-campaign-ur68kp30a9-1333x2000.webp",
      "assets/images/campaigns/hekayat-el-wadi-cup-vase-launch-campaign-7pmagq88ek-1333x2000.webp",
      "assets/images/campaigns/hekayat-el-wadi-cup-vase-launch-campaign-gj9i4nw29o-1333x2000.webp"
    ],
    "credits": [
      "Producer @youssefhesham_7",
      "Creative & Art Direction @ri.brie",
      "DP/Colorist @hazem.zaidd",
      "Photographer @ysnraws",
      "Stylist @amrrthecreator",
      "Hair & MUA @saga.glam @sagdahelshamy",
      "Assistant Producer @nadatawfikz",
      "Assistant Stylist @abdo.suliman3",
      "Models @nourrkhaledd_ @mariamaladdin_"
    ]
  },
  {
    "id": "the-brand-film-sinaidotai-app-campaign",
    "title": "The Brand Film",
    "line": "Sinaidotai · App campaign",
    "name": "The Brand Film Sinaidotai · App campaign",
    "blurb": "A woman, a tablet and an app that reads along and answers back. Ask it a question and the page talks to you.",
    "tags": [
      "production"
    ],
    "cover": "",
    "focus": "50% 50%",
    "photos": [],
    "credits": [
      "Executive producer Youssef Hesham",
      "DOP / Director Alyabo Laban",
      "Art director Mahmoud Okasha",
      "Edit Mahmoud Gamal",
      "Color Youssef Haytham",
      "VFX Mohamed Wizard, Albaraa Khaled",
      "Sound Omar El Hawary",
      "Assistant producer Kerdawy",
      "Gaffer Shendy",
      "Camera CCR"
    ]
  },
  {
    "id": "where-it-started-y-studios-brand-launch-campaign",
    "title": "Where It Started",
    "line": "Y Studios · Brand launch campaign",
    "name": "Where It Started Y Studios · Brand launch campaign",
    "blurb": "The first look at Y Studios, with photography, film and creative direction by the boys.",
    "tags": [
      "photography",
      "film",
      "creative direction",
      "production"
    ],
    "cover": "",
    "focus": "50% 50%",
    "photos": [],
    "credits": [
      "Director @ysnraws",
      "Photographer @ysnraws",
      "Creative Direction @cityboystudio",
      "Produced by @cityboystudio",
      "Executive Producer @youssefhesham_7",
      "Styling @amrhesham_10",
      "DOP @alyabolaban",
      "Videography @hazem.zaidd",
      "Assistant Director @aliamr",
      "Assistant Stylist @_niazy12",
      "Assistant Producer @kareemsafwatt"
    ]
  }
];
